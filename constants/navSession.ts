// Build #57: the persisted active-trip record.
//
// Through build #56 NOTHING about the active trip was stored:
// the destination lived in an in-memory ref, the route in Map
// screen state, the step in a state variable. Any process death
// — a crash, Samsung's background kill, an activity recreation
// — cost Austin the whole trip and he had to re-enter the
// address (his Dec 11 reports: route gone after switching apps;
// app closes mid-nav and the route is gone).
//
// This module persists the trip as it runs: destination, the
// route polyline (downsampled to <= ~2,000 points), the steps,
// and the current step index, written at nav start, on every
// step change, and with a light breadcrumb every ~30 s of
// fixes. `cleanExit` separates a driver-ended trip (End button
// / route cleared) from a session that simply VANISHED mid-nav
// — on launch, an unfinished record younger than ~6 h is
// restored directly onto the map (no network needed, so a dead
// zone can't strand him) and navigation resumes from the
// stored step.

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { RouteCoord } from './activeRoute';

export interface NavSessionStep {
  instruction: string;
  miles: number;
  latitude: number;
  longitude: number;
  type?: number;
  streetNames?: string[];
  lanes?: {
    directions: number;
    valid?: number;
    active?: number;
    stage?: boolean;
  }[];
  maneuver?: string;
}

export interface NavSession {
  version: 1;
  destName: string;
  destLat: number;
  destLng: number;
  coords: RouteCoord[];
  steps: NavSessionStep[];
  stepIdx: number;
  routeMiles: number;
  routeMinutes: number;
  startedAt: number;
  lastFixAt: number;
  cleanExit: boolean;
}

const NAV_SESSION_KEY = 'geopro.navSession.v1';
export const NAV_SESSION_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const MAX_STORED_POINTS = 2000;

export function downsampleCoords(
  coords: RouteCoord[],
  maxPoints: number = MAX_STORED_POINTS,
): RouteCoord[] {
  if (coords.length <= maxPoints) return coords.slice();
  const step = Math.ceil(coords.length / maxPoints);
  const out: RouteCoord[] = [];
  for (let i = 0; i < coords.length; i += step) out.push(coords[i]);
  const last = coords[coords.length - 1];
  if (out[out.length - 1] !== last) out.push(last);
  return out;
}

export async function saveNavSession(session: NavSession): Promise<void> {
  try {
    await AsyncStorage.setItem(NAV_SESSION_KEY, JSON.stringify(session));
  } catch {}
}

export async function loadNavSession(): Promise<NavSession | null> {
  try {
    const raw = await AsyncStorage.getItem(NAV_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NavSession;
    if (
      !parsed ||
      parsed.version !== 1 ||
      !Array.isArray(parsed.coords) ||
      parsed.coords.length < 2 ||
      !Array.isArray(parsed.steps) ||
      parsed.steps.length === 0 ||
      typeof parsed.destLat !== 'number' ||
      typeof parsed.destLng !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function clearNavSession(): Promise<void> {
  try {
    await AsyncStorage.removeItem(NAV_SESSION_KEY);
  } catch {}
}

// A stored session is resumable when the driver never ended it
// and its last sign of life is fresh enough that the trip is
// plausibly still the trip he is on.
export function resumableNavSession(
  session: NavSession | null,
  now: number = Date.now(),
): NavSession | null {
  if (!session || session.cleanExit) return null;
  if (now - session.lastFixAt > NAV_SESSION_MAX_AGE_MS) return null;
  return session;
}
