// Low-bridge layer — PORTED from the old app (build #17,
// constants/lowBridges.ts) into Fresh for the SIMPLE step
// (Austin, Dec 28, 2026: "carry the low-bridge piece over
// too"). Any bridge or overpass whose tagged clearance is
// BELOW the truck's height and which the planned/active
// route actually passes under.
//
// Data: OpenStreetMap `maxheight` / `maxheight:physical`
// tags, queried live from the Overpass API along the route
// corridor at PLAN time (the nav store runs it when a route
// begins — never on the per-fix driving loop, design
// rule 7).
//
// HONEST LIMIT (carried from the old app, unchanged):
// everything depends on OSM having the bridge's clearance
// tagged. An untagged low bridge produces no warning.
// Parsing is conservative: a value we cannot parse
// confidently is ignored, never guessed — no false
// warnings from bad data. A failed lookup leaves the route
// unchecked (no alert), never an invented clearance.
//
// Fresh adaptation: the old module projected candidates
// onto its own ActiveRoute type; Fresh projects onto the
// ONE route index the nav store already builds
// (constants/poiData buildRouteIndex) — the projector
// below is that index's structural shape, so this module
// still imports nothing React-Native and its pure
// functions run in the Node test harness.

import { METERS_PER_MILE, type Coord } from './geo';

/** The route index's projection shape (poiData.RouteIndex). */
export interface RouteProjector {
  query: (
    lat: number,
    lng: number,
  ) => { alongM: number; crossM: number } | null;
}

export interface LowBridgeCandidate {
  // OSM element the clearance came from, e.g. "osm-way-100219681".
  id: string;
  latitude: number;
  longitude: number;
  clearanceM: number;
  // The tag exactly as OSM carried it ("12'6\"", "3.8", …).
  raw: string;
}

export interface LowBridgePoint extends LowBridgeCandidate {
  // Meters along the route to the point where it passes under.
  alongM: number;
  // Straight-line distance from that point to the route line.
  crossM: number;
  // Human label, e.g. 12'6".
  label: string;
}

// How close to the route line a clearance point must sit to
// count as "the route passes under it". Deliberately tight
// — POI "along the route" uses ~3 miles; a bridge the truck
// does not drive under must never warn. ~0.1 mi leaves room
// for OSM way-geometry wobble while excluding parallel
// streets and nearby crossings.
export const LOW_BRIDGE_TOLERANCE_MI = 0.1;

// Two clearance points closer than this along the route with
// the same clearance are the same physical bridge mapped
// twice (a node plus its way, dual carriageways) — reported
// once.
const DEDUPE_ALONG_MI = 0.15;

// Parse an OSM maxheight value to meters. Returns null for
// anything unparseable — the caller ignores those (no false
// warnings).
// Formats seen in real OSM data:
//   "3.8"        plain number = meters (the OSM default unit)
//   "3.8 m"      explicit meters ("meter"/"metres" too)
//   "380 cm"     centimeters
//   "12'6\""     feet'inches" — also "12'6", "12'", "13.5'",
//                and the "15'8''" variant (two apostrophes
//                for the inch mark, common in US tagging)
// Sanity gate: a real road clearance is between 0.5 m and
// 10 m; anything outside that is a tagging error, not a
// bridge.
export function parseMaxheight(raw: unknown): number | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  let m: number | null = null;
  const imperial = s.match(
    /^(\d+(?:\.\d+)?)\s*'\s*(?:(\d+(?:\.\d+)?)\s*(?:"|''|in)?)?$/,
  );
  if (imperial) {
    const feet = parseFloat(imperial[1]);
    const inches = imperial[2] ? parseFloat(imperial[2]) : 0;
    if (inches >= 12) return null;
    m = (feet * 12 + inches) * 0.0254;
  } else {
    const metric = s.match(/^(\d+(?:\.\d+)?)\s*(m|meter|meters|metre|metres)$/);
    const cm = s.match(/^(\d+(?:\.\d+)?)\s*cm$/);
    const plain = s.match(/^(\d+(?:\.\d+)?)$/);
    if (metric) m = parseFloat(metric[1]);
    else if (cm) m = parseFloat(cm[1]) / 100;
    else if (plain) m = parseFloat(plain[1]);
  }
  if (m === null || !isFinite(m) || m < 0.5 || m > 10) return null;
  return Math.round(m * 1000) / 1000;
}

// Meters -> the label a US driver reads on the sign: 12'6".
export function formatClearance(clearanceM: number): string {
  const totalIn = Math.round(clearanceM / 0.0254);
  const ft = Math.floor(totalIn / 12);
  const inch = totalIn % 12;
  return `${ft}'${inch}"`;
}

// Truck height (meters) from the settings truck profile's
// height in decimal feet (13.5 = 13'6", the profile
// default). A blank or unusable value falls back to 13.5.
export function truckHeightM(heightFt: number): number {
  const ft = isFinite(heightFt) && heightFt > 0 ? heightFt : 13.5;
  return Math.round(ft * 0.3048 * 1000) / 1000;
}

// Filter corridor candidates down to the low bridges a
// route actually passes under: project each candidate onto
// the route index, keep only tight-lateral hits with
// clearance BELOW the truck height, dedupe double-mapped
// bridges, sort by along-distance.
export function lowBridgesOnRoute(
  index: RouteProjector,
  candidates: LowBridgeCandidate[],
  heightM: number,
): LowBridgePoint[] {
  const toleranceM = LOW_BRIDGE_TOLERANCE_MI * METERS_PER_MILE;
  const hits: LowBridgePoint[] = [];
  for (const c of candidates) {
    if (!(c.clearanceM < heightM - 0.001)) continue;
    const proj = index.query(c.latitude, c.longitude);
    if (!proj || proj.crossM > toleranceM) continue;
    hits.push({
      ...c,
      alongM: proj.alongM,
      crossM: proj.crossM,
      label: formatClearance(c.clearanceM),
    });
  }
  hits.sort((a, z) => a.alongM - z.alongM);
  const out: LowBridgePoint[] = [];
  for (const h of hits) {
    const prev = out[out.length - 1];
    if (
      prev &&
      (h.alongM - prev.alongM) / METERS_PER_MILE < DEDUPE_ALONG_MI &&
      Math.abs(h.clearanceM - prev.clearanceM) < 0.01
    ) {
      continue;
    }
    out.push(h);
  }
  return out;
}

// ---- Overpass corridor fetch --------------------------------------

// Public Overpass instances, tried in order — same fallback
// pair as the old app's POI lookups.
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

// Corridor query: ONE polyline `around` filter —
// maxheight-tagged objects within 300 m of the route line
// itself. (The old app's development found the POI pattern —
// a union of big radius lookups around spaced samples —
// timed out: it scans whole cities around a short route.
// The polyline form returns exactly the elements near the
// line.) The line is the route simplified to a point every
// ~0.4 mi (capped, spacing widens on very long routes) so
// it hugs curves well inside the 300 m band. Ways are asked
// for their geometry (`out geom`) so the filter can project
// the way's own points onto the route instead of trusting
// a long way's center point.
export function lowBridgeCorridorQuery(
  coords: Coord[],
  cum: number[],
): string | null {
  if (coords.length < 2 || cum.length !== coords.length) return null;
  const miles = cum[cum.length - 1] / METERS_PER_MILE;
  const spacingM = Math.max(0.4, miles / 240) * METERS_PER_MILE;
  const pts: Coord[] = [coords[0]];
  let nextAt = spacingM;
  for (let i = 1; i < coords.length; i++) {
    if (cum[i] >= nextAt) {
      pts.push(coords[i]);
      nextAt += spacingM;
    }
  }
  const last = coords[coords.length - 1];
  if (pts[pts.length - 1] !== last) pts.push(last);
  const line = pts
    .map((c) => `${c.latitude.toFixed(5)},${c.longitude.toFixed(5)}`)
    .join(',');
  return (
    `[out:json][timeout:30];` +
    `(nwr["maxheight"](around:300,${line});` +
    `nwr["maxheight:physical"](around:300,${line}););out geom 500;`
  );
}

function elementsToCandidates(elements: any[]): LowBridgeCandidate[] {
  const seen = new Set<string>();
  const out: LowBridgeCandidate[] = [];
  const push = (
    id: string,
    lat: unknown,
    lon: unknown,
    clearanceM: number,
    raw: string,
  ) => {
    if (typeof lat !== 'number' || typeof lon !== 'number') return;
    if (!isFinite(lat) || !isFinite(lon)) return;
    // Geometry points of one way land centimetres apart;
    // bucket to ~11 m so a way contributes a handful of
    // points, not hundreds.
    const key = `${id}|${lat.toFixed(4)},${lon.toFixed(4)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ id, latitude: lat, longitude: lon, clearanceM, raw });
  };
  for (const el of elements) {
    const tags: Record<string, string> = el?.tags ?? {};
    const raw = tags['maxheight'] ?? tags['maxheight:physical'];
    const clearanceM = parseMaxheight(raw);
    if (clearanceM === null) continue;
    const id = `osm-${el.type}-${el.id}`;
    if (el.type === 'node') {
      push(id, el.lat, el.lon, clearanceM, raw);
    } else if (el.type === 'way') {
      const geom: any[] = Array.isArray(el.geometry) ? el.geometry : [];
      if (geom.length) {
        for (const g of geom) push(id, g?.lat, g?.lon, clearanceM, raw);
      } else {
        push(id, el.center?.lat, el.center?.lon, clearanceM, raw);
      }
    }
  }
  return out;
}

export interface LowBridgeFetchResult {
  candidates: LowBridgeCandidate[];
  // null on success — including a genuine zero-result
  // answer. A message when the lookup itself failed, so the
  // caller can tell "no tagged bridges found" apart from
  // "couldn't check": a failed check must never trigger a
  // false all-clear.
  error: string | null;
  aborted?: boolean;
}

// Fetch every parseable maxheight candidate along the route
// corridor (see lowBridgeCorridorQuery for the query
// shape). The caller runs this asynchronously after a route
// is applied, so the generous per-attempt timeout (the old
// app's 45 s: Overpass's own 30 s execution cap plus queue
// room) never blocks planning — a slow answer still lands
// in time to warn miles ahead, and a failed one simply
// leaves the route unchecked.
export async function fetchLowBridgeCandidates(
  coords: Coord[],
  cum: number[],
  externalSignal?: AbortSignal,
): Promise<LowBridgeFetchResult> {
  const query = lowBridgeCorridorQuery(coords, cum);
  if (!query) return { candidates: [], error: null };
  let lastError = 'Low-bridge data lookup failed';
  for (const url of OVERPASS_ENDPOINTS) {
    if (externalSignal?.aborted) {
      return { candidates: [], error: null, aborted: true };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    const onExternalAbort = () => controller.abort();
    externalSignal?.addEventListener?.('abort', onExternalAbort);
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          // Overpass rejects generic library user agents
          // with 406; the app identifies itself, per the
          // usage policy.
          'User-Agent': 'HammerLaneCo/2.1',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!resp.ok) {
        lastError = `Low-bridge data server error (${resp.status})`;
        continue;
      }
      const data = await resp.json();
      const elements = Array.isArray(data?.elements) ? data.elements : [];
      return { candidates: elementsToCandidates(elements), error: null };
    } catch {
      if (externalSignal?.aborted) {
        return { candidates: [], error: null, aborted: true };
      }
      lastError = 'Low-bridge data lookup timed out or failed';
    } finally {
      clearTimeout(timer);
      externalSignal?.removeEventListener?.('abort', onExternalAbort);
    }
  }
  return { candidates: [], error: lastError };
}

// Full corridor check for one route: fetch candidates, then
// filter to the low bridges the route passes under.
export async function checkRouteLowBridges(
  index: RouteProjector,
  coords: Coord[],
  cum: number[],
  heightM: number,
  externalSignal?: AbortSignal,
): Promise<{
  bridges: LowBridgePoint[];
  error: string | null;
  aborted?: boolean;
}> {
  const { candidates, error, aborted } = await fetchLowBridgeCandidates(
    coords,
    cum,
    externalSignal,
  );
  if (aborted) return { bridges: [], error: null, aborted: true };
  if (error) return { bridges: [], error };
  return {
    bridges: lowBridgesOnRoute(index, candidates, heightM),
    error: null,
  };
}
