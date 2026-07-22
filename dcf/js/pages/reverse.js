import { initLayout } from '../layout.js';
import { showToast, syncLabel } from '../utils.js';
import { projectValue, bisectSolve } from '../dcf-engine.js';
import { renderLineChart } from '../chart.js';
import { initCompanySearch, populateCurrencySelect, applyCompanyToForm } from '../company-search.js';
import { importFromGoogleSheet, applyImportedInputs } from '../sheets-import.js';
import { getSettings } from '../config.js';

function readReverseInputs() {
  return {
    revenue0: parseFloat(document.getElementById('rev_revenue0').value),
    netDebt: parseFloat(document.getElementById('rev_netdebt').value),
    shares: parseFloat(document.getElementById('rev_shares').value),
    currentPrice: parseFloat(document.getElementById('rev_price').value),
    years: parseInt(document.getElementById('rev_years').value, 10),
    growthY1: parseFloat(document.getElementById('rev_g1').value) / 100,
    terminalGrowth: parseFloat(document.getElementById('rev_tg').value) / 100,
    fcfToday: parseFloat(document.getElementById('rev_fm0').value) / 100,
    fcfTarget: parseFloat(document.getElementById('rev_fmT').value) / 100,
    wacc: parseFloat(document.getElementById('rev_wacc').value) / 100,
  };
}

function syncFromValuatorStorage() {
  try {
    const raw = localStorage.getItem('bp_last_valuation_inputs');
    if (!raw) {
      showToast('Run the Valuator first, or enter numbers manually');
      return;
    }
    const inp = JSON.parse(raw);
    document.getElementById('rev_revenue0').value = inp.revenue0;
    document.getElementById('rev_netdebt').value = inp.netDebt;
    document.getElementById('rev_shares').value = inp.shares;
    document.getElementById('rev_price').value = inp.currentPrice;
    document.getElementById('rev_years').value = inp.years;
    document.getElementById('rev_g1').value = (inp.growthY1 * 100).toFixed(1);
    document.getElementById('rev_tg').value = (inp.terminalGrowth * 100).toFixed(1);
    document.getElementById('rev_fm0').value = (inp.fcfToday * 100).toFixed(1);
    document.getElementById('rev_fmT').value = (inp.fcfTarget * 100).toFixed(1);
    document.getElementById('rev_wacc').value = (inp.wacc * 100).toFixed(1);
    ['years', 'g1', 'tg', 'fm0', 'fmT', 'wacc'].forEach((k) => syncLabel('rev_' + k, 'rlab_' + k, k === 'years' ? '' : '%'));
    showToast('Synced from last Valuator run');
  } catch {
    showToast('Could not sync — enter numbers manually');
  }
}

function runReverse() {
  const inp = readReverseInputs();
  const solveFor = document.getElementById('rev_solveFor').value;
  const base = { ...inp, netDebt: inp.netDebt };

  let solved, label, gauge, gaugeClass, explain;

  if (solveFor === 'growthY1') {
    solved = bisectSolve((g) => projectValue({ ...base, growthY1: g }), -0.9, 3.0, inp.currentPrice, true);
    label = 'Implied revenue growth, year 1';
    const pct = solved * 100;
    if (pct < 0) { gauge = 'Pricing in decline'; gaugeClass = 'veryaggressive'; }
    else if (pct < 5) { gauge = 'Conservative'; gaugeClass = 'conservative'; }
    else if (pct < 15) { gauge = 'Reasonable'; gaugeClass = 'reasonable'; }
    else if (pct < 25) { gauge = 'Aggressive'; gaugeClass = 'aggressive'; }
    else { gauge = 'Very aggressive'; gaugeClass = 'veryaggressive'; }
    explain = `At today's price, year-one growth needs to be ${pct.toFixed(1)}%, fading toward ${(inp.terminalGrowth * 100).toFixed(1)}% terminal growth.`;
  } else if (solveFor === 'terminalGrowth') {
    solved = bisectSolve((tg) => projectValue({ ...base, terminalGrowth: tg }), -0.05, inp.wacc - 0.002, inp.currentPrice, true);
    label = 'Implied terminal growth';
    const pct = solved * 100;
    gauge = pct < 2 ? 'Conservative' : pct < 4 ? 'Reasonable' : pct < 6 ? 'Aggressive' : 'Very aggressive';
    gaugeClass = pct < 2 ? 'conservative' : pct < 4 ? 'reasonable' : pct < 6 ? 'aggressive' : 'veryaggressive';
    explain = `Price implies ${pct.toFixed(1)}% perpetual growth after year ${inp.years}.`;
  } else if (solveFor === 'fcfTarget') {
    solved = bisectSolve((m) => projectValue({ ...base, fcfTarget: m }), -0.6, 0.95, inp.currentPrice, true);
    label = 'Implied FCF margin target';
    const delta = (solved - inp.fcfToday) * 100;
    gauge = Math.abs(delta) < 2 ? 'Modest shift' : Math.abs(delta) < 6 ? 'Meaningful shift' : 'Dramatic shift';
    gaugeClass = Math.abs(delta) < 2 ? 'conservative' : Math.abs(delta) < 6 ? 'reasonable' : 'aggressive';
    explain = `FCF margin must reach ${(solved * 100).toFixed(1)}% (${delta >= 0 ? '+' : ''}${delta.toFixed(1)} pts from today).`;
  } else {
    solved = bisectSolve((w) => projectValue({ ...base, wacc: w }), 0.015, 0.5, inp.currentPrice, false);
    label = 'Implied WACC';
    const pct = solved * 100;
    gauge = pct < 6 ? 'Priced for certainty' : pct < 9 ? 'Reasonable' : pct < 12 ? 'Cautious' : 'High risk priced in';
    gaugeClass = pct < 6 ? 'veryaggressive' : pct < 9 ? 'reasonable' : pct < 12 ? 'conservative' : 'aggressive';
    explain = `A ${pct.toFixed(1)}% discount rate reconciles the model to today's price.`;
  }

  document.getElementById('reverseEmpty').classList.add('hidden');
  document.getElementById('reverseFull').classList.remove('hidden');
  document.getElementById('chartSectionRev').classList.remove('hidden');
  document.getElementById('rev_kLabel').textContent = label;
  document.getElementById('rev_vValue').textContent = (solved * 100).toFixed(1) + '%';
  const gaugeEl = document.getElementById('rev_gauge');
  gaugeEl.textContent = gauge;
  gaugeEl.className = 'gauge-tag ' + gaugeClass.replace(/\s/g, '');
  document.getElementById('rev_explain').textContent = explain;

  // Sweep whichever variable is actually being solved for, not always growth —
  // otherwise picking "WACC" or "FCF margin" showed a chart for the wrong axis.
  const sweepRanges = {
    growthY1: { min: -30, max: 60, step: 3, fmt: (v) => v + '%', apply: (v) => ({ growthY1: v / 100 }) },
    terminalGrowth: {
      min: -2,
      max: Math.max(0.5, inp.wacc * 100 - 0.5),
      step: Math.max(0.2, (inp.wacc * 100 - 1.5) / 20),
      fmt: (v) => v.toFixed(1) + '%',
      apply: (v) => ({ terminalGrowth: v / 100 }),
    },
    fcfTarget: { min: -20, max: 40, step: 2, fmt: (v) => v + '%', apply: (v) => ({ fcfTarget: v / 100 }) },
    wacc: { min: 3, max: 25, step: 1.1, fmt: (v) => v.toFixed(1) + '%', apply: (v) => ({ wacc: v / 100 }) },
  };
  const range = sweepRanges[solveFor];
  const sweepLabels = [];
  const sweepValues = [];
  for (let v = range.min; v <= range.max; v += range.step) {
    sweepLabels.push(range.fmt(v));
    sweepValues.push(projectValue({ ...base, ...range.apply(v) }));
  }
  const chartTitle = {
    growthY1: 'Fair value vs Year-1 growth',
    terminalGrowth: 'Fair value vs terminal growth',
    fcfTarget: 'Fair value vs FCF margin target',
    wacc: 'Fair value vs WACC',
  }[solveFor];

  renderLineChart('reverseChart', sweepLabels, [
    {
      label: chartTitle,
      data: sweepValues,
      borderColor: '#FFC857',
      backgroundColor: 'rgba(255,200,87,0.1)',
      fill: true,
      tension: 0.3,
    },
    {
      label: 'Current price',
      data: sweepLabels.map(() => inp.currentPrice),
      borderColor: '#8FE388',
      borderDash: [6, 4],
      pointRadius: 0,
      fill: false,
    },
  ], 'Fair value / share');
}

async function importSheetRev() {
  const url = document.getElementById('rev_sheetUrl')?.value;
  if (!url) return showToast('Paste a sheet URL');
  try {
    const mapped = await importFromGoogleSheet(url);
    applyImportedInputs(mapped, 'rev');
  } catch (e) {
    showToast(e.message);
  }
}

initLayout('reverse');
populateCurrencySelect('rev_currency', 'USD');

initCompanySearch({
  inputId: 'rev_name',
  listId: 'revCompanyAc',
  onSelect: (c) => applyCompanyToForm(c, 'rev', getSettings()),
});

document.getElementById('btnReverse')?.addEventListener('click', runReverse);
document.getElementById('btnSync')?.addEventListener('click', syncFromValuatorStorage);
document.getElementById('btnImportSheetRev')?.addEventListener('click', importSheetRev);

['years', 'g1', 'tg', 'fm0', 'fmT', 'wacc'].forEach((k) => {
  document.getElementById('rev_' + k)?.addEventListener('input', () => syncLabel('rev_' + k, 'rlab_' + k, k === 'years' ? '' : '%'));
});

