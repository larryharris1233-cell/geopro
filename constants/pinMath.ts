// Pure pin logic for the FRESH app — the saved-pin
// store (constants/savedPins.ts) wraps this with
// AsyncStorage + React; everything here is plain data
// in, plain data out, so the test suite can run it in
// node (same split as mileMath / mileKeeper).

export interface SavedPin {
  id: string;
  /** Place name — "Dropped pin" until a reverse geocode
   *  upgrades it (best-effort, savedPins/map.tsx). */
  name: string;
  /** Town, state — what the driver verifies against. */
  detail: string;
  latitude: number;
  longitude: number;
}

/** One pin per spot: the id IS the rounded coordinate,
 *  so pinning the same place twice refreshes it instead
 *  of stacking duplicates. */
export function pinIdFor(latitude: number, longitude: number): string {
  return `pin-${latitude.toFixed(6)}-${longitude.toFixed(6)}`;
}

export function makeSavedPin(input: {
  name: string;
  detail: string;
  latitude: number;
  longitude: number;
}): SavedPin {
  return {
    id: pinIdFor(input.latitude, input.longitude),
    name: input.name,
    detail: input.detail,
    latitude: input.latitude,
    longitude: input.longitude,
  };
}

/** Insert or replace-by-id; the newest pin goes last. */
export function upsertPin(pins: SavedPin[], pin: SavedPin): SavedPin[] {
  return [...pins.filter((p) => p.id !== pin.id), pin];
}

export function withoutPin(pins: SavedPin[], id: string): SavedPin[] {
  return pins.filter((p) => p.id !== id);
}

export function renamePin(
  pins: SavedPin[],
  id: string,
  name: string,
  detail: string,
): SavedPin[] {
  return pins.map((p) => (p.id === id ? { ...p, name, detail } : p));
}

function isValidPin(v: unknown): v is SavedPin {
  if (typeof v !== 'object' || v === null) return false;
  const p = v as Record<string, unknown>;
  return (
    typeof p.id === 'string' &&
    typeof p.name === 'string' &&
    typeof p.detail === 'string' &&
    typeof p.latitude === 'number' &&
    Number.isFinite(p.latitude) &&
    p.latitude >= -90 &&
    p.latitude <= 90 &&
    typeof p.longitude === 'number' &&
    Number.isFinite(p.longitude) &&
    p.longitude >= -180 &&
    p.longitude <= 180
  );
}

/** Parse a stored blob. A bad blob yields NO pins, never
 *  a throw — a corrupt save can never take the map down,
 *  and one bad entry never costs the good ones. */
export function parseSavedPins(raw: string | null): SavedPin[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(isValidPin);
  } catch {
    return [];
  }
}

export function serializeSavedPins(pins: SavedPin[]): string {
  return JSON.stringify(pins);
}
