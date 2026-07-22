import { initLayout } from '../layout.js';
import { fmtLarge, fmtPct, showToast } from '../utils.js';

const DEALS = [
  { target: 'CloudCo', acquirer: 'MegaSoft', date: '2025-11', ev: 8200, revenue: 900, evRev: 9.1, premium: 0.32, sector: 'SaaS' },
  { target: 'PayRail', acquirer: 'FinHub', date: '2025-08', ev: 4100, revenue: 620, evRev: 6.6, premium: 0.28, sector: 'Fintech' },
  { target: 'HealthAPI', acquirer: 'MedCore', date: '2025-05', ev: 2400, revenue: 310, evRev: 7.7, premium: 0.35, sector: 'Healthtech' },
  { target: 'LogiBot', acquirer: 'AutoChain', date: '2024-12', ev: 1500, revenue: 180, evRev: 8.3, premium: 0.41, sector: 'Mobility' },
];

function runPrecedent() {
  const rev = parseFloat(document.getElementById('pt_rev').value);
  const sector = document.getElementById('pt_sector').value;
  const filtered = sector === 'all' ? DEALS : DEALS.filter((d) => d.sector === sector);
  const medEvRev = filtered.reduce((a, d) => a + d.evRev, 0) / filtered.length;
  document.getElementById('pt_implied').textContent = fmtLarge(rev * medEvRev);
  document.getElementById('pt_median').textContent = medEvRev.toFixed(1) + 'x EV/Revenue';
  document.getElementById('ptBody').innerHTML = filtered
    .map(
      (d) => `<tr><td>${d.target}</td><td>${d.acquirer}</td><td>${d.date}</td><td>${fmtLarge(d.ev)}</td><td>${d.evRev.toFixed(1)}x</td><td>${fmtPct(d.premium)}</td></tr>`
    )
    .join('');
  document.getElementById('ptResults').classList.remove('hidden');
  showToast('Precedent analysis ready');
}

initLayout('precedent');
document.getElementById('btnPt')?.addEventListener('click', runPrecedent);
