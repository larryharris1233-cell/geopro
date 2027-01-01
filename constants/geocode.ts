// Destination search for the FRESH app. A driver types it
// the way he'd say it, so the search chains free geocoders
// first (Photon, then Nominatim — the original app's proven
// order) with Google Geocoding as the paid fallback when its
// key is baked. Results show name + town/state the way a
// driver checks an address before committing.

import type { Coord } from './geo';
import { googleGeocodeKey } from './routing';

export interface PlaceResult {
  id: string;
  /** The place name or street address. */
  name: string;
  /** Town, state — what the driver verifies against. */
  detail: string;
  latitude: number;
  longitude: number;
}

async function fetchJson(url: string, timeoutMs = 12000): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'HammerLaneCoFresh/1.0' },
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function searchPhoton(query: string, near?: Coord): Promise<PlaceResult[]> {
  const bias = near ? `&lat=${near.latitude}&lon=${near.longitude}` : '';
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6&lang=en${bias}`;
  const data = (await fetchJson(url)) as {
    features?: {
      geometry?: { coordinates?: [number, number] };
      properties?: {
        name?: string;
        street?: string;
        housenumber?: string;
        city?: string;
        town?: string;
        village?: string;
        state?: string;
        postcode?: string;
      };
    }[];
  } | null;
  const out: PlaceResult[] = [];
  for (const f of data?.features ?? []) {
    const c = f.geometry?.coordinates;
    if (!c) continue;
    const p = f.properties ?? {};
    const name =
      p.name ??
      [p.housenumber, p.street].filter(Boolean).join(' ') ??
      query;
    const town = p.city ?? p.town ?? p.village ?? '';
    const detail = [town, p.state].filter(Boolean).join(', ');
    out.push({
      id: `photon-${c[1]}-${c[0]}-${name}`,
      name: name || query,
      detail,
      latitude: c[1],
      longitude: c[0],
    });
  }
  return out;
}

async function searchNominatim(query: string): Promise<PlaceResult[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=us,ca,mx&q=${encodeURIComponent(query)}`;
  const data = (await fetchJson(url)) as
    | {
        lat?: string;
        lon?: string;
        display_name?: string;
        name?: string;
        address?: { city?: string; town?: string; village?: string; state?: string };
      }[]
    | null;
  const out: PlaceResult[] = [];
  for (const r of data ?? []) {
    if (!r.lat || !r.lon) continue;
    const name = r.name || (r.display_name ?? '').split(',')[0] || query;
    const a = r.address ?? {};
    const detail = [a.city ?? a.town ?? a.village ?? '', a.state ?? '']
      .filter(Boolean)
      .join(', ');
    out.push({
      id: `nom-${r.lat}-${r.lon}-${name}`,
      name,
      detail,
      latitude: parseFloat(r.lat),
      longitude: parseFloat(r.lon),
    });
  }
  return out;
}

async function searchGoogle(query: string, near?: Coord): Promise<PlaceResult[]> {
  const key = googleGeocodeKey();
  if (!key) return [];
  const bias = near
    ? `&location=${near.latitude},${near.longitude}&radius=200000`
    : '';
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}${bias}&key=${key}`;
  const data = (await fetchJson(url)) as {
    results?: {
      formatted_address?: string;
      geometry?: { location?: { lat?: number; lng?: number } };
      address_components?: { long_name?: string; types?: string[] }[];
    }[];
  } | null;
  const out: PlaceResult[] = [];
  for (const r of data?.results ?? []) {
    const loc = r.geometry?.location;
    if (!loc?.lat || !loc?.lng) continue;
    const parts = (r.formatted_address ?? '').split(',');
    out.push({
      id: `g-${loc.lat}-${loc.lng}`,
      name: parts[0]?.trim() || query,
      detail: parts.slice(1, 3).join(',').trim(),
      latitude: loc.lat,
      longitude: loc.lng,
    });
  }
  return out;
}

/**
 * Reverse geocode (push-and-hold step, Dec 27, 2026): a
 * pressed spot starts life named "Dropped pin"; this
 * best-effort Photon lookup upgrades it to the place's
 * real name + town/state afterwards — the same source
 * and the same words the search results use, so a pin
 * reads the way a search result reads. Null on any
 * failure: the pin keeps its plain name and nothing
 * blocks on the network.
 */
export async function reverseGeocode(
  coord: Coord,
): Promise<{ name: string; detail: string } | null> {
  const url = `https://photon.komoot.io/reverse?lat=${coord.latitude}&lon=${coord.longitude}&lang=en`;
  const data = (await fetchJson(url)) as {
    features?: {
      properties?: {
        name?: string;
        street?: string;
        housenumber?: string;
        city?: string;
        town?: string;
        village?: string;
        state?: string;
      };
    }[];
  } | null;
  const p = data?.features?.[0]?.properties;
  if (!p) return null;
  const name = p.name ?? [p.housenumber, p.street].filter(Boolean).join(' ');
  if (!name) return null;
  const town = p.city ?? p.town ?? p.village ?? '';
  return { name, detail: [town, p.state].filter(Boolean).join(', ') };
}

export async function searchPlaces(query: string, near?: Coord): Promise<PlaceResult[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  let results = await searchPhoton(q, near).catch(() => []);
  if (!results.length) results = await searchNominatim(q).catch(() => []);
  if (!results.length) results = await searchGoogle(q, near).catch(() => []);
  return results.slice(0, 6);
}
