#!/usr/bin/env node
/*
 * Build #52 — the address-pin acceptance suite.
 *
 * Runs the REAL geocode chain extracted from app/(tabs)/map.tsx
 * (parseUsAddress, matchLevel, every tier, geocodeAddress) against
 * the 7 addresses in
 *   ~/workspace/goals/geopro-trucker-app/hidden_files/address-pin-test-suite.md
 * and checks each pin against the suite's independently verified
 * coordinates.
 *
 * PASS per case = pin within ~0.1 mi of expected AND the result
 * carries the full resolved address (or, for facility queries, a
 * verified facility name plus its resolved address) for the
 * destination card.
 *
 * Keys: GOOGLE_GEOCODING_API_KEY / HERE_API_KEY from the
 * environment (the same values EAS bakes into the app) — the
 * Google tier is inert without its key, exactly as in the app.
 * The suite runs twice: routing engine 'google' (the shipping
 * default, HERE tier off) and engine 'here' (HERE tier live).
 */
const fs = require('fs');
const SRC_PATH = '/home/hatch/workspace/trucker-app/geopro/app/(tabs)/map.tsx';
const src = fs.readFileSync(SRC_PATH, 'utf8');

// Extraction via the TypeScript AST (the repo's own typescript):
// the geocode functions carry inline object return types whose
// braces defeat text brace-matching, so pull each declaration's
// real source range from the parse tree instead.
const tsLib = require('/home/hatch/workspace/trucker-app/geopro/node_modules/typescript');
const sf = tsLib.createSourceFile(
  SRC_PATH,
  src,
  tsLib.ScriptTarget.ES2020,
  true,
);
const FN_NAMES = new Set([
  'distMi',
  'fetchJsonTimeout',
  'parseUsAddress',
  'matchLevel',
  'titleCaseAddrPart',
  'formatResolvedAddress',
  'geocodeViaNominatim',
  'geocodeViaCensus',
  'geocodeViaEsri',
  'geocodeViaGoogle',
  'geocodeViaHere',
  'geocodeViaNominatimLocality',
  'geocodeViaEsriPlace',
  'geocodeViaPhoton',
  'geocodeViaNominatimStreet',
  'geocodeViaNominatimCity',
  'geocodeFacilityForAddress',
  'pickConsensusHit',
  'geocodeAddressChain',
  'geocodeAddress',
]);
const CONST_NAMES = new Set([
  'GEOCODE_UA',
  'GOOGLE_GEOCODE_KEY',
  'ESRI_ADDR_TYPES',
  'FACILITY_AGREEMENT_MI',
  'CONSENSUS_AGREE_MI',
]);
const found = new Map();
function walk(node) {
  if (tsLib.isFunctionDeclaration(node) && node.name && FN_NAMES.has(node.name.text)) {
    if (!found.has(node.name.text)) {
      found.set(node.name.text, node.getText(sf));
    }
  }
  if (tsLib.isVariableStatement(node)) {
    for (const decl of node.declarationList.declarations) {
      const n = decl.name.getText(sf);
      if (n === 'STATE_NAME_BY_CODE' && !found.has(n)) {
        found.set(n, node.getText(sf));
      } else if (CONST_NAMES.has(n) && !found.has(n)) {
        found.set(n, node.getText(sf));
      }
    }
  }
  node.forEachChild(walk);
}
walk(sf);
const ORDER = [
  'STATE_NAME_BY_CODE',
  'GEOCODE_UA',
  'GOOGLE_GEOCODE_KEY',
  'ESRI_ADDR_TYPES',
  'FACILITY_AGREEMENT_MI',
  'CONSENSUS_AGREE_MI',
  ...FN_NAMES,
];
const pieces = ORDER.map((n) => {
  const t = found.get(n);
  if (!t) throw new Error(`extraction missed: ${n}`);
  return t;
});

const stubs = `
const Constants = { expoConfig: { extra: {
  googleGeocodeKey: process.env.GOOGLE_GEOCODING_API_KEY || '',
  hereApiKey: process.env.HERE_API_KEY || '',
} } };
const routeSettingsRef = { current: { routingEngine: 'google' } };
`;

const ts = require('/home/hatch/workspace/trucker-app/geopro/node_modules/typescript');
const js = ts.transpileModule(pieces.join('\n'), {
  compilerOptions: { target: ts.ScriptTarget.ES2020 },
}).outputText;
const api = eval(
  `${stubs}\n${js}\n;({ geocodeAddress, parseUsAddress, routeSettingsRef });`,
);

const CASES = [
  { n: 1, q: '19744 McCurdy Rd, Hughesville, MO 65334', lat: 38.78795, lng: -93.25526, house: '19744', city: 'Hughesville' },
  { n: 2, q: '904 Edwards Dr, Lebanon, IN 46052', lat: 40.02278, lng: -86.49884, house: '904', city: 'Lebanon' },
  { n: 3, q: 'Performance Food Group, 401 Maddox Simpson Pkwy, Lebanon, TN 37090', lat: 36.17569, lng: -86.28723, house: '401', city: 'Lebanon' },
  { n: 4, q: 'TravelCenters of America, 14197 S US Highway 441, Lake City, FL 32024', lat: 29.99605, lng: -82.59474, house: '14197', city: 'Lake City' },
  { n: 5, q: '3120 W 10th St, Sedalia, MO 65301', lat: 38.70416, lng: -93.26716, house: '3120', city: 'Sedalia' },
  { n: 6, q: '1625 Olive St, St Louis, MO 63103', lat: 38.63136, lng: -90.2041, house: '1625', city: 'Louis' },
  { n: 7, q: '1600 Amphitheatre Pkwy, Mountain View, CA 94043', lat: 37.42249, lng: -122.08473, house: '1600', city: 'Mountain View' },
];

function distMi(aLat, aLng, bLat, bLng) {
  const R = 3958.8;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) *
      Math.cos((bLat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runSuite(engine) {
  api.routeSettingsRef.current.routingEngine = engine;
  console.log(`\n===== ENGINE: ${engine} =====`);
  let allPass = true;
  for (const c of CASES) {
    const parsed = api.parseUsAddress(c.q);
    let line = `case ${c.n}: "${c.q}"\n  parsed: house=${parsed.house} street="${parsed.streetQuery}" city=${parsed.city} state=${parsed.state} zip=${parsed.zip}`;
    try {
      const r = await api.geocodeAddress(c.q);
      const d = distMi(r.latitude, r.longitude, c.lat, c.lng);
      const addrShown = r.resolvedAddress ?? '';
      const addrOk =
        addrShown.includes(c.house) &&
        addrShown.toLowerCase().includes(c.city.toLowerCase());
      const pass = d <= 0.1 && !r.approx && addrOk;
      if (!pass) allPass = false;
      line +=
        `\n  pin: ${r.latitude.toFixed(5)}, ${r.longitude.toFixed(5)}  dist=${d.toFixed(3)} mi` +
        `\n  resolvedAddress: ${addrShown || '(none)'}` +
        (r.facilityName ? `\n  facilityName: ${r.facilityName}` : '') +
        (r.approx ? `\n  approx: ${r.approx}` : '') +
        `\n  => ${pass ? 'PASS' : 'FAIL'}${r.approx ? ' (approximate pin)' : ''}${!addrOk ? ' (address line incomplete)' : ''}`;
    } catch (e) {
      allPass = false;
      line += `\n  => FAIL (threw: ${e.message})`;
    }
    console.log(line);
    await sleep(1200);
  }
  console.log(`===== ENGINE ${engine}: ${allPass ? 'ALL PASS' : 'FAILURES PRESENT'} =====`);
  return allPass;
}

(async () => {
  const g = await runSuite('google');
  const h = await runSuite('here');
  console.log(`\nSUITE RESULT: google-engine ${g ? 'PASS' : 'FAIL'} · here-engine ${h ? 'PASS' : 'FAIL'}`);
  process.exit(g ? 0 : 1);
})();
