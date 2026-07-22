export function fmtMoney(v, currency = '$') {
  if (v == null || Number.isNaN(v)) return '—';
  const sign = v < 0 ? '-' : '';
  return sign + currency + Math.abs(v).toFixed(2);
}

export function fmtPct(v, digits = 1) {
  if (v == null || Number.isNaN(v)) return '—';
  const sign = v > 0 ? '+' : '';
  return sign + (v * 100).toFixed(digits) + '%';
}

export function fmtLarge(n, currency = '$') {
  if (n == null || Number.isNaN(n)) return '—';
  const abs = Math.abs(n);
  if (abs >= 1e12) return currency + (n / 1e12).toFixed(2) + 'T';
  if (abs >= 1e9) return currency + (n / 1e9).toFixed(2) + 'B';
  if (abs >= 1e6) return currency + (n / 1e6).toFixed(2) + 'M';
  return fmtMoney(n, currency);
}

export function syncLabel(inputId, labelId, suffix = '') {
  const el = document.getElementById(inputId);
  const lab = document.getElementById(labelId);
  if (el && lab) lab.textContent = el.value + suffix;
}

export function showToast(msg, ms = 2400) {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.className = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), ms);
}

export function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = String(str ?? '');
  return d.innerHTML;
}

export function readNumber(id, fallback = 0) {
  const v = parseFloat(document.getElementById(id)?.value);
  return Number.isFinite(v) ? v : fallback;
}

export function setVal(id, value) {
  const el = document.getElementById(id);
  if (el) el.value = value;
}

export function percentile(sortedArr, p) {
  const idx = Math.min(sortedArr.length - 1, Math.floor(p * sortedArr.length));
  return sortedArr[idx];
}

export function debounce(fn, wait = 200) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

export function storeJSON(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

export function loadJSON(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
