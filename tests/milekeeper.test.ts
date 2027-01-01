// Pure-logic checks for constants/mileMath.ts +
// constants/stateGeo.ts — run with:
//   npx tsc --ignoreConfig constants/mileMath.ts tests/milekeeper.test.ts \
//     --outDir /tmp/fresh-milekeeper-test \
//     --module commonjs --target es2022 --skipLibCheck
//   node /tmp/fresh-milekeeper-test/tests/milekeeper.test.js
// Exits non-zero on the first failed check.

import {
  addFuel,
  addManualMiles,
  clearQuarter,
  dayKeyOf,
  deleteBothTrackers,
  deleteTracker,
  emptyMileData,
  feedFix,
  fleetMpg,
  iftaCsv,
  iftaRows,
  mergeMileData,
  newFeedCursor,
  quarterKeyOf,
  quarterLabel,
  quarterTotals,
  removeFuel,
  todayMi,
  UNKNOWN_STATE,
  type MileData,
} from '../constants/mileMath';
import { stateAbbrAt, stateName } from '../constants/stateGeo';

declare const process: { exit: (code: number) => never };

let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) {
    console.error(`FAIL: ${name}`);
    process.exit(1);
  }
  passed++;
}
function near(a: number, b: number, tol: number): boolean {
  return Math.abs(a - b) <= tol;
}

// ---------- state lookup (Census polygons, offline) ----------
check('Kansas City MO is MO', stateAbbrAt(39.0997, -94.5786) === 'MO');
check('Kansas City KS is KS', stateAbbrAt(39.1142, -94.6275) === 'KS');
check('Hughesville MO is MO', stateAbbrAt(38.8375, -93.4244) === 'MO');
check('middle of Kansas is KS', stateAbbrAt(38.5, -98.5) === 'KS');
check('Denver is CO', stateAbbrAt(39.7392, -104.9903) === 'CO');
check('offshore California is no state', stateAbbrAt(37.0, -123.5) === null);
check('stateName MO', stateName('MO') === 'Missouri');

// ---------- date / quarter helpers ----------
const DEC26 = new Date(2026, 11, 26, 12, 0, 0);
check('dayKey', dayKeyOf(DEC26) === '2026-12-26');
check('dayKey pads', dayKeyOf(new Date(2026, 0, 5)) === '2026-01-05');
check('quarterKey Q4', quarterKeyOf(DEC26) === '2026-Q4');
check('quarterKey Q1', quarterKeyOf(new Date(2026, 1, 10)) === '2026-Q1');
check('quarterLabel', quarterLabel('2026-Q4') === 'Q4 2026');

// ---------- the worked example: I-70 crossing MO -> KS ----------
// Fixes march west along ~39.05°N from inside Missouri,
// across the state line at ~-94.618, into Kansas. NO Start
// tap anywhere: counting is automatic (Austin, Dec 26,
// 2026 — the auto-start step), so both trackers must count
// the drive on their own. Every counted segment must
// land in exactly one state's bucket, the buckets must sum
// to the tracker total, and both states must be credited.
{
  const data: MileData = emptyMileData();
  const cursor = newFeedCursor();
  const start = { latitude: 39.05, longitude: -94.53 };
  check('first fix only seeds', feedFix(data, cursor, start, DEC26) === null);
  let pos = start;
  for (let i = 1; i <= 14; i++) {
    pos = { latitude: 39.05, longitude: -94.53 - i * 0.012 };
    feedFix(data, cursor, pos, DEC26);
  }
  const q = data.quarters['2026-Q4'];
  check('quarter exists', !!q);
  const mo = q.stateMi['MO'] ?? 0;
  const ks = q.stateMi['KS'] ?? 0;
  check('MO credited', mo > 1);
  check('KS credited', ks > 1);
  check('no unknown on this run', (q.stateMi[UNKNOWN_STATE] ?? 0) === 0);
  const stateSum = Object.values(q.stateMi).reduce((a, b) => a + b, 0);
  check('state buckets sum to tracker total', near(stateSum, data.t1.totalMi, 1e-9));
  check('tracker total is the driven distance', near(data.t1.totalMi, 14 * 0.644, 0.6));
  check('today equals total on day one', near(todayMi(data.t1, DEC26), data.t1.totalMi, 1e-9));
  check(
    'tracker 2 counted the same drive with no Start tap (auto-start)',
    near(data.t2.totalMi, data.t1.totalMi, 1e-9),
  );
}

// ---------- filters: jitter and teleports count nothing ----------
{
  const data: MileData = emptyMileData();
  const cursor = newFeedCursor();
  const base = { latitude: 39.0, longitude: -94.5 };
  feedFix(data, cursor, base, DEC26);
  // ~10 ft of jitter
  feedFix(data, cursor, { latitude: 39.00003, longitude: -94.50003 }, DEC26);
  check('jitter ignored', data.t1.totalMi === 0);
  // a 100+ mile teleport
  feedFix(data, cursor, { latitude: 40.5, longitude: -96.5 }, DEC26);
  check('teleport ignored', data.t1.totalMi === 0);
}

// ---------- manual miles: tracker only, never IFTA ----------
{
  const data: MileData = emptyMileData();
  addManualMiles(data, 't2', 125.5, DEC26);
  check('manual adds to total', near(data.t2.totalMi, 125.5, 1e-9));
  check('manual adds to today', near(todayMi(data.t2, DEC26), 125.5, 1e-9));
  check('manual never enters IFTA', Object.keys(data.quarters).length === 0);
  addManualMiles(data, 't2', -5, DEC26);
  check('negative manual refused', near(data.t2.totalMi, 125.5, 1e-9));
}

// ---------- deletes: own book only, IFTA untouched ----------
{
  const data: MileData = emptyMileData();
  const cursor = newFeedCursor();
  feedFix(data, cursor, { latitude: 39.05, longitude: -94.53 }, DEC26);
  feedFix(data, cursor, { latitude: 39.05, longitude: -94.56 }, DEC26);
  const iftaBefore = JSON.stringify(data.quarters);
  check('both trackers counted', data.t1.totalMi > 0 && data.t2.totalMi > 0);

  deleteTracker(data, 't1');
  check('delete zeroes tracker 1 total', data.t1.totalMi === 0);
  check('delete wipes tracker 1 days', Object.keys(data.t1.days).length === 0);
  check('delete leaves tracker 2 alone', data.t2.totalMi > 0);
  check('delete leaves IFTA untouched', JSON.stringify(data.quarters) === iftaBefore);

  // Auto-start: a deleted tracker is a reset trip
  // odometer, not a stopped one — the next driving counts
  // again from zero, with no Start tap.
  feedFix(data, cursor, { latitude: 39.05, longitude: -94.59 }, DEC26);
  check('deleted tracker counts again on its own', data.t1.totalMi > 0);
  check('recount starts from zero (old miles stay deleted)', data.t1.totalMi < data.t2.totalMi);

  const iftaBeforeBoth = JSON.stringify(data.quarters);
  deleteBothTrackers(data);
  check('delete both zeroes tracker 1', data.t1.totalMi === 0);
  check('delete both zeroes tracker 2', data.t2.totalMi === 0);
  check('delete both still leaves IFTA', JSON.stringify(data.quarters) === iftaBeforeBoth);
}

// ---------- fuel, MPG, rows, CSV ----------
{
  const data: MileData = emptyMileData();
  const cursor = newFeedCursor();
  feedFix(data, cursor, { latitude: 39.05, longitude: -94.53 }, DEC26);
  feedFix(data, cursor, { latitude: 39.05, longitude: -94.545 }, DEC26);
  check('miles recorded for MPG test', quarterTotals(data, '2026-Q4').miles > 0);
  check('MPG is null before fuel', quarterTotals(data, '2026-Q4').mpg === null);
  check('fleetMpg null at zero gallons', fleetMpg(100, 0) === null);
  check('fleetMpg math', near(fleetMpg(700, 100) ?? 0, 7, 1e-9));

  addFuel(data, { id: 'f1', date: '2026-12-20', state: 'MO', gallons: 100 });
  addFuel(data, { id: 'f2', date: '2026-01-15', state: 'KS', gallons: 50 });
  const t4 = quarterTotals(data, '2026-Q4');
  check('fuel filed by its own date quarter', near(t4.gallons, 100, 1e-9));
  check('Q1 got the January entry', near(quarterTotals(data, '2026-Q1').gallons, 50, 1e-9));
  check('MPG appears once fuel exists', (t4.mpg ?? 0) > 0);

  const rows = iftaRows(data, '2026-Q4');
  check('row for MO exists', rows.some((r) => r.state === 'MO' && r.gallons === 100));
  removeFuel(data, '2026-Q4', 'f1');
  check('fuel removal works', quarterTotals(data, '2026-Q4').gallons === 0);

  const csv = iftaCsv(data, '2026-Q4');
  check('csv header', csv.includes('state,miles,fuel_gallons'));
  check('csv names the quarter', csv.includes('Q4 2026'));
  check('csv has Missouri row', csv.includes('Missouri,'));
  check('csv has TOTAL row', csv.includes('TOTAL,'));
  check('csv states its method', csv.includes('Census'));
}

// ---------- unknown miles stay unknown ----------
{
  const data: MileData = emptyMileData();
  const cursor = newFeedCursor();
  // Offshore California: real driving distance, no state.
  feedFix(data, cursor, { latitude: 37.0, longitude: -123.5 }, DEC26);
  feedFix(data, cursor, { latitude: 37.0, longitude: -123.52 }, DEC26);
  const q = data.quarters['2026-Q4'];
  check('offshore miles filed unknown', (q.stateMi[UNKNOWN_STATE] ?? 0) > 1);
  const rows = iftaRows(data, '2026-Q4');
  check('unknown row labeled Unknown', rows.length === 1 && rows[0].name === 'Unknown');
  check('csv keeps the Unknown row', iftaCsv(data, '2026-Q4').includes('Unknown,'));
}

// ---------- IFTA delete + restart: its own book only ----------
// (Dec 27, 2026 — Austin: IFTA gets a delete + restart of
// its own, kept separate from the tracker deletes.)
{
  const data: MileData = emptyMileData();
  const cursor = newFeedCursor();
  feedFix(data, cursor, { latitude: 39.05, longitude: -94.53 }, DEC26);
  feedFix(data, cursor, { latitude: 39.05, longitude: -94.56 }, DEC26);
  addFuel(data, { id: 'fq4', date: '2026-12-20', state: 'MO', gallons: 80 });
  addFuel(data, { id: 'fq1', date: '2026-01-15', state: 'KS', gallons: 50 });
  check('two quarters on the books', Object.keys(data.quarters).length === 2);
  const trackersBefore = JSON.stringify({ t1: data.t1, t2: data.t2 });
  const q1Before = JSON.stringify(data.quarters['2026-Q1']);

  clearQuarter(data, '2026-Q4');
  check('cleared quarter record is gone', data.quarters['2026-Q4'] === undefined);
  check('cleared quarter totals read zero', quarterTotals(data, '2026-Q4').miles === 0);
  check('cleared quarter fuel reads zero', quarterTotals(data, '2026-Q4').gallons === 0);
  check('clear leaves the other quarter byte-identical',
    JSON.stringify(data.quarters['2026-Q1']) === q1Before);
  check('clear leaves both trackers byte-identical',
    JSON.stringify({ t1: data.t1, t2: data.t2 }) === trackersBefore);
  check('cleared quarter rows are empty', iftaRows(data, '2026-Q4').length === 0);

  // Restart: the next driven fix files into a brand-new
  // record for the cleared quarter — only the new miles.
  const beforeRestart = data.t1.totalMi;
  feedFix(data, cursor, { latitude: 39.05, longitude: -94.59 }, DEC26);
  const restarted = quarterTotals(data, '2026-Q4');
  check('restart begins a clean quarter', restarted.miles > 0 && restarted.gallons === 0);
  check('restart counts only the new driving',
    near(restarted.miles, data.t1.totalMi - beforeRestart, 1e-9));

  // Clearing a quarter with no record is a no-op.
  const snapshot = JSON.stringify(data);
  clearQuarter(data, '1999-Q1');
  check('clearing a missing quarter changes nothing', JSON.stringify(data) === snapshot);
}

// ---------- stored-blob merge can never half-load ----------
{
  const merged = mergeMileData({ t1: { totalMi: 42 }, quarters: 'junk' });
  check('merge keeps good fields', merged.t1.totalMi === 42);
  check('merge drops junk quarters', Object.keys(merged.quarters).length === 0);
  check('merge of nothing is empty', mergeMileData(null).t1.totalMi === 0);
  check('merge of garbage is empty', mergeMileData(42).t2.totalMi === 0);
}

console.log(`milekeeper: ${passed} checks passed`);
