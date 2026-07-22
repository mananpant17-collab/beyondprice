import { initLayout } from '../layout.js';
import { fmtLarge, showToast } from '../utils.js';
import { computeComps } from '../dcf-engine.js';
import { exportGenericExcel } from '../export.js';
import { getSettings } from '../config.js';

const DEMO_PEERS = [
  { name: 'Peer A', ticker: 'PA', revenue: 4200, ebitda: 980, ev: 11000, marketCap: 9500, netIncome: 620 },
  { name: 'Peer B', ticker: 'PB', revenue: 3100, ebitda: 710, ev: 8200, marketCap: 7000, netIncome: 480 },
  { name: 'Peer C', ticker: 'PC', revenue: 5800, ebitda: 1200, ev: 15000, marketCap: 13200, netIncome: 800 },
  { name: 'Peer D', ticker: 'PD', revenue: 2600, ebitda: 540, ev: 6800, marketCap: 5900, netIncome: 350 },
];

let lastMultiples = null;
let lastImplied = null;
let lastTarget = null;

// Pulls one peer's EV/EBITDA/Revenue/P/E inputs from FMP's free tier.
// Needs 3 endpoints because a single "quote" call doesn't carry EBITDA or debt/cash.
async function fetchPeerData(ticker, apiKey) {
  try {
    const [quoteRes, incomeRes, balanceRes] = await Promise.all([
      fetch(`https://financialmodelingprep.com/api/v3/quote/${ticker}?apikey=${apiKey}`),
      fetch(`https://financialmodelingprep.com/api/v3/income-statement/${ticker}?limit=1&apikey=${apiKey}`),
      fetch(`https://financialmodelingprep.com/api/v3/balance-sheet-statement/${ticker}?limit=1&apikey=${apiKey}`),
    ]);
    if (!quoteRes.ok || !incomeRes.ok || !balanceRes.ok) return null;
    const [quote, income, balance] = await Promise.all([quoteRes.json(), incomeRes.json(), balanceRes.json()]);
    const q = quote?.[0];
    const inc = income?.[0];
    const bal = balance?.[0];
    if (!q || !inc || !bal || !q.marketCap) return null;

    const totalDebt = bal.totalDebt ?? (bal.shortTermDebt || 0) + (bal.longTermDebt || 0);
    const cash = bal.cashAndCashEquivalents ?? bal.cashAndShortTermInvestments ?? 0;
    const ev = q.marketCap + totalDebt - cash;
    const ebitda = inc.ebitda ?? (inc.operatingIncome || 0) + (inc.depreciationAndAmortization || 0);

    return {
      name: q.name || ticker,
      ticker,
      revenue: inc.revenue,
      ebitda,
      ev,
      marketCap: q.marketCap,
      netIncome: inc.netIncome,
    };
  } catch {
    return null;
  }
}

async function getPeerSet() {
  const raw = (document.getElementById('peer_tickers').value || '').trim();
  const settings = getSettings();

  if (!raw) {
    return { peers: DEMO_PEERS, source: 'demo peer set (add tickers above + an FMP key in Settings for live comps)' };
  }
  if (!settings.fmpApiKey) {
    return { peers: DEMO_PEERS, source: 'demo peer set (add an FMP key in Settings to fetch the tickers you entered live)' };
  }

  const tickers = raw
    .split(',')
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean)
    .slice(0, 8);
  const fetched = await Promise.all(tickers.map((t) => fetchPeerData(t, settings.fmpApiKey)));
  const live = fetched.filter((p) => p && p.ebitda > 0 && p.revenue > 0 && p.marketCap > 0);

  if (!live.length) {
    showToast('Could not fetch live peers — check tickers or API key. Using demo peers instead.');
    return { peers: DEMO_PEERS, source: 'demo peer set (live fetch failed — check tickers/key)' };
  }
  return { peers: live, source: `live via Financial Modeling Prep (${live.length}/${tickers.length} tickers resolved)` };
}

async function runComps() {
  const target = {
    name: document.getElementById('target_name').value,
    revenue: parseFloat(document.getElementById('target_rev').value),
    ebitda: parseFloat(document.getElementById('target_ebitda').value),
    netIncome: parseFloat(document.getElementById('target_ni').value),
  };

  const btn = document.getElementById('btnRunComps');
  btn.disabled = true;
  const originalLabel = btn.textContent;
  btn.textContent = 'Calculating…';

  const { peers, source } = await getPeerSet();
  const result = computeComps(target, peers);

  const tbody = document.getElementById('compsBody');
  tbody.innerHTML = result.multiples
    .map(
      (m) => `<tr>
      <td>${m.name}</td><td>${m.ticker}</td>
      <td>${fmtLarge(m.ev)}</td><td>${m.evEbitda.toFixed(1)}x</td><td>${m.evRev.toFixed(1)}x</td><td>${m.pe.toFixed(1)}x</td>
    </tr>`
    )
    .join('');

  document.getElementById('impliedEvEbitda').textContent = fmtLarge(result.implied.byEvEbitda);
  document.getElementById('impliedEvRev').textContent = fmtLarge(result.implied.byEvRev);
  document.getElementById('impliedPe').textContent = fmtLarge(result.implied.byPe);
  document.getElementById('medEvEbitda').textContent = result.medians.evEbitda.toFixed(1) + 'x';
  document.getElementById('compsSource').textContent = `Peer set: ${source}`;
  document.getElementById('compsResults').classList.remove('hidden');

  lastMultiples = result.multiples;
  lastImplied = result.implied;
  lastTarget = target;
  document.getElementById('btnExportComps').disabled = false;

  btn.disabled = false;
  btn.textContent = originalLabel;
  showToast('Comps calculated');
}

function exportComps() {
  if (!lastMultiples) {
    showToast('Run comps first');
    return;
  }
  const peerRows = lastMultiples.map((m) => ({
    Name: m.name,
    Ticker: m.ticker,
    EV: m.ev,
    'EV/EBITDA': m.evEbitda.toFixed(2),
    'EV/Revenue': m.evRev.toFixed(2),
    'P/E': m.pe.toFixed(2),
  }));
  const impliedRows = [
    { Metric: 'Target company', Value: lastTarget.name },
    { Metric: 'Implied EV (EV/EBITDA)', Value: lastImplied.byEvEbitda.toFixed(0) },
    { Metric: 'Implied EV (EV/Revenue)', Value: lastImplied.byEvRev.toFixed(0) },
    { Metric: 'Implied market cap (P/E)', Value: lastImplied.byPe.toFixed(0) },
    { Metric: 'Exported', Value: new Date().toISOString() },
  ];
  exportGenericExcel(
    [
      { name: 'Peer Multiples', rows: peerRows },
      { name: 'Implied Valuation', rows: impliedRows },
    ],
    `BeyondPrice_Comps_${(lastTarget.name || 'target').replace(/[^a-z0-9]+/gi, '_')}.xlsx`
  );
  showToast('Exported comps.xlsx');
}

initLayout('comps');
document.getElementById('btnRunComps')?.addEventListener('click', runComps);
document.getElementById('btnExportComps')?.addEventListener('click', exportComps);
