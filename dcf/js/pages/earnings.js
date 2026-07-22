import { initLayout } from '../layout.js';
import { showToast } from '../utils.js';

const EARNINGS = [
  { ticker: 'AAPL', quarter: 'Q2 FY26', epsEst: 1.42, epsAct: 1.51, revEst: 94.2, revAct: 95.8, guide: 'inline' },
  { ticker: 'MSFT', quarter: 'Q3 FY26', epsEst: 2.85, epsAct: 2.91, revEst: 62.1, revAct: 63.4, guide: 'raise' },
  { ticker: 'TCS', quarter: 'Q1 FY26', epsEst: 32.5, epsAct: 31.8, revEst: 620, revAct: 612, guide: 'cut margin outlook' },
  { ticker: 'RELIANCE', quarter: 'Q4 FY26', epsEst: 14.2, epsAct: 14.6, revEst: 2480, revAct: 2510, guide: 'inline' },
];

function renderEarnings() {
  const q = (document.getElementById('earnSearch').value || '').toLowerCase();
  const filtered = EARNINGS.filter((e) => !q || e.ticker.toLowerCase().includes(q));
  document.getElementById('earnBody').innerHTML = filtered
    .map((e) => {
      const beat = e.epsAct >= e.epsEst;
      return `<tr>
        <td>${e.ticker}</td><td>${e.quarter}</td>
        <td>${e.epsEst}</td><td style="color:${beat ? 'var(--bull)' : 'var(--bear)'}">${e.epsAct}</td>
        <td>${e.revEst}B</td><td>${e.revAct}B</td><td>${e.guide}</td>
      </tr>`;
    })
    .join('');
}

initLayout('earnings');
document.getElementById('earnSearch')?.addEventListener('input', renderEarnings);
renderEarnings();
