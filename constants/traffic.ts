// HERE Traffic API v7 — live traffic FLOW for the colored
// traffic lines, carried into the FRESH app from the
// original app's constants/hereTraffic.ts (Austin approved
// reuse, Dec 24, 2026).
// traffic lines (Build #97, Austin, Dec 21, 2026: the
// option-3 design he picked Dec 20 — traffic painted as
// colored lines on the roads AROUND the driver: green
// flowing / yellow slow / orange crawling / red stopped).
// This is the feed decision the Dec 21 HERE call was about;
// Google's own basemap traffic layer stays OFF (#93 — its
// dashes read as the rejected "dots"; he picked colored
// lines instead).
//
// API facts (HERE Traffic API v7, data.traffic.hereapi.com):
// - GET /v7/flow with a geospatial filter `in` (bbox /
//   circle / corridor) and `locationReferencing=shape` —
//   the referencing parameter is MANDATORY (its absence is
//   an error) and `shape` is the one that returns WGS84
//   geometry: results[].location.shape.links[], each link
//   carrying points[] of {lat, lng}.
// - Each result's currentFlow carries jamFactor on a
//   0.0–10.0 scale (0 = no congestion, 10 = blocked /
//   closed), plus speed / freeFlow (m/s), confidence and
//   traversability. A result with no usable jamFactor is
//   not painted — the layer NEVER invents congestion.
// - The bbox filter accepts at most a 1° × 1° box; the
//   caller clamps before calling.
//
// KEY GATE (hard rule): this module is only ever called
// with a key read from the build's baked config
// (extra.hereTrafficKey, from the EXPO_PUBLIC_HERE_API_KEY
// EAS secret — see app.config.js). While no key exists the
// map screen never calls it at all and the layer stays
// completely dark: no lines, no errors, no placeholder or
// sample data, ever.

export interface HereTrafficCoord {
  latitude: number;
  longitude: number;
}

export interface HereTrafficSegment {
  coords: HereTrafficCoord[];
  color: string;
}

export type HereTrafficResult =
  | { ok: true; segments: HereTrafficSegment[] }
  | { ok: false; error: string };

const HERE_FLOW_URL = 'https://data.traffic.hereapi.com/v7/flow';

// The mockup's colors, keyed to HERE's jamFactor scale.
// Green rides from free flow up to the first real
// slowdown; red is reserved for stopped / blocked.
export function trafficColorForJam97(jamFactor: number): string | null {
  if (!Number.isFinite(jamFactor) || jamFactor < 0) return null;
  if (jamFactor < 4) return '#2EBD4E';
  if (jamFactor < 6.5) return '#FFC400';
  if (jamFactor < 8) return '#FF7A1A';
  return '#E53935';
}

interface HereFlowLink {
  points?: { lat?: number; lng?: number }[];
}

interface HereFlowResultItem {
  location?: {
    shape?: { links?: HereFlowLink[] };
  };
  currentFlow?: {
    jamFactor?: number;
  };
}

export interface HereTrafficRequest {
  apiKey: string;
  bbox: { west: number; south: number; east: number; north: number };
  timeoutMs: number;
}

// One flow request for a bounding box. Never throws: every
// failure comes back as { ok: false, error } and the caller
// keeps whatever lines it already had — a HERE outage must
// neither crash the map nor blank it into flicker. A
// successful answer with no results is { ok: true, [] } —
// the roads are simply unpainted, never guessed at.
// Segment cap: a 1° box over a metro can carry thousands
// of links; the first 900 paint, the rest wait for the
// next, tighter box as he zooms or moves.
const MAX_SEGMENTS_97 = 900;

export async function fetchHereTrafficFlow(
  req: HereTrafficRequest,
): Promise<HereTrafficResult> {
  const { west, south, east, north } = req.bbox;
  const params = new URLSearchParams();
  params.set(
    'in',
    `bbox:${west.toFixed(6)},${south.toFixed(6)},${east.toFixed(6)},${north.toFixed(6)}`,
  );
  params.set('locationReferencing', 'shape');
  params.set('apiKey', req.apiKey);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs);
  let resp: Response;
  try {
    resp = await fetch(`${HERE_FLOW_URL}?${params.toString()}`, {
      signal: controller.signal,
    });
  } catch {
    return { ok: false, error: 'network error or timeout' };
  } finally {
    clearTimeout(timer);
  }
  if (!resp.ok) {
    return { ok: false, error: `HERE answered ${resp.status}` };
  }
  let data: { results?: HereFlowResultItem[] };
  try {
    data = (await resp.json()) as { results?: HereFlowResultItem[] };
  } catch {
    return { ok: false, error: 'unreadable HERE response' };
  }
  const segments: HereTrafficSegment[] = [];
  for (const item of data?.results ?? []) {
    const color = trafficColorForJam97(item?.currentFlow?.jamFactor ?? NaN);
    if (!color) continue;
    for (const link of item?.location?.shape?.links ?? []) {
      const pts = link?.points ?? [];
      const coords: HereTrafficCoord[] = [];
      for (const p of pts) {
        if (typeof p?.lat !== 'number' || typeof p?.lng !== 'number') {
          continue;
        }
        const prev = coords[coords.length - 1];
        if (
          prev &&
          prev.latitude === p.lat &&
          prev.longitude === p.lng
        ) {
          continue;
        }
        coords.push({ latitude: p.lat, longitude: p.lng });
      }
      if (coords.length < 2) continue;
      segments.push({ coords, color });
      if (segments.length >= MAX_SEGMENTS_97) return { ok: true, segments };
    }
  }
  return { ok: true, segments };
}
