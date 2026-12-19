// Build #67 (item 9, Austin, Dec 14, 2026): permanent avoid
// areas — "never route me here." A driver saves a point with
// a radius (from a place card or a long-press on the map);
// the areas persist across sessions and every route plan is
// checked against them.
//
// HOW THEY STEER (honest mechanics): Google's Routes API has
// NO avoid-area parameter (see constants/googleRouting.ts),
// so an avoid area cannot be sent to the engine. What the
// app CAN do — and does — is check every returned route
// option's geometry against the areas: when the picked
// option passes through an area and another option runs
// clean, the clean one is picked and the driver is told;
// when every option crosses an area, the route card carries
// a plain warning naming the area. The areas never silently
// pretend to be engine-level avoidance.

import AsyncStorage from '@react-native-async-storage/async-storage';

export interface AvoidArea {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMi: number;
  createdAt: number;
}

const STORAGE_KEY = 'geopro.avoidAreas.v1';
export const DEFAULT_AVOID_RADIUS_MI = 1;

let areas: AvoidArea[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {}
  }
}

export function subscribeAvoidAreas(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export async function loadAvoidAreas(): Promise<AvoidArea[]> {
  if (loaded) return areas;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AvoidArea[];
      if (Array.isArray(parsed)) {
        areas = parsed.filter(
          (a) =>
            a &&
            typeof a.latitude === 'number' &&
            typeof a.longitude === 'number' &&
            typeof a.radiusMi === 'number',
        );
      }
    }
  } catch {}
  return areas;
}

void loadAvoidAreas();

export function getAvoidAreas(): AvoidArea[] {
  return areas;
}

async function persist(): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(areas));
  } catch {}
}

export async function addAvoidArea(
  name: string,
  latitude: number,
  longitude: number,
  radiusMi: number = DEFAULT_AVOID_RADIUS_MI,
): Promise<AvoidArea> {
  const area: AvoidArea = {
    id: `avoid-${Date.now()}-${Math.round(latitude * 1000)}-${Math.round(longitude * 1000)}`,
    name: name.trim() || 'Avoid area',
    latitude,
    longitude,
    radiusMi,
    createdAt: Date.now(),
  };
  areas = [...areas, area];
  await persist();
  notify();
  return area;
}

export async function removeAvoidArea(id: string): Promise<void> {
  areas = areas.filter((a) => a.id !== id);
  await persist();
  notify();
}

// --- geometry (flat-earth miles, plenty at these scales) ---

const MI_PER_DEG_LAT = 69.0;

function pointToSegmentMi(
  pLat: number,
  pLng: number,
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const cosLat = Math.cos((pLat * Math.PI) / 180);
  const px = pLng * 69.0 * cosLat;
  const py = pLat * MI_PER_DEG_LAT;
  const ax = aLng * 69.0 * cosLat;
  const ay = aLat * MI_PER_DEG_LAT;
  const bx = bLng * 69.0 * cosLat;
  const by = bLat * MI_PER_DEG_LAT;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq > 0 ? ((px - ax) * dx + (py - ay) * dy) / lenSq : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

// The closest the route's polyline comes to the area's
// center, in miles. Infinity for an empty route.
export function routeMinDistanceToAreaMi(
  coords: { latitude: number; longitude: number }[],
  area: AvoidArea,
): number {
  if (!coords.length) return Infinity;
  let best = Infinity;
  for (let i = 0; i < coords.length; i++) {
    const c = coords[i];
    // Cheap vertex check first (polylines are dense on
    // curves, sparse on straights — the segment pass below
    // is the real test, this just prunes far routes fast).
    const dLat = (c.latitude - area.latitude) * MI_PER_DEG_LAT;
    const dLng =
      (c.longitude - area.longitude) *
      69.0 *
      Math.cos((area.latitude * Math.PI) / 180);
    const dv = Math.hypot(dLat, dLng);
    if (dv < best) best = dv;
    if (i > 0) {
      const p = coords[i - 1];
      const ds = pointToSegmentMi(
        area.latitude,
        area.longitude,
        p.latitude,
        p.longitude,
        c.latitude,
        c.longitude,
      );
      if (ds < best) best = ds;
    }
  }
  return best;
}

// The first area this route passes through (center distance
// inside the radius), or null when the route runs clean.
export function routeAvoidHit(
  coords: { latitude: number; longitude: number }[],
  list: AvoidArea[],
): AvoidArea | null {
  for (const area of list) {
    if (routeMinDistanceToAreaMi(coords, area) <= area.radiusMi) {
      return area;
    }
  }
  return null;
}
