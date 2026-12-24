// HERE bundle checks (Build #98, items 2a/2b/2d/2c — Austin,
// Dec 21, 2026: "Yes I want to add all of them"). Everything
// here rides the EXISTING HERE_API_KEY (the same baked key the
// #97 traffic lines and the Nov-21 routing trial use). HERE
// CHECKS ONLY — Google stays the router; nothing in this
// module ever changes the route the driver is on.
//
// 2a TRUCK ROUTE CHECK: one Routing v8 request per route set
//     (origin → vias → destination, the driver's saved truck
//     specs) asking for section NOTICES. A notice whose code
//     says the route VIOLATES a vehicle restriction (low
//     bridge, weight limit, hazmat ban…) is a conflict the
//     caller warns about in the alert style + voice. No
//     violation notices = no warning, ever — silence is the
//     normal state, and a failed check warns about nothing.
// 2b SPEED LIMITS: the same request asks for spans=speedLimit
//     (HERE's posted limit per polyline span, m/s). The caller
//     feeds the span under the truck into the LIMIT readout
//     and falls back to its existing sources when HERE has
//     none — an unsourced limit is never shown.
// 2d TOLLS: return=tolls on the same request; the fares sum
//     (USD) rides back for the route-preview card. No fares
//     in the answer = null = the card shows NOTHING — never a
//     fake $0.
// 2c INCIDENTS: one Traffic API v7 incidents request for the
//     area around the truck; records come back as ordinary
//     'incidents' POIs so they merge into the existing
//     incident pipeline (markers + announcements, deduped by
//     the caller against the state DOT feeds, gated by the
//     same switches).
//
// Usage stays sip-sized by construction: the route check runs
// once per route set / reroute (never on a timer), and the
// incidents fetch rides the existing 10-minute incident load
// cycle. Every function never throws — failures return
// { ok: false } / [] and the app behaves exactly as it did
// without a key.

import { decodeHerePolyline, type HereCoord } from '@/constants/hereRouting';
import type { Poi } from '@/constants/poi';

const HERE_ROUTES_URL = 'https://router.hereapi.com/v8/routes';
const HERE_INCIDENTS_URL = 'https://data.traffic.hereapi.com/v7/incidents';
const MS_TO_MPH = 2.23694;

export interface HereSpeedSpan98 {
  fromMi: number;
  toMi: number;
  limitMph: number;
}

export interface HereViolation98 {
  // HERE's own words for the restriction (e.g. "Vehicle
  // restriction violated"), plus the cause detail when HERE
  // sends one (e.g. the bridge height / weight limit).
  title: string;
  detail: string;
}

export type HereCheckResult =
  | {
      ok: true;
      coords: HereCoord[];
      // cumulativeMi[i] = miles along the HERE route to
      // coords[i] — the same shape projectOntoRoute consumes.
      cumulativeMi: number[];
      totalMiles: number;
      violations: HereViolation98[];
      speedSpans: HereSpeedSpan98[];
      // Total toll cost in USD when HERE returned fares;
      // null when it returned none.
      tollUsd: number | null;
    }
  | { ok: false; error: string };

export interface HereCheckRequest {
  apiKey: string;
  fromLat: number;
  fromLng: number;
  vias: HereCoord[];
  destLat: number;
  destLng: number;
  // Truck profile, already converted: cm / cm / cm / kg —
  // the same conversions tryHerePlan uses.
  heightCm: number;
  widthCm: number;
  lengthCm: number;
  grossWeightKg: number;
  hazmat: boolean;
  timeoutMs: number;
}

interface HereCheckSection {
  polyline?: string;
  summary?: { length?: number };
  notices?: {
    code?: string;
    title?: string;
    severity?: string;
    details?: { cause?: string }[];
  }[];
  spans?: {
    offset?: number;
    speedLimit?: number;
  }[];
  tolls?: {
    fares?: { price?: { value?: number; currency?: string } }[];
  }[];
}

function haversineMi(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((aLat * Math.PI) / 180) *
      Math.cos((bLat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 3958.8 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

// One route check. See the header for what rides back.
export async function fetchHereRouteCheck(
  req: HereCheckRequest,
): Promise<HereCheckResult> {
  const params = new URLSearchParams();
  params.set('apiKey', req.apiKey);
  params.set('transportMode', 'truck');
  params.set('origin', `${req.fromLat},${req.fromLng}`);
  for (const v of req.vias) {
    params.append('via', `${v.latitude},${v.longitude}`);
  }
  params.set('destination', `${req.destLat},${req.destLng}`);
  // polyline: the shape the speed spans index into (and the
  // caller projects the truck onto). tolls: the fares for
  // item 2d. Notices ride in the sections by default;
  // spans=speedLimit,notices asks for the per-span data.
  params.set('return', 'polyline,summary,tolls');
  params.set('spans', 'speedLimit,notices');
  params.set('currency', 'USD');
  params.set('departureTime', 'any');
  params.set('lang', 'en-US');
  params.set('truck[height]', String(Math.round(req.heightCm)));
  params.set('truck[width]', String(Math.round(req.widthCm)));
  params.set('truck[length]', String(Math.round(req.lengthCm)));
  params.set('truck[grossWeight]', String(Math.round(req.grossWeightKg)));
  if (req.hazmat) {
    params.set('truck[shippedHazardousGoods]', 'other');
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
    return { ok: false, error: `HERE answered ${resp.status}` };
  }
  let data: { routes?: { sections?: HereCheckSection[] }[] };
  try {
    data = (await resp.json()) as {
      routes?: { sections?: HereCheckSection[] }[];
    };
  } catch {
    return { ok: false, error: 'unreadable HERE response' };
  }
  const route = data?.routes?.[0];
  if (!route?.sections?.length) {
    return { ok: false, error: 'no route found' };
  }

  const coords: HereCoord[] = [];
  const cumulativeMi: number[] = [];
  const speedSpans: HereSpeedSpan98[] = [];
  const violations: HereViolation98[] = [];
  let tollTotal = 0;
  let tollSeen = false;

  for (const section of route.sections) {
    const secCoords = decodeHerePolyline(section.polyline ?? '');
    if (!secCoords.length) continue;
    // Global index of this section's first NEW coordinate
    // (sections share their joint point; the duplicate is
    // dropped, exactly as fetchHereRoute concatenates).
    const startIdx = coords.length === 0 ? 0 : coords.length - 1;
    for (let i = 0; i < secCoords.length; i++) {
      if (coords.length && i === 0) continue;
      const c = secCoords[i];
      const prev = coords[coords.length - 1];
      cumulativeMi.push(
        prev
          ? cumulativeMi[cumulativeMi.length - 1] +
              haversineMi(prev.latitude, prev.longitude, c.latitude, c.longitude)
          : 0,
      );
      coords.push(c);
    }
    const endIdx = coords.length - 1;
    // Speed spans: offset indexes into THIS section's
    // polyline; a span runs to the next span's offset or the
    // section end. Converted to global along-route miles.
    const spans = (section.spans ?? []).filter(
      (s) => typeof s.offset === 'number',
    );
    for (let i = 0; i < spans.length; i++) {
      const sp = spans[i];
      const limit = sp.speedLimit;
      if (typeof limit !== 'number' || !(limit > 0)) continue;
      const fromLocal = Math.min(sp.offset ?? 0, secCoords.length - 1);
      const toLocal =
        i + 1 < spans.length
          ? Math.min(spans[i + 1].offset ?? secCoords.length - 1, secCoords.length - 1)
          : secCoords.length - 1;
      const fromGlobal = Math.min(startIdx + fromLocal, endIdx);
      const toGlobal = Math.min(startIdx + toLocal, endIdx);
      if (toGlobal <= fromGlobal) continue;
      speedSpans.push({
        fromMi: cumulativeMi[fromGlobal],
        toMi: cumulativeMi[toGlobal],
        limitMph: Math.round(limit * MS_TO_MPH),
      });
    }
    // Restriction violations: any notice whose code says a
    // vehicle restriction was violated on this section. The
    // check request sets NO avoid features, so a 'violated…'
    // notice is a genuine conflict with the truck's specs —
    // never a preference the router was asked to honor.
    for (const notice of section.notices ?? []) {
      const code = notice?.code ?? '';
      if (!code.startsWith('violated')) continue;
      const title = (notice.title ?? '').trim() || 'Truck restriction ahead';
      const cause = (notice.details?.[0]?.cause ?? '').trim();
      // HERE repeats the same notice per section; one entry
      // per distinct title+cause is the whole warning.
      if (
        !violations.some((v) => v.title === title && v.detail === cause)
      ) {
        violations.push({ title, detail: cause });
      }
    }
    for (const toll of section.tolls ?? []) {
      for (const fare of toll.fares ?? []) {
        const value = fare?.price?.value;
        if (typeof value === 'number' && value > 0) {
          tollTotal += value;
          tollSeen = true;
        }
      }
    }
  }
  if (coords.length < 2) {
    return { ok: false, error: 'no route found' };
  }
  return {
    ok: true,
    coords,
    cumulativeMi,
    totalMiles: cumulativeMi[cumulativeMi.length - 1],
    violations,
    speedSpans,
    tollUsd: tollSeen ? Math.round(tollTotal * 100) / 100 : null,
  };
}

// ---- Item 2c: HERE Traffic Incidents v7 -------------------

const HERE_INCIDENT_LABELS: Record<string, string> = {
  accident: 'Accident',
  congestion: 'Congestion',
  construction: 'Construction',
  roadClosure: 'Road closed',
  disabledVehicle: 'Disabled vehicle',
  roadHazard: 'Road hazard',
  laneRestriction: 'Lane restriction',
  weather: 'Weather',
  plannedEvent: 'Planned event',
  miscellaneous: 'Incident',
};

interface HereIncidentItem {
  id?: string;
  incidentDetails?: {
    type?: string;
    status?: string;
    summary?: { value?: string };
    description?: { value?: string };
  };
  location?: {
    shape?: {
      links?: { points?: { lat?: number; lng?: number }[] }[];
    };
  };
}

// One incidents request for a bbox (≤ 1° × 1°, the caller
// clamps). Returns ordinary 'incidents' POIs in the exact
// shape the state DOT feeds produce, so the existing merge /
// announce pipeline treats them identically. Empty on any
// failure — the caller keeps the incidents it already had.
export async function fetchHereIncidents(req: {
  apiKey: string;
  bbox: { west: number; south: number; east: number; north: number };
  timeoutMs: number;
}): Promise<Poi[]> {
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
    resp = await fetch(`${HERE_INCIDENTS_URL}?${params.toString()}`, {
      signal: controller.signal,
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
  if (!resp.ok) return [];
  let data: { results?: HereIncidentItem[] };
  try {
    data = (await resp.json()) as { results?: HereIncidentItem[] };
  } catch {
    return [];
  }
  const out: Poi[] = [];
  for (const item of data.results ?? []) {
    const det = item.incidentDetails;
    if (!det || (det.status && det.status !== 'active')) continue;
    const links = item.location?.shape?.links ?? [];
    const path: { latitude: number; longitude: number }[] = [];
    for (const link of links) {
      for (const p of link.points ?? []) {
        if (typeof p.lat === 'number' && typeof p.lng === 'number') {
          path.push({ latitude: p.lat, longitude: p.lng });
        }
      }
    }
    if (!path.length) continue;
    const label = HERE_INCIDENT_LABELS[det.type ?? ''] ?? 'Incident';
    const summary = (det.summary?.value ?? '').trim();
    const description = (det.description?.value ?? '').trim();
    out.push({
      id: `incident-HERE-${item.id ?? `${path[0].latitude},${path[0].longitude}`}`,
      category: 'incidents',
      name: summary ? `${label} — ${summary}` : label,
      latitude: path[0].latitude,
      longitude: path[0].longitude,
      detail: description || undefined,
      path: path.length > 1 ? path : undefined,
    });
    if (out.length >= 200) break;
  }
  return out;
}
