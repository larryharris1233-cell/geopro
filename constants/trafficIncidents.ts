// Build #67 (item 3, Austin, Dec 14, 2026): traffic
// incidents from states' PUBLIC DOT event feeds — the same
// data the states publish for every traveler, read from
// their documented open endpoints. No aggregator data (no
// Trucker Path / Waze), nothing behind a private key.
//
// Coverage is exactly the feeds verified open + keyless in
// the Dec 14, 2026 research pass (trafficcams67-notes.md in
// the build's hidden_files). Three feed families:
//
//  - ArcGIS FeatureServer GeoJSON (IA, IL): flat properties;
//    title/description read tolerantly from known keys.
//  - WZDx GeoJSON (MO, IN, KS, KY, MS, GA, NE-Omaha): the
//    USDOT work-zone standard — features carry core_details
//    (event_type, description, road_names) and Point OR
//    LineString geometry (a line's first vertex is used).
//    These feeds are work zones / closures / detours —
//    several states publish NO open crash feed, and the app
//    never calls a work zone a crash.
//  - MoDOT message events (MO): a JSON array with GEOM {x,y}.
//
// ARKANSAS IS DELIBERATELY ABSENT: IDrive Arkansas data is
// technically open, but ARDOT's terms of use explicitly
// prohibit third-party app use — excluded on terms, not on
// technology (would need written ARDOT permission).
// TENNESSEE's TDOT Smartway events feed verified open, but
// it is not wired in this build — Austin's standing
// "skip Tennessee" ruling (Dec 12, 2026, weigh stations)
// is not stretched to cover a new TN data type without his
// say-so; the verified endpoint is recorded in the notes
// for a one-line enable later.
//
// An event with no coordinates or no words is dropped,
// never guessed. A feed failure returns an empty list for
// that feed — the caller keeps whatever it already had.

import type { Poi } from '@/constants/poi';

export type IncidentFeedFormat = 'arcgis' | 'wzdx' | 'modot-events';

export interface IncidentFeed {
  state: string;
  // Full query URL (ArcGIS feeds carry their query string).
  endpoint: string;
  format: IncidentFeedFormat;
}

export const INCIDENT_FEEDS: IncidentFeed[] = [
  {
    state: 'IA',
    endpoint:
      'https://services.arcgis.com/8lRhdTsQyJpO52F1/arcgis/rest/services/CARS511_Iowa_View/FeatureServer/0/query?where=1%3D1&outFields=*&f=geojson',
    format: 'arcgis',
  },
  {
    state: 'IL',
    endpoint:
      'https://services2.arcgis.com/aIrBD8yn1TDTEXoz/arcgis/rest/services/Travel_Midwest_Unplanned_Events/FeatureServer/0/query?where=1%3D1&outFields=*&f=geojson',
    format: 'arcgis',
  },
  {
    state: 'MO',
    endpoint:
      'https://traveler.modot.org/timconfig/feed/desktop/mo_wzdx.json',
    format: 'wzdx',
  },
  {
    state: 'MO',
    endpoint:
      'https://traveler.modot.org/timconfig/feed/desktop/message.v2.json',
    format: 'modot-events',
  },
  {
    state: 'IN',
    endpoint: 'https://in.carsprogram.org/carsapi_v1/api/wzdx',
    format: 'wzdx',
  },
  {
    state: 'KS',
    endpoint: 'https://kscars.kandrive.gov/carsapi_v1/api/wzdx',
    format: 'wzdx',
  },
  {
    state: 'KY',
    endpoint:
      'https://storage.googleapis.com/kytc-its-2020-openrecords/public/feeds/WZDx/kytc_wzdx_v4.1.geojson',
    format: 'wzdx',
  },
  {
    state: 'MS',
    endpoint: 'https://api.mdottraffic.com/prod/v3/data/wzdx',
    format: 'wzdx',
  },
  {
    state: 'GA',
    // The app_key is the PUBLIC key published for this feed
    // in the USDOT WZDx Feed Registry — not a private key.
    endpoint:
      'https://us-datacloud.one.network/wzdxopenfeed?app_key=c4090b04-26de-c9ee-873b2bd9a38c',
    format: 'wzdx',
  },
  {
    state: 'NE',
    // Omaha city lane authorizations / work zones ONLY —
    // not statewide NDOT (statewide requires CARS creds).
    endpoint:
      'https://us-datacloud.one.network/nebraska/omaha/feed.json?app_key=c4090b04-26de-c9ee-873b2bd9a38c',
    format: 'wzdx',
  },
];

const TITLE_KEYS = [
  'headline',
  'EVENT_TYPE',
  'EventType',
  'event_type',
  'INCIDENT_TYPE',
  'IncidentType',
  'phrase',
  'TYPE',
  'Type',
  'TITLE',
  'Title',
  'HEADLINE',
];

const DESC_KEYS = [
  'Description',
  'DESCRIPTION',
  'description',
  'Desc0',
  'DETAILS',
  'Details',
  'EVENT_DESCRIPTION',
  'cause',
  'COMMENT',
  'Comments',
];

const ROAD_KEYS = ['Route', 'ROADWAY', 'Roadway', 'ROAD', 'Road', 'ROUTE'];

function firstString(
  props: Record<string, unknown>,
  keys: string[],
): string | null {
  for (const k of keys) {
    const v = props[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (typeof v === 'number') return String(v);
  }
  return null;
}

async function fetchJson(url: string): Promise<unknown | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const resp = await fetch(url, { signal: controller.signal });
      if (!resp.ok) return null;
      return await resp.json();
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

interface GeoJsonFeature {
  id?: string | number;
  geometry?: {
    type?: string;
    coordinates?: unknown;
  } | null;
  properties?: Record<string, unknown> | null;
}

// First usable [lng, lat] from a Point or a LineString /
// MultiPoint vertex list; null when the geometry has none.
function firstCoord(geom: GeoJsonFeature['geometry']): [number, number] | null {
  if (!geom || !Array.isArray(geom.coordinates)) return null;
  const c = geom.coordinates as unknown[];
  if (typeof c[0] === 'number' && typeof c[1] === 'number') {
    return [c[0] as number, c[1] as number];
  }
  for (const v of c) {
    if (Array.isArray(v) && typeof v[0] === 'number' && typeof v[1] === 'number') {
      return [v[0] as number, v[1] as number];
    }
  }
  return null;
}

function parseArcGis(feed: IncidentFeed, data: unknown): Poi[] {
  const features = (data as { features?: GeoJsonFeature[] })?.features ?? [];
  const out: Poi[] = [];
  for (const f of features) {
    const props = f.properties ?? {};
    const coord = firstCoord(f.geometry);
    if (!coord) continue;
    const [lng, lat] = coord;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const title = firstString(props, TITLE_KEYS) ?? 'Traffic incident';
    const desc = firstString(props, DESC_KEYS);
    const road = firstString(props, ROAD_KEYS);
    const rawId =
      props.OBJECTID != null
        ? String(props.OBJECTID)
        : f.id != null
          ? String(f.id)
          : `${lat.toFixed(4)},${lng.toFixed(4)}`;
    out.push({
      id: `incident-${feed.state}-${rawId}`,
      category: 'incidents',
      name: road ? `${title} — ${road}` : title,
      latitude: lat,
      longitude: lng,
      detail: desc ?? `${feed.state} DOT report`,
    });
  }
  return out;
}

function parseWzdx(feed: IncidentFeed, data: unknown): Poi[] {
  const features = (data as { features?: GeoJsonFeature[] })?.features ?? [];
  const out: Poi[] = [];
  for (const f of features) {
    const props = (f.properties ?? {}) as Record<string, unknown>;
    const core = (props.core_details ?? {}) as Record<string, unknown>;
    const coord = firstCoord(f.geometry);
    if (!coord) continue;
    const [lng, lat] = coord;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const eventType =
      typeof core.event_type === 'string' ? core.event_type : '';
    const desc =
      typeof core.description === 'string' && core.description.trim()
        ? core.description.trim()
        : null;
    const roads = Array.isArray(core.road_names)
      ? (core.road_names as unknown[]).filter(
          (r): r is string => typeof r === 'string' && !!r.trim(),
        )
      : [];
    // WZDx feeds are work-zone data: the honest generic title
    // is the event type itself, humanized ('work-zone' →
    // 'Work zone'), never "crash" unless the state says so.
    const title = eventType
      ? eventType.replace(/-/g, ' ').replace(/^\w/, (ch) => ch.toUpperCase())
      : 'Road event';
    const rawId =
      typeof props.id === 'string'
        ? props.id
        : f.id != null
          ? String(f.id)
          : `${lat.toFixed(4)},${lng.toFixed(4)}`;
    out.push({
      id: `incident-${feed.state}-wz-${rawId}`,
      category: 'incidents',
      name: roads.length ? `${title} — ${roads[0]}` : title,
      latitude: lat,
      longitude: lng,
      detail: desc ?? `${feed.state} DOT work zone / road event`,
    });
  }
  return out;
}

function parseModotEvents(feed: IncidentFeed, data: unknown): Poi[] {
  if (!Array.isArray(data)) return [];
  const out: Poi[] = [];
  data.forEach((raw, i) => {
    const ev = (raw ?? {}) as Record<string, unknown>;
    const geom = (ev.GEOM ?? {}) as Record<string, unknown>;
    const lat = typeof geom.y === 'number' ? geom.y : Number(geom.y);
    const lng = typeof geom.x === 'number' ? geom.x : Number(geom.x);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const msgRaw =
      typeof ev.MSG === 'string'
        ? ev.MSG
        : typeof ev.MSGS === 'string'
          ? ev.MSGS
          : '';
    const msg = msgRaw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const loi = typeof ev.LOI === 'string' ? ev.LOI.trim() : '';
    out.push({
      id: `incident-${feed.state}-msg-${i}-${lat.toFixed(4)},${lng.toFixed(4)}`,
      category: 'incidents',
      name: loi ? `Road event — ${loi}` : 'Road event',
      latitude: lat,
      longitude: lng,
      detail: msg || 'Missouri DOT traveler event',
    });
  });
  return out;
}

// Fetch + parse one feed into incident POIs. Never throws.
export async function fetchIncidentFeed(
  feed: IncidentFeed,
): Promise<Poi[]> {
  const data = await fetchJson(feed.endpoint);
  if (data == null) return [];
  try {
    if (feed.format === 'wzdx') return parseWzdx(feed, data);
    if (feed.format === 'modot-events') return parseModotEvents(feed, data);
    return parseArcGis(feed, data);
  } catch {
    return [];
  }
}

// Build #85 (item 5, Austin, Dec 18, 2026, 9:49 PM CT):
// the spoken lead-in follows the event type. Through #84
// the announcement hardcoded "Traffic incident ahead" for
// EVERY event, so the median construction zone got called
// a traffic incident — his ask: "make it say road
// construction ahead and not traffic incident" for the
// construction events. The feeds know the type (WZDx
// events are work zones by construction — their titles
// read "Work zone"; MoDOT / ArcGIS titles carry the
// state's own words), so the lead-in reads it off the
// event's own name + detail: a work-zone / construction
// event announces "Road construction ahead"; anything
// else keeps the generic lead-in. Never upgraded the
// other way — an event is never called construction on a
// guess, and never called a crash at all (see header).
const CONSTRUCTION_RE =
  /work[ -]?zone|construction|road ?work|resurfacing|paving|bridge (work|repair)|lane closure/i;

export function incidentLeadIn(inc: { name: string; detail?: string }): string {
  const hay = `${inc.name} ${inc.detail ?? ''}`;
  return CONSTRUCTION_RE.test(hay)
    ? 'Road construction ahead'
    : 'Traffic incident ahead';
}

// All configured feeds in parallel; the union is what the
// map merges + announces from.
export async function fetchAllIncidents(): Promise<Poi[]> {
  if (!INCIDENT_FEEDS.length) return [];
  const lists = await Promise.all(INCIDENT_FEEDS.map(fetchIncidentFeed));
  return lists.flat();
}
