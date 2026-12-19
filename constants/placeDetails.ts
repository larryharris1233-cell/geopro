// Build #67 (item 6, Austin, Dec 14, 2026): richer place
// cards — a truck-stop / POI card also shows the place's
// Google rating and opening hours when Google Places has
// them. Places API (New) text search, biased to the card's
// own coordinates and matched by name, using the project's
// geocoding key (the Places API lives on the same Cloud
// project in Austin's setup).
//
// Honesty rules, same as everywhere in this app: a rating or
// an hours line renders ONLY when Places actually returns it
// for a place that matches the card. Any failure — API not
// enabled on the project, no match, network — resolves to
// null and the card simply shows what it showed before.
// Results are cached (memory + AsyncStorage, 7 days): a
// place's hours and rating don't change while he drives,
// and re-opening a card must not re-bill the API.

import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

export interface PlaceDetails {
  rating: number | null;
  ratingCount: number | null;
  // "Open now" / "Closed" from currentOpeningHours when
  // Google provides it; null when it doesn't say.
  openNow: boolean | null;
  // Today's hours line, e.g. "Open 24 hours" or
  // "5:00 AM – 11:00 PM", from regularOpeningHours weekday
  // text; null when Google gives none.
  todayHours: string | null;
}

const CACHE_KEY = 'geopro.placeDetails.v1';
const TTL_MS = 7 * 24 * 60 * 60 * 1000;

function placesKey(): string {
  const raw = Constants.expoConfig?.extra?.googleGeocodeKey;
  return typeof raw === 'string' ? raw.trim() : '';
}

const cache = new Map<string, { at: number; details: PlaceDetails | null }>();
let cacheLoaded = false;

async function loadCacheOnce(): Promise<void> {
  if (cacheLoaded) return;
  cacheLoaded = true;
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<
      string,
      { at: number; details: PlaceDetails | null }
    >;
    const now = Date.now();
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v.at === 'number' && now - v.at < TTL_MS) {
        cache.set(k, v);
      }
    }
  } catch {}
}

async function persistCache(): Promise<void> {
  try {
    const obj: Record<string, { at: number; details: PlaceDetails | null }> =
      {};
    for (const [k, v] of cache) obj[k] = v;
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(obj));
  } catch {}
}

function cacheKeyFor(name: string, latitude: number, longitude: number) {
  return `${name.toLowerCase().trim()}@${latitude.toFixed(3)},${longitude.toFixed(3)}`;
}

interface PlacesSearchResponse {
  places?: {
    displayName?: { text?: string };
    rating?: number;
    userRatingCount?: number;
    currentOpeningHours?: { openNow?: boolean };
    regularOpeningHours?: { weekdayDescriptions?: string[] };
  }[];
}

// Fetch rating + hours for one place. Never throws; null
// means "nothing verified to show".
export async function fetchPlaceDetails(
  name: string,
  latitude: number,
  longitude: number,
): Promise<PlaceDetails | null> {
  await loadCacheOnce();
  const ck = cacheKeyFor(name, latitude, longitude);
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.details;
  const key = placesKey();
  if (!key || !name.trim()) return null;
  let details: PlaceDetails | null = null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let resp: Response;
    try {
      resp = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': key,
          'X-Goog-FieldMask':
            'places.displayName,places.rating,places.userRatingCount,' +
            'places.currentOpeningHours,places.regularOpeningHours',
        },
        body: JSON.stringify({
          textQuery: name,
          locationBias: {
            circle: {
              center: { latitude, longitude },
              radius: 1500.0,
            },
          },
          maxResultCount: 1,
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    if (resp.ok) {
      const data = (await resp.json()) as PlacesSearchResponse;
      const p = data.places?.[0];
      if (p) {
        // Today's line from the weekday descriptions (index 0
        // is Monday in Google's ordering; JS getDay() is
        // Sunday-first, hence the shift).
        const days = p.regularOpeningHours?.weekdayDescriptions;
        let todayHours: string | null = null;
        if (Array.isArray(days) && days.length === 7) {
          const idx = (new Date().getDay() + 6) % 7;
          const line = days[idx];
          if (typeof line === 'string') {
            const colon = line.indexOf(':');
            todayHours =
              colon >= 0 ? line.slice(colon + 1).trim() : line.trim();
          }
        }
        details = {
          rating: typeof p.rating === 'number' ? p.rating : null,
          ratingCount:
            typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
          openNow:
            typeof p.currentOpeningHours?.openNow === 'boolean'
              ? p.currentOpeningHours.openNow
              : null,
          todayHours,
        };
        // A match with NOTHING usable is the same as no match
        // for display purposes.
        if (
          details.rating === null &&
          details.openNow === null &&
          details.todayHours === null
        ) {
          details = null;
        }
      }
    }
  } catch {
    details = null;
  }
  cache.set(ck, { at: Date.now(), details });
  void persistCache();
  return details;
}

// The one-line summary the cards render, e.g.
// "★ 4.3 (212) · Open now · Open 24 hours". Null when there
// is nothing verified to say.
export function placeDetailsLine(d: PlaceDetails | null): string | null {
  if (!d) return null;
  const parts: string[] = [];
  if (d.rating !== null) {
    parts.push(
      `★ ${d.rating.toFixed(1)}${d.ratingCount ? ` (${d.ratingCount})` : ''}`,
    );
  }
  if (d.openNow !== null) parts.push(d.openNow ? 'Open now' : 'Closed');
  if (d.todayHours) parts.push(d.todayHours);
  return parts.length ? parts.join(' · ') : null;
}
