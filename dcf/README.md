# Beyond Price

Multi-page valuation workspace — Monte Carlo DCF, reverse DCF, comps, precedent transactions, LBO, earnings, screeners, AI research, and private markets watchlist.

**Brand:** Beyond Price (internal codename: StonksAI-style tooling without the meme ticker)

## Quick start

```bash
cd dcf
npm run dev
# open http://localhost:3000
```

No build step. Static HTML + ES modules + Chart.js + SheetJS (xlsx).

## Import into Codex

1. Zip or clone this folder into your Codex workspace.
2. Run `npm run dev` or any static file server (`python -m http.server 3000`).
3. Continue from `README.md` sections below — each page is a separate HTML file with a matching module in `js/pages/`.

## Project layout

```
index.html          About / landing
valuator.html       Monte Carlo DCF (metrics top, chart bottom)
reverse.html        Reverse DCF + sensitivity chart
comps.html          Trading comps
precedent.html      Precedent M&A transactions
lbo.html            LBO model
earnings.html       Earnings beat/miss table
screeners.html      Factor screener (demo universe)
research.html       AI research briefs
private.html        Private markets watchlist
settings.html       API keys + Google Sheets
css/main.css        Shared styles
js/dcf-engine.js    Shared valuation math
js/chart.js         Chart.js wrappers
js/ai-read.js       Local + Gemini/Groq AI read
js/sheets-import.js Public Google Sheets CSV import
data/               JSON datasets
```

## Free market data APIs

| Provider | Free tier | Good for |
|----------|-----------|----------|
| [Financial Modeling Prep](https://financialmodelingprep.com) | ~250 calls/day | Quotes, fundamentals, comps |
| [Finnhub](https://finnhub.io) | 60 calls/min | Quotes, news, earnings |
| [Alpha Vantage](https://www.alphavantage.co) | 25 calls/day | Quotes, FX |
| [SEC EDGAR](https://www.sec.gov/edgar) | Unlimited | US filings + Form D private-raise leads (see `scripts/refresh-private-data.mjs`) |
| Google Sheets CSV export | Free (public sheets) | Custom / fictional case studies |

**Indian brokers (Zerodha, Groww, INDmoney):** useful for news and sentiment, not structured valuation APIs. Use NSE/BSE filings + FMP/Finnhub for numbers.

Add keys in **Settings** — stored in `localStorage` only. Production apps should proxy API calls through your backend.

**Comps page:** add peer tickers on the Comps page itself and it'll fetch live EV/EBITDA/EV-Revenue/P-E from FMP (quote + income statement + balance sheet, 3 calls/peer) once an FMP key is set. No tickers or no key → falls back to the built-in demo peer set automatically.

## Excel export

Uses SheetJS (`xlsx` 0.18.5) with `bookType: 'xlsx'` — modern Office Open XML (`.xlsx`), compatible with Excel 365, Google Sheets, and LibreOffice.

## Google Sheets import

1. Create a sheet with headers: `revenue`, `net debt`, `shares`, `price`, `years`, `growth y1`, `terminal growth`, `fcf margin today`, `fcf margin target`, `wacc`
2. Share → **Anyone with the link → Viewer**
3. Paste URL in Valuator or Reverse DCF → Import

Works for fictional case-study companies — no ticker required.

## AI read (free)

1. **Always free:** local rules engine in `js/ai-read.js` (no API key, no network call, works offline)
2. **Optional free tiers:** Gemini API (`aistudio.google.com`) or Groq (`console.groq.com`) — add keys in Settings
3. Never calls Anthropic from the browser (avoids exposed keys)

**Known limitation:** both Gemini and Groq calls happen directly from the browser with the key in Settings/localStorage. Google's `generativelanguage.googleapis.com` REST endpoint generally accepts direct browser `fetch()` calls (this is a common pattern in client-only demos), but neither vendor documents/guarantees CORS support for this use case, and it can change without notice. `js/ai-read.js` already wraps both calls in try/catch and falls back to the free local engine on any failure — so the AI read feature never breaks, it just silently downgrades to local analysis if a provider blocks the browser call. For a guaranteed-reliable version, add one small serverless function (Vercel/Netlify function, ~15 lines) that proxies the Gemini/Groq/Anthropic call server-side and hides the key entirely — see "Running as a live production app" below.

## Running as a live production app

1. **Host:** Vercel, Netlify, or Cloudflare Pages (static)
2. **Backend (recommended):** small Node/Python proxy for FMP/Finnhub + SEC fetches (hide API keys, handle CORS)
3. **Auth:** Clerk/Auth0 if you add saved models per user
4. **Database:** Postgres for saved valuations, screener results, user watchlists
5. **Private markets:** PitchBook / Crunchbase API (paid) — free sources are press + Form D only
6. **Sheets (private):** Google OAuth + Sheets API instead of public CSV export

## Keeping private-markets data current

`data/private-companies.json` is hand-curated (23 companies across 22 sectors as of this pass) — real, sourced valuations, not invented ones. To find new candidates for it without paying for PitchBook/CB Insights:

```bash
SEC_USER_AGENT="Beyond Price you@example.com" node scripts/refresh-private-data.mjs --days 14
```

This pulls recent SEC Form D filings (companies that just raised private money in the US) from EDGAR's full text search — free, unauthenticated, no key needed beyond a real contact string SEC requires in the User-Agent header. It writes `data/form-d-leads.json`, a list of *leads* (company name, filing date, EDGAR link) — not finished entries. A Form D tells you a company raised money, not its valuation or backers in clean form, so review each lead and turn the promising ones into a proper `private-companies.json` entry by hand, or paste the filing details into your AI provider (Settings) and ask it to draft the entry for you to fact-check before adding it.

Run `node scripts/refresh-private-data.test.mjs` first to confirm your Node version works — it mocks the network call, so it runs anywhere. The live fetch itself needs real internet access (SEC EDGAR isn't reachable from network-locked sandboxes) and hasn't been exercised against the live endpoint in this session — see the reliability note at the top of the script if it errors.

## Legacy

`sooth.html` is the original single-file prototype. Use the multi-page app above.

## Changelog

**Pass 3 (Claude, via filesystem):**
- Comps page now fetches live peer financials (EV/EBITDA, EV/Revenue, P/E) from FMP when you enter peer tickers and set an FMP key — previously always used 4 hardcoded demo peers regardless of settings. Falls back to demo peers cleanly if no tickers/key or the fetch fails. Export button now exports whatever was actually calculated (live or demo), not always the demo set.
- Added `scripts/refresh-private-data.mjs` — a free SEC Form D lead-generator for the private markets page, plus a mocked-network test suite for it.
- Added 3 more private-markets entries (Epic Games — gaming, Kalshi — prediction markets, Devoted Health — healthcare), each sourced this pass, bringing sector coverage to 22.

**Pass 2 (Claude, via filesystem):**
- Fixed the Monte Carlo distribution chart: the current-price marker line was dead code (referenced an unregistered Chart.js annotation plugin). Replaced with a small custom Chart.js plugin (`js/chart.js`) that draws a real dashed price line + label on the histogram — no extra dependency.
- Fixed Reverse DCF's sensitivity chart: it always swept year-1 growth regardless of which variable you picked in "Solve for." It now sweeps whichever variable you're actually solving for (growth / terminal growth / FCF margin / WACC), and overlays a current-price reference line so you can see the solved intersection visually, not just as a number.
- Wired up the `finnhubApiKey` field in Settings, which was collected but never used anywhere. It now powers (1) live ticker autocomplete via Finnhub's free symbol search — merged with the static `companies.json` list, so typing 1-2 characters searches real global tickers once a key is added, not just the ~20 seeded names — and (2) a fallback live quote if FMP isn't configured.
- Verified the core DCF/Monte Carlo/reverse-DCF math and all four reverse-solve branches in Node before shipping (see conversation for the test script) — deterministic and reverse solves round-trip correctly.

## Disclaimer

Educational modeling tool only. Not investment advice.
