// Mile Keeper + IFTA — the pure ledger math.
//
// This module is deliberately free of React Native and
// AsyncStorage imports (same discipline as constants/geo.ts)
// so tests/milekeeper.test.ts can run it under plain node.
// constants/mileKeeper.ts wraps it with persistence, the
// React hook, and the nav engine's fix feed.
//
// THE DESIGN, stated once and plainly:
// - Two mile trackers and the IFTA ledger are SEPARATE
//   books fed by the same GPS fix stream. Both trackers
//   count AUTOMATICALLY whenever the app's location
//   watch is live — no Start tap (Austin, Dec 26, 2026,
//   2:49 PM CT: "I want the miles to automatically start
//   with options to delete"); the IFTA ledger counts on
//   the same terms. The trackers' old Start/Stop gating
//   is gone; `running` survives in the record only so
//   older stored blobs still merge, and it now simply
//   reads "counting" (always true).
// - Deleting a tracker zeroes THAT tracker only. It never
//   touches the IFTA ledger, so a delete can never silently
//   corrupt a quarter's state miles — the books are
//   independent by construction, not by careful bookkeeping.
// - Manual "Add Miles" goes to the tracker only. It has no
//   state, so it never enters the IFTA state table — the
//   IFTA "Unknown" row means exactly one thing: GPS miles
//   whose midpoint fell in no bundled state polygon.
// - Every driven segment is attributed to the state at its
//   MIDPOINT (constants/stateGeo.ts, Census polygons). A
//   segment whose midpoint is in no state is filed under
//   UNKNOWN_STATE — shown and exported as "Unknown", never
//   quietly assigned to a neighbor.

import { haversineM, METERS_PER_MILE, type Coord } from './geo';
import { stateAbbrAt, stateName } from './stateGeo';

export const UNKNOWN_STATE = '??';

/** Segments shorter than this are GPS jitter (~26 ft);
 *  longer than this between two fixes is a teleport, not
 *  driving. The same filters the original app's trip log
 *  proved out with. */
export const MIN_SEGMENT_MI = 0.005;
export const MAX_SEGMENT_MI = 2;
/** The polygon lookup is only recomputed once the truck
 *  has moved this far from the last checked midpoint —
 *  borders are the only place the answer can change. */
export const STATE_CHECK_EVERY_MI = 0.05;

export interface TrackerRec {
  totalMi: number;
  /** Local day 'YYYY-MM-DD' -> miles. "Today" is derived
   *  from this map, never a counter that can drift. */
  days: Record<string, number>;
  running: boolean;
}

export interface FuelEntry {
  id: string;
  /** Local day 'YYYY-MM-DD' the fuel was bought. The entry
   *  is filed under the quarter OF THIS DATE. */
  date: string;
  state: string; // abbreviation, e.g. 'MO'
  gallons: number;
}

export interface QuarterRec {
  /** State abbreviation -> miles driven in that state.
   *  UNKNOWN_STATE holds the no-polygon miles. */
  stateMi: Record<string, number>;
  fuel: FuelEntry[];
}

export interface MileData {
  t1: TrackerRec;
  t2: TrackerRec;
  quarters: Record<string, QuarterRec>;
}

export type TrackerId = 't1' | 't2';

export function emptyTracker(): TrackerRec {
  return { totalMi: 0, days: {}, running: true };
}

export function emptyMileData(): MileData {
  return { t1: emptyTracker(), t2: emptyTracker(), quarters: {} };
}

/** Defaults-merge a stored blob (the #113 lesson: an older
 *  or partial blob can never crash or half-load). */
export function mergeMileData(stored: unknown): MileData {
  const base = emptyMileData();
  if (!stored || typeof stored !== 'object') return base;
  const s = stored as Partial<MileData>;
  const mergeTracker = (t: Partial<TrackerRec> | undefined): TrackerRec => ({
    totalMi: typeof t?.totalMi === 'number' ? t.totalMi : 0,
    days: t?.days && typeof t.days === 'object' ? { ...t.days } : {},
    // Counting is automatic now — a stored blob's old
    // Start/Stop state can never leave a tracker "off".
    running: true,
  });
  const quarters: Record<string, QuarterRec> = {};
  if (s.quarters && typeof s.quarters === 'object') {
    for (const [k, q] of Object.entries(s.quarters)) {
      const rec = q as Partial<QuarterRec>;
      quarters[k] = {
        stateMi:
          rec.stateMi && typeof rec.stateMi === 'object' ? { ...rec.stateMi } : {},
        fuel: Array.isArray(rec.fuel)
          ? rec.fuel.filter(
              (f): f is FuelEntry =>
                !!f &&
                typeof f.id === 'string' &&
                typeof f.date === 'string' &&
                typeof f.state === 'string' &&
                typeof f.gallons === 'number',
            )
          : [],
      };
    }
  }
  return { t1: mergeTracker(s.t1), t2: mergeTracker(s.t2), quarters };
}

// ---------- dates & quarters ----------

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/** Local day key — the driver's day, not UTC's. */
export function dayKeyOf(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** '2026-Q4' for any date in Oct–Dec 2026. */
export function quarterKeyOf(d: Date): string {
  return `${d.getFullYear()}-Q${Math.floor(d.getMonth() / 3) + 1}`;
}

/** 'Q4 2026' — the way the picker shows it. */
export function quarterLabel(key: string): string {
  const m = key.match(/^(\d{4})-Q([1-4])$/);
  return m ? `Q${m[2]} ${m[1]}` : key;
}

/** Every quarter the screen can show: quarters holding
 *  data, plus the current one, oldest first. */
export function knownQuarters(data: MileData, now: Date): string[] {
  const keys = new Set<string>([...Object.keys(data.quarters), quarterKeyOf(now)]);
  return [...keys].sort();
}

export function todayMi(t: TrackerRec, now: Date): number {
  return t.days[dayKeyOf(now)] ?? 0;
}

// ---------- the fix feed ----------

/** Where the feed has been — kept by the store, never
 *  persisted (a restart re-seeds from the first fix, so a
 *  parked truck can never "drive" while the app was off). */
export interface FeedCursor {
  last: Coord | null;
  checkLat: number | null;
  checkLng: number | null;
  state: string | null;
}

export function newFeedCursor(): FeedCursor {
  return { last: null, checkLat: null, checkLng: null, state: null };
}

export interface SegmentResult {
  distMi: number;
  /** State the segment was filed under (UNKNOWN_STATE when
   *  the midpoint fell in no polygon). */
  state: string;
}

/**
 * Feed one GPS fix. Mutates `data` and `cursor`; returns
 * the counted segment, or null when the fix seeded the
 * cursor or the segment was filtered as jitter/teleport.
 * BOTH trackers gain every counted segment (auto-start —
 * there is no Start gate), and the IFTA quarter of `now`
 * always gains it too.
 */
export function feedFix(
  data: MileData,
  cursor: FeedCursor,
  pos: Coord,
  now: Date,
): SegmentResult | null {
  if (!cursor.last) {
    cursor.last = pos;
    return null;
  }
  const from = cursor.last;
  const distMi = haversineM(from, pos) / METERS_PER_MILE;
  cursor.last = pos;
  if (distMi < MIN_SEGMENT_MI || distMi > MAX_SEGMENT_MI) return null;

  const midLat = (from.latitude + pos.latitude) / 2;
  const midLng = (from.longitude + pos.longitude) / 2;
  if (
    cursor.checkLat === null ||
    cursor.checkLng === null ||
    haversineM(
      { latitude: cursor.checkLat, longitude: cursor.checkLng },
      { latitude: midLat, longitude: midLng },
    ) /
      METERS_PER_MILE >
      STATE_CHECK_EVERY_MI
  ) {
    cursor.state = stateAbbrAt(midLat, midLng);
    cursor.checkLat = midLat;
    cursor.checkLng = midLng;
  }
  const state = cursor.state ?? UNKNOWN_STATE;

  const qk = quarterKeyOf(now);
  const q = (data.quarters[qk] ??= { stateMi: {}, fuel: [] });
  q.stateMi[state] = (q.stateMi[state] ?? 0) + distMi;

  const dk = dayKeyOf(now);
  for (const t of [data.t1, data.t2]) {
    t.totalMi += distMi;
    t.days[dk] = (t.days[dk] ?? 0) + distMi;
  }
  return { distMi, state };
}

// ---------- tracker actions ----------

/** Manual miles: tracker total + today. Never IFTA (see
 *  the design note at the top of this file). */
export function addManualMiles(data: MileData, id: TrackerId, miles: number, now: Date): void {
  if (!Number.isFinite(miles) || miles <= 0) return;
  const t = data[id];
  t.totalMi += miles;
  const dk = dayKeyOf(now);
  t.days[dk] = (t.days[dk] ?? 0) + miles;
}

/** Zero one tracker — total and every day record. The
 *  IFTA ledger is not touched. Counting is automatic, so
 *  the tracker starts counting again from zero with the
 *  next driving, like a trip odometer reset. */
export function deleteTracker(data: MileData, id: TrackerId): void {
  data[id] = emptyTracker();
}

export function deleteBothTrackers(data: MileData): void {
  data.t1 = emptyTracker();
  data.t2 = emptyTracker();
}

// ---------- IFTA ----------

export function quarterRec(data: MileData, key: string): QuarterRec {
  return data.quarters[key] ?? { stateMi: {}, fuel: [] };
}

export function addFuel(data: MileData, entry: FuelEntry): void {
  if (!Number.isFinite(entry.gallons) || entry.gallons <= 0) return;
  const d = new Date(`${entry.date}T12:00:00`);
  const qk = quarterKeyOf(d);
  const q = (data.quarters[qk] ??= { stateMi: {}, fuel: [] });
  q.fuel.push(entry);
}

export function removeFuel(data: MileData, quarterKey: string, entryId: string): void {
  const q = data.quarters[quarterKey];
  if (!q) return;
  q.fuel = q.fuel.filter((f) => f.id !== entryId);
}

/**
 * Delete a quarter's WHOLE IFTA book — every state mile
 * and every fuel entry for that quarter — and start the
 * quarter fresh (Austin, Dec 27, 2026: IFTA gets its own
 * delete + restart). This is the IFTA book's own delete:
 * it removes exactly that quarter's record. The mile
 * trackers are a separate book and are NOT touched, the
 * mirror image of the tracker deletes above (which never
 * touch IFTA). Other quarters are not touched either.
 * "Restart" needs no flag: the record is simply gone, so
 * the quarter shows empty and the next driven fix files
 * into a brand-new record for it, the same way a deleted
 * tracker counts again from zero. Clearing a quarter
 * that has no record is a no-op.
 */
export function clearQuarter(data: MileData, quarterKey: string): void {
  delete data.quarters[quarterKey];
}

export function fuelGallonsFor(q: QuarterRec, state: string): number {
  return q.fuel.filter((f) => f.state === state).reduce((sum, f) => sum + f.gallons, 0);
}

export interface IftaRow {
  state: string; // abbreviation or UNKNOWN_STATE
  name: string;
  miles: number;
  gallons: number;
}

/** The by-state table: states with miles or fuel, most
 *  miles first; Unknown rides last whenever it has miles. */
export function iftaRows(data: MileData, key: string): IftaRow[] {
  const q = quarterRec(data, key);
  const states = new Set<string>([
    ...Object.keys(q.stateMi),
    ...q.fuel.map((f) => f.state),
  ]);
  const rows: IftaRow[] = [];
  for (const st of states) {
    const miles = q.stateMi[st] ?? 0;
    const gallons = fuelGallonsFor(q, st);
    if (miles <= 0 && gallons <= 0) continue;
    rows.push({
      state: st,
      name: st === UNKNOWN_STATE ? 'Unknown' : stateName(st),
      miles,
      gallons,
    });
  }
  rows.sort((a, b) => {
    if (a.state === UNKNOWN_STATE) return 1;
    if (b.state === UNKNOWN_STATE) return -1;
    return b.miles - a.miles;
  });
  return rows;
}

export function quarterTotals(
  data: MileData,
  key: string,
): { miles: number; gallons: number; mpg: number | null } {
  const q = quarterRec(data, key);
  const miles = Object.values(q.stateMi).reduce((a, b) => a + b, 0);
  const gallons = q.fuel.reduce((a, f) => a + f.gallons, 0);
  return { miles, gallons, mpg: fleetMpg(miles, gallons) };
}

/** Fleet MPG — total miles ÷ total gallons. Null (shown
 *  as "—") until at least one fuel entry exists. */
export function fleetMpg(miles: number, gallons: number): number | null {
  if (!Number.isFinite(gallons) || gallons <= 0) return null;
  return miles / gallons;
}

/**
 * The export file: one row per state (miles + fuel), the
 * Unknown row kept and labeled, quarter totals, fleet
 * MPG, and the fuel entries themselves so the report can
 * be checked against receipts.
 */
export function iftaCsv(data: MileData, key: string): string {
  const q = quarterRec(data, key);
  const totals = quarterTotals(data, key);
  const lines: string[] = [];
  lines.push(`Hammer Lane Fresh — IFTA report,${quarterLabel(key)}`);
  lines.push('state,miles,fuel_gallons');
  for (const row of iftaRows(data, key)) {
    lines.push(`${row.name},${row.miles.toFixed(1)},${row.gallons.toFixed(2)}`);
  }
  lines.push(`TOTAL,${totals.miles.toFixed(1)},${totals.gallons.toFixed(2)}`);
  lines.push(
    `Fleet MPG,${totals.mpg === null ? 'no fuel entries' : totals.mpg.toFixed(2)}`,
  );
  lines.push('');
  lines.push('Fuel entries (date,state,gallons)');
  const entries = [...q.fuel].sort((a, b) => a.date.localeCompare(b.date));
  for (const f of entries) {
    lines.push(`${f.date},${stateName(f.state)},${f.gallons.toFixed(2)}`);
  }
  lines.push('');
  lines.push(
    'Miles are GPS miles recorded by the app, split by state at each segment midpoint ' +
      '(US Census state boundaries, bundled offline). Miles whose midpoint fell in no ' +
      'state polygon are reported as Unknown, never reassigned.',
  );
  return lines.join('\n');
}
