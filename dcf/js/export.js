import { percentile } from './utils.js';

export function exportDCFExcel(lastSim) {
  if (!lastSim || typeof XLSX === 'undefined') return false;
  const { inputs, sorted, details, currency, name } = lastSim;
  const bear = percentile(sorted, 0.1);
  const median = percentile(sorted, 0.5);
  const bull = percentile(sorted, 0.9);
  const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
  const variance = sorted.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / sorted.length;
  const std = Math.sqrt(variance);
  const probUpside = sorted.filter((v) => v > inputs.currentPrice).length / sorted.length;

  const wb = XLSX.utils.book_new();

  const assumptionsSheet = XLSX.utils.json_to_sheet([
    { Assumption: 'Company', Value: name },
    { Assumption: 'Currency', Value: currency },
    { Assumption: 'Revenue (TTM, M)', Value: inputs.revenue0 },
    { Assumption: 'Net debt (M)', Value: inputs.netDebt },
    { Assumption: 'Shares outstanding (M)', Value: inputs.shares },
    { Assumption: 'Current share price', Value: inputs.currentPrice },
    { Assumption: 'Projection years', Value: inputs.years },
    { Assumption: 'Revenue growth Y1 (%)', Value: (inputs.growthY1 * 100).toFixed(2) },
    { Assumption: 'Terminal growth (%)', Value: (inputs.terminalGrowth * 100).toFixed(2) },
    { Assumption: 'FCF margin today (%)', Value: (inputs.fcfToday * 100).toFixed(2) },
    { Assumption: 'FCF margin target (%)', Value: (inputs.fcfTarget * 100).toFixed(2) },
    { Assumption: 'WACC (%)', Value: (inputs.wacc * 100).toFixed(2) },
    { Assumption: 'Growth volatility (%)', Value: (inputs.volGrowth * 100).toFixed(1) },
    { Assumption: 'Margin volatility (%)', Value: (inputs.volMargin * 100).toFixed(1) },
    { Assumption: 'WACC volatility (%)', Value: (inputs.volWacc * 100).toFixed(1) },
    { Assumption: 'Terminal growth volatility (%)', Value: (inputs.volTerm * 100).toFixed(1) },
    { Assumption: 'Exported', Value: new Date().toISOString() },
    { Assumption: 'Format', Value: 'Office Open XML (.xlsx)' },
  ]);
  XLSX.utils.book_append_sheet(wb, assumptionsSheet, 'Assumptions');

  const summarySheet = XLSX.utils.json_to_sheet([
    { Metric: 'Bear (P10)', Value: bear.toFixed(2) },
    { Metric: 'Base (P50 / median)', Value: median.toFixed(2) },
    { Metric: 'Bull (P90)', Value: bull.toFixed(2) },
    { Metric: 'Mean', Value: mean.toFixed(2) },
    { Metric: 'Std deviation', Value: std.toFixed(2) },
    { Metric: 'Probability of upside vs current price', Value: (probUpside * 100).toFixed(1) + '%' },
    { Metric: 'Current price', Value: inputs.currentPrice },
    { Metric: 'Simulations run', Value: sorted.length },
  ]);
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Simulation Summary');

  const detailRows = details.map((d) => ({
    Iteration: d.iteration,
    'Growth Y1 (%)': (d.growthY1 * 100).toFixed(2),
    'Terminal Growth (%)': (d.terminalGrowth * 100).toFixed(2),
    'WACC (%)': (d.wacc * 100).toFixed(2),
    'FCF Margin Target (%)': (d.fcfMarginTarget * 100).toFixed(2),
    'Value per Share': d.valuePerShare.toFixed(2),
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailRows), 'All 10000 Runs');

  const filename = `BeyondPrice_DCF_${(name || 'model').replace(/[^a-z0-9]+/gi, '_')}.xlsx`;
  XLSX.writeFile(wb, filename, { bookType: 'xlsx', type: 'binary' });
  return filename;
}

export function exportGenericExcel(sheets, filename) {
  if (typeof XLSX === 'undefined') return false;
  const wb = XLSX.utils.book_new();
  sheets.forEach(({ name, rows }) => {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name.slice(0, 31));
  });
  XLSX.writeFile(wb, filename, { bookType: 'xlsx', type: 'binary' });
  return filename;
}
