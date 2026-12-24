import AsyncStorage from '@react-native-async-storage/async-storage';

import caseysCatScalesJson from '@/data/caseysCatScales.json';
import restAreasJson from '@/data/restAreas.json';
import trafficCamsJson from '@/data/trafficCams.json';

// Points of interest shown as toggleable map layers.
//
// Sources — all open data, ours to use:
// - 'stops' / 'weigh': the app's own bundled datasets (data/truckStops.json,
//   data/weighStations.json), filtered locally. The truck-stop bundle is a
//   nationwide OpenStreetMap extract (see the file header in the data and
//   the run log for how it was built).
// - 'rest' / 'repair' / 'walmart' / 'parking' / 'tpc': OpenStreetMap,
//   queried live from the Overpass API — around the driver's position,
//   for the visible map region (anywhere in the USA), and along the
//   planned route's corridor. Build #78: 'rest' ALSO reads the
//   bundled dataset (data/restAreas.json, the Dec 16, 2026 sweep)
//   merged under the live answer — see withBundledRestAreas below.
// - 'catscale': NO LONGER live OSM (Build #62, Austin, Dec 13,
//   2026). The old brand scan drew a marker at every CAT Scale
//   in the data — most are not at truck stops, and they piled
//   up as clutter on his map. The layer now serves ONLY the
//   verified Casey's truck-stop locations bundled in
//   data/caseysCatScales.json (CAT Scale Company's official
//   location list, filtered to Casey's hosts and cross-checked;
//   see the research note in the goal's hidden_files). The
//   category keeps its 'osm' pipeline shape so every loader,
//   badge and panel that already speaks it keeps working —
//   the three fetch functions below answer from the bundle.
// - 'fuel' / 'bluebeacon' / 'distcenter' / 'dealers': also
//   OpenStreetMap via Overpass, added for the map's POI category picker.
//   Coverage follows whatever OSM mappers have tagged — fuel and rest
//   areas are dense; categories are shown exactly as tagged, never
//   padded with invented entries.
// - Build #79 (Austin, Dec 17, 2026): the 'milemarkers' category is
//   REMOVED at his ruling ("Next build get rid of mile marker. We
//   don't want mile marker.") — the bundled DOT/OSM milepost dataset
//   (data/mileMarkers.json, #67) is deleted with it, and the live
//   OSM milestone lookup goes too. The feature is gone, not hidden.
// - 'tpc' (Truck Parking Club) matches OSM objects tagged with
//   operator/brand "Truck Parking Club" — only their sites that appear in
//   open map data. Their proprietary location database is NOT used; sites
//   that exist only in their own system will not appear here.
// - 'cameras' / 'incidents' (Build #67, item 3): public state
//   DOT data, NOT Overpass. Cameras are the verified public DOT
//   camera feeds bundled in data/trafficCams.json (each image
//   URL checked live when the dataset was built); the fetch
//   functions answer from the bundle, CAT Scale pattern.
//   Incidents are dynamic 511/DOT events merged into the POI
//   store by the map screen's own loader
//   (constants/trafficIncidents.ts); the fetch functions
//   answer empty for the category so the viewport loaders
//   stay quiet about it.

export type PoiCategory =
  | 'stops'
  | 'weigh'
  | 'rest'
  | 'repair'
  | 'walmart'
  | 'parking'
  | 'tpc'
  | 'catscale'
  | 'fuel'
  | 'bluebeacon'
  | 'distcenter'
  | 'dealers'
  | 'construction'
  | 'cameras'
  | 'incidents';

export interface Poi {
  id: string;
  category: PoiCategory;
  name: string;
  latitude: number;
  longitude: number;
  detail?: string;
  // Build #64 (item 5): truck capability, read off the OSM
  // element's own tags at ingest (hgv=yes / truck=yes). Only
  // the fuel category's map pins consult it — see the osmMarkers
  // gate in the map screen. Absent = no capability stated.
  truckCapable?: boolean;
  // Build #67 (item 3): a traffic camera's live image URL
  // (public DOT feed). Only 'cameras' POIs carry it; the
  // place card renders the image when present.
  imageUrl?: string;
  // Build #93: an incident record's travel direction as the
  // feed states it ('eastbound', 'westbound', … — WZDx
  // core_details.direction, or the direction word parsed out
  // of a MoDOT message's text). Only 'incidents' POIs carry
  // it; the announcer compares it to the route's direction
  // of travel to say "on your side" / "on the other side".
  // Absent = the feed doesn't say (IA's ArcGIS feed has no
  // direction field at all) — no side is ever claimed then.
  direction?: string;
  // Build #93: an incident's FULL geometry when the feed
  // gives a line (WZDx LineString / MultiPoint vertex list),
  // in order. Only 'incidents' POIs carry it; through #92
  // the parser kept the first vertex alone, so a miles-long
  // work zone was one point that could sit at its far end.
  // The announcer projects the whole line (a zone is met at
  // its NEAREST point ahead), and the barrel row is drawn
  // along it. Absent = point event; latitude/longitude is
  // the whole geometry.
  path?: { latitude: number; longitude: number }[];
}

export interface PoiCategoryMeta {
  key: PoiCategory;
  label: string;
  // MaterialCommunityIcons glyph shown on the map marker badge.
  icon: string;
  color: string;
  source: 'bundled' | 'osm';
}

export const POI_CATEGORIES: PoiCategoryMeta[] = [
  { key: 'stops', label: 'Truck stops & fuel', icon: 'gas-station', color: '#2E9BFF', source: 'bundled' },
  { key: 'weigh', label: 'Weigh stations', icon: 'scale-balance', color: '#38BDF8', source: 'bundled' },
  { key: 'rest', label: 'Rest areas', icon: 'bed', color: '#4ADE80', source: 'osm' },
  { key: 'repair', label: 'Truck repair shops', icon: 'wrench', color: '#F87171', source: 'osm' },
  { key: 'walmart', label: 'Walmarts', icon: 'cart', color: '#60A5FA', source: 'osm' },
  { key: 'parking', label: 'Truck parking', icon: 'parking', color: '#C084FC', source: 'osm' },
  { key: 'tpc', label: 'Truck Parking Club', icon: 'truck', color: '#2E9BFF', source: 'osm' },
  // Build #62: the CAT Scale layer is scoped to verified
  // Casey's truck stops only (see the header note) — the
  // label says so where the driver picks it.
  { key: 'catscale', label: "CAT Scales (Casey's)", icon: 'weight', color: '#FDE047', source: 'osm' },
  { key: 'fuel', label: 'Gas stations', icon: 'fuel', color: '#2DD4BF', source: 'osm' },
  // Build #60 (Austin, Dec 12, 2026): Blue Beacon truck washes as
  // their own POI category — he asked for them by name. OSM-backed
  // like the other brand categories (CAT Scale pattern): matched
  // on the object's own brand/name/operator tags, never guessed
  // from a generic car wash.
  { key: 'bluebeacon', label: 'Blue Beacon truck wash', icon: 'car-wash', color: '#38BDF8', source: 'osm' },
  { key: 'distcenter', label: 'Distribution centers', icon: 'warehouse', color: '#94A3B8', source: 'osm' },
  { key: 'dealers', label: 'Truck dealerships', icon: 'storefront', color: '#818CF8', source: 'osm' },
  { key: 'construction', label: 'Road construction', icon: 'traffic-cone', color: '#F97316', source: 'osm' },
  // Build #67 (item 3): public DOT traffic cameras + 511
  // incidents. Both ride the OSM pipeline SHAPE (the map's
  // loaders, declutter and cards work unchanged) but their
  // data is state DOT data — see the header note.
  { key: 'cameras', label: 'Traffic cameras', icon: 'cctv', color: '#F472B6', source: 'osm' },
  { key: 'incidents', label: 'Traffic incidents (511)', icon: 'alert-octagram', color: '#EF4444', source: 'osm' },
];

export function poiCategoryMeta(key: PoiCategory): PoiCategoryMeta {
  return POI_CATEGORIES.find((c) => c.key === key) ?? POI_CATEGORIES[0];
}

export type PoiLayerPrefs = Record<PoiCategory, boolean>;

export const DEFAULT_POI_LAYERS: PoiLayerPrefs = {
  stops: true,
  weigh: false,
  rest: false,
  repair: false,
  walmart: false,
  parking: false,
  tpc: false,
  catscale: false,
  fuel: false,
  bluebeacon: false,
  distcenter: false,
  dealers: false,
  construction: true,
  cameras: false,
  incidents: true,
};

const POI_LAYERS_KEY = 'geopro.poiLayers.v1';

export async function loadPoiLayers(): Promise<PoiLayerPrefs> {
  try {
    const raw = await AsyncStorage.getItem(POI_LAYERS_KEY);
    if (raw) {
      return { ...DEFAULT_POI_LAYERS, ...(JSON.parse(raw) as Partial<PoiLayerPrefs>) };
    }
  } catch {}
  return DEFAULT_POI_LAYERS;
}

export async function savePoiLayers(prefs: PoiLayerPrefs): Promise<void> {
  try {
    await AsyncStorage.setItem(POI_LAYERS_KEY, JSON.stringify(prefs));
  } catch {}
}

// Public Overpass instances, tried in order — if the main server is
// overloaded or unreachable, the mirror gets a turn before we give up.
// Build #85 (item 8): a third public instance joins the list —
// the morning Austin hit "couldn't load" on two categories
// (Dec 19, 2026), overpass-api.de was rejecting with 502
// "at capacity" while kumi.systems answered an HTML database
// error page; a third door raises the odds one is healthy.
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

// A map region, as reported by the map's region-change events and used
// for bounding-box lookups: POIs load for wherever the driver is
// LOOKING, anywhere in the country — not just around his GPS fix.
export interface PoiBbox {
  west: number;
  south: number;
  east: number;
  north: number;
}

// The bounding box a radius lookup covers, so the map can treat it as
// already-loaded territory when the driver pans around inside it.
export function bboxAround(lat: number, lng: number, radiusM: number): PoiBbox {
  const dLat = radiusM / 111320;
  const dLng = radiusM / (111320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return { west: lng - dLng, south: lat - dLat, east: lng + dLng, north: lat + dLat };
}

// Overpass QL statements per OSM-backed category, parameterised by a
// spatial filter string `f` — `(around:radius,lat,lng)` for point and
// route-corridor lookups, `(south,west,north,east)` for viewport
// bounding-box lookups. One category definition drives all three.
function osmStatements(category: PoiCategory, f: string): string[] | null {
  switch (category) {
    case 'rest':
      // Build #77 (item 6): highway=services joins the query.
      // A large share of US interstate rest areas are mapped
      // as services (the OSM tag for a motorway service /
      // rest area, used heavily on US interstates — often the
      // ONLY tag on the area way), and the rest_area-only
      // query could never return them: no pin, no card, no
      // spoken heads-up for exactly the places the layer
      // exists for (Austin, Dec 16, 2026 — I-65 Indiana,
      // layer on, rest area passed in silence). A services
      // plaza that is really a truck stop can double up with
      // the bundled stop of the same name; the announcement
      // loop's same-spot dedupe already speaks a place once.
      return [
        `node["highway"="rest_area"]${f}`,
        `way["highway"="rest_area"]${f}`,
        `node["highway"="services"]${f}`,
        `way["highway"="services"]${f}`,
      ];
    case 'repair':
      return [
        `node["shop"="truck_repair"]${f}`,
        `way["shop"="truck_repair"]${f}`,
      ];
    case 'walmart':
      return [
        `node["brand:wikidata"="Q483551"]${f}`,
        `way["brand:wikidata"="Q483551"]${f}`,
        `node["name"~"^Walmart"]${f}`,
        `way["name"~"^Walmart"]${f}`,
      ];
    case 'parking':
      return [
        `node["amenity"="truck_parking"]${f}`,
        `way["amenity"="truck_parking"]${f}`,
        `node["amenity"="parking"]["hgv"="yes"]${f}`,
        `way["amenity"="parking"]["hgv"="yes"]${f}`,
      ];
    case 'tpc':
      return [
        `nwr["operator"~"Truck Parking Club",i]${f}`,
        `nwr["brand"~"Truck Parking Club",i]${f}`,
      ];
    case 'catscale':
      // Build #62: unreachable — the fetch functions answer
      // 'catscale' from the verified Casey's bundle before any
      // query is built. Returning null keeps it that way even
      // if a future caller builds a query directly.
      return null;
    case 'cameras':
    case 'incidents':
      // Build #67 (item 3): unreachable the same way — DOT
      // data, answered from the bundle / the incidents loader
      // before any query is built. Null keeps Overpass out of
      // it entirely.
      return null;
    case 'fuel':
      return [`node["amenity"="fuel"]${f}`, `way["amenity"="fuel"]${f}`];
    case 'bluebeacon':
      // Blue Beacon is a brand; OSM mappers tag the wash with the
      // brand and/or name (the CAT Scale pattern above). Regex
      // over nwr for this one brand only — the tpc precedent —
      // never a generic car_wash scan, which would badge every
      // wash in town as a Blue Beacon.
      // Build #85 (item 8): the three regexes are now ANCHORED
      // to amenity=car_wash. The unanchored form regex-tested
      // EVERY node/way/relation within the search radius —
      // far and away the slowest query in this file — and on
      // a busy Overpass server it queued past the app's
      // per-endpoint timeout on both endpoints, so the layer
      // honestly reported "couldn't load" while lighter
      // categories loaded (Austin, Dec 19, 2026, Joplin:
      // Blue Beacon + Truck Dealers failed, everything else
      // loaded; live check the same morning: the unanchored
      // query took 107 s wall on overpass-api.de). A Blue
      // Beacon is a truck wash — amenity=car_wash is how OSM
      // maps them — so the anchor keeps every real site and
      // drops the scan set to the washes alone. The brand
      // still has to match: an anchored wash is never badged
      // a Blue Beacon on the amenity alone.
      return [
        `node["amenity"="car_wash"]["brand"~"Blue Beacon",i]${f}`,
        `way["amenity"="car_wash"]["brand"~"Blue Beacon",i]${f}`,
        `node["amenity"="car_wash"]["name"~"Blue Beacon",i]${f}`,
        `way["amenity"="car_wash"]["name"~"Blue Beacon",i]${f}`,
        `node["amenity"="car_wash"]["operator"~"Blue Beacon",i]${f}`,
        `way["amenity"="car_wash"]["operator"~"Blue Beacon",i]${f}`,
      ];
    case 'distcenter':
      // Named warehouses are the best open-data proxy for distribution
      // centers; unnamed sheds would just be noise on the map.
      return [
        `node["building"="warehouse"]["name"]${f}`,
        `way["building"="warehouse"]["name"]${f}`,
      ];
    case 'dealers':
      // shop=truck where mapped, plus car-dealer objects carrying a
      // heavy-truck brand (how most big-rig dealers are tagged in OSM).
      // Build #85 (item 8): the brand scan is ANCHORED to
      // shop=car|truck. The old form — ["shop"] existence plus
      // the brand regex — regex-tested every shop of any kind
      // in the radius (every boutique and bakery), the second-
      // slowest query in this file, and it failed the same
      // morning Blue Beacon did (see the bluebeacon note).
      // Only car/truck dealers can carry a heavy-truck brand,
      // so the anchor loses nothing real.
      return [
        `node["shop"="truck"]${f}`,
        `way["shop"="truck"]${f}`,
        `node["shop"~"^(car|truck)$"]["brand"~"Peterbilt|Kenworth|Freightliner|Mack|Navistar|Volvo",i]${f}`,
        `way["shop"~"^(car|truck)$"]["brand"~"Peterbilt|Kenworth|Freightliner|Mack|Navistar|Volvo",i]${f}`,
      ];
    case 'construction':
      // Roads mapped as under construction in OSM. Ways return their
      // center point, which is where the pin + heads-up anchor.
      return [
        `node["highway"="construction"]${f}`,
        `way["highway"="construction"]${f}`,
      ];
    default:
      return null;
  }
}

function buildOsmQuery(statements: string[], limit: number): string {
  return `[out:json][timeout:30];(${statements.join(';')};);out center ${limit};`;
}

function osmQuery(category: PoiCategory, lat: number, lng: number, radiusM: number): string | null {
  const stmts = osmStatements(
    category,
    `(around:${radiusM},${lat.toFixed(5)},${lng.toFixed(5)})`,
  );
  return stmts ? buildOsmQuery(stmts, 200) : null;
}

// Viewport lookup: everything in the category inside a map region.
export function osmBboxQuery(category: PoiCategory, bbox: PoiBbox, limit = 300): string | null {
  const f = `(${bbox.south.toFixed(5)},${bbox.west.toFixed(5)},${bbox.north.toFixed(5)},${bbox.east.toFixed(5)})`;
  const stmts = osmStatements(category, f);
  return stmts ? buildOsmQuery(stmts, limit) : null;
}

// Route-corridor lookup: the category's statements repeated around each
// sampled point along the route, unioned into one query — a 500+ mile
// run gets coverage along its whole length, not just near the start.
export function osmCorridorQuery(
  category: PoiCategory,
  samples: { latitude: number; longitude: number }[],
  radiusM: number,
  limit = 600,
): string | null {
  if (samples.length === 0) return null;
  const all: string[] = [];
  for (const s of samples) {
    const stmts = osmStatements(
      category,
      `(around:${radiusM},${s.latitude.toFixed(5)},${s.longitude.toFixed(5)})`,
    );
    if (!stmts) return null;
    all.push(...stmts);
  }
  return buildOsmQuery(all, limit);
}

const FALLBACK_NAMES: Partial<Record<PoiCategory, string>> = {
  rest: 'Rest area',
  repair: 'Truck repair',
  walmart: 'Walmart',
  parking: 'Truck parking',
  tpc: 'Truck Parking Club',
  catscale: 'CAT Scale',
  fuel: 'Gas station',
  bluebeacon: 'Blue Beacon Truck Wash',
  distcenter: 'Distribution center',
  dealers: 'Truck dealership',
  cameras: 'Traffic camera',
  incidents: 'Traffic incident',
};

export interface OsmFetchResult {
  pois: Poi[];
  // null on success — including a genuine zero-result answer. A message
  // when the lookup itself failed, so the UI can honestly say "couldn't
  // load" instead of printing a fake "0 on map".
  error: string | null;
  // True when the caller cancelled the lookup (a newer pan/pick made it
  // stale). Aborted results must be dropped, never shown as an error.
  aborted?: boolean;
}

interface OverpassResult {
  elements: any[] | null;
  error: string | null;
  aborted: boolean;
}

// One Overpass round-trip with the app's identifying headers, the
// endpoint fallback, and cancellation. Every POI lookup — point,
// viewport, corridor — goes through here. Exported for the lane
// lookup in constants/osmLanes.ts (Build #80), which shares the
// endpoints, headers, and fallback discipline.
export async function postOverpass(
  query: string,
  externalSignal?: AbortSignal,
): Promise<OverpassResult> {
  let lastError = 'Map data lookup failed';
  for (const url of OVERPASS_ENDPOINTS) {
    // Build #85 (item 8): a capacity answer (429/502/503 —
    // "all query workers are busy, the request queue is
    // full") earns ONE retry of the SAME endpoint after a
    // short wait before the next endpoint gets its turn:
    // the Dec 19, 2026 failures were capacity rejections,
    // not bad queries, and the server's own advice is
    // "retry with backoff". The wait is abort-aware — a
    // stale lookup (newer pan/pick) still dies at once.
    for (let attempt = 0; attempt < 2; attempt++) {
      if (externalSignal?.aborted) return { elements: null, error: null, aborted: true };
      if (attempt > 0) {
        const waited = await new Promise<boolean>((resolve) => {
          const t = setTimeout(() => resolve(true), 5000);
          externalSignal?.addEventListener?.('abort', () => {
            clearTimeout(t);
            resolve(false);
          }, { once: true });
        });
        if (!waited) return { elements: null, error: null, aborted: true };
      }
      const controller = new AbortController();
      // Overpass queues requests when busy, and its own server-side cap is
      // 30s of execution — 45s per attempt leaves room for queue wait on
      // top of a full 30s run instead of dying just short, like the old
      // 30s cap did.
      const timer = setTimeout(() => controller.abort(), 45000);
      const onExternalAbort = () => controller.abort();
      externalSignal?.addEventListener?.('abort', onExternalAbort);
      try {
        const resp = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
            // Overpass rejects generic library user agents (okhttp etc.)
            // with HTTP 406 — the app must identify itself, per the
            // Overpass usage policy. Without this header EVERY lookup
            // failed and silently looked like "0 found".
            'User-Agent': 'HammerLaneCo/2.1',
          },
          body: `data=${encodeURIComponent(query)}`,
          signal: controller.signal,
        });
        if (!resp.ok) {
          lastError = `Map data server error (${resp.status})`;
          if (
            attempt === 0 &&
            (resp.status === 429 || resp.status === 502 || resp.status === 503)
          ) {
            continue; // capacity — the backoff retry above
          }
          break;
        }
        const data = await resp.json();
        return {
          elements: Array.isArray(data?.elements) ? data.elements : [],
          error: null,
          aborted: false,
        };
      } catch {
        if (externalSignal?.aborted) return { elements: null, error: null, aborted: true };
        lastError = 'Map data lookup timed out or failed';
        break;
      } finally {
        clearTimeout(timer);
        externalSignal?.removeEventListener?.('abort', onExternalAbort);
      }
    }
  }
  return { elements: null, error: lastError, aborted: false };
}

function elementsToPois(category: PoiCategory, elements: any[]): Poi[] {
  const seen = new Set<string>();
  const pois: Poi[] = [];
  for (const el of elements) {
    const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
    const lon = typeof el.lon === 'number' ? el.lon : el.center?.lon;
    if (typeof lat !== 'number' || typeof lon !== 'number') continue;
    const id = `osm-${category}-${el.type}-${el.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const tags: Record<string, string> = el.tags ?? {};
    const name =
      tags.name || FALLBACK_NAMES[category] || poiCategoryMeta(category).label;
    const cityState = [tags['addr:city'], tags['addr:state']]
      .filter(Boolean)
      .join(', ');
    // Build #64 (item 5): the element's own truck-capability
    // tags, captured for the fuel-pin split (see Poi.truckCapable).
    const truckCapable =
      String(tags.hgv ?? '').toLowerCase() === 'yes' ||
      String(tags.truck ?? '').toLowerCase() === 'yes';
    pois.push({
      id,
      category,
      name,
      latitude: lat,
      longitude: lon,
      detail: cityState || undefined,
      ...(truckCapable ? { truckCapable: true } : {}),
    });
  }
  return pois;
}

async function runOsmQuery(
  category: PoiCategory,
  query: string | null,
  externalSignal?: AbortSignal,
): Promise<OsmFetchResult> {
  if (!query) return { pois: [], error: null };
  const { elements, error, aborted } = await postOverpass(query, externalSignal);
  if (aborted) return { pois: [], error: null, aborted: true };
  if (error || !elements) {
    return { pois: [], error: error ?? 'Map data lookup failed' };
  }
  return { pois: elementsToPois(category, elements), error: null };
}

// ------------------------------------------------------------------
// Build #62: CAT Scale markers ONLY at verified Casey's truck
// stops (Austin, Dec 13, 2026). The bundle in
// data/caseysCatScales.json is the whole universe for this
// category: CAT Scale Company's official location list
// (catscale.com, Dec 13, 2026) filtered to locations whose host
// truck stop is a Casey's — 27 of 2,364 listed scales — and
// cross-checked against OpenStreetMap operator tags and
// truck-stop directories (research note:
// goals/geopro-trucker-app/hidden_files/
// caseys-truck-stops-research.md). A Casey's that could not be
// verified as a truck stop hosting a scale is NOT in the file
// and never gets a marker; neither does any other CAT Scale.

interface CaseysCatScaleEntry {
  name: string;
  catScaleNumber: number;
  address: string;
  city: string;
  state: string;
  zip: string;
  latitude: number;
  longitude: number;
}

const CASEYS_CAT_SCALES: CaseysCatScaleEntry[] = (
  caseysCatScalesJson as { locations: CaseysCatScaleEntry[] }
).locations;

function caseysCatScalePois(): Poi[] {
  return CASEYS_CAT_SCALES.map((e) => ({
    id: `caseys-catscale-${e.catScaleNumber}`,
    category: 'catscale' as PoiCategory,
    name: `${e.name} — CAT Scale`,
    latitude: e.latitude,
    longitude: e.longitude,
    detail: `${e.city}, ${e.state}`,
  }));
}

function caseysResult(filter: (p: Poi) => boolean): OsmFetchResult {
  return { pois: caseysCatScalePois().filter(filter), error: null };
}

// Build #67 (item 3): public DOT traffic cameras, bundled
// (data/trafficCams.json — assembled from states' published
// camera feeds; every image URL verified live at build time).
// The fetch functions answer from this bundle, CAT Scale
// pattern — no Overpass query exists for the category.
interface TrafficCamEntry {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  imageUrl: string;
  state: string;
  road: string;
}

// The bundled file is the research deliverable object
// ({ cameras: [...], incidentFeeds: [...] }); only the camera
// records are app data.
const TRAFFIC_CAMS: TrafficCamEntry[] = (
  trafficCamsJson as { cameras: TrafficCamEntry[] }
).cameras;

function trafficCamPois(): Poi[] {
  return TRAFFIC_CAMS.map((c) => ({
    // Ids are only unique WITHIN a state's feed (numeric ids
    // collide across states) — the POI id carries the state.
    id: `dotcam-${c.state}-${c.id}`,
    category: 'cameras' as PoiCategory,
    name: c.name || 'Traffic camera',
    latitude: c.latitude,
    longitude: c.longitude,
    detail: [c.road, c.state].filter(Boolean).join(' · '),
    imageUrl: c.imageUrl,
  }));
}

function camerasResult(filter: (p: Poi) => boolean): OsmFetchResult {
  return { pois: trafficCamPois().filter(filter), error: null };
}

// Build #78: bundled rest areas (data/restAreas.json — the
// Dec 16, 2026 sweep: 1,698 OSM rest_area records staged in
// the truck-stop bundle's record style). Through #77 the
// 'rest' category was LIVE-OVERPASS ONLY, so a rest area
// could be missed three ways that had nothing to do with the
// truck-stop bundle: OSM tagged it differently, the live
// query failed on a weak connection, or the corridor fetch
// never covered the stretch (Austin, Dec 16, 2026: an I-65
// Indiana rest area passed in silence with the layer ON).
// The bundle now rides under every live 'rest' answer the
// way bundled mile markers ride theirs — merged in, deduped
// against the live answer (same name within 0.15 mi, or any
// live pin within 0.03 mi — the sweep's own merge rules, so
// one physical area never draws twice; opposite-direction
// areas sit farther apart and stay separate). One deliberate
// difference from the mile-marker merge: when the live
// lookup FAILS, bundled records in range still answer, with
// no error — the layer has real local data to show, and the
// caller's error path discards pois wholesale, which is
// exactly the silence this bundle exists to end. The error
// only surfaces when neither source has anything in range.
interface RestAreaEntry {
  id: string;
  name: string;
  city: string;
  state: string;
  road: string;
  latitude: number;
  longitude: number;
}

const BUNDLED_REST_AREAS: RestAreaEntry[] =
  restAreasJson as RestAreaEntry[];

function bundledRestAreaPois(): Poi[] {
  return BUNDLED_REST_AREAS.map((r) => {
    const cityState = [r.city, r.state].filter(Boolean).join(', ');
    const detail = [r.road, cityState].filter(Boolean).join(' · ');
    return {
      id: r.id,
      category: 'rest' as PoiCategory,
      name: r.name || 'Rest area',
      latitude: r.latitude,
      longitude: r.longitude,
      ...(detail ? { detail } : {}),
    };
  });
}

function withBundledRestAreas(
  result: OsmFetchResult,
  filter: (p: Poi) => boolean,
): OsmFetchResult {
  const bundled = bundledRestAreaPois().filter(
    (b) =>
      filter(b) &&
      !result.pois.some((p) => {
        const d = distMeters(p.latitude, p.longitude, b.latitude, b.longitude);
        if (d <= 48) return true; // ~0.03 mi: the same point
        return (
          d <= 241 && // ~0.15 mi
          p.name.trim().toLowerCase() === b.name.trim().toLowerCase()
        );
      }),
  );
  if (result.error) {
    // Live failed: the bundle answers alone when it has
    // anything in range; otherwise the error stands.
    if (!bundled.length) return result;
    return { pois: bundled, error: null };
  }
  if (!bundled.length) return result;
  return { pois: [...result.pois, ...bundled], error: null };
}

// Fetch one OSM-backed category around a point. A failed lookup is
// reported as an error, never disguised as an empty result; POI layers
// are informational, so a failure must never break the map itself.
export async function fetchOsmPois(
  category: PoiCategory,
  latitude: number,
  longitude: number,
  radiusM = 40000,
  externalSignal?: AbortSignal,
): Promise<OsmFetchResult> {
  if (category === 'catscale') {
    return caseysResult(
      (p) => distMeters(latitude, longitude, p.latitude, p.longitude) <= radiusM,
    );
  }
  // Build #67 (item 3): cameras answer from the DOT bundle;
  // incidents have no static source (the map's own loader
  // merges live events into the store) — an empty, error-free
  // answer keeps the viewport loaders quiet.
  if (category === 'cameras') {
    return camerasResult(
      (p) => distMeters(latitude, longitude, p.latitude, p.longitude) <= radiusM,
    );
  }
  if (category === 'incidents') {
    return { pois: [], error: null };
  }
  const result = await runOsmQuery(
    category,
    osmQuery(category, latitude, longitude, radiusM),
    externalSignal,
  );
  // Build #78: bundled rest areas ride along (and answer
  // alone when the live lookup failed — see the bundle note).
  if (category === 'rest') {
    return withBundledRestAreas(
      result,
      (p) => distMeters(latitude, longitude, p.latitude, p.longitude) <= radiusM,
    );
  }
  return result;
}

// Fetch one OSM-backed category inside a map region — the "anywhere in
// the USA" lookup behind viewport loading.
export async function fetchOsmPoisBbox(
  category: PoiCategory,
  bbox: PoiBbox,
  externalSignal?: AbortSignal,
): Promise<OsmFetchResult> {
  if (category === 'catscale') {
    return caseysResult(
      (p) =>
        p.latitude >= bbox.south &&
        p.latitude <= bbox.north &&
        p.longitude >= bbox.west &&
        p.longitude <= bbox.east,
    );
  }
  // Build #67 (item 3): see fetchOsmPois.
  if (category === 'cameras') {
    return camerasResult(
      (p) =>
        p.latitude >= bbox.south &&
        p.latitude <= bbox.north &&
        p.longitude >= bbox.west &&
        p.longitude <= bbox.east,
    );
  }
  if (category === 'incidents') {
    return { pois: [], error: null };
  }
  const result = await runOsmQuery(category, osmBboxQuery(category, bbox), externalSignal);
  // Build #78: bundled rest areas ride along.
  if (category === 'rest') {
    return withBundledRestAreas(
      result,
      (p) =>
        p.latitude >= bbox.south &&
        p.latitude <= bbox.north &&
        p.longitude >= bbox.west &&
        p.longitude <= bbox.east,
    );
  }
  return result;
}

// Fetch one OSM-backed category along a route corridor: samples are
// points spaced along the route line, and one unioned query covers all
// of them, so stops near the far end of a long run load too.
export async function fetchOsmPoisAlongRoute(
  category: PoiCategory,
  samples: { latitude: number; longitude: number }[],
  radiusM = 25000,
  externalSignal?: AbortSignal,
): Promise<OsmFetchResult> {
  if (category === 'catscale') {
    return caseysResult((p) =>
      samples.some(
        (s) => distMeters(s.latitude, s.longitude, p.latitude, p.longitude) <= radiusM,
      ),
    );
  }
  // Build #67 (item 3): see fetchOsmPois.
  if (category === 'cameras') {
    return camerasResult((p) =>
      samples.some(
        (s) => distMeters(s.latitude, s.longitude, p.latitude, p.longitude) <= radiusM,
      ),
    );
  }
  if (category === 'incidents') {
    return { pois: [], error: null };
  }
  const result = await runOsmQuery(
    category,
    osmCorridorQuery(category, samples, radiusM),
    externalSignal,
  );
  // Build #78: bundled rest areas ride along — this corridor
  // path is the one the 5-mile rest-area announcement reads,
  // so the bundle now backs the spoken heads-up too, not
  // just the pins.
  if (category === 'rest') {
    return withBundledRestAreas(result, (p) =>
      samples.some(
        (s) => distMeters(s.latitude, s.longitude, p.latitude, p.longitude) <= radiusM,
      ),
    );
  }
  return result;
}

// ------------------------------------------------------------------
// Facility name labels (Build #40, Austin, Nov 23, 2026): the names
// of named facilities/businesses in the visible map area, drawn by
// the app itself at the buildings — Google's in-app hybrid labels
// proved too thin at arrival zoom (his PFG Lebanon road test: street
// names rendered, the warehouse itself stayed anonymous). Source is
// OpenStreetMap: any element carrying a real `name` — buildings,
// industrial sites (the Lebanon TN distribution row is mapped as
// industrial ways: "Performance Food Group" is right there), shops,
// offices, amenities. Honest limit, stated to Austin up front: only
// buildings present in the place data get names — no dataset names
// every building (NewCold's Lebanon IN warehouse, verified live
// Nov 23, 2026, is NOT named in OSM; its name reaches the map via
// the destination label instead).

export interface FacilityLabel {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

export interface FacilityLabelsResult {
  labels: FacilityLabel[];
  // null on success — including a genuine zero-result answer.
  error: string | null;
  aborted?: boolean;
}

// Named-place statements for a viewport box. Ways dominate (a
// building or an industrial site is a polygon; `out center` lands
// the label at its middle); nodes cover point-mapped businesses.
function facilityLabelQuery(bbox: PoiBbox, limit = 150): string {
  const f = `(${bbox.south.toFixed(5)},${bbox.west.toFixed(5)},${bbox.north.toFixed(5)},${bbox.east.toFixed(5)})`;
  const stmts = [
    `way["building"]["name"]${f}`,
    `node["amenity"]["name"]${f}`,
    `way["amenity"]["name"]${f}`,
    `node["shop"]["name"]${f}`,
    `way["shop"]["name"]${f}`,
    `node["industrial"]["name"]${f}`,
    `way["industrial"]["name"]${f}`,
    `node["office"]["name"]${f}`,
    `way["office"]["name"]${f}`,
    `node["man_made"]["name"]${f}`,
    `way["man_made"]["name"]${f}`,
  ];
  return `[out:json][timeout:30];(${stmts.join(';')};);out center ${limit};`;
}

// ------------------------------------------------------------------
// Truck-entrance SUGGESTION (Build #40 — Austin explicitly
// reopened this on Nov 23, 2026: "Try again for truck entrance").
//
// History, because it dictates the design: Build #14 shipped an
// auto-detected "Truck entrance" flag whose selection accepted
// generic entrance nodes and a service-drive-junction fallback.
// It fired at Austin's rural HOME destination (Hughesville, MO)
// and he ordered it removed the same day (Build #15). This
// version is engineered against that failure:
//  - The caller only asks when a verified FACILITY context
//    exists for the destination (a geocoder-verified facility
//    name — a home address never qualifies).
//  - A candidate must be STRONG: a gate node sitting on/near a
//    service-way's geometry (the drive a truck actually uses),
//    or an entrance node tagged for delivery/service/HGV use.
//    Generic entrances and road junctions — the #14 classes
//    that fired at his house — are not candidates at all.
//  - Ambiguity is silence: candidates cluster at 75 m; anything
//    other than exactly ONE cluster returns null.
//  - The result is a SUGGESTION, rendered as a question, and
//    the driver's saved check-in always supersedes it.
// Silence over a wrong guess, everywhere.

export interface EntranceSuggestion {
  latitude: number;
  longitude: number;
  kind: 'gate' | 'entrance';
}

export interface EntranceFetchResult {
  suggestion: EntranceSuggestion | null;
  error: string | null;
  aborted?: boolean;
}

const ENTRANCE_RADIUS_M = 500;
// A suggestion on top of the destination flag is not a
// suggestion — it must be a distinct spot (> 40 m, the #14 rule).
const ENTRANCE_MIN_DEST_M = 40;
// A gate counts only when it sits on (or within 30 m of) a
// service way's geometry — a gate on a fence line to nowhere
// is not a truck entrance.
const GATE_NEAR_SERVICE_M = 30;
// Candidates within 75 m of each other are one spot.
const ENTRANCE_CLUSTER_M = 75;

function distMeters(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const R = 6371000;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) *
      Math.cos((bLat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// Point-to-polyline distance in meters, local flat frame — the
// same projection projectOntoRoute uses in activeRoute.ts.
function distToWayMeters(
  lat: number,
  lng: number,
  coords: { lat: number; lon: number }[],
): number {
  if (coords.length === 0) return Infinity;
  const cosLat = Math.cos((lat * Math.PI) / 180);
  let best = Infinity;
  const px = (c: { lat: number; lon: number }) => ({
    x: (c.lon - lng) * cosLat * 111320,
    y: (c.lat - lat) * 111320,
  });
  if (coords.length === 1) {
    const a = px(coords[0]);
    return Math.sqrt(a.x * a.x + a.y * a.y);
  }
  for (let i = 1; i < coords.length; i++) {
    const a = px(coords[i - 1]);
    const b = px(coords[i]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? -(a.x * dx + a.y * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const d = Math.sqrt((a.x + t * dx) ** 2 + (a.y + t * dy) ** 2);
    if (d < best) best = d;
  }
  return best;
}

interface EntrancePieces {
  gates: { latitude: number; longitude: number }[];
  // Entrances pre-filtered to the strong tag classes.
  entrances: { latitude: number; longitude: number }[];
  serviceWays: { lat: number; lon: number }[][];
}

// The selection itself — pure, so it can be exercised against
// live data outside the app. Returns the single strong,
// unambiguous candidate, or null (silence).
export function pickEntranceSuggestion(
  dest: { latitude: number; longitude: number },
  pieces: EntrancePieces,
): EntranceSuggestion | null {
  const strong: EntranceSuggestion[] = [];
  for (const g of pieces.gates) {
    const nearService = pieces.serviceWays.some(
      (w) => distToWayMeters(g.latitude, g.longitude, w) <= GATE_NEAR_SERVICE_M,
    );
    if (nearService) strong.push({ ...g, kind: 'gate' });
  }
  for (const e of pieces.entrances) {
    strong.push({ ...e, kind: 'entrance' });
  }
  const inRange = strong.filter((c) => {
    const d = distMeters(dest.latitude, dest.longitude, c.latitude, c.longitude);
    return d > ENTRANCE_MIN_DEST_M && d <= ENTRANCE_RADIUS_M;
  });
  if (inRange.length === 0) return null;
  // Cluster at 75 m: one cluster or silence.
  const clusters: EntranceSuggestion[][] = [];
  for (const c of inRange) {
    const home = clusters.find((cl) =>
      cl.some(
        (k) =>
          distMeters(k.latitude, k.longitude, c.latitude, c.longitude) <=
          ENTRANCE_CLUSTER_M,
      ),
    );
    if (home) home.push(c);
    else clusters.push([c]);
  }
  if (clusters.length !== 1) return null;
  const only = clusters[0];
  only.sort(
    (a, b) =>
      distMeters(dest.latitude, dest.longitude, a.latitude, a.longitude) -
      distMeters(dest.latitude, dest.longitude, b.latitude, b.longitude),
  );
  return only[0];
}

export async function fetchEntranceSuggestion(
  latitude: number,
  longitude: number,
  externalSignal?: AbortSignal,
): Promise<EntranceFetchResult> {
  const around = `(around:${ENTRANCE_RADIUS_M},${latitude.toFixed(5)},${longitude.toFixed(5)})`;
  const query =
    `[out:json][timeout:25];(` +
    `node["barrier"~"^(gate|lift_gate)$"]${around};` +
    `node["entrance"]${around};` +
    `way["highway"="service"]${around};` +
    `);out geom 200;`;
  const { elements, error, aborted } = await postOverpass(query, externalSignal);
  if (aborted) return { suggestion: null, error: null, aborted: true };
  if (error || !elements) {
    return { suggestion: null, error: error ?? 'Map data lookup failed' };
  }
  const pieces: EntrancePieces = { gates: [], entrances: [], serviceWays: [] };
  for (const el of elements) {
    const tags: Record<string, string> = el.tags ?? {};
    if (el.type === 'node' && typeof el.lat === 'number' && typeof el.lon === 'number') {
      if (tags.barrier === 'gate' || tags.barrier === 'lift_gate') {
        pieces.gates.push({ latitude: el.lat, longitude: el.lon });
      } else if (tags.entrance !== undefined) {
        // Strong entrance classes only: delivery/service
        // entrances, or any entrance explicitly tagged for
        // goods vehicles. entrance=main/yes/etc. — the classes
        // that fired at Austin's house in #14 — never qualify.
        const ev = String(tags.entrance).toLowerCase();
        const hgv = String(tags.hgv ?? '').toLowerCase();
        if (
          ev === 'delivery' ||
          ev === 'service' ||
          hgv === 'yes' ||
          hgv === 'designated' ||
          hgv === 'permissive'
        ) {
          pieces.entrances.push({ latitude: el.lat, longitude: el.lon });
        }
      }
    } else if (el.type === 'way' && Array.isArray(el.geometry)) {
      const coords = el.geometry
        .filter(
          (p: any) => typeof p?.lat === 'number' && typeof p?.lon === 'number',
        )
        .map((p: any) => ({ lat: p.lat, lon: p.lon }));
      if (coords.length > 1) pieces.serviceWays.push(coords);
    }
  }
  return {
    suggestion: pickEntranceSuggestion({ latitude, longitude }, pieces),
    error: null,
  };
}

export async function fetchFacilityLabels(
  bbox: PoiBbox,
  externalSignal?: AbortSignal,
): Promise<FacilityLabelsResult> {
  const { elements, error, aborted } = await postOverpass(
    facilityLabelQuery(bbox),
    externalSignal,
  );
  if (aborted) return { labels: [], error: null, aborted: true };
  if (error || !elements) {
    return { labels: [], error: error ?? 'Map data lookup failed' };
  }
  const seen = new Set<string>();
  const labels: FacilityLabel[] = [];
  for (const el of elements) {
    const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
    const lon = typeof el.lon === 'number' ? el.lon : el.center?.lon;
    if (typeof lat !== 'number' || typeof lon !== 'number') continue;
    const name = String(el.tags?.name ?? '').trim();
    // A label is a NAME — never a bare number or a ref.
    if (!name || /^\d+$/.test(name)) continue;
    // Same name at (nearly) the same spot is one label, however
    // many OSM elements repeat it (a site way + its building way).
    const key = `${name.toLowerCase()}|${lat.toFixed(3)},${lon.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    labels.push({
      id: `faclabel-${el.type}-${el.id}`,
      name,
      latitude: lat,
      longitude: lon,
    });
  }
  return { labels, error: null };
}

