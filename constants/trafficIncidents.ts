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
//
// Build #93 (Austin, Dec 20, 2026 — the construction
// sweep): the parser stops throwing away what the feeds
// already send. (1) START/END DATES are honored at parse:
// a zone whose end date has passed, or whose start date is
// still in the future, never enters the pool (the sweep
// counted 48 expired + 285 not-yet-started records being
// announced as live; Kentucky's feed alone was 44% dead).
// Undated records are kept — no dates is not a date.
// (2) DIRECTION is kept (WZDx core_details.direction; the
// direction word inside a MoDOT message's text) so the
// announcer can say "on your side" / "on the other side".
// (3) FULL GEOMETRY is kept on Poi.path — a zone announces
// at its nearest point, not its first vertex. (4) Missouri
// is deduped: MoDOT publishes the same zones in its WZDx
// feed AND its message feed (351 message events sat within
// 0.35 mi of a WZDx zone in the sweep); a message event
// that duplicates a WZDx zone is dropped, the WZDx record
// (dates, direction, geometry) wins. (5) Thirteen keyless
// WZDx feeds from the USDOT registry join the list — FL,
// MN, WA, WI, ID, MD, SD, NJ, DE, NH/VT/ME (one combined
// NE Compass feed), AZ-Maricopa, LA, ND: 2,386 active zones
// the app could not see. Key-required feeds (TX, CO, OH,
// NC, VA, NY, MI, MA, OR, PA, WY, IL-CWZ) stay OUT — no
// keys exist, and none are invented.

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
  // Build #93: the thirteen keyless WZDx feeds from the
  // USDOT registry (verified alive in the Dec 20, 2026
  // sweep). All speak the same WZDx the parser already
  // reads. FL is FDOT's SunGuide feed (the registry carries
  // a second FL entry on one.network; the sweep's staged
  // pull — publisher "Florida DOT", data source "Florida
  // DOT SunGuide" — is this depot endpoint).
  {
    state: 'FL',
    endpoint: 'https://api.depot.fdot.gov/wzdx-latest',
    format: 'wzdx',
  },
  {
    state: 'MN',
    endpoint: 'https://mn.carsprogram.org/carsapi_v1/api/wzdx',
    format: 'wzdx',
  },
  {
    state: 'WA',
    endpoint: 'https://wzdx.wsdot.wa.gov/api/v4/WorkZoneFeed',
    format: 'wzdx',
  },
  {
    state: 'WI',
    endpoint: 'https://511wi.gov/api/wzdx',
    format: 'wzdx',
  },
  {
    state: 'ID',
    endpoint: 'https://511.idaho.gov/api/wzdx',
    format: 'wzdx',
  },
  {
    state: 'MD',
    endpoint: 'https://filter.ritis.org/wzdx_v4.1/mdot.geojson',
    format: 'wzdx',
  },
  {
    state: 'SD',
    endpoint: 'https://sd.cdn.iteris-atis.com/wzdx/sd_wzdx_v1.geojson',
    format: 'wzdx',
  },
  {
    state: 'NJ',
    endpoint: 'https://smartworkzones.njit.edu/nj/wzdx',
    format: 'wzdx',
  },
  {
    state: 'DE',
    endpoint: 'https://wzdx.e-dot.com/del_dot_feed_wzdx_v4.1.geojson',
    format: 'wzdx',
  },
  {
    // NH + VT + ME publish ONE combined feed (NE Compass).
    state: 'NH',
    endpoint: 'https://api.dx.ne-compass.com/wzdx-latest/',
    format: 'wzdx',
  },
  {
    // Maricopa County (Phoenix metro) — county-scale feed,
    // not statewide ADOT.
    state: 'AZ',
    endpoint: 'https://wzdxapi.aztech.org/construction',
    format: 'wzdx',
  },
  {
    state: 'LA',
    endpoint: 'https://wzdx.e-dot.com/la_dot_d_feed_wzdx_v4.1.geojson',
    format: 'wzdx',
  },
  {
    state: 'ND',
    endpoint: 'https://travelfiles.dot.nd.gov/geojson_nc/wzdx_geojson.json',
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

// Build #93: EVERY usable vertex of a geometry, in order —
// the full line a work zone runs along (Poi.path). A Point
// yields its single vertex; nested MultiLineString rings
// are flattened in order.
function allCoords(
  geom: GeoJsonFeature['geometry'],
): { latitude: number; longitude: number }[] {
  if (!geom || geom.coordinates == null) return [];
  const out: { latitude: number; longitude: number }[] = [];
  const walk = (v: unknown): void => {
    if (!Array.isArray(v)) return;
    if (typeof v[0] === 'number' && typeof v[1] === 'number') {
      const lng = v[0] as number;
      const lat = v[1] as number;
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        out.push({ latitude: lat, longitude: lng });
      }
      return;
    }
    for (const child of v) walk(child);
  };
  walk(geom.coordinates);
  return out;
}

// Build #93: date honesty. A record is dropped ONLY when a
// date the feed itself states proves it out of window:
// end already passed, or start still in the future. An
// unparseable / absent date proves nothing — the record
// stays (the sweep's UNCERTAIN rule).
function isoMs(v: unknown): number | null {
  if (typeof v !== 'string' || !v.trim()) return null;
  const ms = Date.parse(v);
  return Number.isFinite(ms) ? ms : null;
}

function dateWindowActive(
  startRaw: unknown,
  endRaw: unknown,
  nowMs: number,
): boolean {
  const end = isoMs(endRaw);
  if (end !== null && end < nowMs) return false;
  const start = isoMs(startRaw);
  if (start !== null && start > nowMs) return false;
  return true;
}

// IA's ArcGIS feed carries ExpireDate as a YYYYMMDD number
// (20261231) with no start DATE at all (StartTime is a
// time of day) — expiry is the only date test that feed
// can honestly take. Compared by calendar day (local): a
// zone expiring TODAY is still live today.
function arcGisNotExpired(
  props: Record<string, unknown>,
  now: Date,
): boolean {
  const raw = props.ExpireDate;
  let ymd: number | null = null;
  if (typeof raw === 'number' && raw > 19000101 && raw < 29991231) {
    ymd = raw;
  } else if (typeof raw === 'string' && /^\d{8}$/.test(raw.trim())) {
    ymd = Number(raw.trim());
  }
  if (ymd === null) return true;
  const today =
    now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  return ymd >= today;
}

// MoDOT message events carry their schedule inside the
// message TEXT: "… is scheduled from 18-JUL-2022 to
// 01-AUG-2030. …" — and their direction as a plain word
// ("IVY Westbound"). Both are read out of the text; a
// message without them keeps neither (never guessed).
const MONTHS: Record<string, number> = {
  JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5,
  JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11,
};

function modotTextWindow(
  msg: string,
): { startMs: number; endMs: number } | null {
  const m =
    /from\s+(\d{1,2})-([A-Za-z]{3})-(\d{4})\s+to\s+(\d{1,2})-([A-Za-z]{3})-(\d{4})/i.exec(
      msg,
    );
  if (!m) return null;
  const sm = MONTHS[m[2].toUpperCase()];
  const em = MONTHS[m[5].toUpperCase()];
  if (sm === undefined || em === undefined) return null;
  const startMs = new Date(Number(m[3]), sm, Number(m[1])).getTime();
  // End of the stated end day — a zone "to 01-AUG-2030" is
  // live THROUGH that day.
  const endMs =
    new Date(Number(m[6]), em, Number(m[4])).getTime() + 24 * 3600 * 1000 - 1;
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null;
  return { startMs, endMs };
}

function directionWordIn(text: string): string | undefined {
  const m =
    /\b(northbound|southbound|eastbound|westbound|northeastbound|northwestbound|southeastbound|southwestbound)\b/i.exec(
      text,
    );
  return m ? m[1].toLowerCase() : undefined;
}

// The cardinal a stated direction travels toward, for the
// announcer's your-side / other-side comparison against
// the route's bearing at the zone. Diagonal bounds map to
// their dominant axis. Null when the words name no travel
// direction ('unknown', 'both', …) — no side is claimed.
export function directionCardinal(
  direction: string | undefined,
): 'N' | 'S' | 'E' | 'W' | null {
  if (!direction) return null;
  const d = direction.toLowerCase();
  if (d.startsWith('north')) return 'N';
  if (d.startsWith('south')) return 'S';
  if (d.startsWith('east')) return 'E';
  if (d.startsWith('west')) return 'W';
  return null;
}

function parseArcGis(feed: IncidentFeed, data: unknown): Poi[] {
  const features = (data as { features?: GeoJsonFeature[] })?.features ?? [];
  const out: Poi[] = [];
  const now = new Date();
  for (const f of features) {
    const props = f.properties ?? {};
    // Build #93: an expired record (IA's ExpireDate) never
    // enters the pool.
    if (!arcGisNotExpired(props, now)) continue;
    const path = allCoords(f.geometry);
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
      // Build #93: full geometry when the feature is a line.
      ...(path.length > 1 ? { path } : {}),
    });
  }
  return out;
}

function parseWzdx(feed: IncidentFeed, data: unknown): Poi[] {
  const features = (data as { features?: GeoJsonFeature[] })?.features ?? [];
  const out: Poi[] = [];
  const nowMs = Date.now();
  for (const f of features) {
    const props = (f.properties ?? {}) as Record<string, unknown>;
    const core = (props.core_details ?? {}) as Record<string, unknown>;
    // Build #93: the feed's own start/end dates rule the
    // record in or out BEFORE anything else reads it.
    if (!dateWindowActive(props.start_date, props.end_date, nowMs)) continue;
    const path = allCoords(f.geometry);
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
    const direction =
      typeof core.direction === 'string' && core.direction.trim()
        ? core.direction.trim().toLowerCase()
        : undefined;
    out.push({
      id: `incident-${feed.state}-wz-${rawId}`,
      category: 'incidents',
      name: roads.length ? `${title} — ${roads[0]}` : title,
      latitude: lat,
      longitude: lng,
      detail: desc ?? `${feed.state} DOT work zone / road event`,
      // Build #93: direction + full geometry ride along.
      ...(direction ? { direction } : {}),
      ...(path.length > 1 ? { path } : {}),
    });
  }
  return out;
}

function parseModotEvents(feed: IncidentFeed, data: unknown): Poi[] {
  if (!Array.isArray(data)) return [];
  const out: Poi[] = [];
  const nowMs = Date.now();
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
    // Build #93: the schedule window lives in the message
    // text ("scheduled from … to …") — a message whose own
    // window has closed, or hasn't opened, is dropped.
    const win = modotTextWindow(msg);
    if (win && (win.endMs < nowMs || win.startMs > nowMs)) return;
    const loi = typeof ev.LOI === 'string' ? ev.LOI.trim() : '';
    const direction = directionWordIn(msg);
    out.push({
      id: `incident-${feed.state}-msg-${i}-${lat.toFixed(4)},${lng.toFixed(4)}`,
      category: 'incidents',
      name: loi ? `Road event — ${loi}` : 'Road event',
      latitude: lat,
      longitude: lng,
      detail: msg || 'Missouri DOT traveler event',
      // Build #93: the direction word the message itself
      // states ("IVY Westbound") rides along.
      ...(direction ? { direction } : {}),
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

// Build #93: the construction test itself, exported — the
// map's barrel markers / barrel row and the announcer's
// side wording classify feed records with the same regex
// the lead-in has always used, so a record is construction
// in exactly the same places it is CALLED construction.
export function isConstructionIncident(inc: {
  name: string;
  detail?: string;
}): boolean {
  return CONSTRUCTION_RE.test(`${inc.name} ${inc.detail ?? ''}`);
}

function haversineMi(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const R = 3958.8;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((aLat * Math.PI) / 180) *
      Math.cos((bLat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

// All configured feeds in parallel; the union is what the
// map merges + announces from.
// Build #93: Missouri dedupe. MoDOT publishes the same
// zones twice — its WZDx feed and its message feed (the
// sweep found 351 message events within 0.35 mi of a WZDx
// zone vertex). A message event whose point sits within
// 0.35 mi of any Missouri WZDx record's point or path
// vertex is the same zone said twice: it is dropped, and
// the WZDx record — the one carrying dates, direction and
// geometry — is the one that draws and announces.
export async function fetchAllIncidents(): Promise<Poi[]> {
  if (!INCIDENT_FEEDS.length) return [];
  const lists = await Promise.all(INCIDENT_FEEDS.map(fetchIncidentFeed));
  const all = lists.flat();
  const moWzPoints: { latitude: number; longitude: number }[] = [];
  for (const p of all) {
    if (!p.id.startsWith('incident-MO-wz-')) continue;
    moWzPoints.push({ latitude: p.latitude, longitude: p.longitude });
    if (p.path) moWzPoints.push(...p.path);
  }
  if (!moWzPoints.length) return all;
  return all.filter((p) => {
    if (!p.id.startsWith('incident-MO-msg-')) return true;
    for (const w of moWzPoints) {
      if (haversineMi(p.latitude, p.longitude, w.latitude, w.longitude) <= 0.35)
        return false;
    }
    return true;
  });
}
