import AsyncStorage from '@react-native-async-storage/async-storage';

// Previous addresses (Build #33, Austin Nov 21, 2026): every
// destination the driver actually plans or starts a route to is
// remembered here, newest first, so the next trip to the same
// dock / warehouse / town is one tap instead of a fresh search.
// The display address AND its coordinates are stored, so picking
// a recent never needs a new geocode. Same AsyncStorage pattern
// as routeSettings.ts / the saved-places list in the Map screen.
export interface RecentAddress {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

export const RECENT_ADDRESSES_KEY = 'geopro.recentAddresses.v1';

// Austin's ask was a working list, not an archive. Cap refined
// Nov 21, 2026 (~5:41 PM CT): keep the LAST 10 places — newest
// first, and a repeat visit moves back to the top.
export const RECENT_ADDRESSES_CAP = 10;

// Two fixes closer than this are the same place (a re-geocode of
// the same address can land a few dozen feet off the first pin).
const SAME_PLACE_MI = 0.05;

function distMi(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const R = 3958.8;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) *
      Math.cos((bLat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export async function loadRecentAddresses(): Promise<RecentAddress[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_ADDRESSES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RecentAddress[];
      if (Array.isArray(parsed)) {
        return parsed
          .filter(
            (p) =>
              p &&
              typeof p.name === 'string' &&
              isFinite(p.latitude) &&
              isFinite(p.longitude),
          )
          .slice(0, RECENT_ADDRESSES_CAP);
      }
    }
  } catch {}
  return [];
}

export async function saveRecentAddresses(
  list: RecentAddress[],
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      RECENT_ADDRESSES_KEY,
      JSON.stringify(list.slice(0, RECENT_ADDRESSES_CAP)),
    );
  } catch {}
}

// Returns a NEW list with the destination at the top. A repeat
// visit moves the existing entry back to the top instead of
// duplicating it (the freshest name/coords win).
export function pushRecentAddress(
  list: RecentAddress[],
  place: Omit<RecentAddress, 'id'>,
): RecentAddress[] {
  const rest = list.filter(
    (p) =>
      distMi(p.latitude, p.longitude, place.latitude, place.longitude) >
      SAME_PLACE_MI,
  );
  return [
    {
      id: `recent-${place.latitude},${place.longitude}`,
      name: place.name,
      latitude: place.latitude,
      longitude: place.longitude,
    },
    ...rest,
  ].slice(0, RECENT_ADDRESSES_CAP);
}

export function removeRecentAddress(
  list: RecentAddress[],
  id: string,
): RecentAddress[] {
  return list.filter((p) => p.id !== id);
}
