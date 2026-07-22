// scripts/refresh-private-data.test.mjs
// Dependency-free sanity check for refresh-private-data.mjs. Mocks fetch —
// never touches the network, so this is safe to run anywhere with Node 18+.
//
// Run: node scripts/refresh-private-data.test.mjs

import { parseHit, fetchFormDFilings } from './refresh-private-data.mjs';

// --- parseHit: normal shape ---
const mockHit = {
  _id: '0001234567-26-000123:xslFormDX01/primary_doc.xml',
  _source: {
    display_names: ['ACME ROBOTICS, INC. (CIK 0001234567)'],
    file_date: '2026-07-10',
    ciks: ['0001234567'],
  },
};
const parsed = parseHit(mockHit);
if (parsed.name !== 'ACME ROBOTICS, INC.') throw new Error('name parsing failed: ' + parsed.name);
if (parsed.filedDate !== '2026-07-10') throw new Error('date parsing failed');
if (parsed.cik !== '0001234567') throw new Error('cik parsing failed');
if (!parsed.filingUrl.includes('0001234567')) throw new Error('filingUrl parsing failed');

// --- parseHit: malformed/empty hit should degrade gracefully, not throw ---
const emptyParsed = parseHit({});
if (emptyParsed.name !== 'Unknown company') throw new Error('empty-hit fallback failed');
if (emptyParsed.filingUrl !== null) throw new Error('empty-hit filingUrl should be null');

// --- fetchFormDFilings: should throw a clear error with no SEC_USER_AGENT set ---
delete process.env.SEC_USER_AGENT;
let threw = false;
try {
  await fetchFormDFilings(14, async () => ({ ok: true, json: async () => ({}) }));
} catch (e) {
  threw = true;
  if (!e.message.includes('SEC_USER_AGENT')) throw new Error('wrong error message on missing UA: ' + e.message);
}
if (!threw) throw new Error('fetchFormDFilings should have thrown with no SEC_USER_AGENT set');

// --- fetchFormDFilings: with the env var set, should call fetch with the right URL/headers ---
process.env.SEC_USER_AGENT = 'Beyond Price test test@example.com';
let capturedUrl = null;
let capturedHeaders = null;
const fakeFetch = async (url, opts) => {
  capturedUrl = url.toString();
  capturedHeaders = opts.headers;
  return { ok: true, json: async () => ({ hits: { hits: [mockHit] } }) };
};
const result = await fetchFormDFilings(14, fakeFetch);
if (!capturedUrl.includes('forms=D')) throw new Error('URL missing forms=D param: ' + capturedUrl);
if (!capturedUrl.includes('efts.sec.gov')) throw new Error('URL not pointed at efts.sec.gov: ' + capturedUrl);
if (!capturedHeaders['User-Agent']) throw new Error('User-Agent header missing');
if (result.hits.hits.length !== 1) throw new Error('fetchFormDFilings did not return the mocked payload correctly');

// --- fetchFormDFilings: a non-ok response should throw with a helpful message ---
let threwOnError = false;
try {
  await fetchFormDFilings(14, async () => ({ ok: false, status: 429, statusText: 'Too Many Requests' }));
} catch (e) {
  threwOnError = true;
  if (!e.message.includes('429')) throw new Error('429 error message did not include the status: ' + e.message);
}
if (!threwOnError) throw new Error('fetchFormDFilings should have thrown on a non-ok response');

console.log('ALL refresh-private-data CHECKS PASSED');
