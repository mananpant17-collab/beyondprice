import { initLayout } from '../layout.js';
import { generateAIRead, renderAIRead } from '../ai-read.js';
import { showToast, loadJSON } from '../utils.js';
import { runMonteCarlo } from '../dcf-engine.js';

async function runResearch() {
  const topic = document.getElementById('researchTopic').value.trim();
  const body = document.getElementById('researchBody');
  body.innerHTML = '<div class="ai-loading"><span class="spinner"></span> Researching…</div>';

  const saved = loadJSON('bp_last_valuation_inputs');
  if (saved && saved.revenue0) {
    const base = {
      revenue0: saved.revenue0,
      growthY1: saved.growthY1,
      terminalGrowth: saved.terminalGrowth,
      fcfToday: saved.fcfToday,
      fcfTarget: saved.fcfTarget,
      wacc: saved.wacc,
      years: saved.years,
      netDebt: saved.netDebt,
      shares: saved.shares,
    };
    const vol = { growth: saved.volGrowth || 0.25, term: saved.volTerm || 0.15, wacc: saved.volWacc || 0.1, margin: saved.volMargin || 0.2 };
    const { results } = runMonteCarlo(base, vol, 2000);
    const sorted = [...results].sort((a, b) => a - b);
    const inputs = { ...saved, name: topic || saved.name || 'Research target' };
    const parsed = await generateAIRead(inputs, sorted);
    parsed.summary = `[${topic || 'General'}] ${parsed.summary}`;
    renderAIRead(body, parsed);
    return;
  }

  body.innerHTML = `<div class="panel"><p>Run the <a href="valuator.html" style="color:var(--base-accent);">Valuator</a> first to anchor AI research to a model, or enter a topic below for template guidance.</p>
    <p style="margin-top:12px;font-size:14px;"><b>${topic || 'Your company'}</b>: Check latest 10-K/annual report, compare implied growth from Reverse DCF, run comps in the same sector, and cross-check private-market funding rounds if pre-IPO. Wire free APIs in Settings (FMP, Finnhub) for live quotes.</p></div>`;
  showToast('Tip: run Valuator first for model-linked AI research');
}

initLayout('research');
document.getElementById('btnResearch')?.addEventListener('click', runResearch);
