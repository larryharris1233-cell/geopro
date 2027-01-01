// Offline US state lookup for the FRESH app — which state
// is this coordinate in, answered entirely on the phone.
//
// Method (stated plainly, per the honesty rules): ray-casting
// point-in-polygon over the bundled Census state boundaries
// in constants/usStates.ts — the US Census Bureau's official
// 2023 cartographic boundary file (cb_2023_us_state_500k,
// public domain), simplified at a 0.006-degree tolerance
// with coordinates rounded to 4 decimals (~11 m). No
// network, no estimate, no nearest-POI guessing: a point is
// in the state whose polygon contains it, or it is in NO
// state (offshore, Canada/Mexico, or inside the
// simplification band on a border) and the caller hears
// null — the IFTA ledger files those miles under "Unknown"
// rather than pretending.
//
// Limits: the simplification band hugs each true border, so
// a fix within a few dozen feet of a state line can land on
// either side of the drawn line; GPS error adds its own
// fuzz. That is the same band the dataset's own grid test
// measured (zero classification errors deeper than 0.05
// degrees from a true border).

import { US_STATES } from './usStates';

// Ray-casting over one [lng, lat] ring.
function ringContains(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersects =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** State abbreviation containing the point, or null when no
 *  bundled polygon does (offshore / outside the US / border
 *  fuzz). Even-odd across all rings of a polygon handles
 *  holes and multi-part states. */
export function stateAbbrAt(latitude: number, longitude: number): string | null {
  for (const s of US_STATES) {
    for (const poly of s.polygons) {
      let inside = false;
      for (const ring of poly) {
        if (ringContains(longitude, latitude, ring)) inside = !inside;
      }
      if (inside) return s.abbr;
    }
  }
  return null;
}

/** Full state name for an abbreviation ('MO' -> 'Missouri'). */
export function stateName(abbr: string): string {
  return US_STATES.find((s) => s.abbr === abbr)?.name ?? abbr;
}

/** Every bundled state, abbreviation order — the IFTA fuel
 *  form's state picker reads this, never a hand-typed list. */
export const ALL_STATES: { abbr: string; name: string }[] = [...US_STATES]
  .map((s) => ({ abbr: s.abbr, name: s.name }))
  .sort((a, b) => a.abbr.localeCompare(b.abbr));
