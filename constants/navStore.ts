// THE NAV STORE — the fresh app's single source of truth
// (design rule 1). Every fact on the driving screen — the
// banner's distance, the strip, the right column, the voice —
// is computed ONCE, here, from one projection of the truck
// onto the route. There is no second calculation anywhere,
// so the screen can never argue with itself again.
//
// Discipline (design rule 7): location fixes only project
// and read. Heavy work — stops along the route, parking,
// weather, lane fetches, speed limits — runs at plan time
// or on slow timers, each behind its kill switch.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { useSyncExternalStore } from 'react';

import { recordError, setStallContextProvider } from './diagnostics';
import type { PlaceResult } from './geocode';
import {
  bearingAtAlong,
  bearingDeg,
  blendHeadingDeg,
  coordAtAlong,
  cumulativeDistances,
  formatArrival,
  haversineM,
  headingDeltaDeg,
  METERS_PER_MILE,
  projectOntoRoute,
  type Coord,
  type Projection,
} from './geo';
import { fetchOsmLanesForStep } from './lanes';
import {
  buildRouteIndex,
  nextParkingAhead,
  stopsAlongRoute,
  weighAhead,
  type AheadPlace,
  type AheadStop,
  type RouteIndex,
} from './poiData';
import {
  fetchRoute,
  fetchSpeedLimits,
  isArrivalStep,
  turnKind,
  type NavLane,
  type NavStep,
  type RouteOption,
  type RouteResult,
  type TurnKind,
} from './routing';
import { getSettings } from './settings';
import { playArrivalHorn, playTurnBell } from './sounds';
import { setVoiceMuted, speak, stopSpeaking } from './voice';
import { fetchWeather, isNight, type CurrentWeather } from './weather';

const SESSION_KEY = 'geopro-fresh/session/v1';
const OFF_ROUTE_M = 60;
const ARRIVE_M = 35;

export interface Maneuver {
  step: NavStep;
  stepIndex: number;
  distanceMi: number;
  kind: TurnKind;
  /** Road the maneuver leads onto (streetNames first, else the instruction's road). */
  roadName: string;
  exitNumber: string | null;
  isArrival: boolean;
}

export type NavStatus = 'idle' | 'planning' | 'choosing' | 'navigating' | 'arrived';

export interface NavSnapshot {
  status: NavStatus;
  pos: Coord | null;
  speedMph: number;
  headingDeg: number | null;
  // Facing fix (Dec 25, 2026): the DEVICE COMPASS heading —
  // which way the phone (and the driver holding it) actually
  // faces, from expo-location's heading watch on the
  // magnetometer. GPS course is meaningless at a standstill;
  // this is what the truck faces when he is stopped. Null
  // until the first compass reading (or forever, on a phone
  // with no magnetometer — the facing then holds as before).
  compassDeg: number | null;
  gpsWeak: boolean;
  destination: PlaceResult | null;
  vias: Coord[];
  route: RouteOption | null;
  routeOptions: RouteOption[];
  maneuver: Maneuver | null;
  nextManeuver: Maneuver | null;
  milesLeft: number;
  minutesLeft: number;
  arrivalClock: string;
  offRoute: boolean;
  speedLimitMph: number | null;
  lanes: NavLane[] | null;
  night: boolean;
  weather: CurrentWeather | null;
  stopsAhead: AheadStop[];
  nextParking: AheadPlace | null;
  weighAheadMi: number | null;
  trail: Coord[];
  planError: string | null;
  restored: boolean;
  engineNote: string | null;
  muted: boolean;
}

const IDLE: NavSnapshot = {
  status: 'idle',
  pos: null,
  speedMph: 0,
  headingDeg: null,
  compassDeg: null,
  gpsWeak: false,
  destination: null,
  vias: [],
  route: null,
  routeOptions: [],
  maneuver: null,
  nextManeuver: null,
  milesLeft: 0,
  minutesLeft: 0,
  arrivalClock: '',
  offRoute: false,
  speedLimitMph: null,
  lanes: null,
  night: false,
  weather: null,
  stopsAhead: [],
  nextParking: null,
  weighAheadMi: null,
  trail: [],
  planError: null,
  restored: false,
  engineNote: null,
  muted: false,
};

let snap: NavSnapshot = IDLE;
const listeners = new Set<() => void>();

function emit(patch: Partial<NavSnapshot>): void {
  snap = { ...snap, ...patch };
  for (const l of listeners) l();
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useNav(): NavSnapshot {
  return useSyncExternalStore(subscribe, () => snap, () => snap);
}

export function getNav(): NavSnapshot {
  return snap;
}

// ---------- engine internals ----------

let watch: Location.LocationSubscription | null = null;
// Facing fix (Dec 25, 2026): the compass heading watch and
// its low-passed value. Magnetometer readings jitter degree
// by degree; the blend keeps the stopped facing calm, and
// the snapshot only updates when the blended heading has
// really moved (≥ 0.75°), so the map is not re-rendered by
// sensor noise.
let compassWatch: Location.LocationSubscription | null = null;
let compassBlend: number | null = null;
let started = false;
let lastSegHint = 0;
let lastAlongM = 0;
let badAccuracyStreak = 0;
let offRouteStreak = 0;
let lastRerouteAt = 0;
let announcedRungs = new Set<string>();
let announcedWeigh = new Set<string>();
let routeIndex: RouteIndex | null = null;
let speedLimitAt: ((alongM: number) => number | null) | null = null;
let lanesForStep = -1;
let stopsTimer: ReturnType<typeof setInterval> | null = null;
let weatherTimer: ReturnType<typeof setInterval> | null = null;
let sessionTimer: ReturnType<typeof setInterval> | null = null;
let lastTrailPoint: Coord | null = null;
let planning = false;

setStallContextProvider(() => {
  const s = snap;
  return `nav ${s.status} · ${s.route ? `${s.milesLeft.toFixed(1)} mi left` : 'no route'}`;
});

function roadNameFor(step: NavStep): string {
  if (step.streetNames?.length) return step.streetNames[step.streetNames.length - 1];
  const m = step.instruction.match(/onto\s+(.+?)(?:\s+toward|\s+towards|,|\.|$)/i);
  if (m) return m[1].trim();
  const m2 = step.instruction.match(/\b(I-\d+|US[-\s]?\d+|Interstate\s+\d+)\b/i);
  if (m2) return m2[1];
  return step.instruction;
}

function exitNumberFor(step: NavStep): string | null {
  const m = step.instruction.match(/exit\s+(\d+\s?[A-Z]?)/i);
  return m ? m[1].replace(/\s+/g, '') : null;
}

function makeManeuver(route: RouteOption, stepIndex: number, alongM: number): Maneuver | null {
  const step = route.steps[stepIndex];
  if (!step) return null;
  return {
    step,
    stepIndex,
    distanceMi: Math.max(0, (step.alongM - alongM) / METERS_PER_MILE),
    kind: turnKind(step),
    roadName: roadNameFor(step),
    exitNumber: exitNumberFor(step),
    isArrival: isArrivalStep(step),
  };
}

/** The current maneuver = first step that starts ahead of where we are. */
function currentStepIndex(route: RouteOption, alongM: number): number {
  for (let i = 0; i < route.steps.length; i++) {
    if (route.steps[i].alongM > alongM + 12) return i;
  }
  return route.steps.length - 1;
}

// ---------- announcements ----------

function announceLadder(m: Maneuver): void {
  const s = getSettings();
  if (!s.voiceOn) return;
  const key = `step-${m.stepIndex}`;
  const d = m.distanceMi;
  const say = (rung: string, text: string) => {
    const k = `${key}-${rung}`;
    if (announcedRungs.has(k)) return;
    announcedRungs.add(k);
    speak(text);
  };
  if (m.isArrival) return; // the arrival event itself speaks + sounds the horn
  const distWords =
    d >= 0.95 && d <= 1.05
      ? '1 mile'
      : d < 0.1
        ? `${Math.max(50, Math.round((d * 5280) / 50) * 50)} feet`
        : `${d.toFixed(1)} miles`;
  if (d <= 2.05 && d > 1.05) say('2mi', `In 2 miles, ${lowerFirst(m.step.instruction)}`);
  else if (d <= 1.05 && d > 0.25) say('1mi', `In ${distWords}, ${lowerFirst(m.step.instruction)}`);
  else if (d <= 0.25 && d > 0.06) say('02mi', `In ${distWords}, ${lowerFirst(m.step.instruction)}`);
  else if (d <= 0.06) {
    say('now', m.step.instruction);
    playTurnBell();
  }
}

function lowerFirst(text: string): string {
  return text ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

function announceWeighStations(): void {
  const s = getSettings();
  if (!s.voiceOn || !s.announceWeigh || !routeIndex || !snap.route) return;
  const list = weighAhead(routeIndex, lastAlongM);
  for (const w of list) {
    for (const rung of [5, 2]) {
      const k = `${w.station.id}-${rung}`;
      if (announcedWeigh.has(k)) continue;
      if (w.milesAhead <= rung && w.milesAhead > rung - 1.5) {
        announcedWeigh.add(k);
        speak(
          rung === 5
            ? `Weigh station ahead in ${w.milesAhead.toFixed(1)} miles.`
            : `Weigh station in ${w.milesAhead.toFixed(1)} miles.`,
        );
      }
    }
  }
}

// ---------- heavy refreshers (timers, never the fix path) ----------

function refreshStopsAndWeigh(): void {
  if (!routeIndex || !snap.route) return;
  const settings = getSettings();
  const patch: Partial<NavSnapshot> = {};
  if (settings.poiBadges) {
    patch.stopsAhead = stopsAlongRoute(routeIndex, lastAlongM);
    patch.nextParking = nextParkingAhead(routeIndex, lastAlongM);
  }
  const weigh = weighAhead(routeIndex, lastAlongM);
  patch.weighAheadMi = weigh.length ? weigh[0].milesAhead : null;
  emit(patch);
  announceWeighStations();
}

async function refreshWeather(): Promise<void> {
  if (!snap.pos) return;
  const w = await fetchWeather(snap.pos).catch(() => null);
  if (w) emit({ weather: w });
}

async function refreshLanes(m: Maneuver): Promise<void> {
  if (lanesForStep === m.stepIndex) return;
  lanesForStep = m.stepIndex;
  if (m.step.lanes?.length) {
    emit({ lanes: m.step.lanes });
    return;
  }
  emit({ lanes: null });
  if (!snap.route || !snap.pos) return;
  const bearing = bearingAtAlong(snap.route.coords, snap.route.cum, m.step.alongM - 60);
  const lanes = await fetchOsmLanesForStep(
    {
      latitude: m.step.latitude,
      longitude: m.step.longitude,
      maneuver: m.step.maneuver,
      type: m.step.type,
      instruction: m.step.instruction,
    },
    bearing,
  ).catch(() => null);
  // Only publish if the driver is still on the same maneuver.
  if (snap.maneuver?.stepIndex === m.stepIndex && lanes?.length) {
    emit({ lanes, });
  }
}

// ---------- session persistence (design rule 2: the trip is never lost) ----------

interface SavedSession {
  savedAt: number;
  destination: PlaceResult;
  vias: Coord[];
  route: {
    coords: Coord[];
    steps: NavStep[];
    miles: number;
    minutes: number;
    legs: { miles: number; minutes: number }[];
    hasToll?: boolean;
    label?: string;
    engine: 'google' | 'valhalla';
  };
}

async function saveSession(): Promise<void> {
  if (snap.status !== 'navigating' || !snap.route || !snap.destination) return;
  const r = snap.route;
  const session: SavedSession = {
    savedAt: Date.now(),
    destination: snap.destination,
    vias: snap.vias,
    route: {
      coords: r.coords,
      steps: r.steps,
      miles: r.miles,
      minutes: r.minutes,
      legs: r.legs,
      hasToll: r.hasToll,
      label: r.label,
      engine: r.engine,
    },
  };
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session)).catch(() => {});
}

async function clearSession(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_KEY).catch(() => {});
}

export async function restoreSession(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    if (!raw) return;
    const session = JSON.parse(raw) as SavedSession;
    if (Date.now() - session.savedAt > 12 * 3600 * 1000) {
      await clearSession();
      return;
    }
    const route: RouteOption = {
      ...session.route,
      cum: cumulativeDistances(session.route.coords),
    };
    routeIndex = buildRouteIndex(route.coords, route.cum);
    announcedRungs = new Set();
    announcedWeigh = new Set();
    lanesForStep = -1;
    // Miles are re-based from the driver's actual position
    // on the first fix (restore-anchor rule: a restore never
    // lengthens a trip — it counts from where he IS).
    emit({
      status: 'navigating',
      destination: session.destination,
      vias: session.vias,
      route,
      routeOptions: [],
      restored: true,
      engineNote: session.route.engine === 'google' ? 'Google routing' : 'Valhalla routing',
    });
    startTimers();
    void loadSpeedLimits(route);
  } catch (err) {
    recordError('restoreSession', err);
  }
}

// ---------- planning ----------

async function loadSpeedLimits(route: RouteOption): Promise<void> {
  speedLimitAt = await fetchSpeedLimits(route.coords, route.cum).catch(() => null);
}

function startTimers(): void {
  if (!stopsTimer) {
    stopsTimer = setInterval(refreshStopsAndWeigh, 60000);
  }
  if (!sessionTimer) {
    sessionTimer = setInterval(() => void saveSession(), 30000);
  }
}

function stopTimers(): void {
  if (stopsTimer) clearInterval(stopsTimer);
  if (sessionTimer) clearInterval(sessionTimer);
  stopsTimer = null;
  sessionTimer = null;
}

function beginRoute(route: RouteOption, dest: PlaceResult, vias: Coord[], engineNote: string): void {
  routeIndex = buildRouteIndex(route.coords, route.cum);
  announcedRungs = new Set();
  announcedWeigh = new Set();
  lanesForStep = -1;
  lastSegHint = 0;
  lastAlongM = 0;
  offRouteStreak = 0;
  emit({
    status: 'navigating',
    route,
    routeOptions: [],
    destination: dest,
    vias,
    planError: null,
    engineNote,
    restored: false,
    offRoute: false,
  });
  startTimers();
  refreshStopsAndWeigh();
  void loadSpeedLimits(route);
  void saveSession();
  const settings = getSettings();
  if (settings.voiceOn) {
    speak(
      settings.cbVoice
        ? `Alright good buddy, we're rolling. ${route.miles.toFixed(0)} miles to go.`
        : `Starting route. ${route.miles.toFixed(0)} miles to go.`,
    );
  }
}

export async function planTrip(dest: PlaceResult, vias: Coord[] = []): Promise<void> {
  if (planning) return;
  const pos = snap.pos;
  if (!pos) {
    emit({ planError: 'Waiting on GPS — no position yet.' });
    return;
  }
  planning = true;
  emit({ status: 'planning', planError: null, destination: dest });
  try {
    const settings = getSettings();
    // ROUTEFIX (Dec 25, 2026): a hard overall deadline
    // on planning. The engines' own aborts are fixed to
    // cover their body reads now, but planTrip itself
    // still gets a backstop: if no answer has landed in
    // ~60 s the flow fails HONESTLY with an error line —
    // "Finding your route…" never spins forever again
    // (Austin's Dec 25, 12:36–12:41 PM CT catch).
    let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<RouteResult>((resolve) => {
      deadlineTimer = setTimeout(
        () =>
          resolve({
            ok: false,
            error: 'Routing took too long — check your connection and try again.',
          }),
        60000,
      );
    });
    const result = await Promise.race([
      fetchRoute({
        from: pos,
        vias,
        dest: { latitude: dest.latitude, longitude: dest.longitude },
        headingDeg: snap.headingDeg,
        profile: settings.truckProfile,
        avoidTolls: settings.avoidTolls,
        avoidHighways: settings.avoidHighways,
        avoidFerries: settings.avoidFerries,
        shortest: settings.shortest,
        engine: settings.routingEngine,
      }),
      deadline,
    ]);
    if (deadlineTimer) clearTimeout(deadlineTimer);
    if (!result.ok) {
      emit({ status: 'idle', planError: result.error });
      return;
    }
    const note = result.engine === 'google' ? 'Google routing' : 'Valhalla routing';
    // Austin's route-sheet rule (Dec 25, 2026, 1:06 PM
    // CT, read back to him and not corrected): the sheet
    // shows JUST 2 OPTIONS — fastest + next best — never
    // a longer list. Ranked fastest first (minutes, then
    // miles) and capped at two here, so the sheet, the
    // drawn alternatives, and chooseRoute all see the
    // same pair. And the sheet now presents even when
    // only ONE route comes back — no more silently
    // auto-starting the trip on a single option.
    const options = [...result.options]
      .sort((a, b) => a.minutes - b.minutes || a.miles - b.miles)
      .slice(0, 2);
    if (vias.length === 0) {
      emit({ status: 'choosing', routeOptions: options, engineNote: note });
      return;
    }
    beginRoute(options[0], dest, vias, note);
  } catch (err) {
    recordError('planTrip', err);
    emit({ status: 'idle', planError: 'Routing failed — check your connection and try again.' });
  } finally {
    planning = false;
  }
}

export function chooseRoute(index: number): void {
  const opt = snap.routeOptions[index];
  if (!opt || !snap.destination) return;
  beginRoute(opt, snap.destination, snap.vias, snap.engineNote ?? '');
}

export function cancelChoosing(): void {
  emit({ status: 'idle', routeOptions: [], destination: null });
}

export function endTrip(): void {
  stopTimers();
  routeIndex = null;
  speedLimitAt = null;
  stopSpeaking();
  void clearSession();
  emit({
    ...IDLE,
    pos: snap.pos,
    speedMph: snap.speedMph,
    headingDeg: snap.headingDeg,
    night: snap.night,
    weather: snap.weather,
    trail: snap.trail,
  });
}

export async function addViaAndReplan(at: Coord): Promise<void> {
  if (!snap.destination) return;
  const vias = [...snap.vias, at];
  const dest = snap.destination;
  // Keep the current route on screen until the new one lands.
  const pos = snap.pos;
  if (!pos) return;
  const settings = getSettings();
  const result = await fetchRoute({
    from: pos,
    vias,
    dest: { latitude: dest.latitude, longitude: dest.longitude },
    headingDeg: snap.headingDeg,
    profile: settings.truckProfile,
    avoidTolls: settings.avoidTolls,
    avoidHighways: settings.avoidHighways,
    avoidFerries: settings.avoidFerries,
    shortest: settings.shortest,
    engine: settings.routingEngine,
  }).catch(() => null);
  if (result && result.ok) {
    beginRoute(result.options[0], dest, vias, result.engine === 'google' ? 'Google routing' : 'Valhalla routing');
    speak('Stop added to your trip.');
  }
}

export function toggleMuted(): void {
  const next = !snap.muted;
  setVoiceMuted(next);
  emit({ muted: next });
}

// ---------- the compass path (facing fix) ----------
// expo-location's heading watch reads the phone's
// magnetometer: trueHeading when the platform provides it
// (already corrected for declination), else magHeading.
// This is a heading SOURCE only — it never moves the
// position, and the facing picker (constants/geo) decides
// when it owns the truck's facing (at a standstill).

function onCompass(h: Location.LocationHeadingObject): void {
  const raw = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
  if (raw == null || raw < 0) return;
  // Soften step (Dec 25, 2026): the blend is HEAVIER than
  // the facing fix shipped (alpha 0.35 -> 0.18) and a new
  // heading is only handed on once the blend has really
  // moved (1.5 deg, was 0.75) — the magnetometer's raw
  // jitter stays here and never reaches the facing, which
  // Austin field-tested as truck shake (5:01 PM CT). The
  // display-side deadband + slowed ease (constants/geo
  // softenFacingDeg) does the rest.
  compassBlend =
    compassBlend == null ? raw : blendHeadingDeg(compassBlend, raw, 0.18);
  const shown = snap.compassDeg;
  if (shown == null || headingDeltaDeg(compassBlend, shown) >= 1.5) {
    emit({ compassDeg: compassBlend });
  }
}

// ---------- the fix path (projection + reads only) ----------

function onFix(loc: Location.LocationObject): void {
  const { latitude, longitude, speed, heading, accuracy } = loc.coords;
  const pos: Coord = { latitude, longitude };
  const speedMph = Math.max(0, (speed ?? 0) * 2.23694);
  let headingDeg = snap.headingDeg;
  if (heading != null && heading >= 0 && speedMph > 2) headingDeg = heading;
  else if (snap.pos && speedMph > 2) {
    const moved = haversineM(snap.pos, pos);
    if (moved > 8) headingDeg = bearingDeg(snap.pos, pos);
  }

  // GPS-weak honesty (design rule 5): 3 straight fixes over
  // 100 m accuracy raise the note; one fix at 60 m or better
  // clears it. The truck never spins or pretends.
  let gpsWeak = snap.gpsWeak;
  if (accuracy != null) {
    if (accuracy > 100) {
      badAccuracyStreak++;
      if (badAccuracyStreak >= 3) gpsWeak = true;
    } else {
      badAccuracyStreak = 0;
      if (accuracy <= 60) gpsWeak = false;
    }
  }

  const patch: Partial<NavSnapshot> = {
    pos,
    speedMph,
    headingDeg,
    gpsWeak,
    night: isNight(pos, new Date()),
  };

  // Driven trail (kill-switched): append on real movement only.
  const settings = getSettings();
  if (settings.drivenTrail) {
    if (!lastTrailPoint || haversineM(lastTrailPoint, pos) > 25) {
      lastTrailPoint = pos;
      patch.trail = [...snap.trail.slice(-1999), pos];
    }
  } else if (snap.trail.length) {
    patch.trail = [];
    lastTrailPoint = null;
  }

  const route = snap.route;
  if ((snap.status === 'navigating' || snap.status === 'arrived') && route) {
    const proj: Projection | null = projectOntoRoute(
      pos,
      route.coords,
      route.cum,
      lastSegHint,
    );
    if (proj) {
      lastSegHint = proj.segIndex;
      lastAlongM = proj.alongM;
      const totalM = route.cum[route.cum.length - 1];
      const milesLeft = Math.max(0, (totalM - proj.alongM) / METERS_PER_MILE);
      const minutesLeft = route.miles > 0 ? route.minutes * (milesLeft / route.miles) : 0;
      patch.milesLeft = milesLeft;
      patch.minutesLeft = minutesLeft;
      patch.arrivalClock = formatArrival(new Date(), minutesLeft);
      patch.speedLimitMph = speedLimitAt ? speedLimitAt(proj.alongM) : null;

      const stepIdx = currentStepIndex(route, proj.alongM);
      const maneuver = makeManeuver(route, stepIdx, proj.alongM);
      const next = makeManeuver(route, stepIdx + 1, proj.alongM);
      patch.maneuver = maneuver;
      patch.nextManeuver = next;

      // Off-route: sustained cross-track beyond 60 m.
      if (proj.crossM > OFF_ROUTE_M && snap.status === 'navigating') {
        offRouteStreak++;
        if (offRouteStreak >= 2 && !patch.offRoute) patch.offRoute = true;
        if (offRouteStreak >= 2 && Date.now() - lastRerouteAt > 20000 && !planning) {
          lastRerouteAt = Date.now();
          void reroute(pos);
        }
      } else {
        offRouteStreak = 0;
        if (snap.offRoute) patch.offRoute = false;
      }

      if (maneuver) {
        announceLadder(maneuver);
        if (maneuver.distanceMi < 3.2) void refreshLanes(maneuver);
        // Arrival: final arrival step within reach, or the
        // route's end is at the bumper.
        if (
          snap.status === 'navigating' &&
          ((maneuver.isArrival && maneuver.distanceMi * METERS_PER_MILE < ARRIVE_M) ||
            totalM - proj.alongM < ARRIVE_M)
        ) {
          patch.status = 'arrived';
          playArrivalHorn();
          speak('You have arrived.');
          stopTimers();
          void clearSession();
        }
      }
    }
  }

  emit(patch);
}

async function reroute(pos: Coord): Promise<void> {
  const dest = snap.destination;
  if (!dest || planning) return;
  planning = true;
  // Reroute speaks why (design rule 3) — the off-route case.
  speak('You are off the route. Rerouting to your destination.');
  try {
    const settings = getSettings();
    const result = await fetchRoute({
      from: pos,
      vias: snap.vias,
      dest: { latitude: dest.latitude, longitude: dest.longitude },
      headingDeg: snap.headingDeg,
      profile: settings.truckProfile,
      avoidTolls: settings.avoidTolls,
      avoidHighways: settings.avoidHighways,
      avoidFerries: settings.avoidFerries,
      shortest: settings.shortest,
      engine: settings.routingEngine,
    });
    if (result.ok && snap.status === 'navigating') {
      beginRoute(
        result.options[0],
        dest,
        snap.vias,
        result.engine === 'google' ? 'Google routing' : 'Valhalla routing',
      );
    }
  } catch (err) {
    recordError('reroute', err);
  } finally {
    planning = false;
  }
}

// ---------- lifecycle ----------

export async function startNavEngine(): Promise<void> {
  if (started) return;
  started = true;
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      emit({ planError: 'Location permission is off — the app cannot navigate without it.' });
      return;
    }
    await Location.requestBackgroundPermissionsAsync().catch(() => {});
    const last = await Location.getLastKnownPositionAsync().catch(() => null);
    if (last) onFix(last);
    watch = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 1000,
        distanceInterval: 5,
      },
      onFix,
    );
    // Facing fix: start the compass alongside the position
    // watch — same foreground permission, no new ask. A
    // phone with no magnetometer (or a platform refusal)
    // just leaves compassDeg null and the facing holds the
    // way it always has; that is a fallback, never a fault
    // worth surfacing on the driving screen.
    if (!compassWatch) {
      try {
        compassWatch = await Location.watchHeadingAsync(onCompass);
      } catch (err) {
        recordError('compassWatch', err);
      }
    }
    if (!weatherTimer) {
      weatherTimer = setInterval(() => void refreshWeather(), 15 * 60 * 1000);
    }
    void refreshWeather();
  } catch (err) {
    recordError('startNavEngine', err);
  }
}

export function navHeadingDelta(a: number, b: number): number {
  return headingDeltaDeg(a, b);
}

/** True while the GPS watch subscription is live. */
export function isWatching(): boolean {
  return watch !== null;
}

export { coordAtAlong };
