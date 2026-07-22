export function projectValue(p) {
  let revenue = p.revenue0;
  let pv = 0;
  let lastFCF = 0;
  for (let y = 1; y <= p.years; y++) {
    const t = p.years > 1 ? (y - 1) / (p.years - 1) : 1;
    const growth = p.growthY1 + (p.terminalGrowth - p.growthY1) * t;
    revenue = revenue * (1 + growth);
    const margin = p.fcfToday + (p.fcfTarget - p.fcfToday) * (y / p.years);
    const fcf = revenue * margin;
    pv += fcf / Math.pow(1 + p.wacc, y);
    lastFCF = fcf;
  }
  let wacc = p.wacc;
  let tg = p.terminalGrowth;
  if (tg >= wacc - 0.001) tg = wacc - 0.001;
  const tv = (lastFCF * (1 + tg)) / (wacc - tg);
  const pvTV = tv / Math.pow(1 + wacc, p.years);
  const ev = pv + pvTV;
  const equity = ev - p.netDebt;
  return equity / p.shares;
}

export function sampleNormal(mean, sd) {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function runMonteCarlo(base, vol, n = 10000) {
  const results = [];
  const details = [];
  for (let i = 0; i < n; i++) {
    let g = sampleNormal(base.growthY1, Math.abs(base.growthY1 || 0.01) * vol.growth);
    let tg = sampleNormal(base.terminalGrowth, Math.abs(base.terminalGrowth || 0.01) * vol.term);
    let wacc = Math.max(0.02, sampleNormal(base.wacc, base.wacc * vol.wacc));
    if (tg >= wacc - 0.005) tg = wacc - 0.005;
    let fcfTarget = sampleNormal(base.fcfTarget, Math.abs(base.fcfTarget || 0.01) * vol.margin);
    const val = projectValue({ ...base, growthY1: g, terminalGrowth: tg, wacc, fcfTarget });
    results.push(val);
    details.push({
      iteration: i + 1,
      growthY1: g,
      terminalGrowth: tg,
      wacc,
      fcfMarginTarget: fcfTarget,
      valuePerShare: val,
    });
  }
  return { results, details };
}

export function bisectSolve(fn, lo, hi, target, increasing, iters = 80) {
  for (let i = 0; i < iters; i++) {
    const mid = (lo + hi) / 2;
    const val = fn(mid);
    if (increasing) {
      if (val < target) lo = mid;
      else hi = mid;
    } else {
      if (val > target) lo = mid;
      else hi = mid;
    }
  }
  return (lo + hi) / 2;
}

export function histogramBins(sorted, bins = 36) {
  const p1 = sorted[Math.floor(sorted.length * 0.01)] ?? sorted[0];
  const p99 = sorted[Math.floor(sorted.length * 0.99)] ?? sorted[sorted.length - 1];
  const range = Math.max(p99 - p1, 0.01);
  const counts = new Array(bins).fill(0);
  const labels = [];
  for (let i = 0; i < bins; i++) {
    labels.push(p1 + ((i + 0.5) / bins) * range);
  }
  sorted.forEach((v) => {
    if (v < p1 || v > p99) return;
    let idx = Math.floor(((v - p1) / range) * bins);
    if (idx >= bins) idx = bins - 1;
    if (idx < 0) idx = 0;
    counts[idx]++;
  });
  return { counts, labels, p1, p99, range };
}

export function computeLBO(params) {
  const {
    ebitda0,
    growth,
    years,
    exitMultiple,
    entryMultiple,
    debtPct,
    interestRate,
    fcfConversion = 0.55,
    mgmtFee = 0.02,
  } = params;
  const entryEV = ebitda0 * entryMultiple;
  const equityIn = entryEV * (1 - debtPct);
  const debt0 = entryEV * debtPct;
  let debt = debt0;
  let ebitda = ebitda0;
  const schedule = [];
  for (let y = 1; y <= years; y++) {
    ebitda = ebitda * (1 + growth);
    const fcf = ebitda * fcfConversion;
    const interest = debt * interestRate;
    const paydown = Math.max(0, fcf - interest - ebitda * mgmtFee);
    debt = Math.max(0, debt - paydown);
    schedule.push({ year: y, ebitda, fcf, debt, paydown });
  }
  const exitEV = ebitda * exitMultiple;
  const exitEquity = exitEV - debt;
  const moic = exitEquity / equityIn;
  const irr = Math.pow(moic, 1 / years) - 1;
  return { entryEV, equityIn, debt0, exitEV, exitEquity, moic, irr, schedule };
}

export function computeComps(target, peers) {
  const multiples = peers.map((p) => ({
    ...p,
    evEbitda: p.ev / p.ebitda,
    evRev: p.ev / p.revenue,
    pe: p.marketCap / p.netIncome,
  }));
  const med = (arr) => {
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
  };
  const medEvEbitda = med(multiples.map((m) => m.evEbitda));
  const medEvRev = med(multiples.map((m) => m.evRev));
  const medPe = med(multiples.map((m) => m.pe));
  return {
    multiples,
    implied: {
      byEvEbitda: target.ebitda * medEvEbitda,
      byEvRev: target.revenue * medEvRev,
      byPe: target.netIncome * medPe,
    },
    medians: { evEbitda: medEvEbitda, evRev: medEvRev, pe: medPe },
  };
}
