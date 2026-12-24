// Build #67 (item 1, Austin, Dec 14, 2026): Google Street
// View at the destination — a thumbnail + OPEN STREET VIEW
// button on the destination card, full-screen look-around on
// tap (the flow in Austin's approved mockup,
// streetview-destination-mock.png).
//
// API REALITY (probed Dec 14, 2026 against the keys baked
// into Build #66): the Street View Static API is NOT enabled
// on the Cloud project — every existing key answers the
// metadata endpoint with REQUEST_DENIED / "This API is not
// activated on your API project." So this module is built to
// light up the moment Austin enables "Street View Static
// API" in the console (and, if the key he uses is
// API-restricted, adds that API to the key's restrictions —
// or creates a Street View key and stores it as the
// GOOGLE_STREETVIEW_API_KEY EAS variable, which app.config
// prefers over the geocoding-key fallback). Until then every
// call resolves to 'denied' and the UI renders NOTHING —
// the Mapillary ground view (components/GroundView) stays
// the working street-level fallback, exactly as designed.
//
// Coverage is checked per place through the metadata
// endpoint: 'ok' only when Google actually has a panorama
// near the point. No coverage = no thumbnail, no button —
// never a dead button or a gray box.

import Constants from 'expo-constants';

export type StreetViewMeta =
  | {
      status: 'ok';
      panoLatitude: number;
      panoLongitude: number;
      // Capture month/year as Google reports it ("2019-08"),
      // or null when it doesn't say.
      date: string | null;
    }
  | { status: 'none' } // API fine, no panorama near the point
  | { status: 'denied' } // API not enabled / key not allowed
  | { status: 'error' }; // network or unreadable answer

function streetViewKey(): string {
  const extra = Constants.expoConfig?.extra ?? {};
  const dedicated =
    typeof extra.googleStreetViewKey === 'string'
      ? extra.googleStreetViewKey.trim()
      : '';
  if (dedicated) return dedicated;
  const geo =
    typeof extra.googleGeocodeKey === 'string'
      ? extra.googleGeocodeKey.trim()
      : '';
  return geo;
}

export function streetViewConfigured(): boolean {
  return streetViewKey().length > 0;
}

const metaCache = new Map<string, StreetViewMeta>();

function cacheKeyFor(latitude: number, longitude: number): string {
  return `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
}

// One metadata lookup per place per session (results cached —
// coverage doesn't change while he drives). Never throws.
export async function fetchStreetViewMeta(
  latitude: number,
  longitude: number,
): Promise<StreetViewMeta> {
  const ck = cacheKeyFor(latitude, longitude);
  const hit = metaCache.get(ck);
  if (hit) return hit;
  const key = streetViewKey();
  if (!key) {
    const m: StreetViewMeta = { status: 'denied' };
    metaCache.set(ck, m);
    return m;
  }
  let meta: StreetViewMeta;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let resp: Response;
    try {
      resp = await fetch(
        `https://maps.googleapis.com/maps/api/streetview/metadata` +
          `?location=${latitude},${longitude}&radius=60` +
          `&key=${encodeURIComponent(key)}`,
        { signal: controller.signal },
      );
    } finally {
      clearTimeout(timer);
    }
    const body = (await resp.json()) as {
      status?: string;
      date?: string;
      location?: { lat?: number; lng?: number };
    };
    if (body.status === 'OK' && body.location) {
      meta = {
        status: 'ok',
        panoLatitude: body.location.lat ?? latitude,
        panoLongitude: body.location.lng ?? longitude,
        date: typeof body.date === 'string' ? body.date : null,
      };
    } else if (body.status === 'ZERO_RESULTS') {
      meta = { status: 'none' };
    } else if (
      body.status === 'REQUEST_DENIED' ||
      body.status === 'OVER_QUERY_LIMIT'
    ) {
      meta = { status: 'denied' };
    } else {
      meta = { status: 'error' };
    }
  } catch {
    meta = { status: 'error' };
  }
  // Transient errors are not cached — a later card open may
  // retry; coverage and denial answers are stable, cache them.
  if (meta.status !== 'error') metaCache.set(ck, meta);
  return meta;
}

// A Street View Static image URL for the panorama nearest the
// point. heading/pitch/fov shape the view; the viewer steps
// heading in 45° increments for the look-around.
export function streetViewImageUrl(
  latitude: number,
  longitude: number,
  opts: { width: number; height: number; heading: number; pitch?: number; fov?: number },
): string {
  const key = streetViewKey();
  const params = new URLSearchParams({
    size: `${opts.width}x${opts.height}`,
    location: `${latitude},${longitude}`,
    heading: String(((opts.heading % 360) + 360) % 360),
    pitch: String(opts.pitch ?? 0),
    fov: String(opts.fov ?? 90),
    radius: '60',
    key,
  });
  return `https://maps.googleapis.com/maps/api/streetview?${params.toString()}`;
}

// "Aug 2019" from Google's "2019-08" capture stamp.
export function streetViewDateLabel(date: string | null): string | null {
  if (!date) return null;
  const m = /^(\d{4})-(\d{2})/.exec(date);
  if (!m) return null;
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const mi = parseInt(m[2], 10) - 1;
  if (mi < 0 || mi > 11) return null;
  return `${months[mi]} ${m[1]}`;
}
