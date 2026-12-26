"use strict";
// Geo math + formatting for the FRESH app. Pure functions,
// no React, no I/O — everything here is unit-testable and is
// covered by tests/geo.test.ts. One home for every distance
// the app shows, so two displays can never compute the same
// fact two ways (design rule 1: one source for every fact).
Object.defineProperty(exports, "__esModule", { value: true });
exports.FACING_EASE_MAX_STEP_DEG = exports.FACING_EASE_DEG_PER_SEC = exports.FACING_DEADBAND_DEG = exports.METERS_PER_MILE = void 0;
exports.haversineM = haversineM;
exports.bearingDeg = bearingDeg;
exports.headingDeltaDeg = headingDeltaDeg;
exports.wrapDeg = wrapDeg;
exports.signedDeltaDeg = signedDeltaDeg;
exports.smoothHeadingDeg = smoothHeadingDeg;
exports.blendHeadingDeg = blendHeadingDeg;
exports.deadbandTargetDeg = deadbandTargetDeg;
exports.softenFacingDeg = softenFacingDeg;
exports.pickFacingDeg = pickFacingDeg;
exports.drawnRotationDeg = drawnRotationDeg;
exports.decodePolyline = decodePolyline;
exports.cumulativeDistances = cumulativeDistances;
exports.projectOntoRoute = projectOntoRoute;
exports.coordAtAlong = coordAtAlong;
exports.bearingAtAlong = bearingAtAlong;
exports.formatMiles = formatMiles;
exports.formatTurnDistance = formatTurnDistance;
exports.formatDuration = formatDuration;
exports.formatClock = formatClock;
exports.formatArrival = formatArrival;
exports.compassLabel = compassLabel;
exports.metersPerPixel = metersPerPixel;
exports.zoomForMetersPerPixel = zoomForMetersPerPixel;
exports.METERS_PER_MILE = 1609.344;
const EARTH_R_M = 6371000;
const toRad = (d) => (d * Math.PI) / 180;
function haversineM(a, b) {
    const dLat = toRad(b.latitude - a.latitude);
    const dLng = toRad(b.longitude - a.longitude);
    const s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(a.latitude)) *
            Math.cos(toRad(b.latitude)) *
            Math.sin(dLng / 2) *
            Math.sin(dLng / 2);
    return 2 * EARTH_R_M * Math.asin(Math.min(1, Math.sqrt(s)));
}
/** Initial bearing from a to b, degrees clockwise from north, 0..360. */
function bearingDeg(a, b) {
    const dLng = toRad(b.longitude - a.longitude);
    const y = Math.sin(dLng) * Math.cos(toRad(b.latitude));
    const x = Math.cos(toRad(a.latitude)) * Math.sin(toRad(b.latitude)) -
        Math.sin(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.cos(dLng);
    const brg = (Math.atan2(y, x) * 180) / Math.PI;
    return (brg + 360) % 360;
}
/** Shortest absolute difference between two headings, 0..180. */
function headingDeltaDeg(a, b) {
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
function wrapDeg(d) {
    return ((d % 360) + 360) % 360;
}
/** Shortest SIGNED arc from one heading to another, −180..180. */
function signedDeltaDeg(from, to) {
    return ((to - from + 540) % 360) - 180;
}
/**
 * Move `prev` toward `target` along the shortest arc by at
 * most `maxStepDeg`. Never overshoots: when the remaining
 * arc fits inside the step, the result is the target itself.
 * This is what keeps the facing smooth going down the road —
 * the truck eases onto a new heading instead of snapping.
 */
function smoothHeadingDeg(prev, target, maxStepDeg) {
    const delta = signedDeltaDeg(prev, target);
    if (Math.abs(delta) <= maxStepDeg)
        return wrapDeg(target);
    return wrapDeg(prev + Math.sign(delta) * Math.max(0, maxStepDeg));
}
/**
 * Low-pass blend toward a target heading (magnetometer
 * readings jitter; the compass source blends each new
 * reading in by `alpha` of the remaining arc).
 */
function blendHeadingDeg(prev, target, alpha) {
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
exports.FACING_DEADBAND_DEG = 3;
/** Top turn rate of the shown facing, degrees per second. */
exports.FACING_EASE_DEG_PER_SEC = 55;
/** Per-update cap on the shown facing's turn, degrees. */
exports.FACING_EASE_MAX_STEP_DEG = 30;
/**
 * The target after the deadband: a target inside the band
 * of the shown heading pulls NOTHING (the shown heading is
 * returned unchanged); a target outside the band is pulled
 * back by the band, so the chase starts at the band's edge
 * and the shown facing settles one band short of a steady
 * target — continuous, no jump when the target crosses in
 * or out of the band.
 */
function deadbandTargetDeg(shownDeg, targetDeg, deadbandDeg) {
    const delta = signedDeltaDeg(shownDeg, targetDeg);
    if (Math.abs(delta) <= deadbandDeg)
        return wrapDeg(shownDeg);
    return wrapDeg(shownDeg + Math.sign(delta) * (Math.abs(delta) - deadbandDeg));
}
/**
 * One softened facing step: deadband the target against the
 * shown heading, then ease onto the result with the slowed
 * cap. `dtSec` is the wall time since the previous step.
 */
function softenFacingDeg(prevDeg, targetDeg, dtSec) {
    const eff = deadbandTargetDeg(prevDeg, targetDeg, exports.FACING_DEADBAND_DEG);
    const cap = Math.min(exports.FACING_EASE_MAX_STEP_DEG, exports.FACING_EASE_DEG_PER_SEC * Math.max(0, dtSec));
    return smoothHeadingDeg(prevDeg, eff, cap);
}
/**
 * Pick the facing the truck should turn toward.
 * Rolling (≥ 2 mph): the road's own bearing first (it is
 * smoother than raw GPS course), then GPS course, then the
 * compass, then what is already shown.
 * Stopped: the phone's compass — the direction HE faces —
 * wins; without a compass the shown facing simply holds.
 */
function pickFacingDeg(i) {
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
function drawnRotationDeg(facingDeg, mapHeadingDeg) {
    return ((facingDeg - mapHeadingDeg + 540) % 360) - 180;
}
/** Decode an encoded polyline at the given precision (5 = Google, 6 = Valhalla). */
function decodePolyline(str, precision) {
    const factor = precision === 6 ? 1e6 : 1e5;
    const coords = [];
    let index = 0;
    let lat = 0;
    let lng = 0;
    while (index < str.length) {
        let result = 0;
        let shift = 0;
        let byte;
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
function cumulativeDistances(coords) {
    const out = new Array(coords.length).fill(0);
    for (let i = 1; i < coords.length; i++) {
        out[i] = out[i - 1] + haversineM(coords[i - 1], coords[i]);
    }
    return out;
}
/**
 * Project a position onto a route polyline, searching only
 * segments near `hintIndex` (the nav engine feeds its last
 * known segment so this stays O(window), never O(route), on
 * the per-fix path). Falls back to a full scan when the hint
 * window finds nothing within `maxCrossM`.
 */
function projectOntoRoute(pos, coords, cum, hintIndex = 0, windowSegs = 40, maxCrossM = 400) {
    if (coords.length < 2)
        return null;
    const scan = (from, to) => {
        let best = null;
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
    if (near && near.crossM <= maxCrossM)
        return near;
    return scan(0, coords.length - 2) ?? near;
}
/** Position at an along-route distance (for camera lookahead points). */
function coordAtAlong(coords, cum, alongM) {
    if (!coords.length)
        return { latitude: 0, longitude: 0 };
    const target = Math.max(0, Math.min(alongM, cum[cum.length - 1]));
    let lo = 0;
    let hi = cum.length - 1;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] < target)
            lo = mid + 1;
        else
            hi = mid;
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
function bearingAtAlong(coords, cum, alongM) {
    const a = coordAtAlong(coords, cum, Math.max(0, alongM - 15));
    const b = coordAtAlong(coords, cum, alongM + 45);
    return bearingDeg(a, b);
}
// ---------- Formatting (the ONLY place these strings are built) ----------
function formatMiles(miles) {
    if (miles < 0.1) {
        const ft = Math.round((miles * 5280) / 10) * 10;
        return `${ft} ft`;
    }
    if (miles < 10)
        return `${miles.toFixed(1)} mi`;
    return `${Math.round(miles)} mi`;
}
/** "turn in 2.4 mi" distance fragment for the banner / voice. */
function formatTurnDistance(miles) {
    if (miles < 0.1) {
        const ft = Math.max(50, Math.round((miles * 5280) / 50) * 50);
        return `${ft} ft`;
    }
    if (miles < 10)
        return `${miles.toFixed(1)} mi`;
    return `${Math.round(miles)} mi`;
}
function formatDuration(minutes) {
    const m = Math.max(0, Math.round(minutes));
    if (m < 60)
        return `${m} min`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem ? `${h} h ${rem} min` : `${h} h`;
}
function formatClock(date) {
    let h = date.getHours();
    const min = date.getMinutes().toString().padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12;
    if (h === 0)
        h = 12;
    return `${h}:${min} ${ampm}`;
}
function formatArrival(from, minutes) {
    return formatClock(new Date(from.getTime() + minutes * 60000));
}
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function compassLabel(headingDeg) {
    return COMPASS[Math.round((((headingDeg % 360) + 360) % 360) / 45) % 8];
}
/** Rough meters-per-pixel of a MapLibre zoom at a latitude (Web Mercator). */
function metersPerPixel(zoom, latitude) {
    return (156543.03392 * Math.cos(toRad(latitude))) / Math.pow(2, zoom);
}
/** Zoom whose meters-per-pixel is closest to the target. */
function zoomForMetersPerPixel(mpp, latitude) {
    return Math.log2((156543.03392 * Math.cos(toRad(latitude))) / mpp);
}
