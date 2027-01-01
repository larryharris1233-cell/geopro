// Routing for the FRESH app — the same engines the original
// app earned, behind one unified shape:
//   PRIMARY  Google Routes API / Large Vehicle Routing
//            (needs GOOGLE_ROUTES_API_KEY baked via EAS env;
//            inert without it, exactly as designed before)
//   FALLBACK Valhalla (public OSM instance, truck costing)
// Google failing for any reason falls back to Valhalla for
// that request and the result says which engine answered —
// the driver is never left without a route or a reason.

import Constants from 'expo-constants';

import {
  cumulativeDistances,
  decodePolyline,
  haversineM,
  METERS_PER_MILE,
  prependOriginCoords,
  type Coord,
} from './geo';
import type { TruckProfile } from './settings';

export interface NavLane {
  directions: number;
  valid?: number;
  active?: number;
}

export interface NavStep {
  instruction: string;
  /** Segment length (miles) that starts at this step. */
  miles: number;
  latitude: number;
  longitude: number;
  /** Along-route distance (m) where this step starts. Filled at plan time. */
  alongM: number;
  /** Valhalla maneuver type, when the engine was Valhalla. */
  type?: number;
  /** Google maneuver enum, when the engine was Google. */
  maneuver?: string;
  streetNames?: string[];
  lanes?: NavLane[];
  lanesSource?: 'valhalla' | 'osm';
}

export interface RouteOption {
  coords: Coord[];
  cum: number[];
  steps: NavStep[];
  miles: number;
  minutes: number;
  legs: { miles: number; minutes: number }[];
  hasToll?: boolean;
  label?: string;
  engine: 'google' | 'valhalla';
  restrictionsPartiallyIgnored?: boolean;
}

export interface RouteRequest {
  from: Coord;
  vias: Coord[];
  dest: Coord;
  headingDeg?: number | null;
  profile: TruckProfile;
  avoidTolls: boolean;
  avoidHighways: boolean;
  avoidFerries: boolean;
  shortest: boolean;
  /** Route settings (menu-dash step, ported from the parked
   *  phase 4): the driver's engine pick. The picked engine
   *  plans first; the other takes over for that request if
   *  the pick can't answer, and the result names the engine
   *  that answered. 'google' preserves the pre-settings
   *  behavior exactly (Google first, Valhalla fallback). */
  engine: 'google' | 'valhalla';
}

export type RouteResult =
  | { ok: true; options: RouteOption[]; engine: 'google' | 'valhalla' }
  | { ok: false; error: string };

function extra(key: string): string {
  const e = (Constants.expoConfig?.extra ?? {}) as Record<string, unknown>;
  const v = e[key];
  return typeof v === 'string' ? v : '';
}

export function googleRoutesKey(): string {
  return extra('googleRoutesKey');
}

export function googleGeocodeKey(): string {
  return extra('googleGeocodeKey');
}

// ---------------- shared step finishing ----------------

function finishSteps(steps: NavStep[], coords: Coord[], cum: number[]): NavStep[] {
  // Project each step start onto the route to get its along
  // distance. One pass at plan time (never per-fix).
  let searchFrom = 0;
  return steps.map((s) => {
    let bestI = searchFrom;
    let bestD = Infinity;
    for (let i = searchFrom; i < coords.length; i++) {
      const d = haversineM(s, coords[i]);
      if (d < bestD) {
        bestD = d;
        bestI = i;
      }
    }
    searchFrom = bestI;
    return { ...s, alongM: cum[bestI] ?? 0 };
  });
}

// ---------------- Google Routes (LVR) ----------------

const GOOGLE_ROUTES_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';
const GOOGLE_FIELD_MASK = [
  'routes.distanceMeters',
  'routes.duration',
  'routes.description',
  'routes.polyline.encodedPolyline',
  'routes.travelAdvisory.routeRestrictionsPartiallyIgnored',
  'routes.legs.distanceMeters',
  'routes.legs.duration',
  'routes.legs.steps.distanceMeters',
  'routes.legs.steps.startLocation',
  'routes.legs.steps.navigationInstruction',
].join(',');

interface GoogleRouteJson {
  distanceMeters?: number;
  duration?: string;
  description?: string;
  polyline?: { encodedPolyline?: string };
  travelAdvisory?: { routeRestrictionsPartiallyIgnored?: boolean };
  legs?: {
    distanceMeters?: number;
    duration?: string;
    steps?: {
      distanceMeters?: number;
      startLocation?: { latLng?: { latitude?: number; longitude?: number } };
      navigationInstruction?: { maneuver?: string; instructions?: string };
    }[];
  }[];
}

function roadNamesInInstruction(text: string): string[] {
  const out: string[] = [];
  const push = (s: string) => {
    const v = s.replace(/\s+/g, ' ').trim();
    if (v && !out.includes(v)) out.push(v);
  };
  const patterns = [
    /\bI-\d{1,3}\b/g,
    /\bInterstate\s+\d{1,3}\b/gi,
    /\bUS[-\s]?\d{1,3}\b/g,
    /\bU\.?S\.?\s+Highway\s+\d{1,3}\b/gi,
    /\b[A-Z]{2}-\d{1,4}\b/g,
  ];
  for (const re of patterns) {
    for (const m of text.matchAll(re)) push(m[0]);
  }
  return out;
}

// ---------- short route labels (route sheet rows) ----------
// SHEET FIX step (Austin, Dec 25, 2026, 6:38 AM CT — his
// field catch on the route sheet build: the rows read
// "Fastest… / Route … / Route …" because the full
// "Fastest route — <description>" text ellipsized). The
// sheet's rows carry a SHORT label built from the route's
// road designations, in order, joined with ' · ' —
// "US-69 S", "I-35 S", "US-65 S · I-30 W" (his approved
// mockup's forms). The source is the same data the old
// full-screen card showed after "via" — Google's route
// description — compressed: the "and"/"/" joins become
// ' · ', a generic "Hwy 65" that duplicates a numbered
// system (US-65) drops out, a repeated road keeps its
// direction letter, and at most two roads are named (the
// description's first two are the primary ones). When
// there is no description (Valhalla), the designations
// are gathered from the steps' street names instead.

interface RoadToken {
  sys: string; // 'I' | 'US' | a state code | 'HWY' | '' (raw text)
  num: string;
  dir?: string;
  raw?: string;
}

function parseRoadSegment(seg: string): RoadToken | null {
  const s = seg.replace(/\s+/g, ' ').trim();
  if (!s) return null;
  let m =
    /^I-(\d{1,3})\s*([NSEW])?$/i.exec(s) ??
    /^Interstate\s+(\d{1,3})\s*([NSEW])?$/i.exec(s);
  if (m) return { sys: 'I', num: m[1], dir: m[2]?.toUpperCase() };
  m = /^U\.?S\.?[-\s]?(?:Highway\s*)?(\d{1,3})\s*([NSEW])?$/i.exec(s);
  if (m) return { sys: 'US', num: m[1], dir: m[2]?.toUpperCase() };
  m = /^(?:Hwy|Highway|State\s+Highway|SH)[-\s]?(\d{1,3})\s*([NSEW])?$/i.exec(s);
  if (m) return { sys: 'HWY', num: m[1], dir: m[2]?.toUpperCase() };
  m = /^([A-Z]{2})[-\s](\d{1,4})\s*([NSEW])?$/i.exec(s);
  if (m) return { sys: m[1].toUpperCase(), num: m[2], dir: m[3]?.toUpperCase() };
  return null;
}

function roadTokensFromText(text: string, allowRaw: boolean): RoadToken[] {
  const tokens: RoadToken[] = [];
  for (const seg of text.split(/\s+and\s+|\/|;|,/i)) {
    const direct = parseRoadSegment(seg);
    if (direct) {
      tokens.push(direct);
      continue;
    }
    // A designation buried in a longer segment — dig it out.
    const found =
      /\bI-\d{1,3}\s*[NSEW]?\b|\bInterstate\s+\d{1,3}\s*[NSEW]?\b|\bU\.?S\.?\s*(?:Highway\s*)?\d{1,3}\s*[NSEW]?\b|\b[A-Z]{2}-\d{1,4}\s*[NSEW]?\b/i.exec(
        seg,
      );
    if (found) {
      const dug = parseRoadSegment(found[0]);
      if (dug) {
        tokens.push(dug);
        continue;
      }
    }
    if (allowRaw) {
      const raw = seg.replace(/\s+/g, ' ').trim();
      if (raw && raw.length <= 16) tokens.push({ sys: '', num: '', raw });
    }
  }
  return tokens;
}

function dedupeRoadTokens(tokens: RoadToken[]): RoadToken[] {
  const out: RoadToken[] = [];
  const byKey = new Map<string, number>();
  for (const t of tokens) {
    if (t.raw) {
      if (!out.some((o) => o.raw === t.raw)) out.push(t);
      continue;
    }
    const key = `${t.sys}-${t.num}`;
    const at = byKey.get(key);
    if (at == null) {
      byKey.set(key, out.length);
      out.push(t);
    } else if (!out[at].dir && t.dir) {
      out[at] = t; // keep the version that says which way
    }
  }
  // A generic "Hwy 65" duplicating a numbered system with
  // the same number (US-65) drops out — the mockup reads
  // "US-65 S · I-30 W", not "US-65 S · Hwy 65 S · I-30 W".
  const numbered = new Set(
    out.filter((t) => !t.raw && t.sys !== 'HWY').map((t) => t.num),
  );
  return out
    .filter((t) => t.raw || t.sys !== 'HWY' || !numbered.has(t.num))
    .slice(0, 2);
}

function renderRoadToken(t: RoadToken): string {
  if (t.raw) return t.raw;
  const base = t.sys === 'HWY' ? `Hwy ${t.num}` : `${t.sys}-${t.num}`;
  return t.dir ? `${base} ${t.dir}` : base;
}

/** The route's roads, short: "US-69 S", "US-65 S · I-30 W". */
export function routeRoadsShort(opt: RouteOption): string {
  let tokens = opt.label ? roadTokensFromText(opt.label, true) : [];
  if (!tokens.length) {
    // No description (Valhalla): gather the designations
    // from the steps' street names, in driving order.
    const names: string[] = [];
    for (const s of opt.steps) for (const n of s.streetNames ?? []) names.push(n);
    tokens = roadTokensFromText(names.join(' ; '), false);
  }
  return dedupeRoadTokens(tokens).map(renderRoadToken).join(' · ');
}

async function fetchGoogle(req: RouteRequest): Promise<RouteOption[] | null> {
  const key = googleRoutesKey();
  if (!key) return null;
  const p = req.profile;
  const waypoint = (c: Coord) => ({
    location: { latLng: { latitude: c.latitude, longitude: c.longitude } },
  });
  const buildBody = (alternates: boolean): Record<string, unknown> => {
    const body: Record<string, unknown> = {
      origin: waypoint(req.from),
      destination: waypoint(req.dest),
      travelMode: 'TRUCK',
      routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
      routeModifiers: {
        avoidTolls: req.avoidTolls,
        avoidHighways: req.avoidHighways,
        avoidFerries: req.avoidFerries,
        vehicleInfo: {
          totalHeightMm: Math.floor(p.heightFt * 304.8),
          totalWidthMm: Math.floor(p.widthFt * 304.8),
          totalLengthMm: Math.floor(p.lengthFt * 304.8),
          totalWeightKg: Math.floor(p.weightLb * 0.45359237),
          totalAxleCount: 5,
          ...(p.hazmat ? { hazardousGoodsTypes: ['OTHER'] } : {}),
        },
      },
      languageCode: 'en-US',
      units: 'IMPERIAL',
      ...(alternates ? { computeAlternativeRoutes: true } : {}),
    };
    if (req.vias.length) {
      body.intermediates = req.vias.map(waypoint);
    }
    return body;
  };
  // ROUTEFIX (Dec 25, 2026): the abort timer stays alive
  // until the response BODY has been read, not just the
  // headers. The old shape cleared the timer in a finally
  // right after fetch() resolved, leaving `await
  // resp.json()` with no timeout at all — a body stalled
  // mid-stream on weak mobile data hung the route fetch
  // forever (no fallback, no error, "Finding your route…"
  // spun forever on Austin's phone). Geocode's fetchJson
  // has always done it this way; the engines now match.
  const post = async (
    body: Record<string, unknown>,
  ): Promise<{ ok: boolean; data: { routes?: GoogleRouteJson[] } | null }> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const resp = await fetch(GOOGLE_ROUTES_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': key,
          'X-Goog-FieldMask': GOOGLE_FIELD_MASK,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!resp.ok) return { ok: false, data: null };
      const data = (await resp.json()) as { routes?: GoogleRouteJson[] };
      return { ok: true, data };
    } catch {
      return { ok: false, data: null };
    } finally {
      clearTimeout(timer);
    }
  };
  const wantAlternates = req.vias.length === 0;
  let res = await post(buildBody(wantAlternates));
  if (!res.ok && wantAlternates) res = await post(buildBody(false));
  if (!res.ok || !res.data) return null;
  const data = res.data;
  const options: RouteOption[] = [];
  for (const r of data.routes ?? []) {
    if (!r.polyline?.encodedPolyline) continue;
    const coords = decodePolyline(r.polyline.encodedPolyline, 5);
    if (coords.length < 2) continue;
    const cum = cumulativeDistances(coords);
    const steps: NavStep[] = [];
    const legs: { miles: number; minutes: number }[] = [];
    for (const leg of r.legs ?? []) {
      legs.push({
        miles: (leg.distanceMeters ?? 0) / METERS_PER_MILE,
        minutes: Math.round(parseFloat(leg.duration ?? '0') / 60),
      });
      for (const s of leg.steps ?? []) {
        const text = s.navigationInstruction?.instructions ?? '';
        const lat = s.startLocation?.latLng?.latitude;
        const lng = s.startLocation?.latLng?.longitude;
        if (!text || lat == null || lng == null) continue;
        steps.push({
          instruction: text,
          miles: (s.distanceMeters ?? 0) / METERS_PER_MILE,
          latitude: lat,
          longitude: lng,
          alongM: 0,
          maneuver: s.navigationInstruction?.maneuver,
          streetNames: roadNamesInInstruction(text),
        });
      }
    }
    if (!steps.length) continue;
    options.push({
      coords,
      cum,
      steps: finishSteps(steps, coords, cum),
      miles: (r.distanceMeters ?? cum[cum.length - 1]) / METERS_PER_MILE,
      minutes: Math.round(parseFloat(r.duration ?? '0') / 60),
      legs,
      label: r.description,
      engine: 'google',
      restrictionsPartiallyIgnored: r.travelAdvisory?.routeRestrictionsPartiallyIgnored,
    });
  }
  return options.length ? options : null;
}

// ---------------- Valhalla (fallback) ----------------

const VALHALLA_URL = 'https://valhalla1.openstreetmap.de/route';
const VALHALLA_TRACE_URL = 'https://valhalla1.openstreetmap.de/trace_attributes';

interface ValhallaTrip {
  legs?: {
    shape?: string;
    summary?: { length?: number; time?: number };
    maneuvers?: {
      instruction?: string;
      length?: number;
      type?: number;
      begin_shape_index?: number;
      street_names?: string[];
      begin_street_names?: string[];
      lanes?: NavLane[];
    }[];
  }[];
  summary?: { length?: number; time?: number; has_toll?: boolean };
}

function parseValhallaTrip(t: ValhallaTrip): RouteOption | null {
  if (!t?.legs?.length) return null;
  let coords: Coord[] = [];
  const steps: NavStep[] = [];
  const legs: { miles: number; minutes: number }[] = [];
  for (const leg of t.legs) {
    legs.push({
      miles: leg.summary?.length ?? 0,
      minutes: Math.round((leg.summary?.time ?? 0) / 60),
    });
    const legCoords = decodePolyline(leg.shape ?? '', 6);
    for (const m of leg.maneuvers ?? []) {
      const idx = Math.min(m.begin_shape_index ?? 0, Math.max(0, legCoords.length - 1));
      const c = legCoords[idx] ?? legCoords[0];
      if (c && m.instruction) {
        steps.push({
          instruction: m.instruction,
          miles: m.length ?? 0,
          latitude: c.latitude,
          longitude: c.longitude,
          alongM: 0,
          type: typeof m.type === 'number' ? m.type : undefined,
          streetNames: m.street_names ?? m.begin_street_names,
          lanes: Array.isArray(m.lanes) ? m.lanes : undefined,
          lanesSource: Array.isArray(m.lanes) ? 'valhalla' : undefined,
        });
      }
    }
    coords = coords.concat(coords.length ? legCoords.slice(1) : legCoords);
  }
  if (coords.length < 2 || !steps.length) return null;
  const cum = cumulativeDistances(coords);
  return {
    coords,
    cum,
    steps: finishSteps(steps, coords, cum),
    miles: t.summary?.length ?? cum[cum.length - 1] / METERS_PER_MILE,
    minutes: Math.round((t.summary?.time ?? 0) / 60),
    legs,
    hasToll: Boolean(t.summary?.has_toll),
    engine: 'valhalla',
  };
}

async function fetchValhalla(req: RouteRequest): Promise<RouteOption[] | null> {
  const p = req.profile;
  const locations: Record<string, unknown>[] = [
    {
      lat: req.from.latitude,
      lon: req.from.longitude,
      ...(req.headingDeg != null
        ? {
            heading: Math.round(((req.headingDeg % 360) + 360) % 360),
            heading_tolerance: 60,
          }
        : {}),
    },
    ...req.vias.map((v) => ({ lat: v.latitude, lon: v.longitude, type: 'break' })),
    { lat: req.dest.latitude, lon: req.dest.longitude },
  ];
  const body: Record<string, unknown> = {
    locations,
    costing: 'truck',
    costing_options: {
      truck: {
        height: Math.round(p.heightFt * 0.3048 * 100) / 100,
        width: Math.round(p.widthFt * 0.3048 * 100) / 100,
        length: Math.round(p.lengthFt * 0.3048 * 100) / 100,
        weight: Math.round(p.weightLb * 0.00045359237 * 100) / 100,
        hazmat: p.hazmat,
        use_tolls: req.avoidTolls ? 0 : 1,
        use_highways: req.avoidHighways ? 0 : 1,
        use_ferry: req.avoidFerries ? 0 : 1,
        // Every maneuver has to earn its place (the old app's
        // live-verified value — kills exit off-and-back-on dips).
        maneuver_penalty: 300,
        shortest: req.shortest,
      },
    },
    units: 'miles',
    directions_options: { units: 'miles' },
    turn_lanes: true,
    ...(locations.length === 2 ? { alternates: 2 } : {}),
  };
  // ROUTEFIX (Dec 25, 2026): same fix as fetchGoogle —
  // the abort timer stays alive across the body read;
  // it used to be cleared the moment the headers arrived.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  let data: { trip?: ValhallaTrip; alternates?: { trip?: ValhallaTrip }[] };
  try {
    const resp = await fetch(VALHALLA_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    data = await resp.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
  const options: RouteOption[] = [];
  const primary = data.trip ? parseValhallaTrip(data.trip) : null;
  if (primary) options.push(primary);
  for (const alt of data.alternates ?? []) {
    const parsed = alt.trip ? parseValhallaTrip(alt.trip) : null;
    if (parsed) options.push(parsed);
  }
  return options.length ? options : null;
}

/**
 * Shape what the engines returned into what the route
 * sheet shows (THREE ROUTE OPTIONS — Austin, Dec 27,
 * 2026, 8:30 PM CT; supersedes the Dec 25 two-option
 * cap): ranked fastest first (minutes, then miles) and
 * capped at three. When the engines hand back fewer
 * than three distinct routes, the remaining slots
 * MIRROR the second route — "if only 2 available then
 * the 3rd show same map" — the same option object, so
 * its drawn line, its numbers and choosing it all land
 * on that route. With a single route back, both extra
 * slots mirror it. No route is ever fabricated: a mirror
 * is the real route, shown again, exactly as he asked.
 */
export function shapeRouteOptions(options: RouteOption[]): RouteOption[] {
  const ranked = [...options].sort(
    (a, b) => a.minutes - b.minutes || a.miles - b.miles,
  );
  const shaped = ranked.slice(0, 3);
  while (shaped.length > 0 && shaped.length < 3) {
    shaped.push(shaped[Math.min(1, shaped.length - 1)]);
  }
  return shaped;
}

/**
 * Reroute origin connector (Austin, Dec 29, 2026,
 * 1:09 PM CT): "When rerouting, show current road at
 * all times. This should still be blue til after
 * turning." Both engines snap the requested origin to
 * their road network, so a rerouted route can start on
 * the NEXT road and leave the stretch the driver is on
 * — bumper to that road — with no blue on it (his W
 * Broadway shot: the line ran along Broadway while his
 * own road up to the turn carried none). Every option
 * fetchRoute hands out gets its geometry extended back
 * to the requested origin when the engine's start sits
 * more than GPS-noise away from it (constants/geo
 * prependOriginCoords): the route then begins at the
 * driver, the projection runs over the connector, and
 * the current road stays blue until he is past the
 * turn. Cum, step anchors and miles are rebuilt so the
 * whole option agrees with its new first point.
 */
export function withOriginConnector(
  options: RouteOption[],
  from: Coord,
): RouteOption[] {
  return options.map((o) => {
    const coords = prependOriginCoords(o.coords, from);
    if (!coords) return o;
    const cum = cumulativeDistances(coords);
    return {
      ...o,
      coords,
      cum,
      steps: finishSteps(o.steps, coords, cum),
      miles: o.miles + haversineM(from, o.coords[0]) / METERS_PER_MILE,
    };
  });
}

// ---------------- the one entry point ----------------

export async function fetchRoute(req: RouteRequest): Promise<RouteResult> {
  // Route settings (menu-dash step, ported from the parked
  // phase 4): the picked engine plans first, the other
  // engine takes over for this request if the pick can't
  // answer — the old app's semantics. Shortest is a Valhalla
  // costing (the only engine that honors it), so a Shortest
  // pick always asks Valhalla first; Google is its fallback
  // when Google is the picked engine. Fastest + Google (the
  // default) is exactly the pre-settings order. The engines
  // themselves are unchanged — the RouteFix abort-timer fix
  // lives inside fetchGoogle/fetchValhalla, not here.
  const tryGoogle = () => fetchGoogle(req).catch(() => null);
  const tryValhalla = () => fetchValhalla(req).catch(() => null);
  // Every hand-out carries the reroute origin connector
  // (withOriginConnector above), so a fresh plan and a
  // reroute alike begin at the driver's bumper.
  if (req.shortest) {
    const valhalla = await tryValhalla();
    if (valhalla)
      return { ok: true, options: withOriginConnector(valhalla, req.from), engine: 'valhalla' };
    if (req.engine === 'google') {
      const google = await tryGoogle();
      if (google)
        return { ok: true, options: withOriginConnector(google, req.from), engine: 'google' };
    }
  } else if (req.engine === 'valhalla') {
    const valhalla = await tryValhalla();
    if (valhalla)
      return { ok: true, options: withOriginConnector(valhalla, req.from), engine: 'valhalla' };
    const google = await tryGoogle();
    if (google)
      return { ok: true, options: withOriginConnector(google, req.from), engine: 'google' };
  } else {
    const google = await tryGoogle();
    if (google)
      return { ok: true, options: withOriginConnector(google, req.from), engine: 'google' };
    const valhalla = await tryValhalla();
    if (valhalla)
      return { ok: true, options: withOriginConnector(valhalla, req.from), engine: 'valhalla' };
  }
  return {
    ok: false,
    error: googleRoutesKey()
      ? 'No route found — both routing engines came up empty.'
      : 'No route found.',
  };
}

// ---------------- speed limits (Valhalla trace) ----------------

/**
 * Posted speed limits along a route, from Valhalla
 * trace_attributes matched to the route shape. Returns a
 * function from along-route meters → mph (or null where the
 * data doesn't know). One bounded request per route plan;
 * failure returns null and the nav rail honestly omits the
 * LIMIT row (POLISH step, Dec 28, 2026 — no dash shown).
 */
export async function fetchSpeedLimits(
  coords: Coord[],
  cum: number[],
): Promise<((alongM: number) => number | null) | null> {
  try {
    // Sample the shape so the request stays small.
    const step = Math.max(1, Math.floor(coords.length / 180));
    const shape: { lat: number; lon: number }[] = [];
    const shapeCumIdx: number[] = [];
    for (let i = 0; i < coords.length; i += step) {
      shape.push({ lat: coords[i].latitude, lon: coords[i].longitude });
      shapeCumIdx.push(i);
    }
    if (shape.length < 2) return null;
    // ROUTEFIX (Dec 25, 2026): same defect, same fix —
    // the abort timer now stays alive across the body
    // read here too (this fetch never hung the UI, it is
    // fire-and-forget after a route lands, but a stalled
    // body would have leaked the request forever).
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    let data: {
      edges?: { max_speed?: number; begin_shape_index?: number; end_shape_index?: number }[];
    };
    try {
      const resp = await fetch(VALHALLA_TRACE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shape,
          costing: 'truck',
          shape_match: 'map_snap',
          units: 'miles',
          filters: { attributes: ['edge.max_speed', 'edge.begin_shape_index', 'edge.end_shape_index', 'matched.point'] },
        }),
        signal: controller.signal,
      });
      if (!resp.ok) return null;
      data = (await resp.json()) as {
        edges?: { max_speed?: number; begin_shape_index?: number; end_shape_index?: number }[];
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
    const edges = data.edges ?? [];
    if (!edges.length) return null;
    const spans: { fromM: number; toM: number; mph: number }[] = [];
    for (const e of edges) {
      const raw = e.max_speed ?? 0;
      if (!raw || raw <= 0) continue;
      // US posted limits never exceed 85 mph; a bigger value
      // is the server answering in km/h — convert, don't fake.
      const mph = raw > 85 ? Math.round(raw / 1.609) : raw;
      if (mph < 5 || mph > 85) continue;
      const bi = shapeCumIdx[Math.min(e.begin_shape_index ?? 0, shapeCumIdx.length - 1)];
      const ei = shapeCumIdx[Math.min(e.end_shape_index ?? 0, shapeCumIdx.length - 1)];
      spans.push({ fromM: cum[bi] ?? 0, toM: cum[ei] ?? 0, mph });
    }
    if (!spans.length) return null;
    return (alongM: number) => {
      for (const s of spans) {
        if (alongM >= s.fromM && alongM <= s.toM) return s.mph;
      }
      return null;
    };
  } catch {
    return null;
  }
}

// ---------------- maneuver classification ----------------

export type TurnKind =
  | 'start'
  | 'straight'
  | 'slight-left'
  | 'left'
  | 'sharp-left'
  | 'slight-right'
  | 'right'
  | 'sharp-right'
  | 'uturn'
  | 'merge-left'
  | 'merge-right'
  | 'roundabout'
  | 'arrive';

/** Classify a step's turn from the engine's own data first, words last. */
export function turnKind(step: NavStep): TurnKind {
  const g = step.maneuver ?? '';
  if (g) {
    if (g.includes('ARRIVE') || g === 'ARRIVE') return 'arrive';
    if (g.includes('UTURN')) return 'uturn';
    if (g.includes('ROUNDABOUT')) return 'roundabout';
    if (g.includes('MERGE_LEFT')) return 'merge-left';
    if (g.includes('MERGE_RIGHT')) return 'merge-right';
    if (g.includes('SHARP_LEFT')) return 'sharp-left';
    if (g.includes('SHARP_RIGHT')) return 'sharp-right';
    if (g.includes('SLIGHT_LEFT') || g === 'TURN_LEFT') return g === 'TURN_LEFT' ? 'left' : 'slight-left';
    if (g.includes('SLIGHT_RIGHT') || g === 'TURN_RIGHT') return g === 'TURN_RIGHT' ? 'right' : 'slight-right';
    if (g.includes('LEFT')) return 'left';
    if (g.includes('RIGHT')) return 'right';
    if (g.includes('STRAIGHT') || g.includes('MERGE') || g.includes('RAMP')) return 'straight';
    if (g.includes('DEPART')) return 'start';
  }
  const t = step.type;
  if (typeof t === 'number') {
    // Valhalla maneuver types.
    if (t >= 4 && t <= 6) return 'arrive';
    if (t <= 3) return 'start';
    if (t === 9 || t === 20 || t === 25 || t === 39) return 'slight-right';
    if (t === 10 || t === 21 || t === 38 || t === 40) return 'right';
    if (t === 11) return 'sharp-right';
    if (t === 12 || t === 13) return 'uturn';
    if (t === 14) return 'sharp-left';
    if (t === 15 || t === 22 || t === 37 || t === 41) return 'left';
    if (t === 16 || t === 19 || t === 24) return 'slight-left';
    if (t === 26) return 'straight';
    if (t === 27 || t === 28 || t === 42) return 'roundabout';
    return 'straight';
  }
  const w = step.instruction.toLowerCase();
  if (w.startsWith('you have arrived') || w.includes('destination')) return 'arrive';
  if (w.includes('u-turn')) return 'uturn';
  if (w.includes('roundabout')) return 'roundabout';
  if (w.includes('sharp left')) return 'sharp-left';
  if (w.includes('sharp right')) return 'sharp-right';
  if (w.includes('slight left') || w.includes('bear left')) return 'slight-left';
  if (w.includes('slight right') || w.includes('bear right')) return 'slight-right';
  if (w.includes('turn left') || w.includes('exit left') || w.includes('keep left')) return 'left';
  if (w.includes('turn right') || w.includes('exit right') || w.includes('keep right')) return 'right';
  if (w.includes('merge')) return 'straight';
  return 'straight';
}

/** Is this step an arrival step (destination or a via break)? */
export function isArrivalStep(step: NavStep): boolean {
  return turnKind(step) === 'arrive';
}
