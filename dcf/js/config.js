export const APP_NAME = 'Beyond Price';
export const APP_TAGLINE = 'Assumptions you can stress-test — not price tags you inherit.';

export const CURRENCIES = [
  { code: 'USD', symbol: '$', label: 'US Dollar ($)' },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (₹)' },
  { code: 'EUR', symbol: '€', label: 'Euro (€)' },
  { code: 'GBP', symbol: '£', label: 'British Pound (£)' },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen (¥)' },
  { code: 'CNY', symbol: '¥', label: 'Chinese Yuan (¥)' },
  { code: 'CAD', symbol: 'C$', label: 'Canadian Dollar (C$)' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar (A$)' },
];

export const NAV_ITEMS = [
  { id: 'index', href: 'index.html', label: 'About' },
  { id: 'valuator', href: 'valuator.html', label: 'Valuator' },
  { id: 'reverse', href: 'reverse.html', label: 'Reverse DCF' },
  { id: 'comps', href: 'comps.html', label: 'Comps' },
  { id: 'precedent', href: 'precedent.html', label: 'Precedent Tx' },
  { id: 'lbo', href: 'lbo.html', label: 'LBO' },
  { id: 'earnings', href: 'earnings.html', label: 'Earnings' },
  { id: 'screeners', href: 'screeners.html', label: 'Screeners' },
  { id: 'research', href: 'research.html', label: 'AI Research' },
  { id: 'private', href: 'private.html', label: 'Private Markets' },
  { id: 'settings', href: 'settings.html', label: 'Settings' },
];

export const FREE_DATA_APIS = {
  fmp: 'Financial Modeling Prep — 250 calls/day free (fundamentals, quotes)',
  alphaVantage: 'Alpha Vantage — 25 calls/day free (quotes, fundamentals)',
  finnhub: 'Finnhub — 60 calls/min free tier (quotes, news)',
  secEdgar: 'SEC EDGAR — unlimited free (US filings, XBRL)',
  yahooCsv: 'Yahoo Finance — unofficial; needs a small backend proxy for CORS',
  googleSheets: 'Google Sheets — free if sheet is public or user-authenticated',
};

export function getSettings() {
  try {
    return JSON.parse(localStorage.getItem('bp_settings') || '{}');
  } catch {
    return {};
  }
}

export function saveSettings(partial) {
  const next = { ...getSettings(), ...partial };
  localStorage.setItem('bp_settings', JSON.stringify(next));
  return next;
}
