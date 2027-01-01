// Lane guidance from OUR OWN OSM lane data — ported from
// the original app's constants/osmLanes.ts (Austin approved
// reuse, Dec 24, 2026). Reads real turn:lanes tags off the
// driven road via Overpass; when OSM has no usable lanes for
// a maneuver the caller uses the modeled strip — a lane
// count is never faked.

import type { NavLane } from './routing';

export type OsmNavLane = NavLane;

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

interface OverpassElement {
  type?: string;
  id?: number;
  tags?: Record<string, string>;
  geometry?: { lat: number; lon: number }[];
}

async function postOverpass(
  query: string,
): Promise<{ elements: OverpassElement[] | null }> {
  for (const url of OVERPASS_ENDPOINTS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0) {
        await new Promise((r) => setTimeout(r, 5000));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 45000);
      try {
        const resp = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
            // Overpass rejects generic library user agents
            // with HTTP 406 — the app must identify itself.
            'User-Agent': 'HammerLaneCoFresh/1.0',
          },
          body: `data=${encodeURIComponent(query)}`,
          signal: controller.signal,
        });
        if (!resp.ok) {
          if (
            attempt === 0 &&
            (resp.status === 429 || resp.status === 502 || resp.status === 503)
          ) {
            continue;
          }
          break;
        }
        const data = (await resp.json()) as { elements?: OverpassElement[] };
        return { elements: Array.isArray(data?.elements) ? data.elements : [] };
      } catch {
        break;
      } finally {
        clearTimeout(timer);
      }
    }
  }
  return { elements: null };
}

// Valhalla LaneDirection bits (same table as the original app).
const BIT = {
  none: 1,
  through: 2,
  sharpLeft: 4,
  left: 8,
  slightLeft: 16,
  slightRight: 32,
  right: 64,
  sharpRight: 128,
  reverse: 256,
  mergeToLeft: 512,
  mergeToRight: 1024,
} as const;

const TURN_VALUE_BITS: Record<string, number> = {
  none: BIT.none,
  through: BIT.through,
  left: BIT.left,
  right: BIT.right,
  slight_left: BIT.slightLeft,
  slight_right: BIT.slightRight,
  sharp_left: BIT.sharpLeft,
  sharp_right: BIT.sharpRight,
  reverse: BIT.reverse,
  merge_to_left: BIT.mergeToLeft,
  merge_to_right: BIT.mergeToRight,
};

// Left/right mirror for reading plain turn:lanes against the
// way's direction (see fetchOsmLanesForStep).
function mirrorBit(bit: number): number {
  switch (bit) {
    case BIT.left:
      return BIT.right;
    case BIT.right:
      return BIT.left;
    case BIT.slightLeft:
      return BIT.slightRight;
    case BIT.slightRight:
      return BIT.slightLeft;
    case BIT.sharpLeft:
      return BIT.sharpRight;
    case BIT.sharpRight:
      return BIT.sharpLeft;
    case BIT.mergeToLeft:
      return BIT.mergeToRight;
    case BIT.mergeToRight:
      return BIT.mergeToLeft;
    default:
      return bit;
  }
}

// Which side the maneuver takes, classified the same way the
// banner's Then arrow classifies it (thenArrowName in
// map.tsx): Google maneuver enum first, then Valhalla type,
// then the instruction words.
export function osmManeuverSide(step: {
  maneuver?: string;
  type?: number;
  instruction: string;
}): 'left' | 'right' | null {
  const m = step.maneuver;
  if (m) {
    if (m.includes('LEFT')) return 'left';
    if (m.includes('RIGHT')) return 'right';
    return null;
  }
  const text = step.instruction.toLowerCase();
  const t = step.type;
  const leftTypes = [3, 13, 14, 15, 16, 19, 21, 24];
  const rightTypes = [2, 9, 10, 11, 12, 18, 20, 23];
  if (
    /\bleft\b/.test(text) ||
    (t !== undefined && leftTypes.includes(t) && !/\bright\b/.test(text))
  ) {
    return 'left';
  }
  if (/\bright\b/.test(text) || (t !== undefined && rightTypes.includes(t))) {
    return 'right';
  }
  return null;
}

// Lane bits that count as "allows the maneuver" per side, in
// preference order — the first one present in a lane becomes
// its active bit. A plain turn accepts the turn bit, then the
// slight/sharp variants, then a merge toward the side; an
// exit/keep (signalled by preferSlight) accepts the slight
// bit first.
function familyBits(side: 'left' | 'right', preferSlight: boolean): number[] {
  const turn = side === 'left' ? BIT.left : BIT.right;
  const slight = side === 'left' ? BIT.slightLeft : BIT.slightRight;
  const sharp = side === 'left' ? BIT.sharpLeft : BIT.sharpRight;
  const merge = side === 'left' ? BIT.mergeToLeft : BIT.mergeToRight;
  return preferSlight
    ? [slight, turn, merge, sharp]
    : [turn, slight, sharp, merge];
}

function parseLaneValue(raw: string, mirror: boolean): number {
  let mask = 0;
  for (const part of raw.split(';')) {
    const bit = TURN_VALUE_BITS[part.trim().toLowerCase()];
    if (bit) mask |= mirror ? mirrorBit(bit) : bit;
  }
  return mask;
}

interface WayGeom {
  lat: number;
  lon: number;
}

// Distance (mi) from the point to the way polyline, plus the
// bearing of the nearest segment — flat-frame math, same
// style as projectOntoRoute in constants/activeRoute.
function wayProximity(
  geom: WayGeom[],
  lat: number,
  lng: number,
): { distMi: number; bearingDeg: number } | null {
  if (geom.length < 2) return null;
  const cosLat = Math.cos((lat * Math.PI) / 180);
  let best = Infinity;
  let bestBearing = 0;
  for (let i = 1; i < geom.length; i++) {
    const a = geom[i - 1];
    const b = geom[i];
    const ax = (a.lon - lng) * cosLat * 69.0;
    const ay = (a.lat - lat) * 69.0;
    const bx = (b.lon - lng) * cosLat * 69.0;
    const by = (b.lat - lat) * 69.0;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? -(ax * dx + ay * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const px = ax + t * dx;
    const py = ay + t * dy;
    const d = Math.sqrt(px * px + py * py);
    if (d < best) {
      best = d;
      // Segment bearing: dx is east, dy is north in the frame.
      bestBearing = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
    }
  }
  return { distMi: best, bearingDeg: bestBearing };
}

function angleDiffDeg(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * Fetch real OSM lane guidance for one maneuver step.
 * `step` is the maneuver (its point is where the turn
 * happens; the lanes describe the approach road ending
 * there). `travelBearingDeg` is the direction of travel
 * into the maneuver. Returns NavLane-shaped lanes with
 * valid/active set on the lanes that allow the maneuver —
 * or null when OSM has no usable lane data for this
 * maneuver (no tagged way on the driven road, or no mapped
 * lane allows the movement): the caller then uses the
 * modeled strip, never a forced fit.
 */
export async function fetchOsmLanesForStep(
  step: {
    latitude: number;
    longitude: number;
    maneuver?: string;
    type?: number;
    instruction: string;
  },
  travelBearingDeg: number,
): Promise<OsmNavLane[] | null> {
  const side = osmManeuverSide(step);
  if (!side) return null;
  const preferSlight =
    !!step.maneuver &&
    (step.maneuver.startsWith('RAMP') ||
      step.maneuver.startsWith('KEEP') ||
      step.maneuver.startsWith('FORK'));
  const lat = step.latitude.toFixed(6);
  const lng = step.longitude.toFixed(6);
  const query = `[out:json][timeout:25];
(
  way(around:40,${lat},${lng})["turn:lanes"];
  way(around:40,${lat},${lng})["turn:lanes:forward"];
  way(around:40,${lat},${lng})["turn:lanes:backward"];
);
out geom;`;
  const { elements } = await postOverpass(query);
  if (!elements || !elements.length) return null;

  const family = familyBits(side, preferSlight);
  let bestLanes: OsmNavLane[] | null = null;
  let bestScore = Infinity;
  const seen = new Set<number>();
  for (const el of elements) {
    if (el?.type !== 'way' || typeof el.id !== 'number') continue;
    if (seen.has(el.id)) continue;
    seen.add(el.id);
    const tags = el.tags ?? {};
    const geom: WayGeom[] = Array.isArray(el.geometry) ? el.geometry : [];
    const prox = wayProximity(geom, step.latitude, step.longitude);
    if (!prox || prox.distMi > 0.025) continue; // ~40 m: not the driven road
    const diff = angleDiffDeg(prox.bearingDeg, travelBearingDeg);
    const aligned = diff <= 60;
    const anti = diff >= 120;
    if (!aligned && !anti) continue;
    // Pick the tag set for the direction of travel. Plain
    // turn:lanes is written for the way's forward direction:
    // driving against the way mirrors it (lane order flips
    // and left/right swap). turn:lanes:backward is written
    // for the backward traveler and is used as-is.
    let raw: string | undefined;
    let mirror = false;
    let reverseOrder = false;
    if (aligned) {
      raw = tags['turn:lanes:forward'] ?? tags['turn:lanes'];
    } else if (tags['turn:lanes:backward']) {
      raw = tags['turn:lanes:backward'];
    } else if (tags['turn:lanes']) {
      raw = tags['turn:lanes'];
      mirror = true;
      reverseOrder = true;
    }
    if (!raw) continue;
    const laneStrings = raw.split('|').map((s: string) => s.trim());
    if (reverseOrder) laneStrings.reverse();
    if (laneStrings.length < 2 || laneStrings.length > 8) continue;
    const lanes: OsmNavLane[] = laneStrings.map((s: string) => ({
      directions: parseLaneValue(s, mirror),
    }));
    if (lanes.some((l) => l.directions === 0)) continue;
    let anyMatch = false;
    for (const lane of lanes) {
      const hit = family.find((bit) => (lane.directions & bit) !== 0);
      if (hit) {
        lane.valid = hit;
        lane.active = hit;
        anyMatch = true;
      }
    }
    if (!anyMatch) continue; // data disagrees with the route — don't force it
    const score = prox.distMi * 1000 + (aligned ? 0 : 50) + diff / 180;
    if (score < bestScore) {
      bestScore = score;
      bestLanes = lanes;
    }
  }
  return bestLanes;
}
