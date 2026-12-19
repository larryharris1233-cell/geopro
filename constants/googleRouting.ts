// Google Routes API — Large Vehicle Routing (LVR) client, the
// MAIN routing engine from Build #35 (Austin's decision,
// Nov 22, 2026: "Google becomes the main engine"). Valhalla
// stays the automatic fallback for any request Google can't
// serve yet — including the whole period until Google
// provisions his Cloud project for LVR and a Routes-API key
// exists (see tryGooglePlan in app/(tabs)/map.tsx, which reads
// the key from app.config extra `googleRoutesKey`, sourced
// from the GOOGLE_ROUTES_API_KEY EAS secret — never committed).
// HERE remains a manual third option in Route Settings.
//
// API facts (developers.google.com/maps/documentation/routes/lvr
// + /lvr-routes-etas, read Nov 22, 2026):
// - POST https://routes.googleapis.com/directions/v2:computeRoutes
//   with headers X-Goog-Api-Key and X-Goog-FieldMask.
// - travelMode MUST be "TRUCK" and routingPreference MUST be
//   "TRAFFIC_AWARE_OPTIMAL" (mandatory for LVR; bills at the
//   Routes Enterprise tier). TRUCK mode automatically avoids
//   U-turns and strongly prefers interstates/highways — no
//   extra parameters (Austin's "mostly interstates" ask is
//   built into this engine).
// - routeModifiers.vehicleInfo carries the truck in METRIC:
//   totalHeightMm / totalWidthMm / totalLengthMm /
//   totalWeightKg, all ROUNDED DOWN (Google's warning: width
//   8'6" is 2590.8 mm — rounding UP past 2590 misclassifies
//   the truck as oversize), plus totalAxleCount and optional
//   hazardousGoodsTypes (EXPLOSIVES, GASES, FLAMMABLE,
//   COMBUSTIBLE, ORGANIC, POISON, CORROSIVE,
//   ASPIRATION_HAZARD, ENVIRONMENTAL_HAZARD, OTHER). The
//   caller converts with Math.floor — never round these up.
// - The field mask MUST include
//   routes.travelAdvisory.routeRestrictionsPartiallyIgnored:
//   true means Google could NOT find a fully truck-legal
//   route and returned a best-effort one that may cross
//   restricted roads — the caller surfaces that as a driver
//   warning (the route still applies; "Always obey posted
//   signs" stands). Absent/false = believed fully compliant.
// - Response geometry is routes[].polyline.encodedPolyline —
//   the STANDARD Google polyline algorithm at precision 5
//   (NOT Valhalla's precision 6, NOT HERE's flexible format).
// - Steps ride in routes[].legs[].steps[] with
//   navigationInstruction.instructions text, distanceMeters,
//   and startLocation.latLng — the same shape the app's route
//   model consumes, so navigation works unchanged.
// - Google provides NO speed limits and NO truck toll prices
//   (both explicitly unsupported) — the app's own OSM/state-cap
//   speed-limit layer stays in charge regardless of engine,
//   and hasToll is left unset for Google routes.
// - computeRoutes has NO avoid-area parameter, so the
//   low-bridge auto-avoid points the other engines accept
//   cannot be sent to Google. The corridor check still runs
//   on the produced route and warns the driver; it just can't
//   steer Google around a point. Noted honestly, not faked.
// - Coverage: contiguous 48 US states (GA). Outside it,
//   Google errors and the caller falls back to Valhalla.
//
// Build #54 (Austin, Dec 8, 2026): "Need at two route options
// for directions." This client used to take routes[0] and
// throw the rest away — and never even ASKED for the rest.
// A plain A→B request now sets computeAlternativeRoutes:
// true (Google's own reference: "No alternative routes are
// returned for requests that have intermediate waypoints",
// so trips with stops don't ask — Valhalla's alternates have
// the same A→B-only shape) and EVERY returned route is
// parsed into the result, each carrying the SAME truck
// profile — alternatives are truck routes for this truck,
// never car routes padded in to make the list longer.
// Google typically returns the primary plus 1–2 alternatives.
// Safety net: if Google ever refuses the alternatives flag
// outright (e.g. in combination with LVR), the request is
// retried once WITHOUT it before any failure is reported, so
// the main engine can never be lost to this feature. Each
// route also carries Google's own description (routes.
// description, e.g. "I-75 S") as its label when present, so
// the route card can tell the options apart.

export interface GoogleCoord {
  latitude: number;
  longitude: number;
}

export interface GoogleStep {
  instruction: string;
  miles: number;
  latitude: number;
  longitude: number;
  // Build #55: Google's maneuver enum for this step
  // (navigationInstruction.maneuver — TURN_LEFT, RAMP_ON_RIGHT,
  // …), carried through so the banner's exit-side veer arrow
  // and the synthesized lane guidance can key off the actual
  // maneuver instead of guessing from wording alone.
  maneuver?: string;
  // Build #55: road designations named in the instruction
  // text ("Merge onto I-75 N", "Take exit 238A onto US-41 S")
  // — the road the segment STARTING at this step runs on, in
  // the same streetNames shape Valhalla steps carry, so the
  // repeated on-route shields (which read streetNames) work
  // on Google routes too. Absent when the instruction names
  // no numbered road — never invented.
  streetNames?: string[];
}

// Build #55: live traffic ON the route itself. Google's
// traffic layer colors the roads AROUND the driver, but the
// app's own opaque route line covers the road ahead — so
// route-ahead traffic was invisible (Austin, Dec 11, 2026:
// "not seeing live traffic"). The Routes API answers with
// travelAdvisory.speedReadingIntervals when the preference is
// TRAFFIC_AWARE_OPTIMAL (mandatory for LVR): stretches of the
// route polyline classed NORMAL / SLOW / TRAFFIC_JAM by point
// index. The displays paint SLOW orange and TRAFFIC_JAM red
// over the route line; NORMAL stretches keep the picked neon.
export interface GoogleTrafficInterval {
  startIndex: number;
  endIndex: number;
  speed: 'NORMAL' | 'SLOW' | 'TRAFFIC_JAM';
}

export interface GoogleRoute {
  coords: GoogleCoord[];
  steps: GoogleStep[];
  miles: number;
  minutes: number;
  legs: { miles: number; minutes: number }[];
  // travelAdvisory.routeRestrictionsPartiallyIgnored === true:
  // best-effort route, may cross a road restricted for this
  // truck. The caller MUST warn the driver when this is set.
  restrictionsPartiallyIgnored: boolean;
  // Build #54: Google's own name for this route
  // (routes.description, e.g. "I-75 S"), used as the
  // distinguisher on the route card's option chips. Absent
  // when Google doesn't name the route — never invented.
  label?: string;
  // Build #55: traffic speed-reading intervals over this
  // route's polyline points (see GoogleTrafficInterval).
  // Absent/empty when Google returns none — the route line
  // then renders plain, exactly as before.
  trafficIntervals?: GoogleTrafficInterval[];
}

export type GoogleRouteResult =
  | { ok: true; routes: GoogleRoute[] }
  | { ok: false; error: string };

const GOOGLE_ROUTES_URL =
  'https://routes.googleapis.com/directions/v2:computeRoutes';
const METERS_PER_MILE = 1609.344;

const FIELD_MASK = [
  'routes.distanceMeters',
  'routes.duration',
  'routes.description',
  'routes.polyline.encodedPolyline',
  'routes.travelAdvisory.routeRestrictionsPartiallyIgnored',
  'routes.travelAdvisory.speedReadingIntervals',
  'routes.legs.distanceMeters',
  'routes.legs.duration',
  'routes.legs.steps.distanceMeters',
  'routes.legs.steps.startLocation',
  'routes.legs.steps.navigationInstruction',
  'routes.legs.steps.polyline.encodedPolyline',
].join(',');

// Standard Google encoded polyline (precision 5) — the same
// algorithm as decodePolyline6 in map.tsx at 1e5 instead of
// 1e6. Kept local so this client is self-contained like
// hereRouting.ts.
export function decodeGooglePolyline(str: string): GoogleCoord[] {
  const coords: GoogleCoord[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < str.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = str.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0;
    result = 0;
    do {
      byte = str.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    coords.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return coords;
}

// Google durations arrive as strings like "1234s" (possibly
// fractional). Parse to seconds; anything unreadable = 0.
function parseDurationSec(d?: string): number {
  if (!d) return 0;
  const n = parseFloat(d.replace(/s$/, ''));
  return Number.isFinite(n) ? n : 0;
}

// Maneuver enum → plain words, used only if a step ever comes
// back without instruction text (the field mask asks for
// navigationInstruction, so this is a safety net, never the
// expected path).
function maneuverText(maneuver?: string): string | null {
  switch (maneuver) {
    case 'TURN_LEFT':
      return 'Turn left.';
    case 'TURN_RIGHT':
      return 'Turn right.';
    case 'TURN_SHARP_LEFT':
      return 'Turn sharp left.';
    case 'TURN_SHARP_RIGHT':
      return 'Turn sharp right.';
    // Build #58: TURN_SLIGHT_* had NO case here, so a slight-turn
    // step that arrived without instruction text fell to the
    // default null and was DROPPED from the step list entirely
    // (fetchGoogleRoute's `if (!instruction) continue;`) — one of
    // the two ways a slight maneuver could get no spoken call at
    // any distance (Austin's US-45W → TN-690 miss, Dec 11, 2026).
    case 'TURN_SLIGHT_LEFT':
      return 'Turn slightly left.';
    case 'TURN_SLIGHT_RIGHT':
      return 'Turn slightly right.';
    case 'UTURN_LEFT':
    case 'UTURN_RIGHT':
      return 'Make a U-turn.';
    case 'MERGE':
      return 'Merge.';
    case 'RAMP_ON_LEFT':
    case 'RAMP_ON_RIGHT':
      return 'Take the ramp.';
    case 'FORK_LEFT':
      return 'Keep left at the fork.';
    case 'FORK_RIGHT':
      return 'Keep right at the fork.';
    case 'KEEP_LEFT':
      return 'Keep left.';
    case 'KEEP_RIGHT':
      return 'Keep right.';
    case 'ROUNDABOUT_LEFT':
    case 'ROUNDABOUT_RIGHT':
      return 'Take the roundabout.';
    case 'DEPART':
      return 'Head out.';
    case 'NAME_CHANGE':
      return 'Continue.';
    default:
      return null;
  }
}

export interface GoogleRouteRequest {
  apiKey: string;
  fromLat: number;
  fromLng: number;
  vias: GoogleCoord[];
  destLat: number;
  destLng: number;
  // Truck profile, already converted AND floored by the
  // caller: mm / mm / mm / kg (see the rounding warning at
  // the top of this file).
  heightMm: number;
  widthMm: number;
  lengthMm: number;
  weightKg: number;
  axleCount: number;
  hazmat: boolean;
  avoidTolls: boolean;
  avoidHighways: boolean;
  avoidFerries: boolean;
  timeoutMs: number;
}

interface GoogleStepJson {
  distanceMeters?: number;
  startLocation?: { latLng?: { latitude?: number; longitude?: number } };
  polyline?: { encodedPolyline?: string };
  navigationInstruction?: { maneuver?: string; instructions?: string };
}

interface GoogleLegJson {
  distanceMeters?: number;
  duration?: string;
  steps?: GoogleStepJson[];
}

interface GoogleRouteJson {
  distanceMeters?: number;
  duration?: string;
  description?: string;
  polyline?: { encodedPolyline?: string };
  travelAdvisory?: {
    routeRestrictionsPartiallyIgnored?: boolean;
    speedReadingIntervals?: {
      startPolylinePointIndex?: number;
      endPolylinePointIndex?: number;
      speed?: string;
    }[];
  };
  legs?: GoogleLegJson[];
}

// Build #55: the numbered-road designations an instruction
// names, in the order it names them — "Take exit 296B to
// merge onto I-75 N toward Valdosta" → ["I-75"]. These feed
// GoogleStep.streetNames (see the interface note): the road
// the step's segment runs on. Exit numbers are NOT road
// names and are skipped ("exit 296B" carries no dash/space
// pattern match here). State routes ride in their spelled
// forms ("Georgia 316", "GA-316") when Google uses them.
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

// One Google LVR route request. Never throws: every failure
// comes back as { ok: false, error } so the caller can show
// the reason and fall back to Valhalla for that one request.
// Build #54: on a plain A→B plan the request asks for
// alternatives and the result carries EVERY route Google
// returned (primary first); see the header note.
export async function fetchGoogleRoute(
  req: GoogleRouteRequest,
): Promise<GoogleRouteResult> {
  const waypoint = (lat: number, lng: number) => ({
    location: { latLng: { latitude: lat, longitude: lng } },
  });
  const buildBody = (alternates: boolean): Record<string, unknown> => {
    const body: Record<string, unknown> = {
      origin: waypoint(req.fromLat, req.fromLng),
      destination: waypoint(req.destLat, req.destLng),
      travelMode: 'TRUCK',
      routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
      routeModifiers: {
        avoidTolls: req.avoidTolls,
        avoidHighways: req.avoidHighways,
        avoidFerries: req.avoidFerries,
        vehicleInfo: {
          totalHeightMm: Math.floor(req.heightMm),
          totalWidthMm: Math.floor(req.widthMm),
          totalLengthMm: Math.floor(req.lengthMm),
          totalWeightKg: Math.floor(req.weightKg),
          totalAxleCount: req.axleCount,
          ...(req.hazmat ? { hazardousGoodsTypes: ['OTHER'] } : {}),
        },
      },
      languageCode: 'en-US',
      units: 'IMPERIAL',
      ...(alternates ? { computeAlternativeRoutes: true } : {}),
    };
    if (req.vias.length) {
      body.intermediates = req.vias.map((v) =>
        waypoint(v.latitude, v.longitude),
      );
    }
    return body;
  };
  const post = async (
    body: Record<string, unknown>,
  ): Promise<Response | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), req.timeoutMs);
    try {
      return await fetch(GOOGLE_ROUTES_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': req.apiKey,
          'X-Goog-FieldMask': FIELD_MASK,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
  // Google returns no alternatives for requests carrying
  // intermediate waypoints, so only ask on a plain A→B plan.
  const wantAlternates = req.vias.length === 0;
  let resp = await post(buildBody(wantAlternates));
  if (resp && !resp.ok && wantAlternates) {
    // Build #54 safety net: if Google refuses the
    // alternatives flag itself, retry once the original way
    // rather than losing the main engine to this feature.
    resp = await post(buildBody(false));
  }
  if (!resp) {
    return { ok: false, error: 'network error or timeout' };
  }
  if (!resp.ok) {
    let detail = '';
    try {
      const errBody = (await resp.json()) as {
        error?: { status?: string; message?: string };
      };
      const status = errBody?.error?.status ?? '';
      const message = errBody?.error?.message ?? '';
      detail = [status, message].filter(Boolean).join(': ');
    } catch {}
    return {
      ok: false,
      error: `Google answered ${resp.status}${detail ? ` (${detail})` : ''}`,
    };
  }
  let data: { routes?: GoogleRouteJson[] };
  try {
    data = (await resp.json()) as { routes?: GoogleRouteJson[] };
  } catch {
    return { ok: false, error: 'unreadable Google response' };
  }
  // Build #54: parse EVERY route Google returned, not just
  // the first — each one went through the same truck profile.
  // A route with no geometry or no steps is unusable and is
  // dropped; if none survive, that's the old 'no route
  // found' failure.
  const parseRoute = (route: GoogleRouteJson): GoogleRoute | null => {
    const coords = decodeGooglePolyline(route.polyline?.encodedPolyline ?? '');
    const steps: GoogleStep[] = [];
    const legs: { miles: number; minutes: number }[] = [];
    for (const leg of route.legs ?? []) {
      legs.push({
        miles: (leg.distanceMeters ?? 0) / METERS_PER_MILE,
        minutes: Math.round(parseDurationSec(leg.duration) / 60),
      });
      for (const step of leg.steps ?? []) {
        const instruction =
          step.navigationInstruction?.instructions ??
          maneuverText(step.navigationInstruction?.maneuver);
        if (!instruction) continue;
        let lat = step.startLocation?.latLng?.latitude;
        let lng = step.startLocation?.latLng?.longitude;
        if (typeof lat !== 'number' || typeof lng !== 'number') {
          const first = decodeGooglePolyline(
            step.polyline?.encodedPolyline ?? '',
          )[0];
          if (!first) continue;
          lat = first.latitude;
          lng = first.longitude;
        }
        const maneuver = step.navigationInstruction?.maneuver;
        const streetNames = roadNamesInInstruction(instruction);
        steps.push({
          instruction,
          miles: (step.distanceMeters ?? 0) / METERS_PER_MILE,
          latitude: lat,
          longitude: lng,
          ...(maneuver ? { maneuver } : {}),
          ...(streetNames.length ? { streetNames } : {}),
        });
      }
    }
    if (!coords.length || !steps.length) {
      return null;
    }
    const label =
      typeof route.description === 'string' && route.description.trim()
        ? route.description.trim()
        : undefined;
    // Build #55: traffic intervals, indices into THIS route's
    // decoded polyline points. Unknown speed words and
    // malformed ranges are dropped, never guessed.
    const trafficIntervals: GoogleTrafficInterval[] = [];
    for (const iv of route.travelAdvisory?.speedReadingIntervals ?? []) {
      const s = iv.startPolylinePointIndex;
      const e = iv.endPolylinePointIndex;
      const speed = iv.speed;
      if (
        typeof s === 'number' &&
        typeof e === 'number' &&
        e > s &&
        (speed === 'NORMAL' || speed === 'SLOW' || speed === 'TRAFFIC_JAM')
      ) {
        trafficIntervals.push({ startIndex: s, endIndex: e, speed });
      }
    }
    return {
      coords,
      steps,
      miles: (route.distanceMeters ?? 0) / METERS_PER_MILE,
      minutes: Math.round(parseDurationSec(route.duration) / 60),
      legs: legs.length
        ? legs
        : [
            {
              miles: (route.distanceMeters ?? 0) / METERS_PER_MILE,
              minutes: Math.round(parseDurationSec(route.duration) / 60),
            },
          ],
      restrictionsPartiallyIgnored:
        route.travelAdvisory?.routeRestrictionsPartiallyIgnored === true,
      ...(label ? { label } : {}),
      ...(trafficIntervals.length ? { trafficIntervals } : {}),
    };
  };
  const routes = (data?.routes ?? [])
    .map(parseRoute)
    .filter((r): r is GoogleRoute => r !== null);
  if (!routes.length) {
    return { ok: false, error: 'no route found' };
  }
  return { ok: true, routes };
}
