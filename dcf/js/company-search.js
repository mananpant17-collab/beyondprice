import { debounce, showToast } from './utils.js';
import { getSettings } from './config.js';

let companies = [];

export async function loadCompanies() {
  if (companies.length) return companies;
  const res = await fetch('./data/companies.json');
  companies = await res.json();
  return companies;
}

function scoreMatch(q, c) {
  const query = q.toLowerCase();
  const ticker = c.ticker.toLowerCase();
  const name = c.name.toLowerCase();
  if (ticker.startsWith(query)) return 100;
  if (name.startsWith(query)) return 90;
  if (ticker.includes(query)) return 70;
  if (name.includes(query)) return 60;
  return 0;
}

// Finnhub's symbol lookup is free (60 calls/min) and covers real global tickers —
// this is what makes the search feel like "any public company" instead of the
// ~20 names in data/companies.json. It only fires once a Finnhub key is saved
// in Settings; with no key, search silently stays on the static list.
async function fetchLiveMatches(query, apiKey) {
  try {
    const res = await fetch(`https://finnhub.io/api/v1/search?q=${encodeURIComponent(query)}&token=${apiKey}`);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.result || [])
      .filter((r) => r.symbol && r.description && r.type !== 'Index')
      .slice(0, 6)
      .map((r) => ({
        name: r.description,
        ticker: r.symbol,
        exchange: r.type || 'Live search',
        currency: 'USD', // Finnhub search doesn't return currency — default USD, switch the dropdown if needed
        symbol: '$',
        live: true,
      }));
  } catch {
    return [];
  }
}

export function initCompanySearch({ inputId, listId, onSelect }) {
  const input = document.getElementById(inputId);
  const list = document.getElementById(listId);
  if (!input || !list) return;

  loadCompanies();
  let currentMatches = [];

  const render = debounce(async () => {
    const q = input.value.trim();
    if (q.length < 1) {
      list.classList.add('hidden');
      list.innerHTML = '';
      return;
    }
    const all = await loadCompanies();
    const localMatches = all
      .map((c) => ({ c, s: scoreMatch(q, c) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 6)
      .map((x) => x.c);

    let liveMatches = [];
    const settings = getSettings();
    if (settings.finnhubApiKey) {
      const localTickers = new Set(localMatches.map((c) => c.ticker));
      liveMatches = (await fetchLiveMatches(q, settings.finnhubApiKey)).filter((c) => !localTickers.has(c.ticker));
    }

    currentMatches = [...localMatches, ...liveMatches].slice(0, 8);

    if (!currentMatches.length) {
      list.innerHTML = `<div class="ac-item ac-empty">No match — keep typing, add a Finnhub key in Settings for global search, or use a custom name for a case study</div>`;
      list.classList.remove('hidden');
      return;
    }

    list.innerHTML = currentMatches
      .map(
        (c) => `
      <button type="button" class="ac-item" data-ticker="${c.ticker}">
        <span class="ac-ticker">${c.ticker}</span>
        <span class="ac-name">${c.name}</span>
        <span class="ac-meta">${c.exchange}${c.fictional ? ' · case study' : ''}${c.live ? ' · live search' : ''}</span>
      </button>`
      )
      .join('');
    list.classList.remove('hidden');
  }, 150);

  input.addEventListener('input', render);
  input.addEventListener('focus', render);

  list.addEventListener('click', (e) => {
    const btn = e.target.closest('.ac-item[data-ticker]');
    if (!btn) return;
    const ticker = btn.dataset.ticker;
    const company = currentMatches.find((c) => c.ticker === ticker);
    if (company) {
      input.value = `${company.name} (${company.ticker})`;
      list.classList.add('hidden');
      onSelect?.(company);
    }
  });

  document.addEventListener('click', (e) => {
    if (!input.contains(e.target) && !list.contains(e.target)) {
      list.classList.add('hidden');
    }
  });
}

export function initCurrencySelect(selectId) {
  const sel = document.getElementById(selectId);
  if (!sel) return () => '$';
  return () => sel.options[sel.selectedIndex]?.dataset.symbol || '$';
}

export function populateCurrencySelect(selectId, defaultCode = 'USD') {
  import('./config.js').then(({ CURRENCIES }) => {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    sel.innerHTML = CURRENCIES.map(
      (c) => `<option value="${c.code}" data-symbol="${c.symbol}" ${c.code === defaultCode ? 'selected' : ''}>${c.label}</option>`
    ).join('');
  });
}

// Tries FMP first (fundamentals-oriented free tier), then falls back to
// Finnhub's quote endpoint if only that key is set. Either is optional —
// with no keys, callers just get null and show a "connect a key" toast.
export async function tryFetchQuote(ticker, settings) {
  if (settings?.fmpApiKey) {
    try {
      const url = `https://financialmodelingprep.com/api/v3/quote/${encodeURIComponent(ticker)}?apikey=${settings.fmpApiKey}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data?.[0]?.price) return { price: data[0].price, source: 'fmp' };
      }
    } catch {
      /* fall through to finnhub */
    }
  }
  if (settings?.finnhubApiKey) {
    try {
      const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(ticker)}&token=${settings.finnhubApiKey}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data?.c) return { price: data.c, source: 'finnhub' };
      }
    } catch {
      /* no quote available */
    }
  }
  return null;
}

export async function applyCompanyToForm(company, prefix = 'in', settings = {}) {
  document.getElementById(`${prefix}_name`) &&
    (document.getElementById(`${prefix}_name`).value = `${company.name} (${company.ticker})`);
  const curSel = document.getElementById(`${prefix}_currency`);
  if (curSel) curSel.value = company.currency;

  if (company.fictional) {
    showToast('Loaded case-study company — enter your own assumptions');
    return;
  }

  const quote = await tryFetchQuote(company.ticker, settings);
  if (quote?.price) {
    const priceEl = document.getElementById(`${prefix}_price`);
    if (priceEl) priceEl.value = quote.price.toFixed(2);
    showToast(`Live price for ${company.ticker} via ${quote.source}: ${quote.price}`);
  } else if (company.live) {
    showToast(`Selected ${company.ticker} from live search. Add an FMP or Finnhub key in Settings for the price too.`);
  } else {
    showToast(`Selected ${company.ticker}. Add an API key in Settings for live quotes.`);
  }
}
