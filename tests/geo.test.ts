// Pure-logic checks for constants/geo.ts — run with:
//   npx tsc --ignoreConfig constants/geo.ts tests/geo.test.ts --outDir /tmp/fresh-geo-test \
//     --module commonjs --target es2022 --skipLibCheck
//   node /tmp/fresh-geo-test/tests/geo.test.js
// Exits non-zero on the first failed check.

import {
  bearingAtAlong,
  coordAtAlong,
  cumulativeDistances,
  decodePolyline,
  formatAddressLine,
  formatDuration,
  formatMiles,
  formatMilesComma,
  formatTurnDistance,
  haversineM,
  headingDeltaDeg,
  movementBearingDeg,
  prependOriginCoords,
  projectOntoRoute,
} from '../constants/geo';

declare const process: { exit: (code: number) => never };

let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) {
    console.error(`FAIL: ${name}`);
    process.exit(1);
  }
  passed++;
}

// Known Google polyline example (Google's own docs vector).
const pts = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@', 5);
check('polyline5 count', pts.length === 3);
check('polyline5 first', Math.abs(pts[0].latitude - 38.5) < 1e-5 && Math.abs(pts[0].longitude - -120.2) < 1e-5);
check('polyline5 last', Math.abs(pts[2].latitude - 43.252) < 1e-3 && Math.abs(pts[2].longitude - -126.453) < 1e-3);

// Haversine: Kansas City to St. Louis is ~248 mi by road, ~237 straight.
const kc = { latitude: 39.0997, longitude: -94.5786 };
const stl = { latitude: 38.627, longitude: -90.1994 };
const d = haversineM(kc, stl) / 1609.344;
check('haversine KC-STL', d > 232 && d < 242);

// Heading deltas wrap correctly.
check('headingDelta wrap', headingDeltaDeg(359, 1) === 2);
check('headingDelta 180', headingDeltaDeg(10, 190) === 180);

// A straight east-west route: projection + along distances.
const route = [
  { latitude: 39.0, longitude: -94.0 },
  { latitude: 39.0, longitude: -93.9 },
  { latitude: 39.0, longitude: -93.8 },
];
const cum = cumulativeDistances(route);
check('cum monotonic', cum[2] > cum[1] && cum[1] > 0);
const proj = projectOntoRoute({ latitude: 39.001, longitude: -93.95 }, route, cum, 0);
check('projection exists', proj !== null);
check('projection along ~half of seg 1', proj !== null && Math.abs(proj.alongM - cum[1] / 2) < 60);
check('projection cross ~111m', proj !== null && Math.abs(proj.crossM - 111) < 25);
const at = coordAtAlong(route, cum, cum[1]);
check('coordAtAlong hits vertex', Math.abs(at.longitude - -93.9) < 1e-6);
const brg = bearingAtAlong(route, cum, cum[1] / 2);
check('bearing east ~90', Math.abs(brg - 90) < 3);

// Formatting — the strings the driver reads.
check('formatMiles ft', formatMiles(0.05) === '260 ft');
check('formatMiles 1dp', formatMiles(2.34) === '2.3 mi');
check('formatMiles round', formatMiles(123.6) === '124 mi');
// POLISH step (Dec 28, 2026): the rail's one-line trip card
// takes its distance with a thousands comma.
check('formatMilesComma 1442', formatMilesComma(1442) === '1,442 mi');
check('formatMilesComma rounds first', formatMilesComma(1442.4) === '1,442 mi');
check('formatMilesComma under 1000 unchanged', formatMilesComma(124) === '124 mi');
check('formatMilesComma 1dp unchanged', formatMilesComma(2.34) === '2.3 mi');
check('formatMilesComma ft unchanged', formatMilesComma(0.05) === '260 ft');
check('formatMilesComma big', formatMilesComma(12345) === '12,345 mi');
check('formatTurnDistance', formatTurnDistance(0.5) === '0.5 mi');
check('formatDuration min', formatDuration(42) === '42 min');
check('formatDuration h', formatDuration(125) === '2 h 5 min');

// TRAVEL TRUTH step (Dec 29, 2026): the recording
// bearing is the truck's travel, not the needle's swing.
// Movement bearing: east reads ~90, north reads ~0, and
// a sub-noise move reads null (GPS wander is not travel).
const mbEast = movementBearingDeg(
  { latitude: 39.0, longitude: -94.0 },
  { latitude: 39.0, longitude: -93.999 },
);
check('movementBearing east ~90', mbEast !== null && Math.abs(mbEast - 90) < 3);
const mbNorth = movementBearingDeg(
  { latitude: 39.0, longitude: -94.0 },
  { latitude: 39.001, longitude: -94.0 },
);
check('movementBearing north ~0', mbNorth !== null && Math.abs(mbNorth) < 3);
check(
  'movementBearing sub-2m is null',
  movementBearingDeg(
    { latitude: 39.0, longitude: -94.0 },
    { latitude: 39.000005, longitude: -94.0 },
  ) === null,
);

// REROUTE CONNECTOR (Dec 29, 2026): a rerouted route
// whose geometry starts on the NEXT road gets the
// driver's own position prepended, so his current road
// stays blue until after the turn; a GPS-scale gap is
// not a gap.
const connFar = prependOriginCoords(route, { latitude: 39.01, longitude: -94.0 });
check(
  'origin connector prepends a far start',
  connFar !== null && connFar.length === route.length + 1 && connFar[0].latitude === 39.01,
);
check(
  'origin connector leaves a near start alone',
  prependOriginCoords(route, { latitude: 39.00005, longitude: -94.0 }) === null,
);
check(
  'origin connector on empty geometry is null',
  prependOriginCoords([], { latitude: 39.0, longitude: -94.0 }) === null,
);

// ADDRESS LINE (Dec 29, 2026): the OLD app's exact word
// format — number, em dash, street, town ("19744 —
// McCurdy Road Hughesville"); unnumbered streets keep
// whole; an empty name shows nothing.
check(
  'addressLine numbered splits at the dash',
  formatAddressLine('19744 McCurdy Road', 'Hughesville, MO') ===
    '19744 — McCurdy Road Hughesville',
);
check(
  'addressLine unnumbered keeps the street whole',
  formatAddressLine('McCurdy Road', 'Hughesville, MO') ===
    'McCurdy Road Hughesville',
);
check('addressLine empty name is empty', formatAddressLine('', 'Hughesville, MO') === '');
check(
  'addressLine never doubles the town',
  formatAddressLine('19744 McCurdy Road Hughesville', 'Hughesville, MO') ===
    '19744 — McCurdy Road Hughesville',
);
check(
  'addressLine no town on file',
  formatAddressLine('19744 McCurdy Road', '') === '19744 — McCurdy Road',
);

console.log(`geo.test: ${passed} checks passed`);
