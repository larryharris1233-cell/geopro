// HERE Routing API v8 client — the trial second routing engine
// (Austin-approved Nov 21, 2026). Valhalla stays the default
// engine; when the driver picks HERE in Route settings, planRoute
// in app/(tabs)/map.tsx calls fetchHereRoute and feeds the result
// into the exact same route state the Valhalla path produces
// (coords / steps / miles / minutes / legs / hasToll), so
// navigation, the trip bar and voice prompts work unchanged.
//
// API facts (HERE Routing API v8, router.hereapi.com/v8/routes):
// - Truck profile goes in truck[...] query params. Dimensions
//   (truck[height], truck[width], truck[length]) are INTEGER
//   CENTIMETERS and weights (truck[grossWeight]) are INTEGER
//   KILOGRAMS — verified against HERE's own examples
//   (vehicle[height]=350 means 3.5 m; truck[grossWeight]=7000
//   means 7,000 kg). Sending meters here would describe a
//   4-centimeter truck that routes anywhere, so the conversions
//   in map.tsx round to whole cm / kg before calling this.
// - Section polylines use HERE's "flexible polyline" format
//   (NOT Google's): characters index into HERE's own 64-char
//   table, values are varints (low 5 bits data, 0x20 bit =
//   continuation); a version varint, a header varint carrying
//   the coordinate precision and an optional third dimension,
//   then zigzag-varint lat/lng deltas. decodeHerePolyline below
//   implements that format directly — no new dependencies — and
//   is verified against HERE's documented example polyline
//   ("BFoz5xJ67i1B1B7PzIhaxL7Y" -> 50.10228,8.69821 ...).
// - Section actions carry `instruction` text plus an `offset`
//   (vertex index into that section's decoded polyline) and a
//   `length` in meters — the same shape the Valhalla maneuver
//   parse produces, so steps line up 1:1.
// - ⚠️ Build #35 ROOT CAUSE (note 9, Nov 22, 2026 — "HERE
//   routing failed (no route found)" on I-255 → Chicago while
//   Valhalla routed fine): the instruction TEXT is a separate
//   HERE return group. With return=polyline,summary,actions
//   (what this client sent through Build #34), HERE answers
//   HTTP 200 with a full route whose actions carry NO
//   `instruction` field at all — verified live against the
//   real API for the exact failed trip (17 actions, 0 with
//   text). The parser below skipped every action, produced
//   zero steps, and reported 'no route found' for a route
//   HERE had actually found. Fix: `instructions` is now in
//   the return list (same live test: 17 of 17 actions carry
//   text), AND the parser synthesizes plain words from the
//   action/direction fields if text is ever missing again,
//   so a valid polyline can never be misread as no-route.
// - Highway preference (Build #35 note 1): HERE Routing v8
//   exposes NO prefer-highways parameter — only avoidance
//   (avoid[features]=controlledAccessHighway, wired below).
//   routingMode=fast already weights controlled-access roads
//   heavily; there is nothing further to raise on this engine.

export interface HereCoord {
  latitude: number;
  longitude: number;
}

export interface HereStep {
  instruction: string;
  miles: number;
  latitude: number;
  longitude: number;
}

export interface HereRoute {
  coords: HereCoord[];
  steps: HereStep[];
  miles: number;
  minutes: number;
  legs: { miles: number; minutes: number }[];
  hasToll?: boolean;
}

export type HereRouteResult =
  | { ok: true; route: HereRoute }
  | { ok: false; error: string };

const HERE_ROUTES_URL = 'https://router.hereapi.com/v8/routes';
const METERS_PER_MILE = 1609.344;

// HERE flexible-polyline character table: a character's value
// is its index here (0-63); the low 5 bits are data and the
// 0x20 bit is the varint continuation flag.
const HERE_POLYLINE_TABLE =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

// Decode one HERE flexible polyline into lat/lng coordinates.
// Format: unsigned varints over the table above; the first
// value is the format version (1), the second packs precision
// (low 4 bits), third-dimension type (next 3 bits) and
// third-dimension precision (next 4 bits); coordinate values
// are zigzag-encoded signed deltas scaled by 10^precision. A
// third-dimension value follows each pair when the header says
// one is present (HERE routing sends none, but the decoder
// steps over it correctly if it ever appears).
export function decodeHerePolyline(encoded: string): HereCoord[] {
  let index = 0;
  const readUnsigned = (): number => {
    let result = 0;
    let shift = 0;
    let value = 0;
    do {
      value = HERE_POLYLINE_TABLE.indexOf(encoded.charAt(index++));
      if (value < 0) break;
      result |= (value & 0x1f) << shift;
      shift += 5;
    } while (value & 0x20 && index <= encoded.length);
    return result;
  };
  const readSigned = (): number => {
    const u = readUnsigned();
    return u & 1 ? ~(u >> 1) : u >> 1;
  };
  if (!encoded) return [];
  readUnsigned(); // format version
  const header = readUnsigned();
  const precision = header & 15;
  const thirdDim = (header >> 4) & 7;
  const factor = Math.pow(10, precision);
  let lat = 0;
  let lng = 0;
  const coords: HereCoord[] = [];
  while (index < encoded.length) {
    lat += readSigned();
    lng += readSigned();
    if (thirdDim) readSigned(); // altitude/elevation — unused
    coords.push({ latitude: lat / factor, longitude: lng / factor });
  }
  return coords;
}

interface HereAction {
  instruction?: string;
  action?: string;
  direction?: string;
  offset?: number;
  length?: number;
}

// Build #35 safety net for the note-9 bug: if HERE ever
// returns actions without instruction text again, plain words
// synthesized from HERE's own maneuver fields beat declaring
// a found route "not found". Deliberately minimal — the real
// text (return=...,instructions) is the expected path.
function hereActionText(a: HereAction): string | null {
  const dir = a.direction ?? '';
  switch (a.action) {
    case 'depart':
      return 'Head out.';
    case 'arrive':
      return 'Arrive at your destination.';
    case 'continue':
      return 'Continue.';
    case 'turn':
      return dir ? `Turn ${dir}.` : 'Turn.';
    case 'sharpTurn':
      return dir ? `Turn sharp ${dir}.` : 'Turn sharp.';
    case 'uTurn':
      return 'Make a U-turn.';
    case 'ramp':
    case 'exit':
      return dir ? `Take the exit ${dir}.` : 'Take the exit.';
    case 'merge':
      return dir ? `Merge ${dir}.` : 'Merge.';
    case 'fork':
      return dir ? `Keep ${dir} at the fork.` : 'Keep on the route at the fork.';
    case 'roundabout':
      return 'Take the roundabout.';
    default:
      return null;
  }
}

interface HereSection {
  polyline?: string;
  summary?: { length?: number; duration?: number };
  actions?: HereAction[];
  notices?: { code?: string }[];
}

export interface HereRouteRequest {
  apiKey: string;
  fromLat: number;
  fromLng: number;
  vias: HereCoord[];
  destLat: number;
  destLng: number;
  // Truck profile, already converted: cm / cm / cm / kg.
  heightCm: number;
  widthCm: number;
  lengthCm: number;
  grossWeightKg: number;
  hazmat: boolean;
  avoidTolls: boolean;
  avoidHighways: boolean;
  avoidFerries: boolean;
  shortest: boolean;
  // Points the route must steer around (low-bridge auto-avoid);
  // sent as small avoid[areas] boxes.
  avoidPoints: HereCoord[];
  timeoutMs: number;
}

// One HERE route request. Never throws: every failure comes back
// as { ok: false, error } so the caller can show the reason and
// fall back to Valhalla for that one request.
export async function fetchHereRoute(
  req: HereRouteRequest,
): Promise<HereRouteResult> {
  const params = new URLSearchParams();
  params.set('apiKey', req.apiKey);
  params.set('transportMode', 'truck');
  params.set('origin', `${req.fromLat},${req.fromLng}`);
  for (const v of req.vias) {
    params.append('via', `${v.latitude},${v.longitude}`);
  }
  params.set('destination', `${req.destLat},${req.destLng}`);
  // Build #35 (note 9): 'instructions' MUST be in this list —
  // without it HERE omits the instruction text from every
  // action and a found route reads as no-route (see header).
  params.set('return', 'polyline,summary,actions,instructions');
  params.set('departureTime', 'any');
  params.set('lang', 'en-US');
  params.set('routingMode', req.shortest ? 'short' : 'fast');
  params.set('truck[height]', String(Math.round(req.heightCm)));
  params.set('truck[width]', String(Math.round(req.widthCm)));
  params.set('truck[length]', String(Math.round(req.lengthCm)));
  params.set('truck[grossWeight]', String(Math.round(req.grossWeightKg)));
  if (req.hazmat) {
    params.set('truck[shippedHazardousGoods]', 'other');
  }
  const avoidFeatures: string[] = [];
  if (req.avoidTolls) avoidFeatures.push('tollRoad');
  if (req.avoidHighways) avoidFeatures.push('controlledAccessHighway');
  if (req.avoidFerries) avoidFeatures.push('ferry');
  if (avoidFeatures.length) {
    params.set('avoid[features]', avoidFeatures.join(','));
  }
  if (req.avoidPoints.length) {
    // ~330 m box around each point — enough for the router to
    // steer around the bridge without fencing off the whole area.
    const boxes = req.avoidPoints.map((p) => {
      const d = 0.003;
      return `bbox:${(p.longitude - d).toFixed(6)},${(p.latitude - d).toFixed(6)},${(p.longitude + d).toFixed(6)},${(p.latitude + d).toFixed(6)}`;
    });
    params.set('avoid[areas]', boxes.join(';'));
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs);
  let resp: Response;
  try {
    resp = await fetch(`${HERE_ROUTES_URL}?${params.toString()}`, {
      signal: controller.signal,
    });
  } catch {
    return { ok: false, error: 'network error or timeout' };
  } finally {
    clearTimeout(timer);
  }
  if (!resp.ok) {
    let detail = '';
    try {
      const body = (await resp.json()) as { title?: string; cause?: string };
      detail = body?.title || body?.cause || '';
    } catch {}
    return {
      ok: false,
      error: `HERE answered ${resp.status}${detail ? ` (${detail})` : ''}`,
    };
  }
  let data: { routes?: { sections?: HereSection[] }[] };
  try {
    data = (await resp.json()) as { routes?: { sections?: HereSection[] }[] };
  } catch {
    return { ok: false, error: 'unreadable HERE response' };
  }
  const route = data?.routes?.[0];
  if (!route?.sections?.length) {
    return { ok: false, error: 'no route found' };
  }
  let coords: HereCoord[] = [];
  const steps: HereStep[] = [];
  const legs: { miles: number; minutes: number }[] = [];
  let totalMeters = 0;
  let totalSeconds = 0;
  let hasToll = false;
  for (const section of route.sections) {
    const lengthM = section.summary?.length ?? 0;
    const durationS = section.summary?.duration ?? 0;
    legs.push({
      miles: lengthM / METERS_PER_MILE,
      minutes: Math.round(durationS / 60),
    });
    totalMeters += lengthM;
    totalSeconds += durationS;
    for (const notice of section.notices ?? []) {
      if (notice?.code === 'tollRoad') hasToll = true;
    }
    const secCoords = decodeHerePolyline(section.polyline ?? '');
    for (const action of section.actions ?? []) {
      // Build #35: real instruction text when HERE sends it
      // (the normal path now); synthesized maneuver words as
      // the fallback — never skip a maneuver silently again.
      const instruction = action?.instruction ?? hereActionText(action ?? {});
      if (!instruction) continue;
      const idx = Math.min(action.offset ?? 0, secCoords.length - 1);
      const c = secCoords[idx] ?? secCoords[0];
      if (!c) continue;
      steps.push({
        instruction,
        miles: (action.length ?? 0) / METERS_PER_MILE,
        latitude: c.latitude,
        longitude: c.longitude,
      });
    }
    coords = coords.concat(coords.length ? secCoords.slice(1) : secCoords);
  }
  if (!coords.length || !steps.length) {
    return { ok: false, error: 'no route found' };
  }
  return {
    ok: true,
    route: {
      coords,
      steps,
      miles: totalMeters / METERS_PER_MILE,
      minutes: Math.round(totalSeconds / 60),
      legs,
      hasToll,
    },
  };
}
