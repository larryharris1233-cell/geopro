// Bundled POI data for the FRESH app — the datasets the
// original app earned, carried over unchanged (Austin
// approved reuse, Dec 24, 2026): 6,565 truck stops, 2,581
// rest areas, 274 weigh stations (data/*.json).
//
// Every lookup here is a pure function over the bundle.
// Anything that scans the full set runs at plan time or on
// a throttled timer in the nav store — never on the
// per-fix driving loop (design rule 7).

import restAreasJson from '../data/restAreas.json';
import truckStopsJson from '../data/truckStops.json';
import weighStationsJson from '../data/weighStations.json';
import type { TruckStop, WeighStation } from '../data/types';
import { haversineM, METERS_PER_MILE, type Coord } from './geo';

export interface RestArea {
  id: string;
  name: string;
  city: string;
  state: string;
  road: string;
  latitude: number;
  longitude: number;
}

export const TRUCK_STOPS = truckStopsJson as TruckStop[];
export const REST_AREAS = restAreasJson as RestArea[];
export const WEIGH_STATIONS = weighStationsJson as WeighStation[];

export interface AheadStop {
  stop: TruckStop;
  milesAhead: number;
}

export interface AheadPlace {
  id: string;
  name: string;
  kind: 'rest' | 'stop';
  milesAhead: number;
}

/**
 * A coarse route index: route points decimated to ~150 m,
 * bucketed into a lat/lng grid, so "what's along my route"
 * lookups stay bounded no matter how long the route is.
 * Built once per route plan.
 */
export interface RouteIndex {
  query: (lat: number, lng: number) => { alongM: number; crossM: number } | null;
}

const CELL = 0.02; // ~2 km

export function buildRouteIndex(coords: Coord[], cum: number[]): RouteIndex {
  const cells = new Map<string, { lat: number; lng: number; alongM: number }[]>();
  const key = (lat: number, lng: number) =>
    `${Math.floor(lat / CELL)}:${Math.floor(lng / CELL)}`;
  let lastAdded = -Infinity;
  for (let i = 0; i < coords.length; i++) {
    if (cum[i] - lastAdded < 150 && i !== coords.length - 1) continue;
    lastAdded = cum[i];
    const p = coords[i];
    const k = key(p.latitude, p.longitude);
    const arr = cells.get(k) ?? [];
    arr.push({ lat: p.latitude, lng: p.longitude, alongM: cum[i] });
    cells.set(k, arr);
  }
  return {
    query(lat: number, lng: number) {
      const cx = Math.floor(lat / CELL);
      const cy = Math.floor(lng / CELL);
      let best: { alongM: number; crossM: number } | null = null;
      for (let x = cx - 1; x <= cx + 1; x++) {
        for (let y = cy - 1; y <= cy + 1; y++) {
          const arr = cells.get(`${x}:${y}`);
          if (!arr) continue;
          for (const p of arr) {
            const d = haversineM({ latitude: lat, longitude: lng }, { latitude: p.lat, longitude: p.lng });
            if (!best || d < best.crossM) best = { alongM: p.alongM, crossM: d };
          }
        }
      }
      return best;
    },
  };
}

/** Stops along the route ahead of `fromAlongM`, nearest first. */
export function stopsAlongRoute(
  index: RouteIndex,
  fromAlongM: number,
  limit = 12,
  corridorM = 1200,
): AheadStop[] {
  const out: AheadStop[] = [];
  for (const stop of TRUCK_STOPS) {
    const hit = index.query(stop.latitude, stop.longitude);
    if (!hit || hit.crossM > corridorM) continue;
    const ahead = hit.alongM - fromAlongM;
    if (ahead < -200) continue;
    out.push({ stop, milesAhead: Math.max(0, ahead) / METERS_PER_MILE });
  }
  out.sort((a, b) => a.milesAhead - b.milesAhead);
  return out.slice(0, limit);
}

/** Next truck parking ahead: rest areas + stops with parking. */
export function nextParkingAhead(
  index: RouteIndex,
  fromAlongM: number,
  corridorM = 1500,
): AheadPlace | null {
  let best: AheadPlace | null = null;
  const consider = (id: string, name: string, kind: 'rest' | 'stop', lat: number, lng: number) => {
    const hit = index.query(lat, lng);
    if (!hit || hit.crossM > corridorM) return;
    const ahead = hit.alongM - fromAlongM;
    if (ahead < -200) return;
    const milesAhead = Math.max(0, ahead) / METERS_PER_MILE;
    if (!best || milesAhead < best.milesAhead) best = { id, name, kind, milesAhead };
  };
  for (const ra of REST_AREAS) consider(ra.id, ra.name, 'rest', ra.latitude, ra.longitude);
  for (const s of TRUCK_STOPS) {
    if (s.amenities.includes('parking')) consider(s.id, s.name, 'stop', s.latitude, s.longitude);
  }
  return best;
}

/** Weigh stations along the route ahead, nearest first. */
export function weighAhead(
  index: RouteIndex,
  fromAlongM: number,
  corridorM = 1200,
): { station: WeighStation; milesAhead: number }[] {
  const out: { station: WeighStation; milesAhead: number }[] = [];
  for (const ws of WEIGH_STATIONS) {
    const hit = index.query(ws.latitude, ws.longitude);
    if (!hit || hit.crossM > corridorM) continue;
    const ahead = hit.alongM - fromAlongM;
    if (ahead < -200) continue;
    out.push({ station: ws, milesAhead: Math.max(0, ahead) / METERS_PER_MILE });
  }
  out.sort((a, b) => a.milesAhead - b.milesAhead);
  return out;
}

export interface StopBrand {
  /** The chain value settings.announceBrands is keyed by. */
  chain: string;
  /** Row label on the Truck Stops by Brand screen. */
  label: string;
  count: number;
}

/**
 * Every brand in the stop data, derived from the data
 * itself (Mile Keeper step, Dec 26, 2026) — never a
 * hand-typed list, so a data refresh can never strand a
 * brand without a switch. ALPHABETICAL by the label the
 * driver reads (Austin, Dec 27, 2026: "Alpha betical
 * order") — 'Independent' (the dataset's own bucket for
 * unbranded stops) sorts in under its label, "Independent
 * / other". The per-brand stop count is still computed
 * (the record carries it) but the Brand screen no longer
 * shows it (same ruling: "remove how many stops").
 */
export function stopBrands(): StopBrand[] {
  const counts = new Map<string, number>();
  for (const s of TRUCK_STOPS) counts.set(s.chain, (counts.get(s.chain) ?? 0) + 1);
  const brands: StopBrand[] = [...counts.entries()].map(([chain, count]) => ({
    chain,
    label: chain === 'Independent' ? 'Independent / other' : chain,
    count,
  }));
  brands.sort((a, b) => a.label.localeCompare(b.label, 'en-US'));
  return brands;
}

/** Nearest stops to a position (Stops tab, not navigating). */
export function nearestStops(pos: Coord, limit = 20): { stop: TruckStop; miles: number }[] {
  const out: { stop: TruckStop; miles: number }[] = [];
  for (const stop of TRUCK_STOPS) {
    const d = haversineM(pos, stop) / METERS_PER_MILE;
    if (d <= 60) out.push({ stop, miles: d });
  }
  out.sort((a, b) => a.miles - b.miles);
  return out.slice(0, limit);
}

/** Nearest weigh station to a position (WEIGH chip, not navigating). */
export function nearestWeigh(pos: Coord): { station: WeighStation; miles: number } | null {
  let best: { station: WeighStation; miles: number } | null = null;
  for (const ws of WEIGH_STATIONS) {
    const d = haversineM(pos, ws) / METERS_PER_MILE;
    if (!best || d < best.miles) best = { station: ws, miles: d };
  }
  return best;
}
