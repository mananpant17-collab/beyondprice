import { initLayout } from '../layout.js';
import { showToast } from '../utils.js';

const UNIVERSE = [
  { ticker: 'NVDA', pe: 42, fcfYield: 0.018, revGrowth: 0.55, sector: 'Tech', mcap: 2800 },
  { ticker: 'AAPL', pe: 28, fcfYield: 0.034, revGrowth: 0.06, sector: 'Tech', mcap: 3200 },
  { ticker: 'TCS', pe: 24, fcfYield: 0.041, revGrowth: 0.08, sector: 'IT Services', mcap: 160 },
  { ticker: 'HDFCBANK', pe: 18, fcfYield: 0.028, revGrowth: 0.12, sector: 'Financials', mcap: 120 },
  { ticker: 'META', pe: 22, fcfYield: 0.038, revGrowth: 0.18, sector: 'Tech', mcap: 1400 },
  { ticker: 'NESTLEIND', pe: 65, fcfYield: 0.022, revGrowth: 0.09, sector: 'Consumer', mcap: 28 },
];

function runScreener() {
  const maxPe = parseFloat(document.getElementById('scr_pe').value);
  const minFcf = parseFloat(document.getElementById('scr_fcf').value) / 100;
  const minGrowth = parseFloat(document.getElementById('scr_growth').value) / 100;
  const sector = document.getElementById('scr_sector').value;

  const hits = UNIVERSE.filter((s) => {
    if (s.pe > maxPe) return false;
    if (s.fcfYield < minFcf) return false;
    if (s.revGrowth < minGrowth) return false;
    if (sector !== 'all' && s.sector !== sector) return false;
    return true;
  });

  document.getElementById('scrBody').innerHTML = hits.length
    ? hits
        .map(
          (s) => `<tr><td>${s.ticker}</td><td>${s.sector}</td><td>${s.pe}x</td><td>${(s.fcfYield * 100).toFixed(1)}%</td><td>${(s.revGrowth * 100).toFixed(0)}%</td><td>$${s.mcap}B</td></tr>`
        )
        .join('')
    : '<tr><td colspan="6">No matches — loosen filters</td></tr>';
  showToast(`${hits.length} names pass your screen`);
}

initLayout('screeners');
document.getElementById('btnScreen')?.addEventListener('click', runScreener);
