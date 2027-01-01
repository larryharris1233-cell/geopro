// Geo math + formatting for the FRESH app. Pure functions,
// no React, no I/O — everything here is unit-testable and is
// covered by tests/geo.test.ts. One home for every distance
// the app shows, so two displays can never compute the same
// fact two ways (design rule 1: one source for every fact).

export interface Coord {
  latitude: number;
  longitude: number;
}

export const METERS_PER_MILE = 1609.344;
const EARTH_R_M = 6371000;

const toRad = (d: number) => (d * Math.PI) / 180;

export function haversineM(a: Coord, b: Coord): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.latitude)) *
      Math.cos(toRad(b.latitude)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * EARTH_R_M * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Initial bearing from a to b, degrees clockwise from north, 0..360. */
export function bearingDeg(a: Coord, b: Coord): number {
  const dLng = toRad(b.longitude - a.longitude);
  const y = Math.sin(dLng) * Math.cos(toRad(b.latitude));
  const x =
    Math.cos(toRad(a.latitude)) * Math.sin(toRad(b.latitude)) -
    Math.sin(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.cos(dLng);
  const brg = (Math.atan2(y, x) * 180) / Math.PI;
  return (brg + 360) % 360;
}

/** Shortest absolute difference between two headings, 0..180. */
export function headingDeltaDeg(a: number, b: number): number {
  const d = Math.abs(((a - b) % 360 + 360) % 360);
  return d > 180 ? 360 - d : d;
}

// ---------- Facing (facing fix step, Dec 25, 2026) ----------
// Austin + Grant's rule: the truck faces where it is going,
// anchored on the FRONT of the truck — the pinpoint is the
// center of the front, "right down the front of the grill,
// in between the headlights" — pointing the same way a
// compass points. Rolling, the facing follows the course;
// stopped (even parked at a distribution center), it follows
// the phone's compass, because his phone faces in front of
// him and the truck sits in front of him on screen. These
// are the pure pieces of that math — one home, unit-tested
// in tests/facing.test.ts — so the two map displays can
// never compute the facing two different ways.

/** Normalize any degree value to 0..360. */
export function wrapDeg(d: number): number {
  return ((d % 360) + 360) % 360;
}

/** Shortest SIGNED arc from one heading to another, −180..180. */
export function signedDeltaDeg(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180;
}

/**
 * Move `prev` toward `target` along the shortest arc by at
 * most `maxStepDeg`. Never overshoots: when the remaining
 * arc fits inside the step, the result is the target itself.
 * This is what keeps the facing smooth going down the road —
 * the truck eases onto a new heading instead of snapping.
 */
export function smoothHeadingDeg(prev: number, target: number, maxStepDeg: number): number {
  const delta = signedDeltaDeg(prev, target);
  if (Math.abs(delta) <= maxStepDeg) return wrapDeg(target);
  return wrapDeg(prev + Math.sign(delta) * Math.max(0, maxStepDeg));
}

/**
 * Low-pass blend toward a target heading (magnetometer
 * readings jitter; the compass source blends each new
 * reading in by `alpha` of the remaining arc).
 */
export function blendHeadingDeg(prev: number, target: number, alpha: number): number {
  return wrapDeg(prev + signedDeltaDeg(prev, target) * Math.min(1, Math.max(0, alpha)));
}

// ---------- Facing softening (soften step, Dec 25, 2026) ----------
// Austin field-tested the facing fix the same afternoon it
// shipped (Dec 25, 2026, 5:01 PM CT): the DIRECTION is
// right — truck aligned with the road, front leading,
// Grant's front-anchored pinpoint — but the truck SHAKES:
// "Too touchy. Truck shaking. I like what my son Grant
// said. But let's not shake the truck like crazy. Soften
// it up so it dont shake." The picker above is untouched
// (which source owns the facing, and the exact target it
// names, stay exactly as shipped); what changes is how the
// SHOWN facing chases that target:
//   1. a DEADBAND — a target within a few degrees of the
//      shown facing is no target at all, so compass/GPS
//      wiggle never moves the truck, parked or rolling;
//   2. a SLOWER EASE — the shown facing turns at most
//      ~55 deg/s (was 120), capped per update, so a real
//      turn reads as a calm swing, never a snap or a buzz.
// The standard: the truck sits STEADY — no visible shaking
// — while still ending up facing the right way (within the
// band, the same few degrees Austin already accepted as
// phone-compass calibration territory).

/** Heading wiggle inside this many degrees never moves the truck. */
export const FACING_DEADBAND_DEG = 3;
/** Top turn rate of the shown facing, degrees per second. */
export const FACING_EASE_DEG_PER_SEC = 55;
/** Per-update cap on the shown facing's turn, degrees. */
export const FACING_EASE_MAX_STEP_DEG = 30;

/**
 * The target after the deadband: a target inside the band
 * of the shown heading pulls NOTHING (the shown heading is
 * returned unchanged); a target outside the band is pulled
 * back by the band, so the chase starts at the band's edge
 * and the shown facing settles one band short of a steady
 * target — continuous, no jump when the target crosses in
 * or out of the band.
 */
export function deadbandTargetDeg(shownDeg: number, targetDeg: number, deadbandDeg: number): number {
  const delta = signedDeltaDeg(shownDeg, targetDeg);
  if (Math.abs(delta) <= deadbandDeg) return wrapDeg(shownDeg);
  return wrapDeg(shownDeg + Math.sign(delta) * (Math.abs(delta) - deadbandDeg));
}

/**
 * One softened facing step: deadband the target against the
 * shown heading, then ease onto the result with the slowed
 * cap. `dtSec` is the wall time since the previous step.
 */
export function softenFacingDeg(prevDeg: number, targetDeg: number, dtSec: number): number {
  const eff = deadbandTargetDeg(prevDeg, targetDeg, FACING_DEADBAND_DEG);
  const cap = Math.min(
    FACING_EASE_MAX_STEP_DEG,
    FACING_EASE_DEG_PER_SEC * Math.max(0, dtSec),
  );
  return smoothHeadingDeg(prevDeg, eff, cap);
}

export interface FacingInput {
  speedMph: number;
  /** Route-projection bearing when he is on the road (else null). */
  routeBearingDeg: number | null;
  /** GPS course from the latest fix (else null). */
  gpsCourseDeg: number | null;
  /** Device compass heading (else null — no magnetometer). */
  compassDeg: number | null;
  /** The facing currently shown (the held fallback). */
  heldDeg: number;
}

/**
 * Pick the facing the truck should turn toward.
 * Rolling (≥ 2 mph): the road's own bearing first (it is
 * smoother than raw GPS course), then GPS course, then the
 * compass, then what is already shown.
 * Stopped: the phone's compass — the direction HE faces —
 * wins; without a compass the shown facing simply holds.
 */
export function pickFacingDeg(i: FacingInput): number {
  if (i.speedMph >= 2) {
    return i.routeBearingDeg ?? i.gpsCourseDeg ?? i.compassDeg ?? i.heldDeg;
  }
  return i.compassDeg ?? i.heldDeg;
}

/**
 * The rig's drawn rotation on a map picture: facing minus
 * the map's own heading, wrapped to −180..180. When the
 * follow camera holds the map at his facing, this is zero
 * and the truck points UP — front (grill, headlights,
 * windshield) at the top, the pinpoint leading.
 */
export function drawnRotationDeg(facingDeg: number, mapHeadingDeg: number): number {
  return ((facingDeg - mapHeadingDeg + 540) % 360) - 180;
}

// ---------- Parked heading hold (Dec 27, 2026;
// FIX step, Dec 28, 2026) ----------
// Austin's field catch (Dec 27, 2026, 9:54 PM CT — three
// screenshots at home, parked): the heading letter swung
// S -> NE -> N inside a minute while he sat still, and
// the CAB swung with it while the trailer — which only
// ever steps on real movement — stayed put, twisting the
// rig apart to ~90°. "Can we keep truck and trailer
// together and not turn like in the pictures." The facing
// picker above has owned a stopped truck's facing to the
// phone compass since the facing step (Dec 25, 2026),
// and a parked phone's compass wanders — that wander is
// what tears the rig apart (he confirmed it dates from
// the dial/compass-facing builds, not from the trailer
// path step). A parked truck cannot turn its cab without
// moving, so while the rig has not actually moved, the
// WHOLE rig — cab and trailer together — holds the
// heading it settled at: the cab does not chase compass
// wander.
//
// REPEAT FAILURE (FIX step, Dec 28, 2026): the hold as
// first shipped released on 0.5 m of travel from its
// anchor — and a parked phone's GPS fixes wander by
// METERS, so ordinary jitter traveled "past the anchor"
// fix after fix and re-seated the settled heading on
// whatever the wandering compass said that second. The
// hold leaked exactly where it was meant to hold:
// Austin closed and reopened the app parked (Dec 28,
// 2:24 PM CT) and the rig came up twisted, letter E,
// cab ~90° off the trailer; on the Voice build the
// white car hauler sat with its cab swung 30–45° off
// its trailer, compass wandering NE at a standstill
// (3:13 PM), and again sideways at idle (5:06 PM, E).
// The trailer path stepping on the same jitter (the
// kingpin orbiting the GPS anchor as the bearing swung)
// was the second half of the tear. The hold is now
// SPEED-GATED, the way the facing picker already splits
// the world: while the rig is stopped (speed < 2 mph —
// the picker's own stopped threshold), the settled
// heading stands UNCONDITIONALLY and the anchor follows
// the rig, so parked drift can never accumulate toward
// a release; and a release while rolling needs TWO
// consecutive rolling fixes traveled past the anchor,
// so a single GPS speed spike in a parking spot can
// never re-seat the heading either. Turn signals and
// 4-ways are a separate system (constants/signalDisplay)
// and are not touched by the hold.

/** Travel from the anchor that counts as really moving, meters. */
export const PARKED_HEADING_ANCHOR_M = 0.5;

/** Speed under which the rig counts as stopped for the hold (the facing picker's own threshold). */
export const PARKED_HOLD_STOPPED_MPH = 2;

/** Rolling fixes past the anchor a release takes — one spike never releases. */
export const PARKED_HOLD_RELEASE_FIXES = 2;

export interface ParkedHeadingState {
  /** The position the held heading was settled at. */
  anchor: Coord;
  /** The settled heading the whole rig holds while parked. */
  headingDeg: number;
  /** Consecutive rolling fixes seen past the anchor. */
  releaseStreak: number;
  /**
   * SlimBarZoom (Jan 1, 2027): the direction of travel
   * from the anchor the current release streak is
   * showing, and how far out it had gotten. A release
   * now also needs the streak to keep moving the SAME
   * WAY and FARTHER OUT — parked GPS jitter hops around
   * the anchor in changing directions and satisfied the
   * bare two-fix count, re-seating the settled heading
   * onto a wandering course and twisting the parked rig
   * (Austin's Dec 31 screenshots). Optional so older
   * state literals keep compiling; absent reads as "no
   * streak direction yet".
   */
  releaseDirDeg?: number | null;
  /** Farthest distance from the anchor the current streak has shown. */
  releaseDistM?: number;
}

/** A parked hold born at the rig's settled heading. */
export function initParkedHeading(pos: Coord, headingDeg: number): ParkedHeadingState {
  return {
    anchor: pos,
    headingDeg: wrapDeg(headingDeg),
    releaseStreak: 0,
    releaseDirDeg: null,
    releaseDistM: 0,
  };
}

/**
 * One parked-hold step.
 * STOPPED (speedMph < PARKED_HOLD_STOPPED_MPH): the
 * target is ignored outright — the settled heading
 * stands (held: true) and the anchor follows the rig to
 * `pos` with the heading unchanged, so GPS drift while
 * parked can never accumulate past the anchor and
 * spring the hold open.
 * ROLLING: a fix within PARKED_HEADING_ANCHOR_M of the
 * anchor still holds (and clears the streak). A fix
 * past the anchor builds the release streak; only the
 * PARKED_HOLD_RELEASE_FIXES-th consecutive such fix
 * accepts the target as the new settled heading at the
 * new anchor (held: false). SlimBarZoom (Jan 1, 2027):
 * the streak's fixes must also agree in direction
 * (within 60°) and keep getting farther from the
 * anchor — jitter hopping around the anchor restarts
 * the streak instead of completing it.
 */
export function stepParkedHeading(
  state: ParkedHeadingState,
  pos: Coord,
  targetDeg: number,
  speedMph: number,
): { state: ParkedHeadingState; headingDeg: number; held: boolean } {
  if (speedMph < PARKED_HOLD_STOPPED_MPH) {
    if (
      state.anchor === pos &&
      state.releaseStreak === 0 &&
      (state.releaseDirDeg ?? null) === null &&
      (state.releaseDistM ?? 0) === 0
    ) {
      return { state, headingDeg: state.headingDeg, held: true };
    }
    return {
      state: {
        anchor: pos,
        headingDeg: state.headingDeg,
        releaseStreak: 0,
        releaseDirDeg: null,
        releaseDistM: 0,
      },
      headingDeg: state.headingDeg,
      held: true,
    };
  }
  const distM = haversineM(state.anchor, pos);
  if (distM <= PARKED_HEADING_ANCHOR_M) {
    if (
      state.releaseStreak === 0 &&
      (state.releaseDirDeg ?? null) === null &&
      (state.releaseDistM ?? 0) === 0
    ) {
      return { state, headingDeg: state.headingDeg, held: true };
    }
    return {
      state: {
        anchor: state.anchor,
        headingDeg: state.headingDeg,
        releaseStreak: 0,
        releaseDirDeg: null,
        releaseDistM: 0,
      },
      headingDeg: state.headingDeg,
      held: true,
    };
  }
  // Past the anchor at rolling speed. SlimBarZoom
  // (Jan 1, 2027): the streak only counts fixes that
  // keep moving the SAME WAY (within 60° of the streak's
  // direction) and FARTHER OUT (no more than 0.5 m of
  // slack) — a genuine pull-away does both by
  // construction; parked jitter, which hops around the
  // anchor in changing directions at changing radii,
  // restarts the streak instead of completing it.
  const dirDeg = flatBearingDeg(state.anchor, pos);
  const prevDir = state.releaseDirDeg ?? null;
  const prevDist = state.releaseDistM ?? 0;
  const consistent =
    prevDir === null ||
    (Math.abs(signedDeltaDeg(dirDeg, prevDir)) <= 60 &&
      distM >= prevDist - 0.5);
  const streak = consistent ? state.releaseStreak + 1 : 1;
  if (streak < PARKED_HOLD_RELEASE_FIXES) {
    return {
      state: {
        anchor: state.anchor,
        headingDeg: state.headingDeg,
        releaseStreak: streak,
        releaseDirDeg: dirDeg,
        releaseDistM: consistent ? Math.max(prevDist, distM) : distM,
      },
      headingDeg: state.headingDeg,
      held: true,
    };
  }
  const next = initParkedHeading(pos, targetDeg);
  return { state: next, headingDeg: next.headingDeg, held: false };
}

/** Decode an encoded polyline at the given precision (5 = Google, 6 = Valhalla). */
export function decodePolyline(str: string, precision: 5 | 6): Coord[] {
  const factor = precision === 6 ? 1e6 : 1e5;
  const coords: Coord[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < str.length) {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = str.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    result = 0;
    shift = 0;
    do {
      byte = str.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    coords.push({ latitude: lat / factor, longitude: lng / factor });
  }
  return coords;
}

/** Cumulative along-route distance (meters) at each coord index. */
export function cumulativeDistances(coords: Coord[]): number[] {
  const out: number[] = new Array(coords.length).fill(0);
  for (let i = 1; i < coords.length; i++) {
    out[i] = out[i - 1] + haversineM(coords[i - 1], coords[i]);
  }
  return out;
}

export interface Projection {
  /** Index of the segment start the point projected onto. */
  segIndex: number;
  /** Along-route distance (m) of the projected point. */
  alongM: number;
  /** Cross-track distance (m) from the point to the route line. */
  crossM: number;
  /** The projected point itself. */
  point: Coord;
}

/**
 * Project a position onto a route polyline, searching only
 * segments near `hintIndex` (the nav engine feeds its last
 * known segment so this stays O(window), never O(route), on
 * the per-fix path). Falls back to a full scan when the hint
 * window finds nothing within `maxCrossM`.
 */
export function projectOntoRoute(
  pos: Coord,
  coords: Coord[],
  cum: number[],
  hintIndex = 0,
  windowSegs = 40,
  maxCrossM = 400,
): Projection | null {
  if (coords.length < 2) return null;
  const scan = (from: number, to: number): Projection | null => {
    let best: Projection | null = null;
    const lo = Math.max(0, from);
    const hi = Math.min(coords.length - 2, to);
    for (let i = lo; i <= hi; i++) {
      const a = coords[i];
      const b = coords[i + 1];
      // Local flat-earth frame around the segment.
      const kx = Math.cos(toRad(a.latitude)) * 111320;
      const ky = 110540;
      const ax = 0;
      const ay = 0;
      const bx = (b.longitude - a.longitude) * kx;
      const by = (b.latitude - a.latitude) * ky;
      const px = (pos.longitude - a.longitude) * kx;
      const py = (pos.latitude - a.latitude) * ky;
      const len2 = bx * bx + by * by;
      const t = len2 > 0 ? Math.max(0, Math.min(1, (px * bx + py * by) / len2)) : 0;
      const qx = ax + t * bx;
      const qy = ay + t * by;
      const cross = Math.hypot(px - qx, py - qy);
      if (!best || cross < best.crossM) {
        const segLen = cum[i + 1] - cum[i];
        best = {
          segIndex: i,
          alongM: cum[i] + t * segLen,
          crossM: cross,
          point: {
            latitude: a.latitude + (qy / ky),
            longitude: a.longitude + (qx / kx),
          },
        };
      }
    }
    return best;
  };
  const near = scan(hintIndex - 4, hintIndex + windowSegs);
  if (near && near.crossM <= maxCrossM) return near;
  return scan(0, coords.length - 2) ?? near;
}

/** Point reached by going `distM` meters from `from` along `bearingDeg`. */
export function offsetCoord(from: Coord, bearingDeg: number, distM: number): Coord {
  const brg = toRad(bearingDeg);
  const dLat = (distM * Math.cos(brg)) / 110540;
  const dLng = (distM * Math.sin(brg)) / (111320 * Math.cos(toRad(from.latitude)));
  return { latitude: from.latitude + dLat, longitude: from.longitude + dLng };
}

// ---------- Fifth-wheel trailer model (fifth wheel step,
// Dec 26, 2026) ----------
// Austin's directive (Dec 26, 2026, 1:18 PM CT, with his
// McCurdy Rd field shots): the rig rendered as ONE stiff
// piece, so through a turn the trailer swung out over the
// field. "Let's go and put a fifth wheel on that truck and
// trailer so the truck turns and the trailer follows."
// This is the classic follow-the-leader trailer model, in
// pure geo math (one home, unit-tested in
// tests/trailer.test.ts) so both map displays articulate
// the rig the same way:
//   - the KINGPIN (fifth-wheel pin) rides with the cab —
//     the parent computes its position from the GPS anchor
//     and the cab's shown facing on every fix;
//   - the trailer's rear AXLE is a free point trailing the
//     kingpin at the fixed kingpin-to-axle length L;
//   - each step, the trailer's heading becomes the
//     direction from the OLD axle point to the NEW kingpin
//     point, and the axle re-seats exactly L behind the
//     kingpin on that heading.
// That is all a real trailer does: the axle can only roll
// toward where the pin drags it. The geometry gives real
// off-tracking for free — the axle cuts INSIDE the
// kingpin's path on a turn and the rig re-straightens on
// exit — with no faked angles anywhere.

/**
 * Bearing in the app's flat local frame (the same
 * 111320 / 110540 meters-per-degree frame offsetCoord and
 * the route projection use). Over trailer-length segments
 * it sits within ~0.2° of the spherical bearing, and —
 * the point here — it is the EXACT inverse of offsetCoord:
 * a kingpin dragged in a straight line in this frame
 * measures the same heading forever, so the trailer model
 * below is self-consistent and a straight rig runs true
 * instead of slowly winding a fraction of a degree off.
 */
export function flatBearingDeg(a: Coord, b: Coord): number {
  const kx = Math.cos(toRad(a.latitude)) * 111320;
  const dx = (b.longitude - a.longitude) * kx;
  const dy = (b.latitude - a.latitude) * 110540;
  return wrapDeg((Math.atan2(dx, dy) * 180) / Math.PI);
}

export interface TrailerState {
  /** The trailer rear-axle center on the ground. */
  axle: Coord;
  /** The trailer's own heading (front of the trailer). */
  headingDeg: number;
  /** The kingpin position the state was last stepped to. */
  kingpin: Coord;
}

/** A trailer born straight behind the cab at `kingpin`. */
export function initTrailerState(
  kingpin: Coord,
  cabHeadingDeg: number,
  trailerLenM: number,
): TrailerState {
  return {
    axle: offsetCoord(kingpin, cabHeadingDeg + 180, trailerLenM),
    headingDeg: wrapDeg(cabHeadingDeg),
    kingpin,
  };
}

/**
 * One trailer step toward a new kingpin position. A
 * kingpin that has not really moved (GPS jitter while
 * parked — under a meter from the last stepped position)
 * leaves the trailer exactly as it was, so a stopped rig
 * never wiggles its trailer.
 */
export function stepTrailerModel(
  prev: TrailerState,
  kingpin: Coord,
  trailerLenM: number,
): TrailerState {
  if (haversineM(prev.kingpin, kingpin) < 1) return prev;
  const heading = flatBearingDeg(prev.axle, kingpin);
  return {
    axle: offsetCoord(kingpin, heading + 180, trailerLenM),
    headingDeg: heading,
    kingpin,
  };
}

// ---------- Path-following trailer (trailer tracking
// step, Dec 27, 2026) ----------
// Austin's field catch on the Natural build (Dec 27,
// 2026, 7:08 PM CT, red hauler, right turn onto a gravel
// road): "I made a right turn and the trailer went good
// on turn. The problem is trl. Its not on the Grey or
// the turn yet." The cab turned and the trailer hinged,
// but the trailer came out of the turn drawn over the
// FIELD — cut across the corner instead of tracking the
// road the rig had just traveled.
//
// Root cause: the pursuit step above re-seats the axle
// from the trailer's CURRENT pose toward the new pin,
// one GPS fix at a time. Its steady state on an arc is
// the true trailer circle (radius sqrt(R² − L²)) — which
// stops existing when the corner is tighter than the
// kingpin-to-axle length (a street corner at 10–13 m
// against L ≈ 12.8 m), and its per-fix steps chord
// across the inside of the corner while it hunts for
// that circle. The trailer's drawn path is a chain of
// chords, not the road.
//
// The fix is the follow-the-leader the Fifth Wheel step
// specced, done over a RECORDED PATH: every step appends
// the fifth wheel's position to a breadcrumb path,
// subdivided to at most TRAILER_PATH_SPACING_M between
// points so even a long GPS gap records a dense trail,
// and the axle is placed ON that path, exactly
// trailerLenM of path behind the pin. The axle retraces
// the ground the fifth wheel actually covered — the road
// the rig traveled — through any corner, at any radius,
// and the rig re-straightens on exit because the path
// straightens. The trailer's heading stays the hinge
// line, axle → pin, so the drawing (trailer hinged at
// the kingpin) is untouched; the articulation clamp
// still runs on the derived pose exactly as before.
// A real trailer's axle tracks a hair INSIDE the pin's
// path (true off-tracking); Austin's acceptance was the
// trailer staying over the road the rig traveled, which
// is the pin's path — that is what this model draws.

/** Spacing of the recorded fifth-wheel path, meters. */
export const TRAILER_PATH_SPACING_M = 0.5;

/** Path kept behind the axle, meters — prune margin. */
const TRAILER_PATH_KEEP_BEHIND_M = 10;

export interface TrailerPathState {
  /** Recorded fifth-wheel path, oldest first. */
  points: Coord[];
  /** Cumulative path distance at each point (meters). */
  cum: number[];
  /** The trailer pose derived from the path. */
  trailer: TrailerState;
}

/** The pose a recorded path gives for a pin at its head. */
function trailerPoseFromPath(
  points: Coord[],
  cum: number[],
  kingpin: Coord,
  trailerLenM: number,
): TrailerState {
  const headDist = cum[cum.length - 1];
  const target = headDist - trailerLenM;
  // Walk back from the head to the segment the axle sits
  // on, then interpolate along it.
  let j = cum.length - 1;
  while (j > 0 && cum[j - 1] > target) j--;
  let axle: Coord;
  if (j === 0) {
    axle = points[0];
  } else {
    const segLen = cum[j] - cum[j - 1];
    const frac = segLen > 0 ? (target - cum[j - 1]) / segLen : 0;
    const a = points[j - 1];
    const b = points[j];
    const segBearing = flatBearingDeg(a, b);
    axle = offsetCoord(a, segBearing, frac * segLen);
  }
  return {
    axle,
    headingDeg: flatBearingDeg(axle, kingpin),
    kingpin,
  };
}

/**
 * A path-following trailer born straight behind the cab:
 * the recorded path is seeded with a straight run of
 * trailer length + margin ending at the kingpin, so the
 * axle has a full path to sit on from the first fix.
 */
export function initTrailerPathState(
  kingpin: Coord,
  cabHeadingDeg: number,
  trailerLenM: number,
): TrailerPathState {
  const seedLen = trailerLenM + 30;
  const steps = Math.ceil(seedLen / TRAILER_PATH_SPACING_M);
  const points: Coord[] = [];
  const cum: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const back = seedLen - i * (seedLen / steps);
    points.push(offsetCoord(kingpin, cabHeadingDeg + 180, back));
    cum.push(i * (seedLen / steps));
  }
  return {
    points,
    cum,
    trailer: trailerPoseFromPath(points, cum, kingpin, trailerLenM),
  };
}

// ---------- Arc-recorded path (TRAILER PATH step,
// Dec 28, 2026) ----------
// Austin's #1 order (Dec 28, 2026, 5:59 PM CT, with the
// 5:57 PM screenshot — white car hauler at 30 mph, "Turn
// in 50 ft — McCurdy Rd"): "The Grey is the road just
// drove on. Some way or some how we need trailer to stay
// on the road. Before, during and after turn. Its not
// staying on past road after the turn." A REPEAT of the
// Dec 27 catch the path model above was built for — at
// road speed it still lost the road. The FIX build's
// diagnosis (fresh-fix-report.md) named three causes;
// this step works the first two, and the position watch
// in constants/navStore works the sampling:
//
//   1. THE FIX STREAM CHORDED THE CORNER. At 30 mph the
//      old watch (1 s / 5 m) handed the model one pin
//      position every ~13 m, and the subdivision below
//      interpolated the STRAIGHT chord between fixes —
//      the recorded "traveled path" itself cut ~1.5–
//      2.5 m inside the real one through a turn, and the
//      axle faithfully followed the chord off the road.
//      Two fixes land here: the watch runs dense while
//      navigating (250 ms / 1 m — a fix every ~3.4 m at
//      30 mph), and this step now interpolates an ARC
//      between fixes whenever the caller hands it the
//      bearing the rig carries at the new pin: a
//      quadratic Bézier whose end tangents are the
//      recorded path's head tangent and that bearing,
//      control point at the two tangent lines' crossing.
//      The recorded path bends the way the rig bent
//      instead of chording across the corner.
//   2. THE RECORDED PATH WAS THE EASED PIN'S PATH. The
//      pin positions arrive derived from the softened
//      facing, whose ease swings wide through a turn;
//      the arc's end tangent is that same facing, so the
//      interpolation between two eased positions follows
//      the swing's own curve rather than cutting inside
//      it — the recorded trail hugs the ground the pin
//      actually swept.
//   3. THE POSE STAYS THE AXLE→PIN LINE — DELIBERATELY.
//      The diagnosis floated posing the trailer by the
//      path tangent at the axle instead of the hinge
//      line. The turn sims built for this step
//      (tests/trailer.test.ts, at-speed section) prove
//      that pose WRONG for a rig hinged at the pin: the
//      tangent at the axle diverges from the hinge line
//      by half the bend angle, and over a 12.8 m trailer
//      that lever throws the DRAWN rear 4–6 m off the
//      road — the exact failure under repair — while the
//      hinge-line pose keeps the drawn rear on the
//      recorded axle point (≤ ~0.3 m in the same sims)
//      and the body within the sagitta a rigid trailer
//      cannot avoid (~1.0–1.7 m mid-turn, inside a
//      lane). So the heading derivation in
//      trailerPoseFromPath is UNCHANGED; what changes is
//      the fidelity of the path it derives from.

/** Turn (degrees of bearing change) below which a step
 * records the straight chord, exactly as before. */
export const TRAILER_ARC_MIN_TURN_DEG = 3;

/** A point in the flat local frame (meters east/north of
 * an origin), the frame flatXY/coordFromFlat share with
 * offsetCoord — see flatBearingDeg for why this frame. */
interface FlatXY {
  x: number;
  y: number;
}

function flatXY(origin: Coord, p: Coord): FlatXY {
  const kx = Math.cos(toRad(origin.latitude)) * 111320;
  return {
    x: (p.longitude - origin.longitude) * kx,
    y: (p.latitude - origin.latitude) * 110540,
  };
}

function coordFromFlat(origin: Coord, p: FlatXY): Coord {
  const kx = Math.cos(toRad(origin.latitude)) * 111320;
  return {
    latitude: origin.latitude + p.y / 110540,
    longitude: origin.longitude + p.x / kx,
  };
}

/** Distance from a flat-frame point to a flat-frame
 * segment (meters). */
function flatDistToSegmentM(p: FlatXY, a: FlatXY, b: FlatXY): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const wx = p.x - a.x;
  const wy = p.y - a.y;
  const len2 = vx * vx + vy * vy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2)) : 0;
  return Math.hypot(wx - t * vx, wy - t * vy);
}

/**
 * Subdivide the move from the recorded path's head to a
 * new kingpin along an ARC instead of the straight
 * chord: a quadratic Bézier that leaves the head on the
 * path's head tangent and arrives at the kingpin on
 * `endBearingDeg`, its control point where the two
 * tangent lines cross. Returns the interior + end
 * points (head excluded, kingpin last, at most
 * TRAILER_PATH_SPACING_M apart along the curve), or
 * null when the geometry is not a sane arc — near-
 * straight move, near-parallel tangents (a hairpin the
 * crossing cannot express), a crossing placed absurdly
 * (the bearings disagree with the move), or a curve
 * that strays far from its chord. Every null falls back
 * to the chord subdivision the model has always used,
 * so a bad arc can never record a worse path than the
 * chord would have.
 */
function arcSubdivision(
  head: Coord,
  headBearingDeg: number,
  kingpin: Coord,
  endBearingDeg: number,
): Coord[] | null {
  const delta = signedDeltaDeg(headBearingDeg, endBearingDeg);
  if (Math.abs(delta) < TRAILER_ARC_MIN_TURN_DEG) return null;
  const d = haversineM(head, kingpin);
  if (d < TRAILER_PATH_SPACING_M) return null;
  // Tangent-line crossing in the flat frame: solve
  // head + s·u0 = kingpin − t·u1 for the control point.
  const w = flatXY(head, kingpin);
  const th0 = toRad(headBearingDeg);
  const th1 = toRad(endBearingDeg);
  const u0: FlatXY = { x: Math.sin(th0), y: Math.cos(th0) };
  const u1: FlatXY = { x: Math.sin(th1), y: Math.cos(th1) };
  const det = u0.x * u1.y - u0.y * u1.x;
  if (Math.abs(det) < 0.05) return null;
  const s = (w.x * u1.y - w.y * u1.x) / det;
  const t = (u0.x * w.y - u0.y * w.x) / det;
  if (s < 0.2 * d || s > 3 * d || t < 0.2 * d || t > 3 * d) return null;
  const ctrl: FlatXY = { x: s * u0.x, y: s * u0.y };
  // Sample the curve, measure it, and sanity-check it
  // against its own chord before trusting it.
  const N = 60;
  const samples: FlatXY[] = [{ x: 0, y: 0 }];
  const scum: number[] = [0];
  for (let i = 1; i <= N; i++) {
    const f = i / N;
    const g = 1 - f;
    samples.push({
      x: 2 * g * f * ctrl.x + f * f * w.x,
      y: 2 * g * f * ctrl.y + f * f * w.y,
    });
    const dx = samples[i].x - samples[i - 1].x;
    const dy = samples[i].y - samples[i - 1].y;
    scum.push(scum[i - 1] + Math.hypot(dx, dy));
  }
  const len = scum[N];
  if (len < d * 0.9 || len > d * 2.2) return null;
  for (let i = 1; i < N; i++) {
    if (flatDistToSegmentM(samples[i], samples[0], w) > 0.75 * d) return null;
  }
  // Place the records at even arc-length intervals.
  const n = Math.max(1, Math.ceil(len / TRAILER_PATH_SPACING_M));
  const out: Coord[] = [];
  let k = 1;
  for (let i = 1; i < n; i++) {
    const want = (len * i) / n;
    while (k < N && scum[k] < want) k++;
    const segLen = scum[k] - scum[k - 1];
    const frac = segLen > 0 ? (want - scum[k - 1]) / segLen : 0;
    out.push(
      coordFromFlat(head, {
        x: samples[k - 1].x + (samples[k].x - samples[k - 1].x) * frac,
        y: samples[k - 1].y + (samples[k].y - samples[k - 1].y) * frac,
      }),
    );
  }
  out.push(kingpin);
  return out;
}

/**
 * One path-following step toward a new kingpin position.
 * A pin that has not moved one spacing from the last
 * recorded point leaves the state exactly as it was (the
 * same object), so a stopped rig never wiggles its
 * trailer; a longer move is subdivided into spacing-
 * sized records before the axle is re-seated, so the
 * recorded path never chords across a corner between
 * fixes. When the caller knows the bearing the rig
 * carries at the new pin (`endBearingDeg` — map.tsx
 * passes the shown facing), a move that really turns
 * records an ARC between the fixes instead of the
 * straight chord (arcSubdivision above); without it —
 * or when the arc geometry is not sane — the chord
 * subdivision runs exactly as it always has.
 */
export function stepTrailerPath(
  prev: TrailerPathState,
  kingpin: Coord,
  trailerLenM: number,
  endBearingDeg?: number,
): TrailerPathState {
  const head = prev.points[prev.points.length - 1];
  const headDist = prev.cum[prev.cum.length - 1];
  const d = haversineM(head, kingpin);
  if (d < TRAILER_PATH_SPACING_M) return prev;
  const points = prev.points.slice();
  const cum = prev.cum.slice();
  let arc: Coord[] | null = null;
  if (endBearingDeg != null && prev.points.length >= 2) {
    const headBearing = flatBearingDeg(prev.points[prev.points.length - 2], head);
    arc = arcSubdivision(head, headBearing, kingpin, endBearingDeg);
  }
  if (arc) {
    let cd = headDist;
    let lastP = head;
    for (const q of arc) {
      cd += haversineM(lastP, q);
      points.push(q);
      cum.push(cd);
      lastP = q;
    }
  } else {
    const segBearing = flatBearingDeg(head, kingpin);
    const n = Math.ceil(d / TRAILER_PATH_SPACING_M);
    for (let i = 1; i <= n; i++) {
      points.push(offsetCoord(head, segBearing, (d * i) / n));
      cum.push(headDist + (d * i) / n);
    }
  }
  const trailer = trailerPoseFromPath(points, cum, kingpin, trailerLenM);
  // Prune what the axle has long passed: keep from the
  // first point within the keep-behind margin of the
  // axle's path distance.
  const axleDist = cum[cum.length - 1] - trailerLenM;
  let drop = 0;
  while (drop < cum.length - 1 && cum[drop + 1] < axleDist - TRAILER_PATH_KEEP_BEHIND_M) {
    drop++;
  }
  return {
    points: drop > 0 ? points.slice(drop) : points,
    cum: drop > 0 ? cum.slice(drop) : cum,
    trailer,
  };
}

// ---------- Articulation hard stop + full-lock clearance
// (seam fix step, Dec 26, 2026) ----------
// Austin's field catches on the Fifth Wheel build (Dec 26,
// 2026, 2:53 PM CT, parked at home): the compass heading
// spun while he sat still and the angle between cab and
// trailer ran all the way around past 90° — "Trailer never
// goes past 90° angle from the truck... Lets stop Trailer
// at 90" — and (3:22 PM CT): "Make it to where the truck
// can turn 90° both ways without touching the trailer."
// A real fifth wheel binds at about a right angle: the
// cab cannot swing past ~90° against the trailer without
// shoving it. So the shown articulation is hard-stopped
// at 90°: while the cab stays inside the stop the trailer
// is untouched; once the cab pushes past it, the pin
// DRAGS the trailer around with the cab, holding the
// angle at exactly the stop — the trailer follows the
// truck, the two never fold through each other.

/** The articulation hard stop, degrees from the cab. */
export const MAX_ARTICULATION_DEG = 90;

/**
 * Hold a trailer state at the articulation stop against
 * the cab's current heading. Inside the stop the state is
 * returned untouched (same object — a parked trailer
 * never creeps); past it, the trailer is rotated about
 * its kingpin so its heading sits exactly at the stop on
 * the side it was pushed to, axle re-seated one
 * kingpin-to-axle length behind the pin on the new
 * heading. The kingpin itself never moves — the cab
 * carries it.
 */
export function clampTrailerArticulation(
  state: TrailerState,
  cabHeadingDeg: number,
  trailerLenM: number,
  maxDeg: number = MAX_ARTICULATION_DEG,
): TrailerState {
  const delta = signedDeltaDeg(cabHeadingDeg, state.headingDeg);
  if (Math.abs(delta) <= maxDeg) return state;
  const heading = wrapDeg(cabHeadingDeg + Math.sign(delta) * maxDeg);
  return {
    axle: offsetCoord(state.kingpin, heading + 180, trailerLenM),
    headingDeg: heading,
    kingpin: state.kingpin,
  };
}

/**
 * Settle-to-straight (FIX step, Dec 28, 2026). Austin's
 * catch (Dec 28, 2026, 2:22 PM CT): parked with the
 * livestock rig, the cab sat straight and the trailer
 * hung ~40° off behind it and STAYED bent; ending the
 * trip shrank it to a few degrees but never zero —
 * "Can we get our trl straightened out." His ruling:
 * whenever the rig is stopped (idle or mid-trip), the
 * articulation eases to zero and the whole rig sits
 * dead straight. One settle step: the trailer's heading
 * turns toward the cab's heading by at most maxStepDeg
 * (smoothHeadingDeg never overshoots, so the last step
 * lands on EXACTLY the cab heading — zero, not a hair
 * off), and the axle re-seats exactly one kingpin-to-
 * axle length behind the pin on the new heading. The
 * kingpin itself never moves — the cab carries it, and
 * while stopped the pin is not moving anyway. A trailer
 * already straight is returned untouched (same object).
 */
export function settleTrailerArticulation(
  state: TrailerState,
  cabHeadingDeg: number,
  trailerLenM: number,
  maxStepDeg: number,
): TrailerState {
  const heading = smoothHeadingDeg(state.headingDeg, cabHeadingDeg, maxStepDeg);
  if (heading === state.headingDeg) return state;
  return {
    axle: offsetCoord(state.kingpin, heading + 180, trailerLenM),
    headingDeg: heading,
    kingpin: state.kingpin,
  };
}

/** Settle rate of a stopped rig's articulation, degrees per second. */
export const TRAILER_SETTLE_DEG_PER_SEC = 100;

// ---------- Travel-truth recording + route/address
// helpers (TRAVEL TRUTH step, Dec 29, 2026) ----------
// Austin's field verdict on the TrailerPath build
// (Dec 29, 2026, 1:00 PM CT, car hauler stopped at the
// McCurdy Lane turn): "Trailer still off tracks" — the
// THIRD failure of the trailer-on-road item (Dec 27
// TrackCompass3, Dec 28 TrailerPath, now this). The
// fresh diagnosis read two causes neither earlier build
// touched, both in how map.tsx FEEDS this model:
//
//   1. THE RECORDED PATH WAS THE NEEDLE'S PATH. The pin
//      the model recorded was derived from the SOFTENED
//      DISPLAY FACING — a needle with a 3° deadband and
//      a ~55°/s ease, fed at crawl speeds by GPS course
//      (which wanders ±15–20° at walking pace) or the
//      compass. Through a slow turn the recorded "road"
//      was the eased needle's swing, not the ground the
//      truck's wheels covered, and the trailer faithfully
//      followed the needle off the road. The fix: the
//      recording bearing is the truck's TRAVEL bearing —
//      the route's own bearing when the projection says
//      the rig is on the road (the same source the facing
//      picker already trusts first), else the bearing of
//      the anchor's own movement between fixes
//      (movementBearingDeg below). The display facing
//      still drives the CAB drawing and the clamp,
//      exactly as before — it just no longer writes the
//      trailer's memory.
//
//   2. EVERY STOP ERASED THE ROAD. The FIX build's
//      stopped branch settled the trailer by RE-SEEDING
//      the recorded path straight behind the cab on
//      every stopped fix. Stopped ON a curve (his
//      McCurdy Lane shot: 0 mph, trailer drawn straight
//      down-screen while the road he drove in on curves
//      away behind him), the trailer read straight
//      across the inside of that curve — and when he
//      rolled again, the axle followed the fabricated
//      straight seed for a full trailer length, right
//      through the turn he was about to make: his
//      "not staying on past road AFTER the turn." The
//      settle itself is his ruling and stays — but it
//      now settles only the DRAWN pose; the recorded
//      path is never rewritten while stopped, and on
//      roll-out the drawn pose eases back onto the path
//      pose (the same settle step, aimed at the path's
//      heading) over the first moments of travel.

/**
 * The bearing of actual travel between two anchor
 * fixes, or null when the move is too small to carry a
 * trustworthy direction (under `minM` the GPS noise is
 * the signal). Flat-frame bearing, the exact inverse of
 * offsetCoord, so a pin offset along it retraces the
 * ground the anchor covered.
 */
export function movementBearingDeg(
  prev: Coord,
  next: Coord,
  minM = 2,
): number | null {
  if (haversineM(prev, next) < minM) return null;
  return flatBearingDeg(prev, next);
}

/**
 * Reroute origin connector (Austin, Dec 29, 2026,
 * 1:09 PM CT, W Broadway Blvd, Sedalia): "When
 * rerouting, show current road at all times. This
 * should still be blue til after turning." Both routing
 * engines snap the requested origin to their road
 * network, so a rerouted route's geometry can start ON
 * THE NEXT ROAD — the stretch the driver is actually
 * on, from his bumper to that road, comes back with no
 * geometry at all and draws unblue. When the returned
 * geometry starts more than `minGapM` from the position
 * the route was requested from, this returns the coords
 * with that position prepended — the route then begins
 * at the driver, the projection and the remaining-line
 * both run over the connector, and the current road
 * stays blue until he is past the turn. A gap at GPS
 * scale (≤ minGapM) is not a gap: null, route untouched.
 */
export function prependOriginCoords(
  coords: Coord[],
  from: Coord,
  minGapM = 20,
): Coord[] | null {
  if (coords.length === 0) return null;
  if (haversineM(from, coords[0]) <= minGapM) return null;
  return [from, ...coords];
}

/**
 * The bottom address line's words, in the OLD app's
 * exact format (Austin, Dec 29, 2026, 12:54 PM CT —
 * he picked the OLD app shot over the Fresh shot
 * without it, and re-asserted it 1:21 PM CT: "Add
 * address like we had it"). The old app's bottom line
 * (its build #63, item 5) read: the street NUMBER, an
 * em dash, the street name, then the town — "19744 —
 * McCurdy Road Hughesville…". So a numbered address
 * splits its number off the front and puts the dash
 * after it; the town rides after the street with a
 * plain space (no comma, no second dash). An
 * unnumbered name keeps the street whole and takes
 * the town the same way. An empty name formats to an
 * empty string, and the caller shows NOTHING rather
 * than a wrong or half-known address.
 */
export function formatAddressLine(name: string, detail: string): string {
  const n = (name ?? '').trim();
  if (!n) return '';
  const town = (detail ?? '').split(',')[0]?.trim() ?? '';
  const townSuffix =
    town && !n.toLowerCase().includes(town.toLowerCase()) ? ` ${town}` : '';
  const numbered = n.match(/^(\d+[A-Za-z]?)\s+(.+)$/);
  if (numbered) return `${numbered[1]} — ${numbered[2]}${townSuffix}`;
  return `${n}${townSuffix}`;
}

/**
 * Full-lock clearance, in meters, for a rig whose drawn
 * split (where the trailer body starts) sits at
 * `splitFrac` and whose kingpin sits at `kingpinFrac`:
 * at a full 90° lock the cab unit's rear edge — the split
 * line — sweeps onto a line (kingpin − split) × length
 * to the side of the pin, while the trailer's front
 * corners reach half the rig's width to the side of the
 * pin. Clearance is the difference: positive, the cab
 * swings clear of the trailer at full lock, both ways;
 * zero or negative, a corner would meet the trailer.
 * This is the physical fifth-wheel fact the pin table in
 * constants/vehicles is built on: a real kingpin sits
 * BEHIND the trailer's front edge (the setback), which
 * is exactly the room the cab's rear needs to swing.
 */
export function fullLockClearanceM(
  kingpinFrac: number,
  splitFrac: number,
  rigLengthM: number,
  rigWidthM: number,
): number {
  return (kingpinFrac - splitFrac) * rigLengthM - rigWidthM / 2;
}

// ---------- Banner arrow brightness ramp (fifth wheel
// step, Dec 26, 2026) ----------
// Austin (Dec 26, 2026, 1:13 PM CT): the top banner's turn
// arrow must STOP BLINKING. Instead it lights up faded
// when the turn is far, gets brighter as he gets closer,
// and is really bright — like it is now — at the turn.
// One smooth linear ramp, no steps (a step would read as
// a blink): full bright inside BANNER_ARROW_FULL_MI,
// fading to BANNER_ARROW_FADE at BANNER_ARROW_FADE_MI
// and beyond. The fade floor keeps the arrow always
// visible — it never disappears.

export const BANNER_ARROW_FULL_MI = 0.1;
export const BANNER_ARROW_FADE_MI = 2.0;
export const BANNER_ARROW_FADE = 0.35;

/** Opacity of the banner's turn arrow at a distance to the turn. */
export function bannerArrowOpacity(distanceMi: number): number {
  if (distanceMi <= BANNER_ARROW_FULL_MI) return 1;
  if (distanceMi >= BANNER_ARROW_FADE_MI) return BANNER_ARROW_FADE;
  const t =
    (distanceMi - BANNER_ARROW_FULL_MI) /
    (BANNER_ARROW_FADE_MI - BANNER_ARROW_FULL_MI);
  return 1 - (1 - BANNER_ARROW_FADE) * t;
}

/** Position at an along-route distance (for camera lookahead points). */
export function coordAtAlong(coords: Coord[], cum: number[], alongM: number): Coord {
  if (!coords.length) return { latitude: 0, longitude: 0 };
  const target = Math.max(0, Math.min(alongM, cum[cum.length - 1]));
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(1, lo);
  const segLen = cum[i] - cum[i - 1];
  const t = segLen > 0 ? (target - cum[i - 1]) / segLen : 0;
  const a = coords[i - 1];
  const b = coords[i];
  return {
    latitude: a.latitude + (b.latitude - a.latitude) * t,
    longitude: a.longitude + (b.longitude - a.longitude) * t,
  };
}

/** Bearing of the route at an along-route distance. */
export function bearingAtAlong(coords: Coord[], cum: number[], alongM: number): number {
  const a = coordAtAlong(coords, cum, Math.max(0, alongM - 15));
  const b = coordAtAlong(coords, cum, alongM + 45);
  return bearingDeg(a, b);
}

// ---------- Formatting (the ONLY place these strings are built) ----------

export function formatMiles(miles: number): string {
  if (miles < 0.1) {
    const ft = Math.round((miles * 5280) / 10) * 10;
    return `${ft} ft`;
  }
  if (miles < 10) return `${miles.toFixed(1)} mi`;
  return `${Math.round(miles)} mi`;
}

/**
 * formatMiles with a thousands comma in the whole-miles
 * figure ("1,442 mi") — the nav rail's one-line trip card
 * (PROFESSIONAL POLISH step, Dec 28, 2026; Austin approved
 * Boss's list from his 7:25 AM screenshot). Feet and
 * under-10 figures pass through unchanged.
 */
export function formatMilesComma(miles: number): string {
  const s = formatMiles(miles);
  const m = /^(\d+) mi$/.exec(s);
  if (!m) return s;
  return `${Number(m[1]).toLocaleString('en-US')} mi`;
}

/** "turn in 2.4 mi" distance fragment for the banner / voice. */
export function formatTurnDistance(miles: number): string {
  if (miles < 0.1) {
    const ft = Math.max(50, Math.round((miles * 5280) / 50) * 50);
    return `${ft} ft`;
  }
  if (miles < 10) return `${miles.toFixed(1)} mi`;
  return `${Math.round(miles)} mi`;
}

export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h} h ${rem} min` : `${h} h`;
}

export function formatClock(date: Date): string {
  let h = date.getHours();
  const min = date.getMinutes().toString().padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${min} ${ampm}`;
}

export function formatArrival(from: Date, minutes: number): string {
  return formatClock(new Date(from.getTime() + minutes * 60000));
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export function compassLabel(headingDeg: number): string {
  return COMPASS[Math.round((((headingDeg % 360) + 360) % 360) / 45) % 8];
}

/** Rough meters-per-pixel of a MapLibre zoom at a latitude (Web Mercator). */
export function metersPerPixel(zoom: number, latitude: number): number {
  return (156543.03392 * Math.cos(toRad(latitude))) / Math.pow(2, zoom);
}

/** Zoom whose meters-per-pixel is closest to the target. */
export function zoomForMetersPerPixel(mpp: number, latitude: number): number {
  return Math.log2((156543.03392 * Math.cos(toRad(latitude))) / mpp);
}
