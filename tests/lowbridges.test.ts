// Checks for the LOW-BRIDGE layer (constants/lowBridges.ts)
// — SIMPLE step (Dec 28, 2026), ported from the old app's
// build #17 module at Austin's word ("carry the low-bridge
// piece over too").
//
// The layer's promise is conservative: it warns ONLY about
// a bridge the route actually passes under whose TAGGED
// clearance parses cleanly and sits below the truck's
// height. Anything unparseable is ignored (never guessed),
// anything off the route line is ignored, anything at or
// above the truck height is ignored, and a double-mapped
// bridge warns once. These checks prove that filter math
// against a fake route projector; the live Overpass fetch
// and the phone remain the judges of the data itself.
//
// Run with:
//   npx tsc --ignoreConfig constants/geo.ts constants/lowBridges.ts tests/lowbridges.test.ts --outDir /tmp/fresh-lowbridges-test \
//     --module commonjs --target es2022 --skipLibCheck
//   node /tmp/fresh-lowbridges-test/tests/lowbridges.test.js
// Exits non-zero on the first failed check.

import {
  formatClearance,
  lowBridgeCorridorQuery,
  lowBridgesOnRoute,
  parseMaxheight,
  truckHeightM,
  type LowBridgeCandidate,
  type RouteProjector,
} from '../constants/lowBridges';
import { METERS_PER_MILE, type Coord } from '../constants/geo';

declare const process: { exit: (code: number) => never };

let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) {
    console.error(`FAIL: ${name}`);
    process.exit(1);
  }
  passed++;
}
const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol;

// ---- parseMaxheight: the formats real OSM data carries ----
check('plain number is meters', near(parseMaxheight('3.8')!, 3.8));
check('explicit meters', near(parseMaxheight('3.8 m')!, 3.8));
check('metres spelling', near(parseMaxheight('4.0 metres')!, 4.0));
check('centimeters', near(parseMaxheight('380 cm')!, 3.8));
check('feet/inches with quote', near(parseMaxheight('12\'6"')!, 3.81, 0.001));
check('feet/inches bare', near(parseMaxheight("12'6")!, 3.81, 0.001));
check('feet only', near(parseMaxheight("12'")!, 3.658, 0.001));
check('decimal feet', near(parseMaxheight("13.5'")!, 4.115, 0.001));
check('double-apostrophe inches', near(parseMaxheight("15'8''")!, 4.775, 0.001));
check('inches word', near(parseMaxheight("11'6 in")!, 3.505, 0.001));
check('surrounding space trimmed', near(parseMaxheight('  3.9  ')!, 3.9));

// ---- parseMaxheight: anything doubtful is ignored, never guessed ----
check('empty string ignored', parseMaxheight('') === null);
check('non-string ignored', parseMaxheight(3.8) === null);
check('null ignored', parseMaxheight(null) === null);
check('words ignored', parseMaxheight('low') === null);
check('inches >= 12 is a tagging error', parseMaxheight("12'13\"") === null);
check('below sanity floor ignored', parseMaxheight('0.2') === null);
check('above sanity ceiling ignored', parseMaxheight('25') === null);
check('negative ignored', parseMaxheight('-3.5') === null);
check('mixed junk ignored', parseMaxheight('3.8 ft 2') === null);

// ---- formatClearance: the label on the sign ----
check('3.81 m reads 12\'6"', formatClearance(3.81) === '12\'6"');
check('4.115 m reads 13\'6"', formatClearance(4.115) === '13\'6"');
check('4.0 m rounds to 13\'1"', formatClearance(4.0) === '13\'1"');

// ---- truckHeightM: profile decimal feet -> meters ----
check('13.5 ft default is 4.115 m', near(truckHeightM(13.5), 4.115, 0.001));
check('13 ft is 3.962 m', near(truckHeightM(13), 3.962, 0.001));
check('unusable height falls back to 13.5 ft', near(truckHeightM(0), 4.115, 0.001));
check('NaN height falls back to 13.5 ft', near(truckHeightM(NaN), 4.115, 0.001));

// ---- lowBridgesOnRoute: the filter over a fake projector ----
// A straight 10-mile route east; the projector answers from
// a table keyed by rounded coordinates.
const HEIGHT = truckHeightM(13.5); // 4.115 m
function cand(
  id: string,
  lat: number,
  lng: number,
  clearanceM: number,
): LowBridgeCandidate {
  return { id, latitude: lat, longitude: lng, clearanceM, raw: formatClearance(clearanceM) };
}
const table = new Map<string, { alongM: number; crossM: number }>();
const key = (lat: number, lng: number) => `${lat.toFixed(4)},${lng.toFixed(4)}`;
// on the line, 3 mi along, low (12'6")
table.set(key(39.0, -93.0), { alongM: 3 * METERS_PER_MILE, crossM: 12 });
// on the line, 5 mi along, TALL (14'0") — above the truck
table.set(key(39.0, -92.9), { alongM: 5 * METERS_PER_MILE, crossM: 8 });
// 0.3 mi OFF the line, 4 mi along, low — a parallel street's bridge
table.set(key(39.01, -92.95), { alongM: 4 * METERS_PER_MILE, crossM: 0.3 * METERS_PER_MILE });
// the same physical bridge as the first, mapped twice (node + way)
table.set(key(39.0001, -93.0), { alongM: 3 * METERS_PER_MILE + 60, crossM: 20 });
// a second low bridge farther along (11'0"), 7 mi
table.set(key(39.0, -92.8), { alongM: 7 * METERS_PER_MILE, crossM: 30 });
const projector: RouteProjector = {
  query: (lat, lng) => table.get(key(lat, lng)) ?? null,
};
const bridges = lowBridgesOnRoute(
  projector,
  [
    cand('a', 39.0, -93.0, 3.81),
    cand('b', 39.0, -92.9, 4.267),
    cand('c', 39.01, -92.95, 3.81),
    cand('d', 39.0001, -93.0, 3.81),
    cand('e', 39.0, -92.8, 3.353),
    cand('f', 40.0, -90.0, 3.0), // not on the route at all (no projection)
  ],
  HEIGHT,
);
check('only the two distinct low on-route bridges survive', bridges.length === 2);
check('nearest first', bridges[0].id === 'a' && bridges[1].id === 'e');
check('label carried from the clearance', bridges[0].label === '12\'6"');
check('along distance carried in meters', near(bridges[0].alongM, 3 * METERS_PER_MILE));
check('second bridge label is 11\'0"', bridges[1].label === '11\'0"');
check(
  'clearance exactly at truck height does not warn',
  lowBridgesOnRoute(projector, [cand('g', 39.0, -93.0, HEIGHT)], HEIGHT).length === 0,
);
check(
  'no candidates -> no bridges',
  lowBridgesOnRoute(projector, [], HEIGHT).length === 0,
);

// ---- corridor query shape ----
const coords: Coord[] = [
  { latitude: 39.0, longitude: -93.2 },
  { latitude: 39.0, longitude: -93.1 },
  { latitude: 39.0, longitude: -93.0 },
];
const cum = [0, METERS_PER_MILE, 2 * METERS_PER_MILE];
const q = lowBridgeCorridorQuery(coords, cum);
check('query built for a real route', q !== null);
check('query asks for both maxheight tags', !!q && q.includes('maxheight') && q.includes('maxheight:physical'));
check('query uses the polyline around filter', !!q && q.includes('around:300'));
check('query asks for way geometry', !!q && q.includes('out geom'));
check('single point -> no query', lowBridgeCorridorQuery([coords[0]], [0]) === null);
check('mismatched cum -> no query', lowBridgeCorridorQuery(coords, [0]) === null);

console.log(`lowbridges.test: ${passed} checks passed`);
