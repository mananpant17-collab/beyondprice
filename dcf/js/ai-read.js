import { getSettings } from './config.js';
import { escapeHtml, percentile } from './utils.js';

function localAIRead(inputs, sorted) {
  const bear = percentile(sorted, 0.1);
  const median = percentile(sorted, 0.5);
  const bull = percentile(sorted, 0.9);
  const upside = sorted.filter((v) => v > inputs.currentPrice).length / sorted.length;
  const spread = (bull - bear) / median;

  let verdict = 'Fairly valued';
  if (inputs.currentPrice < bear) verdict = 'Deeply undervalued (model)';
  else if (inputs.currentPrice < median * 0.95) verdict = 'Undervalued (model)';
  else if (inputs.currentPrice > bull) verdict = 'Deeply overvalued (model)';
  else if (inputs.currentPrice > median * 1.05) verdict = 'Overvalued (model)';

  const pros = [];
  const cons = [];

  if (upside > 0.6) pros.push(`${(upside * 100).toFixed(0)}% of simulations land above today's price — upside skew in the model.`);
  else cons.push(`Only ${(upside * 100).toFixed(0)}% of runs beat the current price — market may already be ahead of your base case.`);

  if (inputs.growthY1 > 0.2) cons.push(`Year-1 growth at ${(inputs.growthY1 * 100).toFixed(0)}% is aggressive; small misses compress fair value fast.`);
  else if (inputs.growthY1 > 0.08) pros.push('Growth assumptions sit in a plausible band for a mature compounder.');

  if (inputs.terminalGrowth > 0.035) cons.push('Terminal growth above ~3.5% assumes the company outruns GDP forever.');
  if (spread > 0.8) cons.push('Wide bear/bull spread — a few inputs dominate; stress-test WACC and margins.');
  else pros.push('Tight simulation band — assumptions are relatively stable across runs.');

  if (inputs.fcfTarget - inputs.fcfToday > 0.08) cons.push('Large margin expansion is baked in; execution risk is doing heavy lifting.');
  if (inputs.wacc < 0.07) cons.push('Low discount rate makes future cash flows look safer than they may be.');

  while (pros.length < 3) pros.push('Transparent assumptions you can edit and re-run in seconds.');
  while (cons.length < 3) cons.push('Model-only view — no moat, management, or macro overlay included.');

  return {
    verdict,
    one_liner: `The model says ${verdict.toLowerCase()} with a ${(spread * 100).toFixed(0)}% simulation spread — assumptions, not prophecy.`,
    summary: `${inputs.name} at ${inputs.currency}${inputs.currentPrice} vs a median fair value of ${inputs.currency}${median.toFixed(2)} (P10 ${inputs.currency}${bear.toFixed(2)} · P90 ${inputs.currency}${bull.toFixed(2)}). This is a Monte Carlo DCF read, not a buy/sell call.`,
    pros: pros.slice(0, 3),
    cons: cons.slice(0, 3),
    closing: 'Free local analysis — add a Gemini or Groq key in Settings for richer AI prose. Not financial advice.',
    source: 'local',
  };
}

async function callGemini(prompt, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 900 },
    }),
  });
  if (!res.ok) throw new Error('Gemini API error');
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return text.replace(/^```json/i, '').replace(/^```/, '').replace(/```$/, '').trim();
}

async function callGroq(prompt, apiKey) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      max_tokens: 900,
    }),
  });
  if (!res.ok) throw new Error('Groq API error');
  const data = await res.json();
  return (data.choices?.[0]?.message?.content || '').replace(/^```json/i, '').replace(/^```/, '').replace(/```$/, '').trim();
}

function buildPrompt(inputs, sorted) {
  const bear = percentile(sorted, 0.1);
  const median = percentile(sorted, 0.5);
  const bull = percentile(sorted, 0.9);
  return `Analyze this DCF model. NOT investment advice. Witty but substantive tone. JSON only:
{"verdict":"...","one_liner":"...","summary":"...","pros":["","",""],"cons":["","",""],"closing":"..."}

Company: ${inputs.name}
Price: ${inputs.currency}${inputs.currentPrice}
Revenue ${inputs.currency}${inputs.revenue0}M, Y1 growth ${(inputs.growthY1 * 100).toFixed(1)}%, terminal ${(inputs.terminalGrowth * 100).toFixed(1)}%, FCF margin ${(inputs.fcfToday * 100).toFixed(1)}%→${(inputs.fcfTarget * 100).toFixed(1)}%, WACC ${(inputs.wacc * 100).toFixed(1)}%, ${inputs.years}y, debt ${inputs.currency}${inputs.netDebt}M, shares ${inputs.shares}M.
Monte Carlo P10/P50/P90: ${inputs.currency}${bear.toFixed(2)} / ${inputs.currency}${median.toFixed(2)} / ${inputs.currency}${bull.toFixed(2)}.`;
}

export async function generateAIRead(inputs, sorted) {
  const settings = getSettings();
  const prompt = buildPrompt(inputs, sorted);

  if (settings.geminiApiKey) {
    try {
      const raw = await callGemini(prompt, settings.geminiApiKey);
      return { ...JSON.parse(raw), source: 'gemini' };
    } catch {
      /* fall through */
    }
  }
  if (settings.groqApiKey) {
    try {
      const raw = await callGroq(prompt, settings.groqApiKey);
      return { ...JSON.parse(raw), source: 'groq' };
    } catch {
      /* fall through */
    }
  }

  return localAIRead(inputs, sorted);
}

export function renderAIRead(container, parsed) {
  container.innerHTML = `
    <div class="ai-oneliner">"${escapeHtml(parsed.one_liner || '')}"</div>
    <div class="ai-summary">${escapeHtml(parsed.summary || '')}</div>
    <div class="procon">
      <div class="procon pros"><h4>Working in its favor</h4><ul>${(parsed.pros || []).map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul></div>
      <div class="procon cons"><h4>Cracks in the model</h4><ul>${(parsed.cons || []).map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul></div>
    </div>
    <div class="ai-note">${escapeHtml(parsed.closing || '')} <span class="ai-source">· ${parsed.source === 'local' ? 'Free local engine' : parsed.source}</span></div>`;
}
