#!/usr/bin/env node
// scripts/refresh-private-data.mjs
//
// Pulls recent SEC Form D filings (private companies raising money under
// Regulation D — a real, free, unauthenticated federal data source) from
// SEC EDGAR's full text search and writes them out as "leads" to review —
// NOT directly into data/private-companies.json.
//
// Why leads, not finished entries: a Form D tells you a company raised
// money and roughly how much, but not its valuation, sector label, or a
// clean backer list — that still needs a human (or an LLM pass) to turn
// into a proper entry. This script automates the free, always-current
// discovery step; data/private-companies.json stays curated and trusted.
//
// Requirements:
//   - Node 18+ (uses native fetch — check with `node --version`)
//   - Run from a machine with normal internet access. SEC EDGAR is not
//     reachable from network-locked sandboxes — run this locally or in CI.
//   - A real, working User-Agent per SEC's fair-access policy:
//     https://www.sec.gov/os/webmaster-faq#developers
//     SEC blocks generic/missing User-Agents. Set yours via an env var:
//       SEC_USER_AGENT="Beyond Price you@example.com" node scripts/refresh-private-data.mjs
//
// Usage:
//   SEC_USER_AGENT="Beyond Price you@example.com" node scripts/refresh-private-data.mjs [--days 14]
//
// Test: node scripts/refresh-private-data.test.mjs  (no network, mocked fetch)
//
// RELIABILITY NOTE: this hits SEC's EDGAR full text search endpoint
// (efts.sec.gov) — the same one that powers https://www.sec.gov/edgar/search/.
// It's real, public, and free, but SEC doesn't publish it as a stable
// contract, so the field names in parseHit() below reflect the response
// shape as of 2026. This script has NOT been run against the live endpoint
// in this session (no network path to sec.gov from the build sandbox) — the
// request/parsing logic was tested against a mocked response instead (see
// the .test.mjs file). If it errors or returns nothing useful against the
// real API, open https://www.sec.gov/edgar/search/#/forms=D in a browser,
// check the Network tab for the actual request/response shape, and adjust
// parseHit() accordingly.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function getUserAgent() {
  const ua = process.env.SEC_USER_AGENT;
  if (!ua) {
    throw new Error(
      'Missing SEC_USER_AGENT. SEC requires a real contact string, e.g.:\n' +
        '  SEC_USER_AGENT="Beyond Price you@example.com" node scripts/refresh-private-data.mjs'
    );
  }
  return ua;
}

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

// lookbackDays and fetchImpl are parameters (not read from module-level
// state) so this function has no import-time side effects and is easy to
// unit test with a mocked fetch — see refresh-private-data.test.mjs.
export async function fetchFormDFilings(lookbackDays = 14, fetchImpl = fetch) {
  const userAgent = getUserAgent();
  const end = new Date();
  const start = new Date(end.getTime() - lookbackDays * 24 * 60 * 60 * 1000);
  const url = new URL('https://efts.sec.gov/LATEST/search-index');
  url.searchParams.set('forms', 'D');
  url.searchParams.set('dateRange', 'custom');
  url.searchParams.set('startdt', isoDate(start));
  url.searchParams.set('enddt', isoDate(end));

  const res = await fetchImpl(url, { headers: { 'User-Agent': userAgent, Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(
      `SEC EDGAR request failed: ${res.status} ${res.statusText}. Check SEC_USER_AGENT and try again in a minute (SEC rate-limits aggressively).`
    );
  }
  return res.json();
}

export function parseHit(hit) {
  // Full text search hits look roughly like:
  // { _source: { display_names: ["COMPANY NAME (CIK 0001234567)"], file_date: "2026-07-10", ciks: ["0001234567"] },
  //   _id: "0001234567-26-000123:xslFormDX01/primary_doc.xml" }
  const source = hit._source || {};
  const displayName = (source.display_names || [])[0] || 'Unknown company';
  const name = displayName.replace(/\s*\(CIK.*\)$/, '').trim();
  const accession = (hit._id || '').split(':')[0];
  const cik = (source.ciks || [])[0] || null;
  const filingUrl = cik ? `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${cik}&type=D` : null;
  return { name, filedDate: source.file_date || null, cik, accession: accession || null, filingUrl };
}

async function main() {
  const daysArgIndex = process.argv.indexOf('--days');
  const lookbackDays = daysArgIndex > -1 ? parseInt(process.argv[daysArgIndex + 1], 10) : 14;

  console.log(`Fetching Form D filings from the last ${lookbackDays} day(s)...`);
  const data = await fetchFormDFilings(lookbackDays);
  const hits = data?.hits?.hits || [];
  if (!hits.length) {
    console.log('No hits returned. Either genuinely no filings matched, or the response shape changed — see the RELIABILITY NOTE at the top of this file.');
  }
  const leads = hits.map(parseHit);

  const outPath = path.join(__dirname, '..', 'data', 'form-d-leads.json');
  await fs.writeFile(outPath, JSON.stringify(leads, null, 2));
  console.log(`Wrote ${leads.length} lead(s) to ${outPath}`);
  console.log('These are raw leads (company name + filing date + link), not finished entries.');
  console.log('Review each one, look up its actual round size and investors, and add a proper');
  console.log('object to data/private-companies.json by hand — or paste the filing details into');
  console.log('your AI read provider (Settings) and ask it to draft the entry for you to fact-check.');
}

// Only run main() when this file is executed directly (not when imported by the test).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
