import { initLayout } from '../layout.js';
import { fmtPct, showToast } from '../utils.js';
import { computeLBO } from '../dcf-engine.js';
import { renderLineChart } from '../chart.js';

function runLBO() {
  const params = {
    ebitda0: parseFloat(document.getElementById('lbo_ebitda').value),
    growth: parseFloat(document.getElementById('lbo_growth').value) / 100,
    years: parseInt(document.getElementById('lbo_years').value, 10),
    entryMultiple: parseFloat(document.getElementById('lbo_entry').value),
    exitMultiple: parseFloat(document.getElementById('lbo_exit').value),
    debtPct: parseFloat(document.getElementById('lbo_debt').value) / 100,
    interestRate: parseFloat(document.getElementById('lbo_rate').value) / 100,
  };
  const r = computeLBO(params);
  document.getElementById('lbo_moic').textContent = r.moic.toFixed(2) + 'x';
  document.getElementById('lbo_irr').textContent = fmtPct(r.irr);
  document.getElementById('lbo_equity').textContent = '$' + r.equityIn.toFixed(0) + 'M';
  document.getElementById('lbo_exitEq').textContent = '$' + r.exitEquity.toFixed(0) + 'M';
  document.getElementById('lboBody').innerHTML = r.schedule
    .map((s) => `<tr><td>Y${s.year}</td><td>$${s.ebitda.toFixed(0)}M</td><td>$${s.fcf.toFixed(0)}M</td><td>$${s.debt.toFixed(0)}M</td></tr>`)
    .join('');
  document.getElementById('lboResults').classList.remove('hidden');
  document.getElementById('lboChartWrap').classList.remove('hidden');
  renderLineChart(
    'lboChart',
    r.schedule.map((s) => 'Y' + s.year),
    [
      { label: 'Debt outstanding', data: r.schedule.map((s) => s.debt), borderColor: '#FF6E5E', tension: 0.3 },
      { label: 'EBITDA', data: r.schedule.map((s) => s.ebitda), borderColor: '#8FE388', tension: 0.3 },
    ],
    'USD millions'
  );
  showToast('LBO model complete');
}

initLayout('lbo');
document.getElementById('btnLbo')?.addEventListener('click', runLBO);
