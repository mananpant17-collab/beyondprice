import { initLayout } from '../layout.js';

let companies = [];
let pmStatusFilter = 'all';
let pmSectorFilter = 'all';

async function loadData() {
  const res = await fetch('./data/private-companies.json');
  companies = await res.json();
}

function buildPmChips() {
  const sectors = ['all', ...new Set(companies.map((c) => c.sector))];
  document.getElementById('pmSectorChips').innerHTML = sectors
    .map((s) => `<button type="button" class="chip ${s === pmSectorFilter ? 'active' : ''}" data-sector="${s}">${s === 'all' ? 'All sectors' : s}</button>`)
    .join('');
  const statuses = [
    ['all', 'All statuses'],
    ['private', 'Private'],
    ['rumored', 'IPO rumored'],
    ['filed', 'Filed'],
    ['public', 'Recently public'],
  ];
  document.getElementById('pmStatusChips').innerHTML = statuses
    .map(([v, l]) => `<button type="button" class="chip ${v === pmStatusFilter ? 'active' : ''}" data-status="${v}">${l}</button>`)
    .join('');
}

function renderPrivate() {
  const q = (document.getElementById('pmSearch').value || '').toLowerCase();
  const filtered = companies.filter((c) => {
    if (pmSectorFilter !== 'all' && c.sector !== pmSectorFilter) return false;
    if (pmStatusFilter !== 'all' && c.status !== pmStatusFilter) return false;
    if (q && !c.name.toLowerCase().includes(q) && !c.sector.toLowerCase().includes(q)) return false;
    return true;
  });
  const grid = document.getElementById('pmGrid');
  if (!filtered.length) {
    grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><div class="ic">🔍</div><h3>No matches</h3></div>';
    return;
  }
  grid.innerHTML = filtered
    .map(
      (c) => `
    <div class="pm-card">
      <div class="pm-top">
        <div><div class="pm-name">${c.name}</div><div class="pm-sector">${c.sector}</div></div>
        <span class="status-badge ${c.status}">${c.status === 'public' ? 'Recently public' : c.status === 'rumored' ? 'IPO rumored' : c.status === 'filed' ? 'Filed' : 'Private'}</span>
      </div>
      <div class="pm-val">${c.valuation}</div>
      <div class="pm-row"><span>Latest round</span><b>${c.round}</b></div>
      <div class="pm-row"><span>Backers</span><b style="text-align:right;">${c.backers}</b></div>
      <p class="pm-blurb">${c.blurb}</p>
    </div>`
    )
    .join('');
}

initLayout('private');

loadData().then(() => {
  buildPmChips();
  renderPrivate();
});

document.getElementById('pmSearch')?.addEventListener('input', renderPrivate);
document.getElementById('pmSectorChips')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-sector]');
  if (!b) return;
  pmSectorFilter = b.dataset.sector;
  buildPmChips();
  renderPrivate();
});
document.getElementById('pmStatusChips')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-status]');
  if (!b) return;
  pmStatusFilter = b.dataset.status;
  buildPmChips();
  renderPrivate();
});
