// Road furniture layer (build #95, items 9 + 10, Austin,
// Dec 20, 2026): two OpenStreetMap-sourced facts about the
// road AHEAD on the planned route —
//
//  9. EXIT RAMP ADVISORY SPEEDS: the `maxspeed:advisory`
//     tag on the ramp ways (highway=motorway_link) of the
//     exit a maneuver takes. Shown in the banner from 1.5 mi
//     before the exit. Where OSM carries no advisory tag,
//     NOTHING is shown — a ramp speed is never estimated or
//     guessed.
// 10. STOP-SIGN + TRAFFIC-LIGHT MARKERS: nodes tagged
//     highway=stop / highway=traffic_signals ON the route
//     line, drawn as small markers ahead. LOCATION ONLY —
//     OSM carries no live signal phase (SPaT feeds do not
//     exist for ordinary intersections), and none is shown.
//
// Same Overpass corridor pattern as constants/lowBridges.ts
// (one polyline `around` query along the route, app
// user-agent, endpoint fallbacks, abort plumbing). Parsing
// is conservative throughout: an unparseable speed is
// ignored, never rounded into existence; an ambiguous ramp
// match (two nearby ramps carrying different advisories)
// yields nothing rather than a coin flip.
//
// This module imports nothing React-Native so its pure
// functions can be exercised from a Node harness.

import {
  buildActiveRoute,
  projectOntoRoute,
  type ActiveRoute,
  type RouteCoord,
} from './activeRoute';

export interface RampAdvisoryWay {
  // OSM element id, e.g. "way-123456".
  id: string;
  // Advisory speed in mph (whole number).
  mph: number;
  points: RouteCoord[];
}

export type RoadFurnitureKind = 'signal' | 'stop';

export interface RoadFurnitureNode {
  id: string;
  kind: RoadFurnitureKind;
  latitude: number;
  longitude: number;
}

export interface RoadFurniturePoint extends RoadFurnitureNode {
  // Miles along the route to the node.
  alongMi: number;
  // Build #101 (item 7): filled in per fix by the map's
  // furnitureAhead95 memo — how far ahead of the truck the
  // point is right now, and whether it is one of the nearest
  // few inside the ~0.3 mi prominence window (those draw
  // ~2x, zoom-aware; see map.tsx). Absent on the raw
  // corridor results.
  distAheadMi?: number;
  prominent101?: boolean;
}

// How close a ramp way must pass to an exit step's point to
// be that exit's ramp (~0.15 mi — ramps braid near their
// junctions, so the band is wider than the furniture band).
export const RAMP_MATCH_TOLERANCE_MI = 0.15;

// How close a stop/signal node must sit to the route line
// to count as ON his road (~0.03 mi ≈ 48 m; the corridor
// query band is 40 m, so this keeps essentially everything
// the query returns while dropping side-street nodes the
// projection can't place on the line).
export const FURNITURE_TOLERANCE_MI = 0.03;

// Parse an OSM maxspeed:advisory value to whole mph. Returns
// null for anything unparseable — the caller shows nothing.
//   "25 mph"   explicit mph
//   "45 km/h"  explicit km/h → converted
//   "30"       bare number = km/h per the OSM spec → converted
// Sanity gate: a real ramp advisory is 5–60 mph.
export function parseAdvisorySpeedMph(raw: unknown): number | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  let mph: number | null = null;
  const mMph = s.match(/^(\d+(?:\.\d+)?)\s*mph$/);
  const mKmh = s.match(/^(\d+(?:\.\d+)?)\s*(?:km\/h|kmh|kph)$/);
  const mBare = s.match(/^(\d+(?:\.\d+)?)$/);
  if (mMph) mph = parseFloat(mMph[1]);
  else if (mKmh) mph = parseFloat(mKmh[1]) * 0.621371;
  else if (mBare) mph = parseFloat(mBare[1]) * 0.621371;
  if (mph === null || !isFinite(mph)) return null;
  const rounded = Math.round(mph);
  if (rounded < 5 || rounded > 60) return null;
  return rounded;
}

// Distance (miles) from a point to a polyline: the minimum
// over its segments, computed in a local equirectangular
// plane (plenty accurate at these scales).
function pointToPolylineMi(
  lat: number,
  lon: number,
  points: RouteCoord[],
): number {
  if (!points.length) return Infinity;
  const kx = 69.0 * Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const ky = 69.0;
  const px = lon * kx;
  const py = lat * ky;
  let best = Infinity;
  for (let i = 0; i < points.length; i++) {
    const ax = points[i].longitude * kx;
    const ay = points[i].latitude * ky;
    const vx = px - ax;
    const vy = py - ay;
    const d0 = Math.hypot(vx, vy);
    if (d0 < best) best = d0;
    if (i + 1 >= points.length) break;
    const bx = points[i + 1].longitude * kx;
    const by = points[i + 1].latitude * ky;
    const abx = bx - ax;
    const aby = by - ay;
    const len2 = abx * abx + aby * aby;
    const t =
      len2 > 0
        ? Math.max(0, Math.min(1, (vx * abx + vy * aby) / len2))
        : 0;
    const dx = vx - t * abx;
    const dy = vy - t * aby;
    const d = Math.hypot(dx, dy);
    if (d < best) best = d;
  }
  return best;
}

// The advisory speed for one exit step, or null. The nearest
// ramp way within tolerance wins — UNLESS another way with a
// DIFFERENT speed is nearly as close (within 1.5× the
// nearest distance): braided ramps make that a guess, and a
// guessed ramp speed is worse than none.
export function matchRampAdvisory(
  ways: RampAdvisoryWay[],
  latitude: number,
  longitude: number,
): number | null {
  let nearest: RampAdvisoryWay | null = null;
  let nearestD = Infinity;
  for (const w of ways) {
    const d = pointToPolylineMi(latitude, longitude, w.points);
    if (d < nearestD) {
      nearestD = d;
      nearest = w;
    }
  }
  if (!nearest || nearestD > RAMP_MATCH_TOLERANCE_MI) return null;
  for (const w of ways) {
    if (w === nearest || w.mph === nearest.mph) continue;
    const d = pointToPolylineMi(latitude, longitude, w.points);
    if (d <= nearestD * 1.5 && d <= RAMP_MATCH_TOLERANCE_MI) {
      return null;
    }
  }
  return nearest.mph;
}

// Project the furniture nodes onto the route: keep the ones
// ON the line, sort by along-distance, dedupe the same kind
// mapped twice at one intersection.
export function furnitureOnRoute(
  route: ActiveRoute,
  nodes: RoadFurnitureNode[],
): RoadFurniturePoint[] {
  const hits: RoadFurniturePoint[] = [];
  for (const n of nodes) {
    const proj = projectOntoRoute(route, n.latitude, n.longitude);
    if (proj.offMi > FURNITURE_TOLERANCE_MI) continue;
    hits.push({ ...n, alongMi: proj.alongMi });
  }
  hits.sort((a, z) => a.alongMi - z.alongMi);
  const out: RoadFurniturePoint[] = [];
  for (const h of hits) {
    const prev = out[out.length - 1];
    if (prev && prev.kind === h.kind && h.alongMi - prev.alongMi < 0.02) {
      continue;
    }
    out.push(h);
  }
  return out;
}

// ---- Overpass corridor fetch --------------------------------

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

// ONE corridor query for both items: advisory-tagged ramp
// ways within 300 m of the route line (geometry out, for the
// step matching), and stop/signal nodes within 40 m of it.
// The line is the route simplified exactly as the low-bridge
// query simplifies it (a point every ~0.4 mi, capped).
export function roadFurnitureCorridorQuery(
  route: ActiveRoute,
): string | null {
  const { coords, cumulativeMi, miles } = route;
  if (coords.length < 2) return null;
  const spacing = Math.max(0.4, miles / 240);
  const pts: RouteCoord[] = [coords[0]];
  let nextAt = spacing;
  for (let i = 1; i < coords.length; i++) {
    if (cumulativeMi[i] >= nextAt) {
      pts.push(coords[i]);
      nextAt += spacing;
    }
  }
  const last = coords[coords.length - 1];
  if (pts[pts.length - 1] !== last) pts.push(last);
  const line = pts
    .map((c) => `${c.latitude.toFixed(5)},${c.longitude.toFixed(5)}`)
    .join(',');
  return (
    `[out:json][timeout:30];` +
    `(way["highway"="motorway_link"]["maxspeed:advisory"](around:300,${line});` +
    `node["highway"="traffic_signals"](around:40,${line});` +
    `node["highway"="stop"](around:40,${line}););out geom 800;`
  );
}

export interface RoadFurnitureFetchResult {
  rampWays: RampAdvisoryWay[];
  nodes: RoadFurnitureNode[];
  // null on success — including a genuine zero-result answer.
  error: string | null;
  aborted?: boolean;
}

export async function fetchRoadFurniture(
  route: ActiveRoute,
  externalSignal?: AbortSignal,
): Promise<RoadFurnitureFetchResult> {
  const query = roadFurnitureCorridorQuery(route);
  if (!query) return { rampWays: [], nodes: [], error: null };
  let lastError = 'Road furniture data lookup failed';
  for (const url of OVERPASS_ENDPOINTS) {
    if (externalSignal?.aborted) {
      return { rampWays: [], nodes: [], error: null, aborted: true };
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
          // Overpass rejects generic library user agents with
          // 406; the app identifies itself, per the usage
          // policy.
          'User-Agent': 'HammerLaneCo/2.1',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!resp.ok) {
        lastError = `Road furniture data server error (${resp.status})`;
        continue;
      }
      const data = await resp.json();
      const elements = Array.isArray(data?.elements) ? data.elements : [];
      const rampWays: RampAdvisoryWay[] = [];
      const nodes: RoadFurnitureNode[] = [];
      for (const el of elements) {
        const tags: Record<string, string> = el?.tags ?? {};
        if (el.type === 'way') {
          const mph = parseAdvisorySpeedMph(tags['maxspeed:advisory']);
          if (mph === null) continue;
          const geom: any[] = Array.isArray(el.geometry)
            ? el.geometry
            : [];
          const points = geom
            .filter(
              (g) =>
                typeof g?.lat === 'number' && typeof g?.lon === 'number',
            )
            .map((g) => ({ latitude: g.lat, longitude: g.lon }));
          if (points.length < 2) continue;
          rampWays.push({ id: `osm-way-${el.id}`, mph, points });
        } else if (el.type === 'node') {
          if (typeof el.lat !== 'number' || typeof el.lon !== 'number') {
            continue;
          }
          const hw = tags['highway'];
          if (hw === 'traffic_signals') {
            nodes.push({
              id: `osm-node-${el.id}`,
              kind: 'signal',
              latitude: el.lat,
              longitude: el.lon,
            });
          } else if (hw === 'stop') {
            nodes.push({
              id: `osm-node-${el.id}`,
              kind: 'stop',
              latitude: el.lat,
              longitude: el.lon,
            });
          }
        }
      }
      return { rampWays, nodes, error: null };
    } catch {
      if (externalSignal?.aborted) {
        return { rampWays: [], nodes: [], error: null, aborted: true };
      }
      lastError = 'Road furniture data lookup timed out or failed';
    } finally {
      clearTimeout(timer);
      externalSignal?.removeEventListener?.('abort', onExternalAbort);
    }
  }
  return { rampWays: [], nodes: [], error: lastError };
}

// Convenience for callers holding raw coords (the low-bridge
// module's shape): build the route, fetch, and project the
// furniture in one call.
export async function checkRouteRoadFurniture(
  coords: RouteCoord[],
  info: { miles: number; minutes: number },
  externalSignal?: AbortSignal,
): Promise<{
  rampWays: RampAdvisoryWay[];
  furniture: RoadFurniturePoint[];
  error: string | null;
  aborted?: boolean;
}> {
  const route = buildActiveRoute(coords, info);
  if (!route) return { rampWays: [], furniture: [], error: null };
  const res = await fetchRoadFurniture(route, externalSignal);
  if (res.aborted) {
    return { rampWays: [], furniture: [], error: null, aborted: true };
  }
  if (res.error) {
    return { rampWays: [], furniture: [], error: res.error };
  }
  return {
    rampWays: res.rampWays,
    furniture: furnitureOnRoute(route, res.nodes),
    error: null,
  };
}
