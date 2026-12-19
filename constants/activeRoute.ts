// Shared snapshot of the planned truck route.
//
// The route itself lives in the Map screen's state (routeCoords/routeInfo).
// This module mirrors it — the same lightweight module pattern as
// pendingNav.ts — so other tabs can read the route without prop drilling or
// a global store. The Map screen refreshes the mirror whenever its route
// changes and clears it when the route is cleared. The Fuel tab uses it for
// its "fuel along my route" list.

export interface RouteCoord {
  latitude: number;
  longitude: number;
}

export interface ActiveRoute {
  coords: RouteCoord[];
  // cumulativeMi[i] = distance along the route from its start to coords[i].
  cumulativeMi: number[];
  miles: number;
  minutes: number;
}

let current: ActiveRoute | null = null;

// Same haversine the Map screen uses (map.tsx distMi).
export function distMi(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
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

// Pure builder (build #17): same cumulative-distance math as the
// mirror below, but returns the snapshot without touching the shared
// one — the low-bridge corridor check needs to project onto route
// options that are not (yet) the active route.
export function buildActiveRoute(
  coords: RouteCoord[],
  info: { miles: number; minutes: number },
): ActiveRoute | null {
  if (coords.length < 2) return null;
  const cumulativeMi = new Array<number>(coords.length);
  cumulativeMi[0] = 0;
  for (let i = 1; i < coords.length; i++) {
    cumulativeMi[i] =
      cumulativeMi[i - 1] +
      distMi(
        coords[i - 1].latitude,
        coords[i - 1].longitude,
        coords[i].latitude,
        coords[i].longitude,
      );
  }
  return { coords, cumulativeMi, miles: info.miles, minutes: info.minutes };
}

// Interpolated point at an along-route distance (miles from the
// route's start), clamped to the route's ends. Same binary-search
// interpolation the Map screen's shield placement uses inline.
export function coordAtAlong(route: ActiveRoute, alongMi: number): RouteCoord {
  const { coords, cumulativeMi } = route;
  const last = coords.length - 1;
  if (last <= 0 || alongMi <= 0) return coords[0];
  if (alongMi >= cumulativeMi[last]) return coords[last];
  let lo = 0;
  let hi = last;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cumulativeMi[mid] < alongMi) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(1, lo);
  const span = cumulativeMi[i] - cumulativeMi[i - 1] || 1;
  const t = Math.min(1, Math.max(0, (alongMi - cumulativeMi[i - 1]) / span));
  const a = coords[i - 1];
  const b = coords[i];
  return {
    latitude: a.latitude + (b.latitude - a.latitude) * t,
    longitude: a.longitude + (b.longitude - a.longitude) * t,
  };
}

// Initial bearing (degrees clockwise from north) from a to b.
export function bearingDeg(a: RouteCoord, b: RouteCoord): number {
  const la1 = (a.latitude * Math.PI) / 180;
  const la2 = (b.latitude * Math.PI) / 180;
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
  const x = Math.sin(dLng) * Math.cos(la2);
  const y =
    Math.cos(la1) * Math.sin(la2) -
    Math.sin(la1) * Math.cos(la2) * Math.cos(dLng);
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}

export function setActiveRoute(
  coords: RouteCoord[],
  info: { miles: number; minutes: number },
): void {
  current = buildActiveRoute(coords, info);
}

export function clearActiveRoute(): void {
  current = null;
}

export function getActiveRoute(): ActiveRoute | null {
  return current;
}

// How far off the route line a stop may be and still count as "along the
// route" — matches the Map screen's "Along my route only" POI filter (~3 mi).
export const ALONG_ROUTE_TOLERANCE_MI = 3;

export interface RouteProjection {
  // Distance from the route's start to the route point nearest the given point.
  alongMi: number;
  // Straight-line distance from the given point to that nearest route point.
  offMi: number;
}

// Build #80 (item 5): the signed twin of RouteProjection — which
// SIDE of the direction of travel the point sits on, for the POI
// side callouts ("Flying J, 5 miles, on the right"). Sign
// convention (verified against the flat frame below): heading
// north, a point EAST of the road gives a negative signedOffMi —
// negative = RIGHT of travel, positive = LEFT. Zero when no
// segment won the fine pass (side unknown — callers must say
// nothing rather than guess).
export interface RouteProjectionSigned extends RouteProjection {
  signedOffMi: number;
}

// Build #80 (item 5): side from a signed offset, with the honesty
// deadband — under ~0.02 mi (~105 ft) the point is effectively ON
// the road line and no side is claimed.
export function sideOfRoute(
  signedOffMi: number,
): 'left' | 'right' | null {
  if (!isFinite(signedOffMi) || Math.abs(signedOffMi) < 0.02) return null;
  return signedOffMi < 0 ? 'right' : 'left';
}

// Evenly spaced sample points along the route — used to chain radius
// lookups down the whole line (POI route-corridor loading), so a long
// run gets coverage along its full length instead of only near the
// start. Spacing widens past targetSpacingMi only when the route is so
// long that maxSamples would otherwise be exceeded.
export function sampleAlongRoute(
  route: ActiveRoute,
  targetSpacingMi = 25,
  maxSamples = 40,
): RouteCoord[] {
  const { coords, cumulativeMi, miles } = route;
  if (coords.length === 0) return [];
  if (coords.length === 1 || miles <= 0) return [coords[0]];
  const spacing = Math.max(targetSpacingMi, miles / Math.max(1, maxSamples - 1));
  const samples: RouteCoord[] = [coords[0]];
  let nextAt = spacing;
  for (let i = 1; i < coords.length; i++) {
    if (cumulativeMi[i] >= nextAt) {
      samples.push(coords[i]);
      nextAt += spacing;
    }
  }
  const last = coords[coords.length - 1];
  if (samples[samples.length - 1] !== last) samples.push(last);
  return samples;
}

// Build #82 (item 1): LOCAL projection — the along-position of
// the point on the route, searching only the segments within
// ±windowMi of a hint along-position. The motion tick runs
// this at 20 Hz to pin the gliding badge laterally onto the
// line without paying projectOntoRouteSigned's full-route
// coarse pass, and the hint (the accepted snap along) keeps
// the search on the truck's own stretch of road even where
// the route doubles back near itself. Same local flat frame
// as projectOntoRouteSigned. Returns the hint unchanged when
// the route is degenerate or the window holds no segment.
export function projectAlongNear(
  route: ActiveRoute,
  latitude: number,
  longitude: number,
  hintAlongMi: number,
  windowMi: number,
): number {
  const { coords, cumulativeMi } = route;
  const last = coords.length - 1;
  if (last < 1) return hintAlongMi;
  const lo = hintAlongMi - windowMi;
  const hi = hintAlongMi + windowMi;
  // First segment index whose END is past lo (binary search on
  // cumulativeMi), and the last whose START is before hi.
  let a = 1;
  let b = last;
  while (a < b) {
    const mid = (a + b) >> 1;
    if (cumulativeMi[mid] < lo) a = mid + 1;
    else b = mid;
  }
  const from = Math.max(1, a);
  let c = from;
  let d = last;
  while (c < d) {
    const mid = (c + d + 1) >> 1;
    if (cumulativeMi[mid - 1] <= hi) c = mid;
    else d = mid - 1;
  }
  const to = Math.min(last, Math.max(from, c));
  const cosLat = Math.cos((latitude * Math.PI) / 180);
  let bestAlong = hintAlongMi;
  let bestOff = Infinity;
  for (let i = from; i <= to; i++) {
    const p = coords[i - 1];
    const q = coords[i];
    const ax = (p.longitude - longitude) * cosLat * 69.0;
    const ay = (p.latitude - latitude) * 69.0;
    const bx = (q.longitude - longitude) * cosLat * 69.0;
    const by = (q.latitude - latitude) * 69.0;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? -(ax * dx + ay * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const px = ax + t * dx;
    const py = ay + t * dy;
    const dist = px * px + py * py;
    if (dist < bestOff) {
      bestOff = dist;
      bestAlong =
        cumulativeMi[i - 1] + t * (cumulativeMi[i] - cumulativeMi[i - 1]);
    }
  }
  return bestAlong;
}

// Projects a point onto the route using sampled shape points — the same
// sampling approach as the Map screen's poiVisible() check. Sample density
// is capped so projecting every bundled stop stays cheap.
export function projectOntoRoute(
  route: ActiveRoute,
  latitude: number,
  longitude: number,
): RouteProjection {
  const p = projectOntoRouteSigned(route, latitude, longitude);
  return { alongMi: p.alongMi, offMi: p.offMi };
}

// Build #80 (item 5): projectOntoRoute with the winning segment's
// signed cross-track offset (see RouteProjectionSigned). The math
// is projectOntoRoute's own, plus the cross product tracked
// through the fine pass.
export function projectOntoRouteSigned(
  route: ActiveRoute,
  latitude: number,
  longitude: number,
): RouteProjectionSigned {
  const { coords, cumulativeMi } = route;
  if (coords.length === 0) return { alongMi: 0, offMi: Infinity, signedOffMi: 0 };
  // Coarse pass: nearest SAMPLED vertex (at most ~2000 samples) —
  // used only to bound the fine pass below. Vertex distance alone is
  // NOT the off-route distance: on a straight highway the shape
  // vertices can sit miles apart, so a truck dead-center on the road
  // can be >0.2 mi from every vertex. (This function used to return
  // exactly that vertex distance, which made the navigation
  // off-route check announce "Rerouting" on a loop — Nov 7, 2026.)
  const step = Math.max(1, Math.floor(coords.length / 2000));
  let bestIdx = 0;
  let bestVertex = Infinity;
  for (let i = 0; i < coords.length; i += step) {
    const d = distMi(latitude, longitude, coords[i].latitude, coords[i].longitude);
    if (d < bestVertex) {
      bestVertex = d;
      bestIdx = i;
    }
  }
  const last = coords.length - 1;
  const dLast = distMi(latitude, longitude, coords[last].latitude, coords[last].longitude);
  if (dLast < bestVertex) {
    bestVertex = dLast;
    bestIdx = last;
  }
  // Fine pass: true point-to-segment distance over the segments
  // around the nearest vertex. The closest segment always touches a
  // vertex within one coarse step of the sampled winner; ±2 steps of
  // margin is generous.
  const win = 2 * step + 2;
  const from = Math.max(1, bestIdx - win);
  const to = Math.min(last, bestIdx + win);
  const cosLat = Math.cos((latitude * Math.PI) / 180);
  let bestOff = bestVertex;
  let bestAlong = cumulativeMi[bestIdx];
  let bestSigned = 0;
  for (let i = from; i <= to; i++) {
    const a = coords[i - 1];
    const b = coords[i];
    // Local flat frame in miles, origin at the given point.
    const ax = (a.longitude - longitude) * cosLat * 69.0;
    const ay = (a.latitude - latitude) * 69.0;
    const bx = (b.longitude - longitude) * cosLat * 69.0;
    const by = (b.latitude - latitude) * 69.0;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? -(ax * dx + ay * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const px = ax + t * dx;
    const py = ay + t * dy;
    const d = Math.sqrt(px * px + py * py);
    if (d < bestOff) {
      bestOff = d;
      bestAlong =
        cumulativeMi[i - 1] + t * (cumulativeMi[i] - cumulativeMi[i - 1]);
      // Signed offset of the POINT from this segment: cross of
      // the travel direction with (point − a), normalized.
      // Frame origin is the point, so (point − a) = (−ax, −ay)
      // and cross = −dx·ay + dy·ax. Heading north with the
      // point east of the road gives cross < 0 = RIGHT (see
      // RouteProjectionSigned).
      if (len2 > 0) {
        bestSigned = (-dx * ay + dy * ax) / Math.sqrt(len2);
      }
    }
  }
  return { alongMi: bestAlong, offMi: bestOff, signedOffMi: bestSigned };
}
