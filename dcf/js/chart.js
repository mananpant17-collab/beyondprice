import { percentile } from './utils.js';
import { histogramBins } from './dcf-engine.js';

let chartInstance = null;

export function renderDistributionChart(canvasId, sorted, currentPrice, currency = '$') {
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === 'undefined') return null;

  const bear = percentile(sorted, 0.1);
  const bull = percentile(sorted, 0.9);
  const { counts, labels, p1, p99, range } = histogramBins(sorted, 40);

  const colors = labels.map((v) => {
    if (v < bear) return 'rgba(255,110,94,0.75)';
    if (v > bull) return 'rgba(143,227,136,0.75)';
    return 'rgba(255,200,87,0.75)';
  });

  // Snap the current price onto the nearest bin so we can draw a marker line
  // for it directly on the canvas (category x-axis has no continuous scale).
  let priceBinIndex = null;
  if (currentPrice >= p1 && currentPrice <= p99 && range > 0) {
    let idx = Math.floor(((currentPrice - p1) / range) * labels.length);
    if (idx >= labels.length) idx = labels.length - 1;
    if (idx < 0) idx = 0;
    priceBinIndex = idx;
  }

  const priceMarkerPlugin = {
    id: 'priceMarker',
    afterDatasetsDraw(chart) {
      if (priceBinIndex == null) return;
      const { ctx, chartArea, scales } = chart;
      const xPos = scales.x.getPixelForValue(priceBinIndex);
      ctx.save();
      ctx.strokeStyle = '#F3EFE2';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(xPos, chartArea.top);
      ctx.lineTo(xPos, chartArea.bottom);
      ctx.stroke();
      ctx.setLineDash([]);

      const label = `price ${currency}${currentPrice.toFixed(0)}`;
      ctx.font = "600 10px 'IBM Plex Mono', monospace";
      const textWidth = ctx.measureText(label).width;
      let labelX = xPos - textWidth / 2;
      labelX = Math.max(chartArea.left + 2, Math.min(chartArea.right - textWidth - 6, labelX));
      ctx.fillStyle = '#F3EFE2';
      ctx.fillRect(labelX - 4, chartArea.top - 2, textWidth + 8, 16);
      ctx.fillStyle = '#0F1512';
      ctx.fillText(label, labelX, chartArea.top + 10);
      ctx.restore();
    },
  };

  if (chartInstance) chartInstance.destroy();

  chartInstance = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: labels.map((v) => currency + v.toFixed(0)),
      datasets: [
        {
          label: 'Simulated fair values',
          data: counts,
          backgroundColor: colors,
          borderRadius: 3,
          borderSkipped: false,
        },
      ],
    },
    plugins: [priceMarkerPlugin],
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items) => `Fair value ~ ${items[0]?.label}`,
            label: (ctx) => `${ctx.parsed.y} of 10,000 simulations in this bucket`,
          },
        },
      },
      scales: {
        x: {
          ticks: { maxTicksLimit: 8, color: '#93A093', font: { family: 'IBM Plex Mono', size: 10 } },
          grid: { display: false },
        },
        y: {
          title: { display: true, text: 'Frequency', color: '#93A093' },
          ticks: { color: '#93A093' },
          grid: { color: 'rgba(243,239,227,0.06)' },
        },
      },
      onClick: (_e, elements) => {
        if (!elements.length) return;
        const idx = elements[0].index;
        const val = labels[idx];
        canvas.dispatchEvent(new CustomEvent('chart-bin-click', { detail: { value: val, count: counts[idx] } }));
      },
    },
  });

  return { chart: chartInstance, bear, bull, p1, p99 };
}

export function renderLineChart(canvasId, labels, datasets, yLabel = '') {
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === 'undefined') return null;
  if (chartInstance) chartInstance.destroy();

  chartInstance = new Chart(canvas, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'nearest', axis: 'x', intersect: false },
      plugins: { legend: { labels: { color: '#EDE9DC' } } },
      scales: {
        x: { ticks: { color: '#93A093' }, grid: { color: 'rgba(243,239,227,0.06)' } },
        y: {
          title: { display: !!yLabel, text: yLabel, color: '#93A093' },
          ticks: { color: '#93A093' },
          grid: { color: 'rgba(243,239,227,0.06)' },
        },
      },
    },
  });
  return chartInstance;
}

export function destroyChart() {
  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }
}
