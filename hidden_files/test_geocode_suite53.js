/*
 * Build #53 — the address-pin acceptance suite (extended).
 *
 * Runs the REAL geocode chain extracted from app/(tabs)/map.tsx
 * (parseUsAddress, matchLevel, every tier, geocodeAddress) against
 * 9 addresses, each in THREE typed forms:
 *   (a) full form with ZIP        "19744 McCurdy Rd, Hughesville, MO 65334"
 *   (b) no-ZIP form               "19744 McCurdy Rd, Hughesville, MO"
 *   (c) field form — lowercase,   "19744 mccurdy rd hughesville mo"
 *       no ZIP, no commas
 * Build #52's suite only ever tested form (a); Austin's Dec 10
 * field failure was form (c) — the parser glued the city/state
 * onto the street name and invented a ZIP out of the house
 * number. Every form of every address must pin exact.
 *
 * Cases 1–7 are the #52 suite addresses (expected coordinates
 * independently verified there). Cases 8–9 are NEW rural
 * addresses added in #53 as an overfit guard, verified Dec 10,
 * 2026 by cross-source agreement: Census geocoder vs Google
 * ROOFTOP/RANGE_INTERPOLATED agreed within 0.030 mi (case 8)
 * and 0.013 mi (case 9); the Census point is the expected one.
 * For the two facility cases (3, 4) form (c) drops the facility
 * NAME — typed name-first with no commas, no parser can know
 * where the name ends and the street begins; the address itself
 * is what form (c) judges.
 *
 * PASS per form = pin within ~0.1 mi of expected AND not flagged
 * approximate AND the result carries the full resolved address
 * (or, for facility queries, a verified facility name plus its
 * resolved address) for the destination card.
 *
 * Keys: GOOGLE_GEOCODING_API_KEY / HERE_API_KEY from the
 * environment (the same values EAS bakes into the app). NOTE:
 * the shipped #52 APK's baked hereApiKey is EMPTY (the EAS
 * secret did not reach the preview build's app config), so the
 * HERE tier is inert in the app as shipped — running this suite
 * with HERE_API_KEY unset mirrors the phone exactly. The suite
 * still runs both routing-engine modes for parity with #52
 * (the engine pick no longer gates address search).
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
  'geocodeViaNominatimStreetRaw',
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
  'CONSENSUS_LEADER_OVERRIDE_MI',
  'CONSENSUS_TIGHT_AGREE_MI',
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
  'CONSENSUS_LEADER_OVERRIDE_MI',
  'CONSENSUS_TIGHT_AGREE_MI',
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
  { n: 1, lat: 38.78795, lng: -93.25526, house: '19744', city: 'Hughesville', forms: {
    a: '19744 McCurdy Rd, Hughesville, MO 65334',
    b: '19744 McCurdy Rd, Hughesville, MO',
    c: '19744 mccurdy rd hughesville mo' } },
  { n: 2, lat: 40.02278, lng: -86.49884, house: '904', city: 'Lebanon', forms: {
    a: '904 Edwards Dr, Lebanon, IN 46052',
    b: '904 Edwards Dr, Lebanon, IN',
    c: '904 edwards dr lebanon in' } },
  { n: 3, lat: 36.17569, lng: -86.28723, house: '401', city: 'Lebanon', forms: {
    a: 'Performance Food Group, 401 Maddox Simpson Pkwy, Lebanon, TN 37090',
    b: 'Performance Food Group, 401 Maddox Simpson Pkwy, Lebanon, TN',
    c: '401 maddox simpson pkwy lebanon tn' } },
  { n: 4, lat: 29.99605, lng: -82.59474, house: '14197', city: 'Lake City', forms: {
    a: 'TravelCenters of America, 14197 S US Highway 441, Lake City, FL 32024',
    b: 'TravelCenters of America, 14197 S US Highway 441, Lake City, FL',
    c: '14197 s us highway 441 lake city fl' } },
  { n: 5, lat: 38.70416, lng: -93.26716, house: '3120', city: 'Sedalia', forms: {
    a: '3120 W 10th St, Sedalia, MO 65301',
    b: '3120 W 10th St, Sedalia, MO',
    c: '3120 w 10th st sedalia mo' } },
  { n: 6, lat: 38.63136, lng: -90.2041, house: '1625', city: 'Louis', forms: {
    a: '1625 Olive St, St Louis, MO 63103',
    b: '1625 Olive St, St Louis, MO',
    c: '1625 olive st st louis mo' } },
  { n: 7, lat: 37.42249, lng: -122.08473, house: '1600', city: 'Mountain View', forms: {
    a: '1600 Amphitheatre Pkwy, Mountain View, CA 94043',
    b: '1600 Amphitheatre Pkwy, Mountain View, CA',
    c: '1600 amphitheatre pkwy mountain view ca' } },
  { n: 8, lat: 38.75244, lng: -93.57844, house: '873', city: 'Knob Noster', forms: {
    a: '873 SE 10 Rd, Knob Noster, MO 65336',
    b: '873 SE 10 Rd, Knob Noster, MO',
    c: '873 se 10 rd knob noster mo' } },
  { n: 9, lat: 38.39081, lng: -93.32749, house: '511', city: 'Lincoln', forms: {
    a: '511 E Main St, Lincoln, MO 65338',
    b: '511 E Main St, Lincoln, MO',
    c: '511 e main st lincoln mo' } },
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
    for (const form of ['a', 'b', 'c']) {
      const q = c.forms[form];
      const parsed = api.parseUsAddress(q);
      let line = `case ${c.n}${form}: "${q}"\n  parsed: house=${parsed.house} street="${parsed.streetQuery}" city=${parsed.city} state=${parsed.state} zip=${parsed.zip}`;
      try {
        const r = await api.geocodeAddress(q);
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
  }
  console.log(`===== ENGINE ${engine}: ${allPass ? 'ALL PASS' : 'FAILURES PRESENT'} =====`);
  return allPass;
}

(async () => {
  const g = await runSuite('google');
  const h = await runSuite('here');
  console.log(`\nSUITE RESULT: google-engine ${g ? 'PASS' : 'FAIL'} · here-engine ${h ? 'PASS' : 'FAIL'}`);
  process.exit(g && h ? 0 : 1);
})();
