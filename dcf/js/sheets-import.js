import { showToast } from './utils.js';

function extractSheetId(urlOrId) {
  const m = String(urlOrId).match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return m ? m[1] : urlOrId.trim();
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  return lines.map((line) => {
    const cells = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (ch === ',' && !inQuotes) {
        cells.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    cells.push(cur.trim());
    return cells;
  });
}

function mapRowToInputs(rowObj) {
  const get = (...keys) => {
    for (const k of keys) {
      const found = Object.entries(rowObj).find(([h]) => h.toLowerCase().includes(k));
      if (found && found[1] !== '') return parseFloat(String(found[1]).replace(/[%,$₹€£]/g, ''));
    }
    return null;
  };
  return {
    revenue0: get('revenue'),
    netDebt: get('net debt', 'debt'),
    shares: get('shares'),
    currentPrice: get('price', 'share price'),
    years: get('years', 'projection'),
    growthY1: get('growth', 'y1'),
    terminalGrowth: get('terminal'),
    fcfToday: get('fcf margin today', 'margin today', 'fcf today'),
    fcfTarget: get('fcf margin target', 'margin target', 'fcf target'),
    wacc: get('wacc', 'discount'),
  };
}

export async function importFromGoogleSheet(urlOrId, gid = '0') {
  const id = extractSheetId(urlOrId);
  if (!id) throw new Error('Invalid Google Sheets URL or ID');

  const csvUrl = `https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`;
  const res = await fetch(csvUrl);
  if (!res.ok) throw new Error('Could not fetch sheet — make it "Anyone with the link can view"');

  const text = await res.text();
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error('Sheet needs a header row and at least one data row');

  const headers = rows[0].map((h) => h.toLowerCase());
  const dataRow = rows[1];
  const rowObj = {};
  headers.forEach((h, i) => {
    rowObj[h] = dataRow[i] ?? '';
  });

  return mapRowToInputs(rowObj);
}

export function applyImportedInputs(mapped, prefix = 'in') {
  const pctFields = ['growthY1', 'terminalGrowth', 'fcfToday', 'fcfTarget', 'wacc'];
  const fieldMap = {
    revenue0: 'revenue0',
    netDebt: 'netdebt',
    shares: 'shares',
    currentPrice: 'price',
    years: 'years',
    growthY1: 'g1',
    terminalGrowth: 'tg',
    fcfToday: 'fm0',
    fcfTarget: 'fmT',
    wacc: 'wacc',
  };

  Object.entries(fieldMap).forEach(([key, idSuffix]) => {
    const val = mapped[key];
    if (val == null || Number.isNaN(val)) return;
    const el = document.getElementById(`${prefix}_${idSuffix}`);
    if (!el) return;
    el.value = pctFields.includes(key) && val <= 1 ? (val * 100).toFixed(1) : val;
  });

  showToast('Imported assumptions from Google Sheet');
}

export function getSheetTemplateMarkdown() {
  return `Column headers (row 1): revenue, net debt, shares, price, years, growth y1, terminal growth, fcf margin today, fcf margin target, wacc`;
}
