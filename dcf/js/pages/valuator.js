import { initLayout } from '../layout.js';
import { fmtMoney, fmtPct, percentile, showToast, syncLabel } from '../utils.js';
import { runMonteCarlo } from '../dcf-engine.js';
import { renderDistributionChart } from '../chart.js';
import { generateAIRead, renderAIRead } from '../ai-read.js';
import { exportDCFExcel } from '../export.js';
import { initCompanySearch, populateCurrencySelect, applyCompanyToForm } from '../company-search.js';
import { importFromGoogleSheet, applyImportedInputs } from '../sheets-import.js';
import { getSettings } from '../config.js';

let lastSim = null;

function getCurrency() {
  const sel = document.getElementById('in_currency');
  return sel?.options[sel.selectedIndex]?.dataset.symbol || '$';
}

function readInputs() {
  return {
    name: document.getElementById('in_name')?.value || 'Untitled',
    currency: getCurrency(),
    revenue0: parseFloat(document.getElementById('in_revenue0').value),
    netDebt: parseFloat(document.getElementById('in_netdebt').value),
    shares: parseFloat(document.getElementById('in_shares').value),
    currentPrice: parseFloat(document.getElementById('in_price').value),
    years: parseInt(document.getElementById('in_years').value, 10),
    growthY1: parseFloat(document.getElementById('in_g1').value) / 100,
    terminalGrowth: parseFloat(document.getElementById('in_tg').value) / 100,
    fcfToday: parseFloat(document.getElementById('in_fm0').value) / 100,
    fcfTarget: parseFloat(document.getElementById('in_fmT').value) / 100,
    wacc: parseFloat(document.getElementById('in_wacc').value) / 100,
    volGrowth: parseFloat(document.getElementById('in_vg').value) / 100,
    volMargin: parseFloat(document.getElementById('in_vm').value) / 100,
    volWacc: parseFloat(document.getElementById('in_vw').value) / 100,
    volTerm: parseFloat(document.getElementById('in_vt').value) / 100,
  };
}

function loadExample() {
  document.getElementById('in_name').value = 'Acme Industries (ACME)';
  document.getElementById('in_currency').value = 'USD';
  document.getElementById('in_revenue0').value = 5000;
  document.getElementById('in_netdebt').value = 800;
  document.getElementById('in_shares').value = 250;
  document.getElementById('in_price').value = 48;
  ['years', 'g1', 'tg', 'fm0', 'fmT', 'wacc', 'vg', 'vm', 'vw', 'vt'].forEach((k) => {
    const defaults = { years: 5, g1: 12, tg: 3, fm0: 8, fmT: 14, wacc: 9, vg: 25, vm: 20, vw: 10, vt: 15 };
    document.getElementById('in_' + k).value = defaults[k];
  });
  ['years', 'g1', 'tg', 'fm0', 'fmT', 'wacc', 'vg', 'vm', 'vw', 'vt'].forEach((k) => {
    const labMap = { years: 'lab_years', g1: 'lab_g1', tg: 'lab_tg', fm0: 'lab_fm0', fmT: 'lab_fmT', wacc: 'lab_wacc', vg: 'lab_vg', vm: 'lab_vm', vw: 'lab_vw', vt: 'lab_vt' };
    syncLabel('in_' + k, labMap[k], k === 'years' ? '' : '%');
  });
  showToast('Loaded Acme Industries example');
}

function runValuation() {
  const inp = readInputs();
  if (!inp.revenue0 || !inp.shares) {
    showToast('Revenue and shares are required');
    return;
  }
  if (inp.terminalGrowth >= inp.wacc) {
    showToast('Terminal growth must be below WACC');
    return;
  }

  const base = {
    revenue0: inp.revenue0,
    growthY1: inp.growthY1,
    terminalGrowth: inp.terminalGrowth,
    fcfToday: inp.fcfToday,
    fcfTarget: inp.fcfTarget,
    wacc: inp.wacc,
    years: inp.years,
    netDebt: inp.netDebt,
    shares: inp.shares,
  };
  const vol = { growth: inp.volGrowth, term: inp.volTerm, wacc: inp.volWacc, margin: inp.volMargin };
  const { results, details } = runMonteCarlo(base, vol, 10000);
  const sorted = [...results].sort((a, b) => a - b);
  lastSim = { inputs: inp, sorted, details, currency: inp.currency, name: inp.name };
  try {
    localStorage.setItem('bp_last_valuation_inputs', JSON.stringify(inp));
  } catch { /* ignore */ }

  const bear = percentile(sorted, 0.1);
  const median = percentile(sorted, 0.5);
  const bull = percentile(sorted, 0.9);
  const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
  const std = Math.sqrt(sorted.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / sorted.length);
  const probUpside = sorted.filter((v) => v > inp.currentPrice).length / sorted.length;

  document.getElementById('resultsEmpty')?.classList.add('hidden');
  document.getElementById('resultsMetrics')?.classList.remove('hidden');
  document.getElementById('chartSection')?.classList.remove('hidden');

  let verdict, vClass;
  const band = 0.05;
  if (inp.currentPrice < bear) {
    verdict = 'DEEPLY UNDERVALUED';
    vClass = 'undervalued';
  } else if (inp.currentPrice < median * (1 - band)) {
    verdict = 'UNDERVALUED';
    vClass = 'undervalued';
  } else if (inp.currentPrice <= median * (1 + band)) {
    verdict = 'FAIRLY VALUED';
    vClass = 'fair';
  } else if (inp.currentPrice <= bull) {
    verdict = 'OVERVALUED';
    vClass = 'overvalued';
  } else {
    verdict = 'DEEPLY OVERVALUED';
    vClass = 'overvalued';
  }

  const stamp = document.getElementById('verdictStamp');
  stamp.textContent = verdict;
  stamp.className = 'stamp-badge ' + vClass;
  document.getElementById('verdictMeta').innerHTML = `<b>${inp.name}</b> — ${fmtMoney(inp.currentPrice, inp.currency)} vs median fair value <b>${fmtMoney(median, inp.currency)}</b>`;

  document.getElementById('valBear').textContent = fmtMoney(bear, inp.currency);
  document.getElementById('valBase').textContent = fmtMoney(median, inp.currency);
  document.getElementById('valBull').textContent = fmtMoney(bull, inp.currency);
  document.getElementById('pctBear').textContent = fmtPct(bear / inp.currentPrice - 1) + ' vs price';
  document.getElementById('pctBase').textContent = fmtPct(median / inp.currentPrice - 1) + ' vs price';
  document.getElementById('pctBull').textContent = fmtPct(bull / inp.currentPrice - 1) + ' vs price';
  document.getElementById('statMean').textContent = fmtMoney(mean, inp.currency);
  document.getElementById('statStd').textContent = fmtMoney(std, inp.currency);
  document.getElementById('statUpside').textContent = (probUpside * 100).toFixed(0) + '%';
  document.getElementById('statPrice').textContent = fmtMoney(inp.currentPrice, inp.currency);

  const meta = renderDistributionChart('dcfChart', sorted, inp.currentPrice, inp.currency);
  if (meta) {
    document.getElementById('chartRange').textContent = `${inp.currency}${meta.p1.toFixed(0)} — ${inp.currency}${meta.p99.toFixed(0)} (P1–P99)`;
  }

  document.getElementById('btnAI').disabled = false;
  document.getElementById('btnExport').disabled = false;
  document.getElementById('aiBody').innerHTML = '<p style="font-size:13.5px;">Run completed — click "Get AI read" for analysis (free local engine, or add API keys in Settings).</p>';
  showToast('10,000 simulations complete');
}

async function runAIRead() {
  if (!lastSim) return;
  const btn = document.getElementById('btnAI');
  btn.disabled = true;
  const aiBody = document.getElementById('aiBody');
  aiBody.innerHTML = '<div class="ai-loading"><span class="spinner"></span> Reading the model…</div>';
  try {
    const parsed = await generateAIRead(lastSim.inputs, lastSim.sorted);
    renderAIRead(aiBody, parsed);
  } catch (e) {
    aiBody.innerHTML = `<p style="color:var(--bear);font-size:13.5px;">Could not generate read: ${e.message}</p>`;
  } finally {
    btn.disabled = false;
  }
}

function exportExcel() {
  if (!lastSim) return;
  const fn = exportDCFExcel(lastSim);
  if (fn) showToast('Exported ' + fn);
}

async function importSheet() {
  const url = document.getElementById('sheetUrl')?.value;
  if (!url) {
    showToast('Paste a Google Sheets link first');
    return;
  }
  try {
    const mapped = await importFromGoogleSheet(url);
    applyImportedInputs(mapped, 'in');
    ['years', 'g1', 'tg', 'fm0', 'fmT', 'wacc'].forEach((k) => {
      syncLabel('in_' + k, 'lab_' + k, k === 'years' ? '' : '%');
    });
  } catch (e) {
    showToast(e.message);
  }
}

initLayout('valuator');
populateCurrencySelect('in_currency');

initCompanySearch({
  inputId: 'in_name',
  listId: 'companyAc',
  onSelect: (c) => applyCompanyToForm(c, 'in', getSettings()),
});

document.getElementById('btnRun')?.addEventListener('click', runValuation);
document.getElementById('btnExample')?.addEventListener('click', loadExample);
document.getElementById('btnAI')?.addEventListener('click', runAIRead);
document.getElementById('btnExport')?.addEventListener('click', exportExcel);
document.getElementById('btnImportSheet')?.addEventListener('click', importSheet);

['years', 'g1', 'tg', 'fm0', 'fmT', 'wacc', 'vg', 'vm', 'vw', 'vt'].forEach((k) => {
  document.getElementById('in_' + k)?.addEventListener('input', () => {
    syncLabel('in_' + k, 'lab_' + k, k === 'years' ? '' : '%');
  });
});

export { lastSim, readInputs, runValuation };
