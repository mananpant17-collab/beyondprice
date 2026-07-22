import { APP_NAME, NAV_ITEMS } from './config.js';

export function initLayout(activeId) {
  const header = document.getElementById('site-header');
  const footer = document.getElementById('site-footer');
  if (header) {
    header.innerHTML = `
      <div class="topbar-inner">
        <a class="brand" href="index.html">
          <span class="brand-mark"></span>
          <span class="brand-name">${APP_NAME}</span>
        </a>
        <nav class="tabs" id="mainNav">
          ${NAV_ITEMS.map(
            (n) =>
              `<a href="${n.href}" class="tab-link ${n.id === activeId ? 'active' : ''}">${n.label}</a>`
          ).join('')}
        </nav>
      </div>`;
  }
  if (footer) {
    footer.innerHTML = `
      <div class="wrap">
        <p><b>${APP_NAME} is an educational modeling tool.</b> Nothing here is investment advice. DCF outputs depend entirely on your assumptions — verify against primary sources (10-Ks, filings, guidance) before any decision. Private company figures are illustrative unless wired to a live data provider. Past performance and simulated outcomes do not guarantee future results.</p>
      </div>`;
  }
  document.title = `${APP_NAME} — ${NAV_ITEMS.find((n) => n.id === activeId)?.label || 'Valuation'}`;
}

export function pageHero(eyebrow, title, subtitle) {
  return `
    <div class="wrap page-hero">
      <div class="eyebrow">${eyebrow}</div>
      <h1 class="page-title">${title}</h1>
      ${subtitle ? `<p class="page-sub">${subtitle}</p>` : ''}
    </div>`;
}
