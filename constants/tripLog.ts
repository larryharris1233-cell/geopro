import AsyncStorage from '@react-native-async-storage/async-storage';

import { IL_COLLAR_COUNTIES } from '@/constants/ilCounties';
import { US_STATES } from '@/constants/usStates';

// Offline IFTA trip log. While a trip is active, GPS fixes feed addFix(),
// which accumulates driven miles and attributes them to US states using
// the bundled simplified Census state polygons (point-in-polygon, done
// locally — no network needed). Current trip + finished trips persist in
// AsyncStorage.

export interface TripRecord {
  id: string;
  startedAt: number;
  endedAt: number | null;
  stateMiles: Record<string, number>;
  totalMiles: number;
}

const TRIP_LOG_KEY = 'geopro.tripLog.v1';

interface TripLogState {
  current: TripRecord | null;
  history: TripRecord[];
}

const EMPTY: TripLogState = { current: null, history: [] };

let state: TripLogState = EMPTY;
let loaded = false;
let lastLat: number | null = null;
let lastLng: number | null = null;
let lastState: string | null = null;
let lastStateCheckLat: number | null = null;
let lastStateCheckLng: number | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function distMi(aLat: number, aLng: number, bLat: number, bLng: number): number {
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

// Ray-casting point-in-polygon over [lng, lat] rings.
function ringContains(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersects =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function stateAbbrAt(latitude: number, longitude: number): string | null {
  for (const s of US_STATES) {
    for (const poly of s.polygons) {
      // Even-odd across all rings of the polygon handles holes.
      let inside = false;
      for (const ring of poly) {
        if (ringContains(longitude, latitude, ring)) inside = !inside;
      }
      if (inside) return s.abbr;
    }
  }
  return null;
}

export function stateName(abbr: string): string {
  return US_STATES.find((s) => s.abbr === abbr)?.name ?? abbr;
}

// Build #79 (item 7): how far a point sits from a state's
// boundary line, in miles — the depth measure the state-line
// confirmation hysteresis reads (a fix must be genuinely
// INSIDE the new state, not just across a possibly-misdrawn
// or GPS-shifted line) and the state-entry text check reads
// (an "Entering X" clause is only timely near X's actual
// line). Distance to the nearest ring segment of that state,
// computed in a local equirectangular projection (longitude
// scaled by cos(latitude)) — accurate at these ranges.
function segDistMi(
  lat: number,
  lng: number,
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const kx = 69.172 * Math.cos((lat * Math.PI) / 180); // mi per deg lng
  const ky = 69.0; // mi per deg lat
  const px = lng * kx;
  const py = lat * ky;
  const ax = aLng * kx;
  const ay = aLat * ky;
  const bx = bLng * kx;
  const by = bLat * ky;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

export function distToStateBoundaryMi(
  latitude: number,
  longitude: number,
  abbr: string,
): number {
  const s = US_STATES.find((x) => x.abbr === abbr);
  if (!s) return Infinity;
  let best = Infinity;
  for (const poly of s.polygons) {
    for (const ring of poly) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const d = segDistMi(
          latitude,
          longitude,
          ring[j][1],
          ring[j][0],
          ring[i][1],
          ring[i][0],
        );
        if (d < best) best = d;
      }
    }
  }
  return best;
}

// Build #36 (Illinois truck speed cap): the six collar counties
// around Chicago whose boundaries decide the 625 ILCS
// 5/11-601(e) truck cap — same offline point-in-polygon
// approach as stateAbbrAt, over the simplified county rings in
// constants/ilCounties. Returns the county name or null.
export function ilCollarCountyAt(
  latitude: number,
  longitude: number,
): string | null {
  for (const c of IL_COLLAR_COUNTIES) {
    let inside = false;
    for (const ring of c.polygons) {
      if (ringContains(longitude, latitude, ring)) inside = !inside;
    }
    if (inside) return c.name;
  }
  return null;
}

async function persist() {
  try {
    await AsyncStorage.setItem(TRIP_LOG_KEY, JSON.stringify(state));
  } catch {}
}

function schedulePersist() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void persist();
  }, 5000);
}

export async function loadTripLog(): Promise<TripLogState> {
  if (!loaded) {
    try {
      const raw = await AsyncStorage.getItem(TRIP_LOG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as TripLogState;
        state = {
          current: parsed.current ?? null,
          history: Array.isArray(parsed.history) ? parsed.history : [],
        };
      }
    } catch {}
    loaded = true;
  }
  return state;
}

export function getTripLog(): TripLogState {
  return state;
}

export function startTrip(): TripRecord {
  const trip: TripRecord = {
    id: `trip-${Date.now()}`,
    startedAt: Date.now(),
    endedAt: null,
    stateMiles: {},
    totalMiles: 0,
  };
  state = { ...state, current: trip };
  lastLat = null;
  lastLng = null;
  lastState = null;
  lastStateCheckLat = null;
  lastStateCheckLng = null;
  void persist();
  return trip;
}

export function endTrip(): TripRecord | null {
  const cur = state.current;
  if (!cur) return null;
  const done: TripRecord = { ...cur, endedAt: Date.now() };
  state = { current: null, history: [done, ...state.history].slice(0, 50) };
  lastLat = null;
  lastLng = null;
  void persist();
  return done;
}

// Feed one GPS fix. Returns true when the accumulated numbers changed
// enough to be worth a UI refresh.
export function addFix(latitude: number, longitude: number): boolean {
  const cur = state.current;
  if (!cur) return false;
  if (lastLat === null || lastLng === null) {
    lastLat = latitude;
    lastLng = longitude;
    return false;
  }
  const d = distMi(lastLat, lastLng, latitude, longitude);
  const prevLat = lastLat;
  const prevLng = lastLng;
  lastLat = latitude;
  lastLng = longitude;
  // Ignore GPS jitter (< ~26 ft) and impossible jumps (> 2 mi between fixes).
  if (d < 0.005 || d > 2) return false;

  // Attribute the segment to the state at its midpoint. Only recompute the
  // polygon lookup when we've moved > 0.05 mi from the last check point.
  const midLat = (prevLat + latitude) / 2;
  const midLng = (prevLng + longitude) / 2;
  if (
    lastStateCheckLat === null ||
    lastStateCheckLng === null ||
    distMi(lastStateCheckLat, lastStateCheckLng, midLat, midLng) > 0.05
  ) {
    lastState = stateAbbrAt(midLat, midLng);
    lastStateCheckLat = midLat;
    lastStateCheckLng = midLng;
  }
  // Near a border the cached state can be stale; if the midpoint check is
  // fresh it is already correct. Unknown state (just offshore / border
  // fuzz) still counts toward the trip total.
  const key = lastState ?? '??';
  cur.stateMiles[key] = (cur.stateMiles[key] ?? 0) + d;
  cur.totalMiles += d;
  schedulePersist();
  return true;
}

export function tripToCsv(trip: TripRecord): string {
  const rows = Object.entries(trip.stateMiles)
    .filter(([abbr]) => abbr !== '??')
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([abbr, miles]) => `${abbr},${miles.toFixed(1)}`);
  const unknown = trip.stateMiles['??'] ?? 0;
  if (unknown > 0.05) {
    rows.push(`Unknown,${unknown.toFixed(1)}`);
  }
  rows.push(`TOTAL,${trip.totalMiles.toFixed(1)}`);
  return ['state,miles', ...rows].join('\n');
}
