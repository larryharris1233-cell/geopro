/*
 * Build #54 — acceptance suite for the GOOGLE-FIRST address
 * resolution rebuild (Austin's architecture directive, Dec 10,
 * 2026: Google Geocoding's top result is the primary answer;
 * our layer only sanity-checks it, shows the picker when
 * Google's close candidates disagree on city/state, and falls
 * back to the other engines when Google returns nothing
 * usable).
 *
 * Runs the REAL resolution code extracted from
 * app/(tabs)/map.tsx (parseUsAddress, every tier incl. the
 * multi-hit variants, googleFirstCandidates, fallbackResolve,
 * resolveAddressDetailed, stripPrematureStateEntry,
 * chompIntervalMs) plus truckArtForwardOffsetDeg from
 * constants/navOptions.ts.
 *
 * Sections:
 *   1. Regression — the #53 extended suite: 9 addresses x 3
 *      typed forms via resolveAddressDetailed; every form must
 *      PIN exact (<=0.1 mi, not approximate, full resolved
 *      address). Form (c) is the field form: lowercase, no
 *      ZIP, no commas — Austin's F1 failure shape.
 *   2. Two NEW unseen rural addresses x 3 forms (overfit
 *      guard). Ground truth cross-verified Dec 10, 2026:
 *      Bolivar — Census vs Google agreed 0.004 mi; California
 *      MO — Census exact vs Google ROOFTOP agreed 0.066 mi.
 *      The Census point is the expected one in both.
 *   3. F2 family (typed exactly as Austin typed them) + the
 *      EFG directive set. The wrong-state query must produce
 *      a PICKER containing the Lebanon, TN candidate — a
 *      silent Indiana pin is a FAIL. The no-state street
 *      query must produce a PICKER, never a silent pin.
 *   4. Negative: a street+number that exists in NEITHER city
 *      must never come back as a city-centroid pin.
 *   5. Picker ordering: GPS state first among candidates.
 *   6. Pure helpers: chomp curve, state-entry strip, marker
 *      offsets; source-level checks for the marker redraw
 *      registration, the dash fraction, the alert dock and
 *      the weigh-station dataset additions.
 *
 * Keys: GOOGLE_GEOCODING_API_KEY / HERE_API_KEY from the
 * environment (the same values EAS bakes into the app).
 */
const fs = require('fs');
const SRC_PATH = '/home/hatch/workspace/trucker-app/geopro/app/(tabs)/map.tsx';
const NAVOPT_PATH =
  '/home/hatch/workspace/trucker-app/geopro/constants/navOptions.ts';
const src = fs.readFileSync(SRC_PATH, 'utf8');

const tsLib = require('/home/hatch/workspace/trucker-app/geopro/node_modules/typescript');
const sf = tsLib.createSourceFile(SRC_PATH, src, tsLib.ScriptTarget.ES2020, true);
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
  // Build #98 (item 2e): the HERE last-resort fallback tier —
  // extracted so the suite runs the REAL chain end-to-end
  // (without it, a case that exhausts every tier would hit
  // an undefined name instead of the shipped fallback).
  'geocodeViaHereFallback98',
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
  'geocodeViaEsriMulti',
  'geocodeViaGoogleMulti',
  'geocodeViaHereMulti',
  'geocodeViaNominatimMulti',
  'geocodeViaCensusMulti',
  'geocodeViaPhotonMulti',
  'geocodeViaEsriStreetMulti',
  'geocodeViaPhotonStreetMulti',
  'geocodeViaNominatimStreetMulti',
  'stateCodeOf',
  'toCandidate',
  'clusterCandidates',
  'gatherExactCandidates',
  'gatherStreetCandidates',
  'orderPickerCandidates',
  'candidateToResult',
  'attachFacilityResult',
  'googleFirstCandidates',
  'fallbackResolve',
  'resolveAddressDetailed',
  'stripPrematureStateEntry',
  'chompFrameMs',
]);
const CONST_NAMES = new Set([
  'GEOCODE_UA',
  'GOOGLE_GEOCODE_KEY',
  'ESRI_ADDR_TYPES',
  'FACILITY_AGREEMENT_MI',
  'CONSENSUS_AGREE_MI',
  'CONSENSUS_LEADER_OVERRIDE_MI',
  'CONSENSUS_TIGHT_AGREE_MI',
  'CHOMP_FRAME_MS',
  'CHOMP_MIN_FRAME_MS',
]);
const VAR_NAMES = new Set(['STATE_NAME_BY_CODE', 'STATE_ENTRY_NAMES']);
const found = new Map();
function walk(node) {
  if (tsLib.isFunctionDeclaration(node) && node.name && FN_NAMES.has(node.name.text)) {
    if (!found.has(node.name.text)) found.set(node.name.text, node.getText(sf));
  }
  if (tsLib.isVariableStatement(node)) {
    for (const decl of node.declarationList.declarations) {
      const n = decl.name.getText(sf);
      if ((VAR_NAMES.has(n) || CONST_NAMES.has(n)) && !found.has(n)) {
        found.set(n, node.getText(sf));
      }
    }
  }
  node.forEachChild(walk);
}
walk(sf);
// truckArtForwardOffsetDeg lives in constants/navOptions.ts.
const sf2 = tsLib.createSourceFile(
  NAVOPT_PATH,
  fs.readFileSync(NAVOPT_PATH, 'utf8'),
  tsLib.ScriptTarget.ES2020,
  true,
);
function walk2(node) {
  if (
    tsLib.isFunctionDeclaration(node) &&
    node.name &&
    node.name.text === 'truckArtForwardOffsetDeg'
  ) {
    found.set('truckArtForwardOffsetDeg', node.getText(sf2));
  }
  node.forEachChild(walk2);
}
walk2(sf2);
const ORDER = [
  'STATE_NAME_BY_CODE',
  'STATE_ENTRY_NAMES',
  'GEOCODE_UA',
  'GOOGLE_GEOCODE_KEY',
  'ESRI_ADDR_TYPES',
  'FACILITY_AGREEMENT_MI',
  'CONSENSUS_AGREE_MI',
  'CONSENSUS_LEADER_OVERRIDE_MI',
  'CONSENSUS_TIGHT_AGREE_MI',
  'CHOMP_FRAME_MS',
  ...FN_NAMES,
  'truckArtForwardOffsetDeg',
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
  compilerOptions: {
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.CommonJS,
  },
}).outputText;
const api = eval(
  `${stubs}\n${js}\n;({ resolveAddressDetailed, parseUsAddress, stripPrematureStateEntry, chompFrameMs, truckArtForwardOffsetDeg });`,
);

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

let failures = 0;
function verdict(ok, label, extra) {
  if (!ok) failures += 1;
  console.log(`  => ${ok ? 'PASS' : 'FAIL'} ${label}${extra ? ` — ${extra}` : ''}`);
  return ok;
}
function showOutcome(out) {
  if (!out) return '(no outcome)';
  if (out.kind === 'pin') {
    const r = out.result;
    return `PIN ${r.latitude.toFixed(5)}, ${r.longitude.toFixed(5)} | ${r.resolvedAddress ?? r.name ?? ''}${r.facilityName ? ` | facility: ${r.facilityName}` : ''}${r.approx ? ` | approx: ${r.approx}` : ''}`;
  }
  return (
    `PICKER (${out.candidates.length}):\n` +
    out.candidates
      .map(
        (c, i) =>
          `    [${i}] ${c.latitude.toFixed(5)}, ${c.longitude.toFixed(5)} | ${c.resolvedAddress ?? c.name ?? ''}${c.approx ? ` | approx: ${c.approx}` : ''}`,
      )
      .join('\n')
  );
}

// ----------------------------------------------------------------
// Section 1+2: pin-exact cases (the #53 nine + two new rural).
// ----------------------------------------------------------------
const PIN_CASES = [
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
  // NEW in #54 (ground truth cross-verified Dec 10, 2026 —
  // see header). Never used in any earlier suite.
  { n: 10, lat: 37.61334, lng: -93.41369, house: '330', city: 'Bolivar', forms: {
    a: '330 W Broadway St, Bolivar, MO 65613',
    b: '330 W Broadway St, Bolivar, MO',
    c: '330 w broadway st bolivar mo' } },
  { n: 11, lat: 38.62794, lng: -92.57436, house: '601', city: 'California', forms: {
    a: '601 W Buchanan St, California, MO 65018',
    b: '601 W Buchanan St, California, MO',
    c: '601 w buchanan st california mo' } },
];

async function runPinCases() {
  console.log('\n===== SECTION 1+2: pin-exact cases (resolveAddressDetailed) =====');
  for (const c of PIN_CASES) {
    for (const form of ['a', 'b', 'c']) {
      const q = c.forms[form];
      console.log(`case ${c.n}${form}: "${q}"`);
      try {
        const out = await api.resolveAddressDetailed(q, null);
        console.log(`  ${showOutcome(out)}`);
        if (out.kind !== 'pin') {
          verdict(false, `case ${c.n}${form}`, 'expected a PIN, got a picker');
        } else {
          const r = out.result;
          const d = distMi(r.latitude, r.longitude, c.lat, c.lng);
          const addrShown = r.resolvedAddress ?? '';
          const addrOk =
            addrShown.includes(c.house) &&
            addrShown.toLowerCase().includes(c.city.toLowerCase());
          verdict(
            d <= 0.1 && !r.approx && addrOk,
            `case ${c.n}${form}`,
            `dist=${d.toFixed(3)} mi${r.approx ? ` approx=${r.approx}` : ''}${!addrOk ? ' (address line incomplete)' : ''}`,
          );
        }
      } catch (e) {
        verdict(false, `case ${c.n}${form}`, `threw: ${e.message}`);
      }
      await sleep(1100);
    }
  }
}

// ----------------------------------------------------------------
// Section 3: F2 family + EFG directive set (typed exactly).
// ----------------------------------------------------------------
const P825 = { lat: 36.18357, lng: -86.27549 }; // 825 Maddox Simpson Pkwy, Lebanon TN (engine-verified point)
const P401 = { lat: 36.17569, lng: -86.28723 }; // PFG, 401 Maddox Simpson Pkwy, Lebanon TN

async function runF2() {
  console.log('\n===== SECTION 3: F2 family + EFG (typed exactly) =====');

  console.log('F2-1: "825 Maddox Simpson Parkway Lebanon Indiana"');
  let indianaPicker = null;
  try {
    const out = await api.resolveAddressDetailed(
      '825 Maddox Simpson Parkway Lebanon Indiana',
      null,
    );
    console.log(`  ${showOutcome(out)}`);
    indianaPicker = out.kind === 'picker' ? out : null;
    const tnCand =
      out.kind === 'picker'
        ? out.candidates.find(
            (c) =>
              /Maddox[- ]Simpson/i.test(c.resolvedAddress ?? '') &&
              /, TN /.test(c.resolvedAddress ?? ''),
          )
        : null;
    verdict(
      out.kind === 'picker' && !!tnCand,
      'F2-1 wrong-state query → picker containing the Lebanon, TN candidate (a silent IN pin = FAIL)',
    );
    if (tnCand) {
      const d = distMi(tnCand.latitude, tnCand.longitude, P825.lat, P825.lng);
      verdict(d <= 0.05, 'F2-1b the TN candidate offered is the real 825 point', `dist=${d.toFixed(3)} mi`);
    }
  } catch (e) {
    verdict(false, 'F2-1', `threw: ${e.message}`);
  }
  await sleep(1100);

  console.log('F2-2 / EFG-2: "825 Maddox Simpson Pkwy Lebanon TN"');
  try {
    const out = await api.resolveAddressDetailed('825 Maddox Simpson Pkwy Lebanon TN', null);
    console.log(`  ${showOutcome(out)}`);
    const ok =
      out.kind === 'pin' &&
      distMi(out.result.latitude, out.result.longitude, P825.lat, P825.lng) <= 0.1 &&
      /, TN /.test(out.result.resolvedAddress ?? '');
    verdict(ok, 'F2-2 pins the real 825 in Lebanon, TN');
  } catch (e) {
    verdict(false, 'F2-2', `threw: ${e.message}`);
  }
  await sleep(1100);

  console.log('F2-3: "401 Maddox Simpson Pkwy Lebanon TN"');
  try {
    const out = await api.resolveAddressDetailed('401 Maddox Simpson Pkwy Lebanon TN', null);
    console.log(`  ${showOutcome(out)}`);
    const ok =
      out.kind === 'pin' &&
      distMi(out.result.latitude, out.result.longitude, P401.lat, P401.lng) <= 0.1;
    verdict(ok, 'F2-3 pins PFG 401 in Lebanon, TN');
  } catch (e) {
    verdict(false, 'F2-3', `threw: ${e.message}`);
  }
  await sleep(1100);

  console.log('F2-4: "Performance Food Group 401 Maddox Simpson Pkwy Lebanon TN" (comma-less facility prefix)');
  try {
    const out = await api.resolveAddressDetailed(
      'Performance Food Group 401 Maddox Simpson Pkwy Lebanon TN',
      null,
    );
    console.log(`  ${showOutcome(out)}`);
    const ok =
      out.kind === 'pin' &&
      distMi(out.result.latitude, out.result.longitude, P401.lat, P401.lng) <= 0.15;
    verdict(ok, 'F2-4 pins the PFG point (<=0.15 mi, facility attach tolerance)');
  } catch (e) {
    verdict(false, 'F2-4', `threw: ${e.message}`);
  }
  await sleep(1100);

  console.log('F2-5: "Maddox Simpson Parkway Lebanon" (no number, no state)');
  try {
    const out = await api.resolveAddressDetailed('Maddox Simpson Parkway Lebanon', null);
    console.log(`  ${showOutcome(out)}`);
    const tnCand =
      out.kind === 'picker'
        ? out.candidates.find((c) => /, TN /.test(c.resolvedAddress ?? ''))
        : null;
    verdict(
      out.kind === 'picker' && !!tnCand,
      'F2-5 no-state street query → picker containing the TN candidate (silent pin = FAIL)',
    );
  } catch (e) {
    verdict(false, 'F2-5', `threw: ${e.message}`);
  }
  await sleep(1100);

  console.log('EFG-1: "EFG Lebanon TN" (facility name only — must never pin Indiana)');
  try {
    const out = await api.resolveAddressDetailed('EFG Lebanon TN', null);
    console.log(`  ${showOutcome(out)}`);
    const inPin =
      out.kind === 'pin' && /, IN /.test(out.result.resolvedAddress ?? '');
    verdict(!inPin, 'EFG-1 never an Indiana pin (any TN outcome reported as-is)');
  } catch (e) {
    // An honest not-found is an acceptable outcome for a bare
    // facility nickname; it is NOT an Indiana pin.
    verdict(true, 'EFG-1 never an Indiana pin', `not found: ${e.message}`);
  }
  await sleep(1100);
  return indianaPicker;
}

// ----------------------------------------------------------------
// Section 4+5: negative case + picker ordering.
// ----------------------------------------------------------------
async function runNegativeAndOrdering() {
  console.log('\n===== SECTION 4: negative — no city-centroid pin for a street query =====');
  console.log('NEG-1: "99999 Maddox Simpson Pkwy, Lebanon, IN"');
  try {
    const out = await api.resolveAddressDetailed('99999 Maddox Simpson Pkwy, Lebanon, IN', null);
    console.log(`  ${showOutcome(out)}`);
    const badPin = out.kind === 'pin' && out.result.approx === 'city';
    verdict(!badPin, 'NEG-1 no approx=city pin (picker / street-grade / not-found are honest)');
  } catch (e) {
    verdict(true, 'NEG-1 no approx=city pin', `not found: ${e.message}`);
  }
  await sleep(1100);

  console.log('\n===== SECTION 5: picker ordering (GPS state first) =====');
  console.log('ORD-1: "100 N Main St, Springfield" with gpsState=MO');
  try {
    const out = await api.resolveAddressDetailed('100 N Main St, Springfield', 'MO');
    console.log(`  ${showOutcome(out)}`);
    if (out.kind === 'picker') {
      const states = out.candidates.map((c) => {
        const m = (c.resolvedAddress ?? '').match(/, ([A-Z]{2}) \d{5}/);
        return m ? m[1] : '?';
      });
      const distinct = new Set(states);
      const moFirst = states[0] === 'MO' || !states.includes('MO');
      verdict(
        distinct.size >= 2 && moFirst,
        'ORD-1 picker spans >=2 states, MO candidate first when present',
        `states in order: ${states.join(', ')}`,
      );
    } else {
      verdict(false, 'ORD-1 expected a picker for a no-state multi-state street');
    }
  } catch (e) {
    verdict(false, 'ORD-1', `threw: ${e.message}`);
  }
  await sleep(1100);

  console.log('ORD-2: "Maddox Simpson Parkway Lebanon" with gpsState=TN');
  try {
    const out = await api.resolveAddressDetailed('Maddox Simpson Parkway Lebanon', 'TN');
    console.log(`  ${showOutcome(out)}`);
    const first = out.kind === 'picker' ? out.candidates[0] : null;
    verdict(
      !!first && /, TN /.test(first.resolvedAddress ?? ''),
      'ORD-2 TN candidate ordered first when the driver is in TN',
    );
  } catch (e) {
    verdict(false, 'ORD-2', `threw: ${e.message}`);
  }
  await sleep(1100);
}

// ----------------------------------------------------------------
// Section 6: pure helpers + source-level checks.
// ----------------------------------------------------------------
function runHelpersAndSource() {
  console.log('\n===== SECTION 6: helpers + source checks =====');

  // Build #57 (item 11): the chomp spec is Austin's simplified
  // one — a FIXED 2-second open/close cycle (1 s per frame),
  // no speed curve, no dot bite. This check replaces the old
  // D1 speed-curve assertions, which encoded the retired spec.
  const frameMs = api.chompFrameMs();
  console.log(`  chomp frame: ${frameMs} ms (full cycle ${frameMs * 2} ms)`);
  verdict(
    frameMs === 1000,
    'D1 chomp (#57): fixed 1000 ms frame = 2 s open/close cycle at any speed',
  );

  const exact =
    'Take exit 296B to merge onto I-75 N toward Valdosta\nEntering Georgia';
  const stripped = api.stripPrematureStateEntry(exact, 'FL');
  verdict(!/Georgia/.test(stripped) && /296B/.test(stripped), 'F1 strip: "Entering Georgia" gone while in FL, maneuver text kept', JSON.stringify(stripped));
  verdict(api.stripPrematureStateEntry(exact, 'GA') === exact, 'F1 strip: unchanged once actually in GA');
  const plain = 'Continue straight on I-75 N';
  verdict(api.stripPrematureStateEntry(plain, 'FL') === plain, 'F1 strip: clause-free text unchanged');
  verdict(api.stripPrematureStateEntry(exact, null) === exact, 'F1 strip: unknown state → unchanged (never guess)');

  const off = api.truckArtForwardOffsetDeg;
  // Build #57 (item 12): gold's art is now TOP-DOWN (faces
  // image-up), so its offset retired to 0; silver is still the
  // front view and keeps 180.
  // Build #72: the whole lineup is top-down art now (the 11
  // new picks replaced white/blue/red/black/gold/silver), so
  // EVERY current make's offset is 0 — a nonzero offset on any
  // of them would spin that truck against its direction of
  // travel.
  verdict(
    off('cascadia') === 0 && off('volvo-red') === 0 &&
      off('teal-flatbed') === 0 && off('log-truck') === 0 &&
      off('green-tanker') === 0 && off('car-hauler') === 0 &&
      off('rv') === 0 && off('purple-bulk') === 0 &&
      off('blue-doubles') === 0 && off('volvo-bw') === 0 &&
      off('ram-hotshot') === 0 && off('pacman') === 0,
    'B1 marker offsets: all #72 top-down picks 0 (silver/gold front-view era retired)',
  );

  const gmd = fs.readFileSync(
    '/home/hatch/workspace/trucker-app/geopro/components/GoogleMapDisplay.tsx',
    'utf8',
  );
  verdict(
    gmd.includes('useMarkerRedraws(navMarkerRef'),
    'B2 Google nav marker registered for redraws (icon pipeline fix)',
  );
  const dash = fs.readFileSync(
    '/home/hatch/workspace/trucker-app/geopro/components/CockpitDash.tsx',
    'utf8',
  );
  verdict(dash.includes('DASH_WINDSHIELD_FRAC = 0.58'), 'C1 dash windshield fraction is 0.58');
  verdict(
    (src.match(/truckArtForwardOffsetDeg/g) || []).length >= 3,
    'B1 both rotation formulas include the per-make offset (import + 2 uses)',
  );
  verdict(
    src.includes('renderAlertDock()') && src.includes('alertDock: {'),
    'G1 alert dock: renderAlertDock used + alertDock style present',
  );
  verdict(
    src.includes('googleFirstCandidates(') &&
      src.includes('fallbackResolve(') &&
      src.includes("kind: 'picker'"),
    'ARCH Google-first: googleFirstCandidates + fallbackResolve + picker outcomes wired',
  );
  const ws = JSON.parse(
    fs.readFileSync(
      '/home/hatch/workspace/trucker-app/geopro/data/weighStations.json',
      'utf8',
    ),
  );
  const white = ws.find((s) => s.id === 'ws-031');
  // Build #57 (item 2): +4 Tennessee stations (FHWA NTAD pins) —
  // the dataset had ZERO in TN, which is why the open Mount
  // Juliet scale on I-40 produced no 5-mile notice at all.
  // Build #67 (item 4): the dataset grew 36 → 270 from states'
  // published lists (TN deliberately untouched — Austin's
  // Dec 12, 2026 ruling; the 4 NTAD TN stations from #57 stay).
  // Dec 15, 2026 addendum: Austin REVERSED the TN ruling —
  // +4 TN stations (THP's official scale-complex list for
  // existence/route/MM, NTAD coordinates, same source as #57)
  // → 274 total, 8 in TN.
  const mountJuliet = ws.find((s) => s.id === 'ws-033');
  verdict(
    ws.length === 274 &&
      !!white &&
      white.state === 'FL' &&
      white.interstate === 'I-75' &&
      distMi(white.latitude, white.longitude, 30.418063, -82.89854) <= 0.05 &&
      !!mountJuliet &&
      mountJuliet.state === 'TN' &&
      mountJuliet.interstate === 'I-40' &&
      distMi(mountJuliet.latitude, mountJuliet.longitude, 36.176515, -86.476587) <= 0.05,
    'H2 weigh dataset: 274 stations incl. White Springs FL (I-75) + Mount Juliet TN (I-40, NTAD point)',
  );
}

(async () => {
  await runPinCases();
  await runF2();
  await runNegativeAndOrdering();
  runHelpersAndSource();
  console.log(
    `\nSUITE54 RESULT: ${failures === 0 ? 'ALL PASS' : `${failures} FAILURE(S)`}`,
  );
  process.exit(failures === 0 ? 0 : 1);
})();
