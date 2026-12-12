import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Speech from 'expo-speech';
import { useAudioPlayer } from 'expo-audio';
import {
  activateKeepAwakeAsync,
  deactivateKeepAwake,
} from 'expo-keep-awake';
import Constants from 'expo-constants';
import tzLookup from 'tz-lookup';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Easing,
  Image,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { AmenityChips } from '@/components/AmenityChips';
import { CockpitDash, DASH_WINDSHIELD_FRAC } from '@/components/CockpitDash';
import { GoogleMapDisplay } from '@/components/GoogleMapDisplay';
import { GroundViewLink } from '@/components/GroundView';
import {
  enterPip,
  getWindowState,
  isInPip,
  setPipArmed,
  subscribePipModeChanged,
} from '../../modules/hammerlane-pip';
import {
  duckOtherAudio,
  releaseDuckedAudio,
} from '../../modules/hammerlane-voice';
import { subscribeSatelliteStatus } from '../../modules/hammerlane-gnss';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  DEFAULT_NAV_OPTIONS,
  GHOST_IMAGES,
  GHOST_ORDER,
  googleNavMarkerImage,
  googleNavMarkerSmokeImage,
  GOOGLE_GHOST_IMAGES,
  GOOGLE_NAV_MARKER_PACMAN_CLOSED,
  loadNavOptions,
  markerKindFor,
  NEON_ROUTE_HEXES,
  PACMAN_CLOSED_IMAGE,
  saveNavOptions,
  SMOKE_PUFF_IMAGE,
  truckArtForwardOffsetDeg,
  truckMakeImage,
  type GhostName,
  type NavOptions,
  type TruckMake,
} from '@/constants/navOptions';
import {
  DEFAULT_THEME_SETTINGS,
  loadThemeSettings,
  type ThemeSettings,
} from '@/constants/themeSettings';
import {
  bearingDeg,
  buildActiveRoute,
  clearActiveRoute,
  coordAtAlong,
  getActiveRoute,
  projectOntoRoute,
  sampleAlongRoute,
  setActiveRoute,
  ALONG_ROUTE_TOLERANCE_MI,
  type RouteCoord,
} from '@/constants/activeRoute';
import {
  checkRouteLowBridges,
  lowBridgesForCoords,
  truckHeightM,
  type LowBridgeCandidate,
  type LowBridgePoint,
} from '@/constants/lowBridges';
import { takePendingNav } from '@/constants/pendingNav';
import {
  clearHome,
  isSameHome,
  loadHome,
  makeHomePlace,
  saveHome,
  type HomePlace,
} from '@/constants/home';
import { setInPip as setSharedInPip } from '@/constants/pipState';
import { setNavBannerUp as setSharedNavBannerUp } from '@/constants/navBanner';
import { requestRouteHome, takeRouteHomeRequest } from '@/constants/routeHome';
import {
  bboxAround,
  fetchEntranceSuggestion,
  fetchFacilityLabels,
  fetchOsmPois,
  fetchOsmPoisAlongRoute,
  fetchOsmPoisBbox,
  loadPoiLayers,
  POI_CATEGORIES,
  poiCategoryMeta,
  savePoiLayers,
  type EntranceSuggestion,
  type FacilityLabel,
  type Poi,
  type PoiBbox,
  type PoiCategory,
  type PoiLayerPrefs,
} from '@/constants/poi';
import {
  checkInKey,
  findCheckIn,
  loadCheckIns,
  loadEntranceSuppressions,
  removeCheckIn,
  saveCheckIns,
  saveEntranceSuppressions,
  upsertCheckIn,
  type CheckInMap,
  type CheckInPoint,
} from '@/constants/checkin';
import {
  loadRouteSettings,
  saveRouteSettings,
  type RouteSettings,
  type StripReadout,
} from '@/constants/routeSettings';
import { fetchHereRoute } from '@/constants/hereRouting';
import { fetchGoogleRoute } from '@/constants/googleRouting';
import {
  loadRecentAddresses,
  pushRecentAddress,
  removeRecentAddress,
  saveRecentAddresses,
  type RecentAddress,
} from '@/constants/recentAddresses';
import { setCleanHidden } from '@/constants/cleanMap';
import { colors, spacing } from '@/constants/theme';
import {
  addFix,
  endTrip as endTripLog,
  getTripLog,
  ilCollarCountyAt,
  loadTripLog,
  startTrip as startTripLog,
  stateAbbrAt,
  stateName,
  type TripRecord,
} from '@/constants/tripLog';
import {
  addOdometerFix,
  loadOdometer,
  resetOdometer,
} from '@/constants/odometer';
import {
  HAZARD_ICONS,
  HAZARD_KINDS,
  HAZARD_LABELS,
  HAZARD_TTL_MS,
  loadHazards,
  pruneHazards,
  saveHazards,
  type HazardKind,
  type HazardReport,
} from '@/constants/hazards';
import truckStopsJson from '@/data/truckStops.json';
import { parkingSize, type TruckStop, type WeighStation } from '@/data/types';
import weighStationsJson from '@/data/weighStations.json';
import {
  getWeighStatus,
  postWeighReport,
  refreshWeighStatuses,
  weighStatusAgeText,
} from '@/constants/weighStatus';
import {
  loadLastDiagnosticError,
  recordDiagnosticError,
  recordVoiceFailure,
  recordVoiceProbe,
  recordVoiceSuccess,
  type DiagnosticError,
} from '@/constants/diagnostics';
import {
  startBackgroundLocation,
  stopBackgroundLocation,
} from '@/constants/navBackground';
import {
  clearNavSession,
  downsampleCoords,
  loadNavSession,
  resumableNavSession,
  saveNavSession,
  type NavSession,
} from '@/constants/navSession';

interface SavedPlace {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  // Build #39: when the geocoder verified a named FACILITY at
  // this spot (Esri POI tier), its business name rides along —
  // the destination card leads with it and the map pin carries
  // it, so the driver can tell WHICH building is his at the
  // gate (Austin's Lebanon TN road test, Nov 23, 2026). Never
  // set from a guess: only a tier-verified place match fills it.
  facilityName?: string;
  // Build #39: the street number from the searched address
  // ("825"), shown big on the pin label with (or without) the
  // facility name. Null/absent for numberless place searches.
  streetNumber?: string;
  // Build #55 (Austin, Dec 8, 2026): the geocoder's own name
  // for the resolved place ("Lake City, FL") and, for
  // numbered addresses that only matched approximately, how
  // approximate the pin is ('street' / 'city'). The
  // destination card shows both — see GeocodeResult.
  resolvedLabel?: string;
  approx?: 'street' | 'city';
  // Build #52 (Austin, Dec 9, 2026): the full resolved street
  // address as the winning geocoder tier spells it ("19744
  // McCurdy Rd, Hughesville, MO 65334") — the destination card
  // shows it verbatim so the driver sees where the pin REALLY
  // is before routing. See GeocodeResult.
  resolvedAddress?: string;
}

// Build #39: what an address search resolves to — the point,
// plus the verified facility name when a tier found a named
// place there, plus the searched street number for the pin
// label. facilityName is only ever a name a geocoder tier
// actually returned for that spot — never constructed here.
type GeocodeResult = {
  latitude: number;
  longitude: number;
  facilityName?: string;
  streetNumber?: string | null;
  // Build #55 (Austin, Dec 8, 2026): the resolved place as
  // the geocoder names it ("Lake City, FL") — the
  // destination card leads with it so a wrong match is
  // visible at a glance instead of hiding behind the typed
  // text and a bare "Address found."
  resolvedLabel?: string;
  // Build #55: set when the pin approximates a numbered
  // address ('street' = right street, number dropped;
  // 'city' = city-center last resort). The card labels
  // those honestly instead of claiming the address was
  // found. Absent = exact match (or a place/city search,
  // where the resolved label speaks for itself).
  approx?: 'street' | 'city';
  // Build #52 (Austin, Dec 9, 2026 — "I need the entire
  // country to be correct when I put in a address"): the
  // full resolved address from the winning tier, street +
  // city + state + ZIP. For an exact hit it is the address
  // itself; for an approximate hit it is the closest match
  // the card names after "Couldn't pin the exact address —
  // closest match:". Every tier now returns it; a search
  // result without one is a bug, not a style.
  resolvedAddress?: string;
  // Build #54: rooftop-grade provenance rides along (see
  // TierHit) — a picker candidate the driver taps gets the
  // same facility treatment as a direct pin, which needs to
  // know whether the point may move to a facility centroid.
  rooftop?: boolean;
};

// MapLibre (OpenStreetMap-based) — no Google Maps platform anywhere.
// MapLibre has no web implementation — only load it on native.
let MapLibreMap: any = null;
let MLCamera: any = null;
let MLMarker: any = null;
let MLGeoJSONSource: any = null;
let MLLayer: any = null;
let MLUserLocation: any = null;
if (Platform.OS !== 'web') {
  const ml = require('@maplibre/maplibre-react-native');
  MapLibreMap = ml.Map;
  MLCamera = ml.Camera;
  MLMarker = ml.Marker;
  MLGeoJSONSource = ml.GeoJSONSource;
  MLLayer = ml.Layer;
  MLUserLocation = ml.UserLocation;
}

// Road overlay history: build #26 (Larry, I-74 drive) added a
// VECTOR overlay — OpenFreeMap's free OpenMapTiles planet tiles
// (no key; TileJSON at tiles.openfreemap.org/planet, source
// maxzoom 14, verified live Nov 12, 2026) — because both base
// styles are RASTER and baked-in raster roads can't be recolored
// per road class. #26 drew only interstates, bright blue; #27
// thinned/muted them after the blue blobbed at interchanges.
// Build #29 (Austin, Nov 16, 2026, I-70 road test): "get rid of
// all this blue stuff we really don't need it… show all the roads
// in the area… colored roads NEON so we can see them clear." The
// blue interstate overlay is GONE. The overlay now draws EVERY
// road class from the same `transportation` layer, each in a
// bright neon color over a thin dark casing, so the whole road
// network reads at a glance on either base style: motorways neon
// yellow, trunks neon orange, primaries neon pink, secondaries
// neon cyan, local streets (tertiary / minor / service) bright
// white. Widths are slimmer than the old blue (its width was half
// the interchange knot). The GREEN route line (#29) and the
// markers are component children and still render above these;
// his interstate is identified by the repeated shield badges on
// the route (denser in #29), not by a blue flood.
// Build #33 (Austin, Nov 21, 2026, satellite screenshot): "The
// interstates I noticed are yellow — let's change that to blue,
// and then we'll change all highways to yellow." New scheme:
// motorways (interstates) BLUE #2979FF; every other highway
// class — trunk, primary, secondary — the neon YELLOW #FFEA00
// the motorways used to wear (widths still rank them: trunk
// widest, then primary, then secondary). Local streets
// (tertiary / minor / service) are not highways and stay bright
// white. This is the road NETWORK only — the navigation route
// line keeps its own picked color and Solid/Dots treatment.
const OFM_ROADS_SOURCE = {
  type: 'vector',
  url: 'https://tiles.openfreemap.org/planet',
  attribution: '© OpenMapTiles © OpenStreetMap contributors',
};
// [zoom, core width] stops per class, low class first so the big
// roads draw on top of the small ones.
const NEON_ROAD_CLASSES: {
  id: string;
  classes: string[];
  color: string;
  opacity: number;
  widths: [number, number][];
}[] = [
  {
    // Build #33 full scheme (Austin, Nov 21 ~5:46 PM CT):
    // railroads muted brown-gray — distinct, never competing.
    id: 'rail',
    classes: ['rail'],
    color: '#8D7B68',
    opacity: 0.7,
    widths: [[5, 0.3], [8, 0.5], [11, 0.8], [13, 1.1], [15, 1.6], [17, 2.4]],
  },
  {
    // One-lane / smallest roads: pale tan, thinner than before.
    id: 'minor',
    classes: ['minor', 'service'],
    color: '#D9CDB8',
    opacity: 0.55,
    widths: [[5, 0.25], [8, 0.4], [11, 0.7], [13, 1.1], [15, 1.8], [17, 2.9]],
  },
  {
    // Tertiary: soft gray, a touch thinner than the old white.
    id: 'tertiary',
    classes: ['tertiary'],
    color: '#DADADA',
    opacity: 0.8,
    widths: [[5, 0.35], [8, 0.6], [11, 1], [13, 1.6], [15, 2.6], [17, 4.3]],
  },
  {
    // Rural highways: light tan — related to the highways'
    // yellow but quieter (Austin's scheme).
    id: 'secondary',
    classes: ['secondary'],
    color: '#E8CF9A',
    opacity: 0.9,
    widths: [[5, 0.5], [8, 0.9], [11, 1.6], [13, 2.4], [15, 3.8], [17, 6.2]],
  },
  {
    // Rural highways, upper tier: softer yellow.
    id: 'primary',
    classes: ['primary'],
    color: '#F2D06B',
    opacity: 0.95,
    widths: [[5, 0.6], [8, 1.1], [11, 1.9], [13, 2.9], [15, 4.6], [17, 7.4]],
  },
  {
    id: 'trunk',
    classes: ['trunk'],
    // Build #33: orange → yellow (all highways yellow, see above).
    color: '#FFEA00',
    opacity: 1,
    widths: [[5, 0.7], [8, 1.3], [11, 2.2], [13, 3.3], [15, 5.2], [17, 8.4]],
  },
  {
    id: 'motorway',
    classes: ['motorway'],
    // Build #33: yellow → BLUE (interstates blue, see above).
    color: '#2979FF',
    opacity: 1,
    widths: [[5, 0.8], [8, 1.5], [11, 2.5], [13, 3.8], [15, 6], [17, 9.5]],
  },
];
function roadWidthStops(
  widths: [number, number][],
  add: number,
): (string | number | string[])[] {
  const stops: (string | number | string[])[] = [
    'interpolate',
    ['linear'],
    ['zoom'],
  ];
  for (const [z, w] of widths) {
    stops.push(z, Math.round((w + add) * 10) / 10);
  }
  return stops;
}
const ROADS_OVERLAY_LAYERS = NEON_ROAD_CLASSES.flatMap((c) => {
  const filter =
    c.classes.length === 1
      ? ['==', ['get', 'class'], c.classes[0]]
      : ['in', ['get', 'class'], ['literal', c.classes]];
  const casing = {
    id: `roads-${c.id}-casing`,
    type: 'line',
    source: 'ofmRoads',
    'source-layer': 'transportation',
    filter,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#000000',
      'line-opacity': 0.45,
      'line-width': roadWidthStops(c.widths, 1.6),
    },
  };
  const core = {
    id: `roads-${c.id}`,
    type: 'line',
    source: 'ofmRoads',
    'source-layer': 'transportation',
    filter,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': c.color,
      'line-opacity': c.opacity,
      'line-width': roadWidthStops(c.widths, 0),
    },
  };
  return [casing, core];
});

const OSM_STYLE = {
  version: 8,
  sources: {
    base: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      // OSM serves tiles to z19; past that the map scales these up
      // (overzoom) instead of requesting tiles that don't exist.
      maxzoom: 19,
      attribution: '© OpenStreetMap contributors',
    },
    ofmRoads: OFM_ROADS_SOURCE,
  },
  layers: [
    { id: 'base', type: 'raster', source: 'base' },
    ...ROADS_OVERLAY_LAYERS,
  ],
};

const SAT_STYLE = {
  version: 8,
  sources: {
    sat: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      // Esri imagery tops out around z19; overzoom scales from there.
      maxzoom: 19,
      attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
    },
    // Build #33 (Austin, Nov 21): the Esri World_Transportation
    // reference overlay that used to sit here is GONE. Its road
    // shields are painted INTO the raster tiles, rotated to lie
    // along the road — on I-20 East they rendered sideways next
    // to the route line, and Austin circled one: "remove those
    // ones that are sideways." Painted tile shields can't be
    // un-rotated or filtered, so the overlay goes. What
    // identifies the road in satellite view now: the app's own
    // screen-upright shield badges on the route line (they never
    // rotate), the "On I-20 East" current-road banner, the neon
    // roads overlay below, and the place labels layer here.
    // Trade-off, accepted by the request: Esri's painted street
    // names over the imagery go with the overlay.
    labels: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 19,
    },
    // Build #29: neon all-roads overlay (see the note at
    // OFM_ROADS_SOURCE) — drawn over the Esri hybrid stack.
    ofmRoads: OFM_ROADS_SOURCE,
  },
  layers: [
    { id: 'sat', type: 'raster', source: 'sat' },
    // Esri's hybrid stack, minus the transportation overlay
    // (build #33 — its tile-painted shields rendered sideways;
    // see the source note above). The boundaries/places labels
    // sit on top of the imagery. Route line, markers and pins
    // are component children and still render above all of these.
    { id: 'labels', type: 'raster', source: 'labels' },
    ...ROADS_OVERLAY_LAYERS,
  ],
};

// Build #30 (item 10): the NIGHT base, so the standard map goes
// properly dark after sunset instead of glaring white in a dark
// cab. Active while the night-mode setting says so (auto =
// sun-based at the truck's position, or forced from the Map's
// moon button / More tab). The hybrid (satellite) base is
// unaffected — imagery is already dark-friendly.
// Build #32: CARTO keyed its formerly free basemap CDN — the
// dark_all raster now returns an "API KEY REQUIRED" watermark
// tile instead of map imagery (Austin's first-open screenshot
// of build #31, Nov 20, 2026). The night base is now a DARK
// VECTOR style drawn from the same keyless OpenFreeMap planet
// tiles the neon roads overlay already uses (verified live
// Nov 20, 2026: TileJSON + glyphs both serve keyless): near-
// black land, deep-blue water, muted parks/buildings, pale
// place + water labels, and the neon roads overlay on top.
// No paid key anywhere; attribution is OpenMapTiles/OSM now.
const NIGHT_STYLE = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    ofmRoads: OFM_ROADS_SOURCE,
  },
  layers: [
    {
      id: 'night-bg',
      type: 'background',
      paint: { 'background-color': '#0A0D12' },
    },
    {
      id: 'night-park',
      type: 'fill',
      source: 'ofmRoads',
      'source-layer': 'park',
      paint: { 'fill-color': '#0E1B12', 'fill-opacity': 0.9 },
    },
    {
      id: 'night-landcover-wood',
      type: 'fill',
      source: 'ofmRoads',
      'source-layer': 'landcover',
      filter: ['==', ['get', 'class'], 'wood'],
      paint: { 'fill-color': '#0C1710', 'fill-opacity': 0.8 },
    },
    {
      id: 'night-landcover-grass',
      type: 'fill',
      source: 'ofmRoads',
      'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['grass', 'meadow']]],
      paint: { 'fill-color': '#0E1A12', 'fill-opacity': 0.7 },
    },
    {
      id: 'night-water',
      type: 'fill',
      source: 'ofmRoads',
      'source-layer': 'water',
      filter: ['!=', ['get', 'brunnel'], 'tunnel'],
      paint: { 'fill-color': '#0A2438' },
    },
    {
      id: 'night-waterway',
      type: 'line',
      source: 'ofmRoads',
      'source-layer': 'waterway',
      filter: ['!=', ['get', 'brunnel'], 'tunnel'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#0A2438',
        'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.4, 13, 1.6, 17, 4],
      },
    },
    {
      id: 'night-aeroway',
      type: 'fill',
      source: 'ofmRoads',
      'source-layer': 'aeroway',
      filter: ['==', ['geometry-type'], 'Polygon'],
      paint: { 'fill-color': '#141A24' },
    },
    {
      id: 'night-building',
      type: 'fill',
      source: 'ofmRoads',
      'source-layer': 'building',
      minzoom: 13,
      paint: { 'fill-color': '#161C26', 'fill-outline-color': '#232B38' },
    },
    {
      id: 'night-boundary',
      type: 'line',
      source: 'ofmRoads',
      'source-layer': 'boundary',
      filter: ['<=', ['get', 'admin_level'], 4],
      layout: { 'line-join': 'round' },
      paint: {
        'line-color': '#3A4356',
        'line-dasharray': [3, 2],
        'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.4, 10, 1.1],
      },
    },
    ...ROADS_OVERLAY_LAYERS,
    {
      id: 'night-water-name',
      type: 'symbol',
      source: 'ofmRoads',
      'source-layer': 'water_name',
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Italic'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 8, 9, 15, 13],
      },
      paint: {
        'text-color': '#7FB2D9',
        'text-halo-color': '#0A0D12',
        'text-halo-width': 1.2,
      },
    },
    {
      id: 'night-road-name',
      type: 'symbol',
      source: 'ofmRoads',
      'source-layer': 'transportation_name',
      minzoom: 12,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 12, 9, 16, 13],
        'symbol-placement': 'line',
      },
      paint: {
        'text-color': '#9AA7B8',
        'text-halo-color': '#0A0D12',
        'text-halo-width': 1.2,
      },
    },
    {
      id: 'night-place',
      type: 'symbol',
      source: 'ofmRoads',
      'source-layer': 'place',
      filter: [
        'in',
        ['get', 'class'],
        ['literal', ['city', 'town', 'village', 'hamlet', 'suburb', 'neighbourhood']],
      ],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Regular'],
        'text-size': [
          'interpolate',
          ['linear'],
          ['zoom'],
          4,
          10,
          10,
          13,
          15,
          16,
        ],
        'text-max-width': 8,
      },
      paint: {
        'text-color': '#CFD8E3',
        'text-halo-color': '#0A0D12',
        'text-halo-width': 1.4,
      },
    },
  ],
};

// Build #30 (item 10): is it night at this place and moment?
// Standard NOAA solar approximation — sunrise/sunset in local
// hours from the date + coordinates, good to a few minutes,
// which is all a day/night map switch needs. Polar day/night and
// a missing position fall back to plain clock hours.
function isNightAt(date: Date, lat: number, lng: number): boolean {
  const hour = date.getHours() + date.getMinutes() / 60;
  if (!isFinite(lat) || !isFinite(lng)) return hour < 6 || hour >= 19;
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86400000);
  const lngHour = lng / 15;
  const calc = (isSunrise: boolean): number | null => {
    const t = dayOfYear + ((isSunrise ? 6 : 18) - lngHour) / 24;
    const meanAnom = 0.9856 * t - 3.289;
    let sunLng =
      meanAnom +
      1.916 * Math.sin((meanAnom * Math.PI) / 180) +
      0.02 * Math.sin(((2 * meanAnom) * Math.PI) / 180) +
      282.634;
    sunLng = ((sunLng % 360) + 360) % 360;
    let ra =
      (Math.atan(0.91764 * Math.tan((sunLng * Math.PI) / 180)) * 180) /
      Math.PI;
    ra = ((ra % 360) + 360) % 360;
    ra += Math.floor(sunLng / 90) * 90 - Math.floor(ra / 90) * 90;
    ra /= 15;
    const sinDec = 0.39782 * Math.sin((sunLng * Math.PI) / 180);
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosH =
      (Math.cos((90.833 * Math.PI) / 180) -
        sinDec * Math.sin((lat * Math.PI) / 180)) /
      (cosDec * Math.cos((lat * Math.PI) / 180));
    if (cosH > 1 || cosH < -1) return null; // sun never sets / never rises
    let h = (Math.acos(cosH) * 180) / Math.PI;
    if (isSunrise) h = 360 - h;
    h /= 15;
    const meanTime = h + ra - 0.06571 * t - 6.622;
    const utc = meanTime - lngHour;
    const tzOffsetH = -date.getTimezoneOffset() / 60;
    return (((utc + tzOffsetH) % 24) + 24) % 24;
  };
  const sunrise = calc(true);
  const sunset = calc(false);
  if (sunrise === null || sunset === null) return hour < 6 || hour >= 19;
  return hour < sunrise || hour >= sunset;
}

// Build #26: MapLibre RN's region-change events carry the map's
// bearing as `bearing` (MLRNMapView.makeViewState puts "bearing",
// "center", "zoom", "pitch" into the payload) — there is NO
// `heading` key. The region handlers read `heading` from build #19
// through #25, so mapHeading / mapHeadingRef NEVER updated and sat
// at 0 (north-up) forever: the follow camera rotated the map
// course-up correctly, but the truck marker's counter-rotation
// (course − map bearing) subtracted a bearing that was always 0,
// so the cutout rendered rotated by the full course — pointing
// west across a vertical road on Larry's I-74 drive (course
// 295°). Read `bearing` first; the legacy `heading` keys stay as
// harmless fallbacks.
function regionBearing(ne: any): number | null {
  const h =
    ne?.bearing ?? ne?.properties?.bearing ?? ne?.heading ?? ne?.properties?.heading;
  return typeof h === 'number' && isFinite(h) ? h : null;
}

function deltaToZoom(delta: number): number {
  return Math.max(2, Math.min(17, Math.log2(360 / delta) - 1));
}

interface Coord {
  latitude: number;
  longitude: number;
}

interface TruckProfile {
  heightFt: string;
  heightIn: string;
  weightLbs: string;
  lengthFt: string;
  lengthIn: string;
  widthFt: string;
  widthIn: string;
  hazmat: boolean;
}

// One lane of a maneuver's lane guidance (build #24, item 1).
// Valhalla (turn_lanes: true) reports, per lane, a `directions`
// bitmask of the turns that lane allows, plus optional `valid` /
// `active` bitmasks naming the direction(s) that follow the route
// — "active" is the best lane choice. Bit values (Valhalla
// LaneDirection): 1 None, 2 Through, 4 SharpLeft, 8 Left,
// 16 SlightLeft, 32 SlightRight, 64 Right, 128 SharpRight,
// 256 Reverse, 512 MergeToLeft, 1024 MergeToRight.
interface NavLane {
  directions: number;
  valid?: number;
  active?: number;
  // Build #57: a synthesized "stage here" lane (see
  // synthesizeLanesForStep) — a lane that follows the route
  // (valid) but is not the maneuver lane itself (active). The
  // strip renders it in a paler shade so the truck driver can
  // see both where to end up and where to start moving over.
  stage?: boolean;
}

interface NavStep {
  instruction: string;
  miles: number;
  latitude: number;
  longitude: number;
  // Valhalla maneuver type (build #24: dip guard, item 6; "Then:"
  // arrow, item 10).
  type?: number;
  // Street names of the segment this maneuver starts (build #24:
  // current-road readout, item 3; dip guard, item 6).
  streetNames?: string[];
  // Lane guidance for this maneuver, when OSM has turn:lanes
  // mapped there (build #24, item 1). Absent = no strip, never
  // guessed.
  lanes?: NavLane[];
  // Build #55: the Google Routes maneuver enum for this step
  // (TURN_LEFT, RAMP_ON_RIGHT, …) when the Google engine
  // planned the route — Valhalla steps carry `type` instead.
  // The veer arrow and the synthesized lane strip (the REST
  // Routes API returns NO per-lane data — see
  // synthesizeLanesForStep) key off it.
  maneuver?: string;
}

interface RouteOption {
  coords: Coord[];
  steps: NavStep[];
  miles: number;
  minutes: number;
  // Per-leg summaries (build #18): legs[i] is the drive from the
  // previous point (start or stop i) to the next point (stop i+1 or
  // the destination). Multi-stop ETAs are cumulative sums of these.
  legs: { miles: number; minutes: number }[];
  // Valhalla flags toll roads in the trip summary when it knows them.
  hasToll?: boolean;
  // Build #54 (Austin, Dec 8, 2026): the backend's own name
  // for the route when it gives one (Google's
  // routes.description, e.g. "I-75 S") — shown on the route
  // card's option chips so two choices can be told apart at
  // a glance. Absent = the chip shows time + miles only,
  // never a guessed name.
  label?: string;
  // Build #55: Google's traffic speed-reading intervals over
  // this route's coords (constants/googleRouting.ts) — the
  // displays paint SLOW / TRAFFIC_JAM stretches over the
  // route line so live traffic shows ON the road ahead, not
  // just on surrounding roads.
  trafficIntervals?: {
    startIndex: number;
    endIndex: number;
    speed: 'NORMAL' | 'SLOW' | 'TRAFFIC_JAM';
  }[];
}

interface ViaPoint {
  name: string;
  latitude: number;
  longitude: number;
}

// Multiple stops (Larry, build #18): up to 10 intermediate stops
// between the start and the final destination, driven in the order
// he sets them — the app never reorders them for him.
const MAX_STOPS = 10;

function stopKey(v: ViaPoint): string {
  return `${v.latitude.toFixed(5)},${v.longitude.toFixed(5)}`;
}

// "45 min" / "1 h 5 min" — the house format for drive durations.
function fmtDur(min: number): string {
  const m = Math.max(0, Math.round(min));
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
}

function distMi(aLat: number, aLng: number, bLat: number, bLng: number): number {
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

// Build #27 (items 1–2): cruise framing is specified as LOOKAHEAD
// — how much road shows AHEAD of the truck — not as a bare zoom
// number. The follow camera renders the truck ~40% up from the
// bottom of the screen (see aheadCenter), so ~60% of the viewport
// height is road ahead. Solve the zoom whose viewport height puts
// exactly `aheadMi` of road in that 60%, using the same
// meters-per-pixel relation aheadCenter uses. Device- and
// latitude-independent by construction.
// Build #46: aheadCenter's anchor moved down (truck ~22.5% up
// from the bottom), but this solver is deliberately UNCHANGED —
// the 0.6 below is now just the convention the cruise zooms
// were calibrated in, so every zoom value is identical to
// #27–#45. At those zooms the lower anchor shows MORE than
// `aheadMi` of road ahead, which is exactly Austin's ask
// ("move it down lower so we see more of the map"); retuning
// the fraction to the new anchor would have zoomed him IN.
function zoomForLookahead(
  aheadMi: number,
  lat: number,
  viewportH: number,
): number {
  const aheadFraction = 0.6;
  const viewportM = (aheadMi * 1609.34) / aheadFraction;
  const metersPerDp = viewportM / Math.max(200, viewportH);
  const z =
    Math.log2(
      (156543.03392 * Math.cos((lat * Math.PI) / 180)) / metersPerDp,
    );
  // Build #30 (item 15): the floor drops from 12.6 — build #30's
  // doubled cruise lookahead (7 mi of road ahead at highway
  // speed) solves to ~12.2–12.4 on Austin's phone, and the old
  // floor would have silently clamped the widening away.
  return Math.min(15, Math.max(11.4, z));
}

// Build #27 (item 9): the neon treatment for the picked route
// color — push it toward white-hot so the line reads as lit neon
// over any base map, whichever of the four colors he picked.
// Build #42 (Austin, Nov 23, 2026): the picks themselves ARE
// neon hexes now, drawn at full opacity — a white-mix on top
// would wash them toward pastel, the opposite of "very bright."
// The five neon picks return unchanged; the lightening survives
// only for any non-neon value that reaches here.
function neonColor(hex: string): string {
  if (NEON_ROUTE_HEXES.includes(hex.trim().toUpperCase())) return hex;
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const mix = (c: number) => Math.round(c + (255 - c) * 0.22);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `rgb(${r},${g},${b})`;
}

// Build #24 (item 6) — the off-and-back-on "dip" guard. Larry's
// rule: on an interstate run the route must STAY on the interstate;
// a route that exits onto a surface road and rejoins the SAME
// interstate a few miles later is a defect, not a shortcut. The
// scorer walks a route option's maneuvers tracking which
// interstate the truck is established on. An exit maneuver opens
// an "episode"; the episode is a DIP when, before the route is
// re-established on that same interstate, a turn-family maneuver
// (types 9–16) or an on-ramp maneuver (18/19) back onto the same
// interstate intervenes. Exit narration that never actually
// leaves — an exit maneuver followed by a keep maneuver (23/24)
// whose segment is still named for the same interstate — is a
// phantom and scores zero. An episode that never closes (the
// genuine final departure to the destination, or a transfer onto
// a different interstate) is not a dip. Verified maneuver-by-
// maneuver against the live router on the I-70 IL -> Lebanon IN
// corridor (see build-24 run log): the old app request scored 5
// dips; the build #24 request scores 0.
function interstateKeys(names?: string[]): string[] {
  const keys: string[] = [];
  for (const n of names ?? []) {
    const m =
      /\bI[-\s]?(\d{1,3})\b/.exec(n) ?? /\bINTERSTATE\s+(\d{1,3})\b/i.exec(n);
    if (m) {
      const k = `I${m[1]}`;
      if (!keys.includes(k)) keys.push(k);
    }
  }
  return keys;
}

function countRouteDips(steps: NavStep[]): number {
  const isExit = (t?: number) => t === 20 || t === 21;
  const isRampOn = (t?: number) => t === 18 || t === 19;
  const isKeep = (t?: number) => t === 22 || t === 23 || t === 24;
  const isTurn = (t?: number) => t !== undefined && t >= 9 && t <= 16;
  let current: string | null = null;
  let episode = false;
  let dirty = false;
  let dips = 0;
  for (const s of steps) {
    const keys = interstateKeys(s.streetNames);
    if (!episode) {
      if (isExit(s.type) && current) {
        // An exit maneuver whose own (long) segment is already a
        // different interstate is a transfer, not a departure.
        if (keys.length && !keys.includes(current) && s.miles > 1) {
          current = keys[0];
          continue;
        }
        episode = true;
        dirty = false;
      } else if (keys.length) {
        current = keys[0];
      }
      continue;
    }
    // Inside an exit episode.
    if (isTurn(s.type)) dirty = true;
    if (isRampOn(s.type)) {
      // An on-ramp back onto the SAME interstate proves the route
      // really left it — that is the dip itself.
      if (keys.includes(current!)) dirty = true;
      if (dirty) dips += 1;
      if (keys.length && !keys.includes(current!)) current = keys[0];
      episode = false;
      continue;
    }
    if (isKeep(s.type) && keys.length) {
      // Re-established on a named interstate segment: same road =
      // phantom narration (unless a turn already dirtied the
      // episode); a different road = a transfer.
      if (dirty) dips += 1;
      if (!keys.includes(current!)) current = keys[0];
      episode = false;
      continue;
    }
    if (isExit(s.type)) {
      if (keys.length && !keys.includes(current!) && s.miles > 1) {
        if (dirty) dips += 1;
        current = keys[0];
        episode = false;
      }
      continue;
    }
    if (keys.length && !keys.includes(current!)) {
      if (dirty) dips += 1;
      current = keys[0];
      episode = false;
    }
  }
  return dips;
}

// Build #24 (item 1) — lane strip helpers. Direction bits in the
// order a driver reads them: through first, then the gentlest
// turn to the sharpest.
const LANE_DIR_PRIORITY = [2, 16, 8, 4, 32, 64, 128, 512, 1024, 256, 1];

function laneDirBit(mask: number): number {
  for (const bit of LANE_DIR_PRIORITY) {
    if (mask & bit) return bit;
  }
  return 2;
}

function laneGlyphName(bit: number): string {
  switch (bit) {
    case 4:
    case 8:
      return 'arrow-back';
    case 16:
      return 'return-up-back';
    case 64:
    case 128:
      return 'arrow-forward';
    case 32:
      return 'return-up-forward';
    case 256:
      return 'arrow-undo';
    case 512:
      return 'return-up-back';
    case 1024:
      return 'return-up-forward';
    default:
      return 'arrow-up';
  }
}

// The bitmask naming the direction(s) of this lane that follow
// the route: Valhalla's "active" (best) when present, else
// "valid". 0 = this lane does not follow the route (or the data
// doesn't say, in which case the strip stays hidden upstream).
function laneRouteMask(lane: NavLane): number {
  return lane.active ?? lane.valid ?? 0;
}

// Build #55 (Austin, Dec 10, 2026, 5:47 PM ET: "Yes definitely
// need lane guidance"): the lane strip above renders Valhalla's
// per-lane data — but Austin's routes run on GOOGLE (his
// standing directive), and the Google Routes REST API returns
// NO lane data at all: navigationInstruction carries only the
// maneuver enum + text (per-lane guidance exists only in
// Google's Navigation SDK, not the REST API this app calls).
// So on Google routes the strip never lit — his I-285/I-75
// Cumberland shot shows no lanes where SmartTruckRoute shows
// four. Until real lane data exists for this engine, the strip
// is SYNTHESIZED from the maneuver itself plus the road class:
// an exit gets its exit-side lane lit (3 through + exit lane
// on an interstate, 2 + 1 elsewhere), a turn gets its turn-side
// lane lit, a fork lights the route's half. Lane COUNTS are a
// model, not a measurement — the side and the direction are
// always the maneuver's own, and maneuvers with no clear side
// (merge, roundabout, u-turn) get NO strip rather than a
// guessed one. Valhalla's real lanes, when present, always win
// (the caller only synthesizes when step.lanes is absent).
function synthesizeLanesForStep(
  step: NavStep,
  onInterstate: boolean,
): NavLane[] | null {
  const m = step.maneuver;
  const t = step.type;
  const isExit =
    m === 'RAMP_ON_LEFT' ||
    m === 'RAMP_ON_RIGHT' ||
    t === 20 ||
    t === 21 ||
    t === 17 ||
    t === 18 ||
    t === 19;
  const isFork = m === 'FORK_LEFT' || m === 'FORK_RIGHT';
  const isTurn =
    m === 'TURN_LEFT' ||
    m === 'TURN_RIGHT' ||
    m === 'TURN_SHARP_LEFT' ||
    m === 'TURN_SHARP_RIGHT' ||
    (t !== undefined && t >= 9 && t <= 16);
  if (!isExit && !isFork && !isTurn) return null;
  const side = maneuverDir(step);
  if (side === 'straight' && !isFork) return null;
  const through: NavLane = { directions: 2 };
  if (isFork) {
    // The route's half of the lanes follows the route; the
    // other half is through-only and stays dim.
    const total = onInterstate ? 4 : 3;
    const litCount = Math.max(1, Math.floor(total / 2));
    const lanes: NavLane[] = [];
    for (let i = 0; i < total; i++) {
      const lit =
        side === 'left' ? i < litCount : i >= total - litCount;
      lanes.push(lit ? { directions: 2, active: 2 } : through);
    }
    return lanes;
  }
  if (isExit) {
    const total = onInterstate ? 4 : 3;
    const exitBit = side === 'left' ? 16 : 32; // SlightLeft/Right
    const lanes: NavLane[] = [];
    for (let i = 0; i < total; i++) {
      const isExitLane = side === 'left' ? i === 0 : i === total - 1;
      // Build #57: the lane NEXT TO the exit lane is the truck's
      // staging lane — a semi needs to be moving over well before
      // the gore point, so it also follows the route (valid, the
      // strip lights it paler) while the exit lane itself stays
      // the primary (active, full orange).
      const isStageLane =
        side === 'left' ? i === 1 : i === total - 2;
      lanes.push(
        isExitLane
          ? { directions: 2 | exitBit, active: exitBit, valid: exitBit }
          : isStageLane
            ? {
                directions: 2 | exitBit,
                valid: exitBit,
                stage: true,
              }
            : through,
      );
    }
    return lanes;
  }
  // Plain turn: the turn-side lane carries the turn; a sharp
  // turn models one through lane + the turn lane.
  const sharp =
    m === 'TURN_SHARP_LEFT' || m === 'TURN_SHARP_RIGHT' || t === 9 || t === 14;
  const turnBit =
    side === 'left' ? (sharp ? 4 : 8) : sharp ? 128 : 64;
  const total = sharp ? 2 : 3;
  const lanes: NavLane[] = [];
  for (let i = 0; i < total; i++) {
    const isTurnLane = side === 'left' ? i === 0 : i === total - 1;
    // Build #57: on a 3-lane approach the middle lane is the
    // truck's staging lane (same treatment as the exit case
    // above) — valid for the turn, rendered paler, so he can
    // start moving over before the turn lane itself.
    const isStageLane = total === 3 && i === 1;
    lanes.push(
      isTurnLane
        ? { directions: 2 | turnBit, active: turnBit, valid: turnBit }
        : isStageLane
          ? { directions: 2 | turnBit, valid: turnBit, stage: true }
          : through,
    );
  }
  return lanes;
}

// Build #24 (item 10) — the "Then:" chip arrow. Direction comes
// from the maneuver's instruction text first (Valhalla always
// words turns left/right), with the maneuver type as fallback.
// On this router, observed: type 23 pairs with "keep right"
// wording and 24 with "keep left" (verified live, build #24).
function thenArrowName(step: NavStep): string {
  // Build #55: a Google step carries the engine's own
  // maneuver enum (constants/googleRouting.ts) — when it
  // names a side, the enum IS the maneuver direction and
  // wins over the text heuristics below (Google's text does
  // not always state the side: "Take exit 227" leaves it
  // only in RAMP_ON_RIGHT). The veer arrow, the Then chip
  // and the synthesized lane strip all read direction
  // through here, so one fix serves all three. Valhalla
  // steps carry no enum and fall through unchanged.
  const m = step.maneuver;
  if (m) {
    if (m.includes('LEFT')) return 'arrow-back';
    if (m.includes('RIGHT')) return 'arrow-forward';
  }
  const text = step.instruction.toLowerCase();
  const t = step.type;
  const leftTypes = [3, 13, 14, 15, 16, 19, 21, 24];
  const rightTypes = [2, 9, 10, 11, 12, 18, 20, 23];
  if (/\bleft\b/.test(text) || (t !== undefined && leftTypes.includes(t) && !/\bright\b/.test(text))) {
    return 'arrow-back';
  }
  if (/\bright\b/.test(text) || (t !== undefined && rightTypes.includes(t))) {
    return 'arrow-forward';
  }
  return 'arrow-up';
}

// Build #54 (Austin, Dec 10, 2026, I-10 W at Lake City, FL):
// engine instructions sometimes bundle a state-entry note for
// a border the step's LEG crosses later — Google's text for
// the exit-296B merge step read "Take exit 296B to merge onto
// I-75 N toward Valdosta / Entering Georgia" while the
// Georgia line was still ~45 miles past the merge. Displayed
// on the banner and spoken by the voice at the interchange,
// it read as guidance for HERE and Austin called the
// guidance "totally wrong". The clause is only timely when
// the truck is actually in (entering) the named state: when
// the truck's own state is known (offline polygons,
// stateAbbrAt) and is a DIFFERENT state, strip the clause
// from the text the banner shows and the voice speaks. When
// the truck is in the named state, or its state is unknown,
// the text stands untouched. Pure function — the component
// supplies the current state abbreviation.
const STATE_ENTRY_NAMES: Record<string, string> = {
  Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR',
  California: 'CA', Colorado: 'CO', Connecticut: 'CT',
  Delaware: 'DE', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI',
  Idaho: 'ID', Illinois: 'IL', Indiana: 'IN', Iowa: 'IA',
  Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME',
  Maryland: 'MD', Massachusetts: 'MA', Michigan: 'MI',
  Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO',
  Montana: 'MT', Nebraska: 'NE', Nevada: 'NV',
  'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM',
  'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND',
  Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA',
  'Rhode Island': 'RI', 'South Carolina': 'SC',
  'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX', Utah: 'UT',
  Vermont: 'VT', Virginia: 'VA', Washington: 'WA',
  'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY',
  'District of Columbia': 'DC',
};
function stripPrematureStateEntry(
  text: string,
  currentStateAbbr: string | null,
): string {
  if (!currentStateAbbr) return text;
  const m = text.match(/\bEntering ([A-Z][A-Za-z]+(?: [A-Z][A-Za-z]+){0,2})/);
  if (!m) return text;
  const named = STATE_ENTRY_NAMES[m[1].trim()];
  if (!named || named === currentStateAbbr) return text;
  return text
    .replace(
      /\s*(?:[•·|]\s*)?Entering [A-Z][A-Za-z]+(?: [A-Z][A-Za-z]+){0,2}/,
      '',
    )
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

// Build #58 (Austin, Dec 11, 2026, US-45W): the banner shrank
// the whole instruction to fit lines like "Slight left onto
// TN-690 (signs for TN SH-690 S/Dyersburg)" — "hard for me to
// read." The "(signs for …)" tail is signage detail, not the
// maneuver: split a TRAILING parenthetical off the main text
// so the banner can keep the maneuver itself at full size and
// show the parenthetical on a smaller sub-line (and the PiP
// banner / dash, which have no room for a sub-line, simply
// show the maneuver). The text is shortened, never shrunk.
function splitBannerParenthetical(text: string): {
  main: string;
  sub: string | null;
} {
  const m = text.match(/^(.*?)\s*\(([^)]*)\)\s*\.?\s*$/);
  if (!m || !m[1].trim()) return { main: text, sub: null };
  return { main: m[1].trim(), sub: m[2].trim() || null };
}

// Pick the display name from a road-name list: prefer an
// interstate/US name, else the first name. Build #35 (note
// 7): used for the trace-matched road label — it replaces the
// old step-based currentRoadName reader, whose maneuver
// street names named the NEXT segment's road, not his.
function majorRoadName(names: string[]): string | null {
  const major = names.find((n) => /^(I[-\s]?\d|US\b|INTERSTATE\b)/i.test(n));
  return major ?? names[0] ?? null;
}

// ------------------------------------------------------------------
// Build #30 (items 8/8b/8c/8d + 16/17/18) — the REAL-maneuver model.
//
// Austin's governing rule (Nov 16–17, 2026): the banner, the voice
// ladder, the turn ding and the approach zoom may only ever target
// the next step that actually changes his road or direction. While
// the route continues straight, the banner reads "Continue
// straight" with the distance to that next REAL maneuver — no
// stay-on keep-left/right countdowns, no intermediate exit steps
// that are not route maneuvers, on EVERY route. Valhalla maneuver
// types: 9–16 turn family, 17–19 ramps, 20/21 exits, 22/23/24
// stay-on, 25/26 merges, 27/28 roundabouts, 4/5/6 arrival,
// 7 becomes, 8 continue, 1/2/3 start.
// ------------------------------------------------------------------

// Turn family (9–16) and ramps (17–19): maneuvers that always
// change the road or direction when the route reaches them.
function isTurnOrRampType(t?: number): boolean {
  return t !== undefined && t >= 9 && t <= 19;
}

function isRealManeuver(steps: NavStep[], j: number): boolean {
  const step = steps[j];
  if (!step) return false;
  const t = step.type;
  if (t === undefined) {
    // Build #58: Google steps carry NO Valhalla type — they
    // land here with the engine's maneuver enum instead, and
    // the enum decides first. The old text-only test below
    // classified every instruction starting "Keep…" as not a
    // maneuver, which silently swallowed Google forks and
    // keep-worded veers at EVERY ladder rung and at the turn
    // itself — the mechanism behind Austin's Dec 11 miss, a
    // slight-left onto TN-690 that got no spoken call at any
    // distance while the map lines were right. Enum rules:
    // turns (incl. SLIGHT), ramps, forks, merges, roundabouts
    // and U-turns are always real; a KEEP is real only when it
    // veers ONTO a named road ("Keep left onto TN-690") — a
    // plain stay-on keep stays excluded per the Build #30
    // governing rule; DEPART / NAME_CHANGE are never maneuvers.
    const m = step.maneuver;
    const text = step.instruction.toLowerCase();
    if (m) {
      if (
        /^(TURN_|UTURN_|RAMP_|FORK_|MERGE|ROUNDABOUT_)/.test(m) ||
        m === 'MERGE'
      ) {
        return true;
      }
      if (m === 'KEEP_LEFT' || m === 'KEEP_RIGHT') {
        return /\bonto\b/.test(text) || /\bat the fork\b/.test(text);
      }
      if (m === 'DEPART' || m === 'NAME_CHANGE') return false;
    }
    // No (usable) enum: judge by the wording — plain
    // continue/head/keep text is not a maneuver, anything else
    // is. Two keep-worded exceptions ARE maneuvers: a fork
    // ("Keep left at the fork") and a veer onto a named road.
    if (/\bat the fork\b/.test(text)) return true;
    if (/^keep (left|right)\b/.test(text) && /\bonto\b/.test(text)) {
      return true;
    }
    return !/^(continue|head|keep)\b/.test(text);
  }
  if (isTurnOrRampType(t)) return true;
  if (t === 25 || t === 26) return true; // merge
  if (t === 27 || t === 28) return true; // roundabout
  if (t >= 4 && t <= 6) return true; // arrival
  if (t === 20 || t === 21) {
    // An exit is a real maneuver UNLESS it is phantom narration:
    // the route leaves and the very next thing it does is
    // re-establish on the SAME road with no turn or ramp in
    // between (the build #24 dip guard's phantom case — Austin's
    // item 8b example, "Take exit 137 onto MO J/MO DD" while the
    // route runs straight past on I-70 for 92 more miles).
    const currentKey =
      interstateKeys(steps[j - 1]?.streetNames)[0] ?? null;
    const ownKeys = interstateKeys(step.streetNames);
    // An exit whose own long segment is already a DIFFERENT
    // interstate is a transfer onto that road — real.
    if (
      currentKey &&
      ownKeys.length &&
      !ownKeys.includes(currentKey) &&
      step.miles > 1
    ) {
      return true;
    }
    for (let k = j + 1; k < steps.length; k++) {
      const tk = steps[k].type;
      if (isTurnOrRampType(tk) || tk === 25 || tk === 26) return true;
      const kk = interstateKeys(steps[k].streetNames);
      if (currentKey && kk.includes(currentKey)) return false;
      if ((tk === 22 || tk === 23 || tk === 24) && kk.length && currentKey) {
        // A stay-on step that names a road settles it: same road
        // = phantom exit, a different road = a real transfer.
        return !kk.includes(currentKey);
      }
    }
    // Nothing proved it phantom — it is the genuine departure.
    return true;
  }
  // 0 none, 1/2/3 start, 7 becomes, 8 continue, 22/23/24 stay-on:
  // never a maneuver for banner/voice purposes.
  return false;
}

// The index of the next REAL maneuver strictly after `idx`, or
// -1 when there is none. The final step (arrival) always counts
// as the target when nothing real remains before it.
function nextRealManeuverIndex(steps: NavStep[], idx: number): number {
  for (let j = idx + 1; j < steps.length; j++) {
    if (isRealManeuver(steps, j)) return j;
  }
  return steps.length - 1 > idx ? steps.length - 1 : -1;
}

// Distance from the truck to step j's point: `dToNext` is the
// live distance to step idx+1's point; each intermediate step k
// contributes its whole segment length (steps[k].miles is the
// length of the segment STARTING at step k).
function distanceToStepMi(
  steps: NavStep[],
  idx: number,
  dToNext: number,
  j: number,
): number {
  let d = dToNext;
  for (let k = idx + 1; k < j; k++) d += steps[k].miles;
  return d;
}

// Which way a maneuver goes, for the Style B ding and the short
// ladder phrases: the same text-first classification the "Then:"
// arrow uses.
function maneuverDir(step: NavStep): 'left' | 'right' | 'straight' {
  const arrow = thenArrowName(step);
  if (arrow === 'arrow-back') return 'left';
  if (arrow === 'arrow-forward') return 'right';
  return 'straight';
}

// The ladder's short phrase for a maneuver ("turn right", "take
// the exit on the right", "continue forward", …) — plain words,
// Austin's item 16 wording, no exit numbers or street names.
// Build #58: the ladder now speaks the FULL maneuver text (see
// fullManeuverSpeech below); this short phrase remains the
// fallback for a step with no instruction text, and the base
// of the at-the-turn "now" phrase. It also learned the Google
// maneuver enum — before #58 a Google exit (RAMP_ON_*) fell
// through to the direction fallback and was spoken as a bare
// "turn right", and a slight turn as a plain "turn left".
function maneuverShortPhrase(step: NavStep): string {
  const t = step.type;
  const dir = maneuverDir(step);
  const m = step.maneuver;
  if (m) {
    if (m === 'RAMP_ON_LEFT') return 'take the exit on the left';
    if (m === 'RAMP_ON_RIGHT') return 'take the exit on the right';
    if (m === 'TURN_SLIGHT_LEFT') return 'turn slightly left';
    if (m === 'TURN_SLIGHT_RIGHT') return 'turn slightly right';
    if (m === 'TURN_SHARP_LEFT') return 'turn sharp left';
    if (m === 'TURN_SHARP_RIGHT') return 'turn sharp right';
    if (m === 'FORK_LEFT') return 'keep left at the fork';
    if (m === 'FORK_RIGHT') return 'keep right at the fork';
    if (m === 'KEEP_LEFT') return 'keep left';
    if (m === 'KEEP_RIGHT') return 'keep right';
    if (m === 'MERGE') return 'merge';
    if (m.startsWith('ROUNDABOUT')) return 'take the roundabout';
    if (m.startsWith('UTURN')) return 'make a U-turn';
  }
  if (t !== undefined && t >= 4 && t <= 6) return 'arrive at your destination';
  if (t === 20 || t === 21) {
    return dir === 'left' ? 'take the exit on the left' : 'take the exit on the right';
  }
  if (t === 17 || t === 18 || t === 19) {
    if (dir === 'left') return 'take the ramp on the left';
    if (dir === 'right') return 'take the ramp on the right';
    return 'take the ramp';
  }
  if (t === 25 || t === 26) {
    if (dir === 'left') return 'merge left';
    if (dir === 'right') return 'merge right';
    return 'merge';
  }
  if (dir === 'left') return 'turn left';
  if (dir === 'right') return 'turn right';
  return 'continue forward';
}

// Build #58 (Austin, Dec 11, 2026 — "a very important
// problem"): the ladder used to speak ONLY the short phrase,
// so an exit-then-turn maneuver was announced as a bare
// "turn right" — the exit never mentioned. His required
// wording: "In one mile, take exit 43, then turn left" — the
// FULL maneuver: the step's own instruction (exit number /
// road name included) AND the following real maneuver,
// matching what the banner shows. The banner-tap handler has
// spoken exactly this shape since #24; the ladder now uses
// the same construction. "(signs for …)" parentheticals are
// stripped from speech — that is visual signage detail, and
// the road name itself lives in the main clause ("Slight
// left onto TN-690 (signs for …)" keeps TN-690). A step with
// no instruction text falls back to its short phrase.
function speechInstructionText(step: NavStep): string {
  const raw = (step.instruction ?? '').trim();
  if (!raw) return maneuverShortPhrase(step);
  return raw.replace(/\s*\((?:signs for[^)]*)\)/gi, '').trim();
}

// Lowercase the first letter for mid-sentence use ("In one
// mile, take exit 43…"), unless the word is an initialism
// ("I-40 …") — second char lowercase is the safe test.
function lowerFirstLetter(text: string): string {
  return text.length > 1 &&
    /[A-Z]/.test(text.charAt(0)) &&
    /[a-z]/.test(text.charAt(1))
    ? text.charAt(0).toLowerCase() + text.slice(1)
    : text;
}

function capitalizeFirst(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

function fullManeuverSpeech(steps: NavStep[], realIdx: number): string {
  const step = steps[realIdx];
  if (!step) return '';
  let main = speechInstructionText(step).replace(/\.+$/, '');
  const thenIdx = nextRealManeuverIndex(steps, realIdx);
  const thenStep = thenIdx > realIdx ? steps[thenIdx] : null;
  if (thenStep) {
    const thenText = speechInstructionText(thenStep).replace(/\.+$/, '');
    if (thenText) {
      main = `${main}. Then, ${lowerFirstLetter(thenText)}`;
    }
  }
  return main;
}

// Item 18's at-the-turn phrase: "Turn left now" / "Turn right
// now" / "Continue forward" / "You have arrived".
function maneuverNowPhrase(step: NavStep): string {
  const t = step.type;
  if (t !== undefined && t >= 4 && t <= 6) return 'You have arrived.';
  const phrase = maneuverShortPhrase(step);
  if (phrase === 'continue forward') return 'Continue forward.';
  return `${phrase.charAt(0).toUpperCase()}${phrase.slice(1)} now.`;
}

// Build #30 (item 20): the numbered-highway identity of the
// segment a step starts, for the repeated shield badges —
// interstates (drawn as the real red/blue shield) and US highways
// (drawn as the plain white badge with black numbers).
// Build #31: EVERY numbered road class joins — state routes
// ("MO-13", "KY 69", "State Route 13") and county roads
// ("County Road 450", "CR-450") draw as the same white badge with
// black numbers, so country roads get the repeated-badge
// treatment interstates proved on I-24. A road whose name carries
// no number at all (a named street or parkway) still returns
// null: there is no number to put on a badge, and the badge is
// never guessed.
function roadShieldForStep(step?: NavStep | null): {
  key: string;
  kind: 'interstate' | 'us' | 'state' | 'county';
  label: string;
} | null {
  const names = step?.streetNames ?? [];
  const iKey = interstateKeys(names)[0];
  if (iKey) {
    return {
      key: iKey,
      kind: 'interstate',
      label: iKey.replace(/^I-?/, ''),
    };
  }
  for (const n of names) {
    const m =
      /\bUS[-\s]?(\d{1,3})\b/.exec(n) ??
      /\bU\.?S\.?\s+Highway\s+(\d{1,3})\b/i.exec(n);
    if (m) return { key: `US${m[1]}`, kind: 'us', label: `US ${m[1]}` };
  }
  for (const n of names) {
    // State route with its state prefix: "MO-13", "KY 69",
    // "FM-1960" (Texas farm roads badge the same way).
    const m = /\b([A-Z]{2})[-\s](\d{1,4})\b/.exec(n);
    if (m) return { key: `${m[1]}${m[2]}`, kind: 'state', label: `${m[1]} ${m[2]}` };
  }
  for (const n of names) {
    // State route named generically: "State Route 13",
    // "State Highway 7" — the badge carries the number alone.
    const m = /\bState\s+(?:Route|Highway|Hwy)\s+(\d{1,4})\b/i.exec(n);
    if (m) return { key: `SR${m[1]}`, kind: 'state', label: `${m[1]}` };
  }
  for (const n of names) {
    const m =
      /\bCounty\s+(?:Road|Rd)\.?\s+(\d{1,4})\b/i.exec(n) ??
      /\bCR[-\s](\d{1,4})\b/.exec(n);
    if (m) return { key: `CR${m[1]}`, kind: 'county', label: `CR ${m[1]}` };
  }
  return null;
}

// Build #55 (Austin, Dec 10, 2026, 1:48 PM ET — I-75 N near
// Lenox, GA): the on-route shields showed US-41, not the
// interstate he was driving on. On a concurrent corridor the
// segment data names the road inconsistently — one segment's
// street names carry "US-41" alone (Valhalla names the shared
// pavement for the US route; Google's step text likewise
// names US-41 on some steps) — and roadShieldForStep reads
// ONE step, so the badge flipped to the lesser road and the
// segKeyAt continuity check then dropped most badges
// entirely (his 2:28 PM density report: one shield in view).
// The shield identity of a STRETCH of road — the run between
// real maneuvers — is what the driver means by "the road I'm
// on": if any step in the stretch carries an interstate, the
// interstate IS that road and wins over a concurrent US /
// state designation for the whole stretch. The scan walks
// both ways from the step, stops at the first real maneuver
// on either side (a genuine road change ends the stretch),
// and is capped so a pathological step list can't run away.
function roadShieldForStretch(
  steps: NavStep[],
  idx: number,
): ReturnType<typeof roadShieldForStep> {
  const own = roadShieldForStep(steps[idx]);
  if (!steps.length || idx < 0 || idx >= steps.length) return own;
  if (own?.kind === 'interstate') return own;
  const MAX_SCAN = 24;
  for (let j = idx + 1; j < steps.length && j - idx <= MAX_SCAN; j++) {
    if (isRealManeuver(steps, j)) break;
    const s = roadShieldForStep(steps[j]);
    if (s?.kind === 'interstate') return s;
  }
  for (let j = idx - 1; j >= 0 && idx - j <= MAX_SCAN; j--) {
    if (j !== idx && isRealManeuver(steps, j + 1)) break;
    const s = roadShieldForStep(steps[j]);
    if (s?.kind === 'interstate') return s;
  }
  return own;
}

// Valhalla encodes route shapes as a polyline with 6 decimal precision.
function decodePolyline6(str: string): Coord[] {
  const coords: Coord[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < str.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = str.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0;
    result = 0;
    do {
      byte = str.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    coords.push({ latitude: lat / 1e6, longitude: lng / 1e6 });
  }
  return coords;
}

const truckStops = truckStopsJson as TruckStop[];
const weighStations = weighStationsJson as WeighStation[];

const SAVED_PLACES_KEY = 'geopro.savedPlaces.v1';
const TRUCK_PROFILE_KEY = 'geopro.truckProfile.v1';
const DEFAULT_TRUCK: TruckProfile = {
  heightFt: '13',
  heightIn: '6',
  weightLbs: '80000',
  lengthFt: '72',
  lengthIn: '0',
  widthFt: '8',
  widthIn: '6',
  hazmat: false,
};
// Free public truck-routing server (Valhalla, OpenStreetMap data).
const VALHALLA_URL = 'https://valhalla1.openstreetmap.de/route';
// Same server's map-matching endpoint — used for the posted speed limit
// (OSM maxspeed) of the road under the truck during navigation.
const VALHALLA_TRACE_URL = 'https://valhalla1.openstreetmap.de/trace_attributes';

// Build #31 (routing resilience): quiet-retry backoff for when
// the free routing server is busy — three silent retries, then
// the app stops asking until the driver plans or reroutes again.
const ROUTE_RETRY_DELAYS_MS = [4000, 12000, 30000];

// Build #33 (corridor perf fix): how far AHEAD of the truck the
// route-corridor truck-stop badges reach. Build #32 badged stops
// along the WHOLE remaining route (hundreds of miles on a long
// run); #33 caps the corridor at the next ~50 miles — plenty to
// plan a fuel stop, and the set refreshes as he drives.
const CORRIDOR_AHEAD_MI = 50;

// Build #33 (clean map): how long the truck must be driving with
// no screen interaction before the bottom chrome auto-hides
// (Austin: "after 20 seconds of driving let's take away
// everything but the map" — speed-limit bar + next turn stay).
// Build #36 (Austin's #35 road test, Nov 22, 2026 ~5:33 PM
// CT): he LIKES the fade — "after five seconds, ten seconds
// I get the bigger picture." Delay set to 10 s on his live
// call (~5:34 PM CT). The fade is renderer-independent RN
// chrome, so it behaves identically on the MapLibre display
// and the Google display. Same call: in the faded state the
// compass/north indicator, the elevation readout, and the
// Report button STAY VISIBLE (see the JSX gates below) —
// only the rest of the controls melt away.
const CLEAN_MAP_HIDE_MS = 10000;

const INITIAL_CENTER = { latitude: 39.5, longitude: -98.35 };

// The POI category picker behind the rail's POI pill: Larry's list, in his
// order, with his names. Each entry maps onto the existing layer engine in
// constants/poi.ts (bundled datasets + OpenStreetMap/Overpass). Build #24
// (item 8): tiles are independent toggles — any combination can be on at
// once and every enabled category shows on the map together.
const POI_PICKER: { category: PoiCategory; label: string }[] = [
  { category: 'catscale', label: 'CAT Scales' },
  { category: 'distcenter', label: 'Distribution Centers' },
  { category: 'fuel', label: 'Gas Stations' },
  { category: 'milemarkers', label: 'Mile Markers' },
  { category: 'rest', label: 'Rest Areas' },
  { category: 'dealers', label: 'Truck Dealerships' },
  { category: 'parking', label: 'Truck Parking' },
  { category: 'stops', label: 'Truck Stops' },
  { category: 'weigh', label: 'Weigh Stations' },
];

// Build #24 (item 13): branded POI map badges, SmartTruckRoute
// style — a small rounded badge in the brand's own colors with
// its initial(s), drawn in-app (no logo files). A badge appears
// ONLY where the data actually names the brand: bundled truck
// stops carry a verified `chain` field, and OSM fuel POIs are
// matched against their own name text. 'Independent' stops and
// unmatched names keep the generic category badge — a brand is
// never guessed from location alone.
const CHAIN_BADGES: Record<string, { bg: string; fg: string; text: string }> = {
  Pilot: { bg: '#D22630', fg: '#FFFFFF', text: 'P' },
  'Flying J': { bg: '#FFC72C', fg: '#D22630', text: 'FJ' },
  // Build #33 (Austin, Nov 21): Love's badge is their HEART mark
  // (red heart on the brand yellow), not the letter "L" — reads
  // as Love's at a glance.
  "Love's": { bg: '#FFD200', fg: '#D22630', text: '♥' },
  TA: { bg: '#0057B8', fg: '#FFFFFF', text: 'TA' },
  Petro: { bg: '#F97316', fg: '#FFFFFF', text: 'P' },
  'Sapp Bros': { bg: '#1F3A93', fg: '#FFFFFF', text: 'SB' },
  QuikTrip: { bg: '#D22630', fg: '#FFFFFF', text: 'QT' },
  'Kwik Trip': { bg: '#0072CE', fg: '#FFFFFF', text: 'KT' },
  "Casey's": { bg: '#D22630', fg: '#FFFFFF', text: 'C' },
  "Buc-ee's": { bg: '#8A5A2B', fg: '#FFD200', text: 'B' },
  Maverik: { bg: '#111111', fg: '#E31837', text: 'M' },
  AMBEST: { bg: '#0057B8', fg: '#FFD200', text: 'A' },
  Bosselman: { bg: '#0057B8', fg: '#FFFFFF', text: 'B' },
  'Town Pump': { bg: '#0E7A3D', fg: '#FFFFFF', text: 'TP' },
};

// Brand badge for an OSM POI from its own name, or null when the
// name names no known travel-center chain. 'Flying J' is tested
// before 'Pilot' because so many locations carry both names
// ("Pilot Flying J") and the J is the distinctive badge.
function chainBadgeForName(
  name: string,
): { bg: string; fg: string; text: string } | null {
  const n = ` ${name.toLowerCase()} `;
  if (n.includes('flying j')) return CHAIN_BADGES['Flying J'];
  if (n.includes('pilot')) return CHAIN_BADGES.Pilot;
  if (n.includes("love's") || n.includes('loves')) return CHAIN_BADGES["Love's"];
  if (n.includes('petro')) return CHAIN_BADGES.Petro;
  if (/\bta\b/.test(n) || n.includes('travelcenters')) return CHAIN_BADGES.TA;
  if (n.includes('quiktrip') || n.includes('quik trip')) return CHAIN_BADGES.QuikTrip;
  if (n.includes('kwik trip')) return CHAIN_BADGES['Kwik Trip'];
  if (n.includes("casey's") || n.includes('caseys')) return CHAIN_BADGES["Casey's"];
  if (n.includes('buc-ee')) return CHAIN_BADGES["Buc-ee's"];
  if (n.includes('maverik')) return CHAIN_BADGES.Maverik;
  if (n.includes('sapp bros')) return CHAIN_BADGES['Sapp Bros'];
  if (n.includes('ambest')) return CHAIN_BADGES.AMBEST;
  if (n.includes('bosselman')) return CHAIN_BADGES.Bosselman;
  if (n.includes('town pump')) return CHAIN_BADGES['Town Pump'];
  return null;
}

// Build #31 (marker animations): the animation pieces for the
// nav marker, each a small self-contained component so the
// animation work NEVER re-renders the map screen itself and never
// touches the marker's key/epoch (the perf watchdogs that remount
// the marker stay exactly as they were). All loops run on the
// native driver and stop on unmount. (Build #51 retired the kart
// WiggleWrap; what remains is Pac-Man's chomp, the trucks' smoke
// — and the destination flags' wave, below.)

// Build #51 (Dec 9, 2026): the WAVING FLAG — Austin asked for
// the flag at the pickup / delivery to wave, not sit static.
// A gentle native-driver rocking loop (±8°, ~2.2 s a cycle)
// around the glyph's center; at flag size (16–22 px) it reads
// as a flutter on the pole. The pole itself (the stem view
// under the glyph) never moves, and the wrap's anchor
// invariant — stem stays the lowest child — is untouched:
// only the glyph element is wrapped. Wraps the winner's flag
// (renderDestFlag) and the amber check-in flag (the driver's
// own confirmed truck entrance). On the Google display the
// marker child is snapshot-rendered under the Build #50
// redraw discipline, so the flag there settles at whatever
// wave phase the snapshot catches; on MapLibre it waves live.
const WavingFlag = memo(function WavingFlag({
  children,
}: {
  children: ReactNode;
}) {
  const [wave] = useState(() => new Animated.Value(0));
  useEffect(() => {
    wave.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(wave, {
          toValue: 1,
          duration: 550,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(wave, {
          toValue: -1,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(wave, {
          toValue: 0,
          duration: 550,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [wave]);
  const rotate = wave.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-8deg', '8deg'],
  });
  return (
    <Animated.View style={{ transform: [{ rotate }] }}>
      {children}
    </Animated.View>
  );
});

// Pac-Man pick: the chomp. Owns its own frame swap so only
// this tiny component re-renders — open frame is the regular
// pick image, closed frame is the full-circle cut.
// Build #33 (Austin's final spec, Nov 21 ~5:14 PM CT — replaces
// the fixed-rate chomp): the chomp speed follows the TRUCK'S
// SPEED. The frame-swap interval is a smooth linear function
// of the live GPS speed (the same speedMph the drive screen
// shows): ~600 ms per frame at a crawl, stepping down as speed
// builds, reaching the ~130 ms max rate at 60 mph and capped
// there (60+ all chomps at max). Under ~1 mph he idles with
// his mouth open. The loop is a self-scheduling timeout that
// re-reads the latest speed from a ref each cycle, so GPS
// updates never reset the rhythm mid-chomp.
// Build #34 (Austin, Nov 21): the #33 curve (600 ms crawl →
// 130 ms at 60 mph) still read SLOW on his phone. Tightened:
// 500 ms at a crawl down to 100 ms per frame at 60 mph and
// capped there — at highway speed the mouth visibly flies.
// Build #35 (Austin's Pac-Man spec, Nov 22, 2026 — replaces
// the open facing question from the Nov 21–22 notes):
//  - The SPRITE is upright now: the ~26° up-tilt baked in by
//    #33 is rotated OUT of both PNGs, and the mouth wedge
//    points exactly image-UP — the same forward convention
//    as the truck back-views — so the spin group's heading
//    rotation points his mouth along the direction of travel
//    and nothing else tilts him. (Measured before the fix:
//    the wedge actually pointed down-right at ≈ −68°, which
//    is why he read sideways/downhill in every orientation.)
//  - DOT-SYNCED BITE: when the dotted route line is up, the
//    frame is no longer free-running — the screen passes
//    dotPhase (his position between pellets, 0 = just passed
//    one, →1 = reaching the next) and the mouth CLOSES as he
//    reaches each dot (phase ≥ 0.78), taking the last bite
//    out of it as he passes over it. Under ~1 mph he idles
//    mouth-open, dots or not. On the solid line (no dots to
//    eat) the speed-driven chomp above still runs.
// Build #36 (Austin's #35 road test, Nov 22, 2026 ~5:31 PM
// CT): the speed-driven curve below read as a BLUR on the
// road — "opens and closes REALLY fast, too fast." The chomp
// is now a calm ARCADE pace at every speed: a fixed 250 ms
// per frame, a full open-close cycle of ~half a second, and
// road speed no longer drives the rate at all. (The #33/#34
// speed curves are retired by his verdict, not tuned further.)
// Build #36 pellet spacing: the lattice the bite syncs to is
// PELLET_SPACING_MI (below) — widened 0.09 → 0.12 mi in #36
// per Austin's same road test ("space them out a little bit
// further"); the phase math and the drawn pellets share the
// one constant so the bite can never drift off the dots.
// Build #47 (Austin's #46 road test, Nov 23, 2026): at cruise
// zoom the 0.12 mi lattice still read as a near-continuous
// beaded strand — "space those dots out and make them chomp
// on them." Doubled to 0.24 mi so the dots read as separate
// pellets with clear gaps; the bite phase keys off the same
// constant, so the chomp still lands on each dot's arrival.
// Build #51 (Austin, Dec 8, 2026): "needs to chomp faster as
// speed picks up." Speed scaling is BACK — but on his terms,
// not the retired #33/#34 curves. The crawl pace is the #36
// arcade rate he approved (250 ms per frame); from there the
// interval shrinks smoothly and linearly as speed builds,
// down to a 140 ms floor at 55+ mph — clearly quicker on the
// highway, a full ~0.28 s open-close cycle, and nowhere near
// the #34 curve's 100 ms blur. Under ~1 mph he still idles
// mouth-open, and the dot-synced bite's minimum-dwell gate
// below follows this same curve, so the bite quickens with
// speed too instead of being capped at the crawl pace.
// Build #57 (Austin, Dec 11, 2026): the chomp is SIMPLIFIED at
// his word — the speed curve, the dot-synced bite window, and
// the minimum-dwell gate are all gone. One fixed cycle: the
// mouth flips every CHOMP_FRAME_MS, so a full open-close cycle
// takes 2 seconds, at any speed, in dots and solid modes
// alike, on both displays. Parked (< 1 mph) he idles open.
const CHOMP_FRAME_MS = 1000;
// Pellet lattice spacing for the 'dots' route line (miles).
// Single source for the drawn pellets (routePelletData).
const PELLET_SPACING_MI = 0.24;
// Build #39 (marker declutter): POI badges within
// DECLUTTER_TRUCK_MI of the truck are not drawn (they sit
// under his own marker — Austin's #38 pile-up screenshot),
// and badges within DECLUTTER_STACK_MI of a higher-priority
// kept badge collapse into it (same-spot stacks). The full
// rule lives at declutteredMarkers in the map screen.
const DECLUTTER_TRUCK_MI = 0.08;
const DECLUTTER_STACK_MI = 0.03;
// Build #57: the one and only chomp timing — a fixed
// 1-second frame (2-second full open-close cycle). Kept as a
// function so both displays and the acceptance suite read the
// same single source the old speed curve used to be.
function chompFrameMs(): number {
  return CHOMP_FRAME_MS;
}
// Build #34 (lag): memoized like WiggleWrap — re-renders only
// when its bucketed speed prop changes; the chomp loop itself is
// a self-scheduling timeout inside, never a screen render.
// Build #57: the loop is the fixed 2-second cycle and nothing
// else — no speed input to the timing, no dot phase.
const ChompMarkerImage = memo(function ChompMarkerImage({
  speedMph,
}: {
  speedMph: number | null;
}) {
  const [closed, setClosed] = useState(false);
  const speedRef = useRef(speedMph);
  useEffect(() => {
    speedRef.current = speedMph;
  }, [speedMph]);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (!alive) return;
      // Rolling: flip the frame. Parked (< 1 mph): idle open.
      setClosed((c) => ((speedRef.current ?? 0) >= 1 ? !c : false));
      timer = setTimeout(tick, chompFrameMs());
    };
    timer = setTimeout(tick, chompFrameMs());
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);
  return (
    <Image
      source={closed ? PACMAN_CLOSED_IMAGE : truckMakeImage('pacman')}
      style={styles.navTruckMarker}
      resizeMode="contain"
    />
  );
});

// Truck picks: a LITTLE smoke from the stacks — two soft puffs
// that rise off the top of the cab, swell slightly and fade, on a
// staggered ~1.8 s loop. Pure Animated values, no state.
// Build #33 per-marker smoke specs (Austin, Nov 21, ~5:48 PM CT):
//  - 'red' (the red/white/blue truck): BLACK smoke, a steady
//    consistent stream while it rolls — three overlapping puffs
//    on a fast cycle, tinted near-black, never fully clearing.
//  - 'black' (the black truck with the two big stacks): WHITE
//    puffs — small clouds in a puff-puff-puff rhythm whose rate
//    SPEEDS UP with driving speed (same speed-scaling idea as
//    Pac-Man's chomp): ~1700 ms a cycle at a crawl down to
//    ~550 ms at 60 mph.
//  - every other truck: the light general puffs (mid-gray).
// The tint comes from the sprite's tintColor, so one asset
// serves all three.
type SmokeVariant = 'light' | 'blackSteady' | 'whitePuffs';

function smokeVariantForMake(make: string): SmokeVariant {
  if (make === 'red') return 'blackSteady';
  if (make === 'black') return 'whitePuffs';
  return 'light';
}

// Build #34 (lag): memoized — pure Animated loops inside; the
// map screen's renders skip this subtree unless the variant or
// bucketed speed changes.
const SmokePuffs = memo(function SmokePuffs({
  variant,
  speedMph,
}: {
  variant: SmokeVariant;
  speedMph: number | null;
}) {
  const [p1] = useState(() => new Animated.Value(0));
  const [p2] = useState(() => new Animated.Value(0));
  const [p3] = useState(() => new Animated.Value(0));
  // White-puff rhythm: bucketed to the nearest 100 ms so GPS
  // jitter doesn't restart the loop every fix.
  const whiteCycleMs =
    variant === 'whitePuffs'
      ? Math.round(
          Math.min(1700, Math.max(550, 1700 - (speedMph ?? 0) * 20)) / 100,
        ) * 100
      : 0;
  const cycleMs =
    variant === 'blackSteady' ? 1000 : variant === 'whitePuffs' ? whiteCycleMs : 1500;
  const puffCount = variant === 'blackSteady' ? 3 : 2;
  useEffect(() => {
    const values = [p1, p2, p3].slice(0, puffCount);
    const mk = (v: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(v, {
            toValue: 1,
            duration: cycleMs,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(v, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ]),
      );
    const loops = values.map((v, i) => mk(v, (cycleMs / puffCount) * i));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [p1, p2, p3, cycleMs, puffCount]);
  // Build #33: Austin couldn't see the puffs in #31/#32 — the old
  // sprite peaked at ~47% alpha in near-white gray, rendered at
  // 17 px with a 0.55 opacity peak (≈26% effective): invisible on
  // a bright map. The sprite is regenerated denser (alpha ~215,
  // mid-gray) and the puffs render ON TOP of the truck image
  // (they used to render underneath the cutout). Calibration,
  // Austin Nov 21 ~5:48 PM CT: he HAS seen a tiny bit of smoke
  // in #32 and wants A LITTLE BIT MORE — light puffs, clearly
  // visible, no rolling coal. So: 31 px render, 0.95 opacity
  // peak, a touch more swell and rise than the first #33 pass.
  const puffStyle = (v: Animated.Value) => ({
    opacity: v.interpolate({
      inputRange: [0, 0.25, 0.7, 1],
      outputRange:
        variant === 'blackSteady'
          ? [0.25, 0.92, 0.85, 0.3]
          : [0, 0.95, 0.6, 0],
    }),
    transform: [
      {
        // Build #46: rise scaled with the marker (30/26 → 20/17).
        translateY: v.interpolate({
          inputRange: [0, 1],
          outputRange: [0, variant === 'blackSteady' ? -20 : -17],
        }),
      },
      {
        scale: v.interpolate({
          inputRange: [0, 1],
          outputRange:
            variant === 'whitePuffs' ? [0.55, 1.3] : [0.65, 1.55],
        }),
      },
    ],
  });
  const tint =
    variant === 'blackSteady'
      ? '#161616'
      : variant === 'whitePuffs'
        ? '#FFFFFF'
        : undefined;
  // Build #46: white-puff size scaled with the marker (26 → 17).
  const sizeOverride =
    variant === 'whitePuffs' ? { width: 17, height: 17 } : undefined;
  const values = [p1, p2, p3].slice(0, puffCount);
  return (
    <>
      {values.map((v, i) => (
        <Animated.Image
          key={i}
          source={SMOKE_PUFF_IMAGE}
          style={[
            styles.smokePuff,
            // Build #46: stack offsets scaled with the stage
            // (25 → 17), same proportion of the stage width.
            // Build #47: stage widened 71 → 80, offsets 17 → 20
            // to stay over the stacks.
            i % 2 === 0 ? { left: 20 } : { right: 20 },
            sizeOverride,
            tint ? { tintColor: tint } : null,
            puffStyle(v),
          ]}
          resizeMode="contain"
        />
      ))}
    </>
  );
});

// Build #34 (lag — the headline fix): the nav truck marker as
// ONE memoized component. In #33 the marker JSX lived inline in
// the 12k-line map screen, so every screen render (20/sec from
// the motion tick) rebuilt it. Now the screen passes three
// BUCKETED props — the pick, the speed rounded to 5 mph steps,
// the screen rotation rounded to whole degrees — and React skips
// this subtree entirely whenever they don't change. The life
// inside (chomp / drift / smoke) is native-driver Animated and
// timeout loops that never touch screen state.
const NavTruckMarker = memo(function NavTruckMarker({
  make,
  speedMph,
  screenDeg,
}: {
  make: TruckMake;
  speedMph: number | null;
  screenDeg: number;
}) {
  const kind = markerKindFor(make);
  // Build #46: the heading spin applies to TRUCKS only.
  // Pac-Man stays screen-upright — MapLibre markers are
  // screen-space views, so no spin IS upright at every map
  // bearing. This matches the Google display's billboard
  // characters (Austin's standing spec: characters straight
  // up and down, no tilt; his #44/#45 "not straight" verdicts
  // were the spun characters). Pac-Man's chomp is untouched.
  // Build #51 (Dec 9, 2026): the kart branch that lived here
  // (WiggleWrap — steering wiggle, drift slide, burnout, and
  // the #52 skid marks) is GONE with the karts themselves;
  // Austin retired the Mario picks for a professional lineup.
  const spinDeg = kind === 'truck' ? screenDeg : 0;
  return (
    <View style={styles.navTruckWrap}>
      <View
        style={[
          styles.navTruckSpin,
          { transform: [{ rotate: `${spinDeg}deg` }] },
        ]}>
        {kind === 'pacman' ? (
          // Build #35: the left-of-line offset rides INSIDE
          // the spin group, so it stays on his left at any
          // heading (see styles.pacmanOffset).
          <View style={styles.pacmanOffset}>
            <ChompMarkerImage speedMph={speedMph} />
          </View>
        ) : (
          <>
            <Image
              source={truckMakeImage(make)}
              style={styles.navTruckMarker}
              resizeMode="contain"
            />
            <SmokePuffs
              variant={smokeVariantForMake(make)}
              speedMph={speedMph}
            />
          </>
        )}
      </View>
    </View>
  );
});

// Build #34 (lag): the nine-dots rail toggle as its own
// memoized component. Austin's headline symptom was this exact
// button taking ~5 seconds to open the icons panel: the tap
// queued behind the screen's 20/sec motion-tick re-renders. The
// tick no longer drives state (see displayPosDue), and the
// button itself is now a memo leaf — it re-renders only when
// its own open/nav props change, and its press handler is a
// stable callback from the screen.
const RailFab = memo(function RailFab({
  open,
  navigating,
  onToggle,
}: {
  open: boolean;
  navigating: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={
        open
          ? 'Hide map tools'
          : navigating
            ? 'Show navigation and map tools: current turn, steps, end navigation, map type, saved, my truck, trip, route, places, points of interest'
            : 'Show map tools: map type, saved, my truck, trip, route, places, points of interest'
      }
      style={({ pressed }) => [styles.railFab, pressed && styles.pressed]}>
      <Ionicons
        name={open ? 'close' : 'apps-outline'}
        size={26}
        color="#FFFFFF"
      />
    </Pressable>
  );
});

// Build #34 (truck speed limits): Austin on I-440 E near
// Little Rock, AR (Nov 21): "Fix speed limit. For trucks in AR
// is 70 mph" — the badge showed the car limit 75. Where a state
// holds trucks below cars, the badge (and the overspeed alert
// that reads the same value) must show the TRUCK number. The
// rules come from the 48-state sweep
// (goals/geopro-trucker-app/hidden_files/
// truck-speed-limits-48-states.md, Nov 21, 2026, IIHS-based):
// the 7 split-limit states, as CAPS — a cap only ever lowers a
// general limit, never raises one, so a lower posted segment
// (urban 65 in AR, work zones anywhere) still shows as posted.
//   AR 70 (cars 75, rural interstates/limited-access)
//   CA 55 (3+ axles or towing — every road in the state)
//   IN 65 (over 26,000 lb)
//   MI 65 (all freeways, incl. 75-posted segments)
//   MT 70 (cars 80)
//   OR 55 (over 10,000 lb default; ODOT posts 60/65 on named
//        eastern corridors — those segments carry a posted
//        maxspeed:hgv tag, which wins via the hgv path below)
//   WA 60 (over 10,000 lb — every road)
// NOT coded, per the sweep's cautions: Arizona (IIHS lists no
// split; a statute audit suggests 65 — ambiguous, follow IIHS)
// and Idaho (its split was REPEALED effective July 1, 2026 —
// trucks now run the car limit). Everywhere else trucks run the
// same maximum as cars. A posted maxspeed:hgv tag always wins
// over this table (see fetchOsmMaxspeedMph).
// Missouri needs NO cap and no special handling: SB 1408
// (eff. Aug 28, 2026) raised the rural interstate maximum to
// 75 for cars AND trucks — a posted 75 in Missouri is correct,
// never an error.
// ILLINOIS is coded separately below (Build #36, from the
// Nov 22, 2026 re-run sweep that resolved the old "partially
// verified" flag): the cap is COUNTY-level, so it can't live
// in this state table — see truckLimitForIlCounty.
const TRUCK_LIMIT_CAPS: Record<string, number> = {
  AR: 70,
  CA: 55,
  IN: 65,
  MI: 65,
  MT: 70,
  OR: 55,
  WA: 60,
};

function truckLimitForState(
  generalMph: number,
  stateAbbr: string | null,
): number {
  if (!stateAbbr) return generalMph;
  const cap = TRUCK_LIMIT_CAPS[stateAbbr];
  return cap != null && generalMph > cap ? cap : generalMph;
}

// Build #36 (Illinois county truck cap — the Nov 22, 2026
// I-55 incident: the app showed LIMIT 70 in Will County where
// the truck limit is 60). 625 ILCS 5/11-601(e): in Cook,
// DuPage, Kane, Lake, McHenry, and Will counties ONLY, a
// second-division vehicle of 8,001 lb or more (this app's
// truck always qualifies) is capped at 60 mph on interstate
// highways and 55 mph on all other roads. Everywhere else in
// Illinois trucks run the car maximum (70 interstate). Same
// discipline as the state caps: this only ever LOWERS the
// displayed limit, never raises it, and a posted maxspeed:hgv
// still wins outright (the caller skips this when the limit
// came from an hgv tag). County from the offline polygon
// lookup (ilCollarCountyAt, constants/tripLog); interstate
// from the matched road's name (interstateKeys).
function truckLimitForIlCounty(
  generalMph: number,
  latitude: number,
  longitude: number,
  onInterstate: boolean,
): number {
  if (!ilCollarCountyAt(latitude, longitude)) return generalMph;
  const cap = onInterstate ? 60 : 55;
  return generalMph > cap ? cap : generalMph;
}

// Build #33: OSM maxspeed fallback for the speed-limit badge.
// The Valhalla trace feed intermittently returns NO limit for
// whole stretches (Austin on US 80, Nov 20: "LIMIT —" while
// driving) — and Build #31's hold-last-known only helps when a
// limit was read earlier in the trip. When the trace comes back
// empty, ask OpenStreetMap directly (Overpass, same public
// instances the low-bridge check uses) for the maxspeed tag of
// the road under the truck. Values are parsed conservatively:
// "55 mph" and bare numbers (US tagging practice — this app is
// US-only) read as mph, an explicit km/h converts, anything else
// ("signals", "none", …) is ignored. Among the ways within ~30 m,
// the most common parseable value wins so a crossing side street
// can't outvote the road he's actually on.
function parseOsmMaxspeed(raw: unknown): number | null {
  if (typeof raw !== 'string') return null;
  const m = raw
    .trim()
    .toLowerCase()
    .match(/^(\d+(?:\.\d+)?)\s*(mph|km\/h|kmh|kph)?$/);
  if (!m) return null;
  const v = parseFloat(m[1]);
  if (!isFinite(v) || v <= 0) return null;
  const mph = m[2] && m[2] !== 'mph' ? v * 0.621371 : v;
  const rounded = Math.round(mph);
  return rounded >= 5 && rounded <= 100 ? rounded : null;
}

// Build #34: the lookup also asks for maxspeed:hgv — the
// truck-specific posted limit. Where mappers tagged it, that
// IS the posted truck limit and it wins outright (the posted
// sign always beats the state table): fromHgv says so, and the
// caller then skips the state cap. Otherwise the modal general
// maxspeed comes back with fromHgv false and the caller applies
// the split-state cap.
async function fetchOsmMaxspeedMph(
  lat: number,
  lng: number,
): Promise<{ mph: number; fromHgv: boolean } | null> {
  const query =
    `[out:json][timeout:10];` +
    `(way[maxspeed](around:30,${lat.toFixed(6)},${lng.toFixed(6)});` +
    `way["maxspeed:hgv"](around:30,${lat.toFixed(6)},${lng.toFixed(6)}););` +
    `out tags 20;`;
  for (const url of [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ]) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          // Overpass rejects generic library user agents with 406;
          // the app identifies itself, per the usage policy.
          'User-Agent': 'HammerLaneCo/2.1',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!resp.ok) continue;
      const data = await resp.json();
      const elements: any[] = Array.isArray(data?.elements)
        ? data.elements
        : [];
      // Modal value per tag family — the road he's actually on
      // outvotes a crossing side street in each family alike.
      const modalOf = (pick: (tags: any) => unknown): number | null => {
        const counts = new Map<number, number>();
        for (const el of elements) {
          const v = parseOsmMaxspeed(pick(el?.tags));
          if (v !== null) counts.set(v, (counts.get(v) ?? 0) + 1);
        }
        let best: number | null = null;
        let bestN = 0;
        counts.forEach((n, v) => {
          if (n > bestN) {
            best = v;
            bestN = n;
          }
        });
        return best;
      };
      const hgv = modalOf((tags) => tags?.['maxspeed:hgv']);
      if (hgv !== null) return { mph: hgv, fromHgv: true };
      const general = modalOf((tags) => tags?.maxspeed);
      if (general !== null) return { mph: general, fromHgv: false };
    } catch {
      continue;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export default function MapScreen() {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  // Build #23 (item 4): the turn banner must clear the PHONE'S
  // status bar (build #22 pinned it at top: 8 and it sat on top of
  // Larry's clock/notifications). The top safe-area inset is the
  // status bar's height on his phone; the banner drops to just
  // below it, and the *Nav anchor offsets key off the same number.
  const insets = useSafeAreaInsets();
  // Build #55 (Austin, Dec 10, 2026, 3:10 PM ET): "cut it
  // short at the top" — his app ran full-bleed under the
  // phone's status bar and its top cards crowded the time /
  // battery / signal readout; SmartTruckRoute reserves the
  // strip and starts below it. The reservation is now
  // explicit and belt-and-braces: the top inset used by every
  // top-anchored element is the LARGER of the safe-area inset
  // and Android's own status-bar height (either can report 0
  // in edge-to-edge configurations where the other is right),
  // and an opaque strip (statusBarStrip, rendered at the root)
  // paints the reserved band in the app's surface color so
  // the map itself never shows through behind the system
  // icons — the map is cut short at the top, as asked.
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 0) : 0,
  );
  const bannerTop = spacing.sm + topInset;
  // Build #27 (item 4): the turn banner's MEASURED height. The
  // banner's height varies (two-line instructions, the lane
  // strip), and the old fixed offsets for the floating buttons
  // below it guessed wrong — the banner's right edge sat on top
  // of the locate/compass circles and ate their taps. The banner
  // reports its real height via onLayout and the buttons hang
  // below the measured bottom edge.
  const [bannerHeight, setBannerHeight] = useState(0);
  const cameraRef = useRef<any>(null);
  // Build #30 (items 17/18): the Style B double-ding players —
  // Austin picked Style B on Nov 17, 2026 (low double = left,
  // high double = right, middle double = straight). The three
  // files are bundled assets; a player per direction, replayed
  // from 0 each time. They fire ONLY at the turn moment, together
  // with the spoken "now" prompt (see setNavIndex) — the 2 mi /
  // 1 mi / 0.2 mi ladder rungs are voice only (item 18 ruling).
  const cueLeftPlayer = useAudioPlayer(require('../../assets/turn-cues/cue-b-left.wav'));
  const cueRightPlayer = useAudioPlayer(require('../../assets/turn-cues/cue-b-right.wav'));
  const cueStraightPlayer = useAudioPlayer(require('../../assets/turn-cues/cue-b-straight.wav'));

  function playTurnCue(dir: 'left' | 'right' | 'straight') {
    try {
      const player =
        dir === 'left'
          ? cueLeftPlayer
          : dir === 'right'
            ? cueRightPlayer
            : cueStraightPlayer;
      void player.seekTo(0);
      player.play();
    } catch {}
  }
  const [selected, setSelected] = useState<TruckStop | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [mapType, setMapType] = useState<'standard' | 'hybrid'>('standard');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  // Build #54: the address picker's pending state — set when
  // resolution returns candidates instead of a pin (see
  // resolveAddressDetailed). The driver taps one; only then
  // does a pin/route get set. context says which search the
  // pick belongs to (the main destination search or a via
  // stop), and query is the text as typed, which the applied
  // result keeps as its name — same as a direct pin.
  const [destPicker, setDestPicker] = useState<{
    context: 'main' | 'via';
    query: string;
    candidates: GeocodeResult[];
  } | null>(null);
  // Build #54: the driver's GPS state, lazily reverse-geocoded
  // and cached — the picker's ordering hint only (it never
  // filters or overrides; see currentGpsState).
  const gpsStateRef = useRef<{ state: string | null; at: number }>({
    state: null,
    at: 0,
  });
  // Address autocomplete: suggestions appear while typing, from the
  // same Nominatim service the full search uses.
  const [suggestions, setSuggestions] = useState<SavedPlace[]>([]);
  const suggestTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suggestSeqRef = useRef(0);
  const [searchResult, setSearchResult] = useState<SavedPlace | null>(null);
  // Build #24 (item 12): the destination card opens COMPACT —
  // address + Truck route / Start route only — so most of the map
  // (and the destination pin) stays visible and long-pressable
  // (item 11 needs that map access). The chevron expands it to
  // the full option list. Expansion is keyed to the destination's
  // id, so every NEW destination starts compact automatically.
  const [destCardExpandedId, setDestCardExpandedId] = useState<string | null>(
    null,
  );
  const destCardExpanded =
    searchResult !== null && destCardExpandedId === searchResult.id;
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
  // Build #33: previous addresses — destinations he has actually
  // routed to, newest first, offered under the search box so a
  // repeat trip is one tap (constants/recentAddresses.ts). The
  // ref mirrors the state for the async routing path.
  const [recentAddresses, setRecentAddresses] = useState<RecentAddress[]>([]);
  const recentAddressesRef = useRef<RecentAddress[]>([]);
  const [recentsDismissed, setRecentsDismissed] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  // The right-side tool rail (Map type, Saved, My Truck, Trip, Route,
  // Places) lives behind one floating button — collapsed by default so it
  // never covers the map, especially during navigation.
  const [railOpen, setRailOpen] = useState(false);
  // Build #34 (lag): stable toggle for the memoized RailFab —
  // a fresh closure per render would defeat its memo.
  const toggleRail = useCallback(() => {
    setRailOpen((o) => !o);
  }, []);
  const [truck, setTruck] = useState<TruckProfile>(DEFAULT_TRUCK);
  const [truckOpen, setTruckOpen] = useState(false);
  // Phase 2: route preferences (fastest/shortest, tolls, highways,
  // ferries) and toggleable POI map layers.
  const [routeSettings, setRouteSettings] = useState<RouteSettings | null>(null);
  // Build #34: ref mirror for async paths that run outside
  // render (the geocode chain reads the picked engine when the
  // HERE tier is consulted).
  const routeSettingsRef = useRef<RouteSettings | null>(null);
  useEffect(() => {
    routeSettingsRef.current = routeSettings;
  }, [routeSettings]);
  // Build #36 (Google Maps display): is a Maps SDK key baked
  // into this build? Read once from the app config extra (the
  // same place tryGooglePlan reads the Routes key). No key →
  // the Google display cannot be offered and the current
  // (MapLibre) display stays, whatever the picker says.
  const googleMapsKeyPresent = (() => {
    const raw = Constants.expoConfig?.extra?.googleMapsKey;
    return typeof raw === 'string' && raw.trim().length > 0;
  })();
  // The Google display is ACTIVE only when the driver picked
  // it AND this build carries a key. A ref mirror rides along
  // for the camera driver / watchdog, which run outside render.
  const googleDisplayActive =
    routeSettings?.mapDisplay === 'google' && googleMapsKeyPresent;
  const googleDisplayRef = useRef(false);
  useEffect(() => {
    googleDisplayRef.current = googleDisplayActive;
  }, [googleDisplayActive]);
  const googleMapRef = useRef<any>(null);
  const [routeOpen, setRouteOpen] = useState(false);
  const [poiOpen, setPoiOpen] = useState(false);
  const [poiLayers, setPoiLayers] = useState<PoiLayerPrefs | null>(null);
  const [osmPois, setOsmPois] = useState<Partial<Record<PoiCategory, Poi[]>>>({});
  const [poiLoading, setPoiLoading] = useState<PoiCategory | null>(null);
  // Per-category lookup failures, kept separate from results so a failed
  // fetch is never displayed as a genuine "0 found".
  const [poiError, setPoiError] = useState<Partial<Record<PoiCategory, string>>>({});
  // Where each OSM category's cached results were loaded around, so a
  // pick made after driving across the state refetches instead of
  // silently reusing pins from hundreds of miles away.
  const osmCenterRef = useRef<Partial<Record<PoiCategory, Coord>>>({});
  const [selectedPoi, setSelectedPoi] = useState<Poi | null>(null);
  const [poiAlongRoute, setPoiAlongRoute] = useState(false);
  // POI picker (rail's POI pill): Build #24 (item 8) made it a
  // MULTI-select — every tile is an independent toggle in the
  // same layer prefs the Places panel drives, so any combination
  // (including all of them) can be on at once and every enabled
  // category renders together. There is no single "pick" anymore.
  const [poiPickerOpen, setPoiPickerOpen] = useState(false);
  // "Across the USA" POI loading: the visible map region, tracked from
  // region-change events. Active categories load for wherever the map
  // is looking (viewport), and along the planned route (corridor) —
  // GPS-radius loading below stays as the first-open fallback.
  const mapRef = useRef<any>(null);
  // Build #36 (Google Maps display): camera command shims.
  // Every camera call site in this screen speaks MapLibre
  // (cameraRef.jumpTo / flyTo / fitBounds, [lng, lat] centers).
  // When the Google display is active the same calls are
  // translated to react-native-maps on googleMapRef: jumpTo →
  // setCamera (no animation — the follow driver calls it at
  // tick rate), flyTo → animateCamera, fitBounds → fitToCoordinates.
  // BUILD #41 ROOT-CAUSE FIX: through Build #40 the jumpTo
  // translation called `moveCamera` — a method react-native-maps
  // MapView DOES NOT HAVE (verified against the installed
  // 1.27.2 source: setCamera / animateCamera / fitToCoordinates
  // exist; moveCamera exists nowhere). The optional chaining
  // swallowed it, so EVERY follow-camera command on the Google
  // display was a silent no-op: the plan's whole-route
  // fitToCoordinates landed, and nothing ever replaced it —
  // Austin's #38/#39/#40 road tests ("map shows all the way
  // down to Tennessee, won't zoom up to my current location").
  // #39's startNav fix could not work: it drove the same dead
  // shim harder. setCamera is the real non-animated camera set.
  // Zoom levels are the same web-mercator scale on both, and
  // the Google camera takes heading for bearing. One honest
  // difference: MapLibre fitBounds padding is per-side in dp;
  // react-native-maps takes one EdgePadding — the same object
  // shape, passed through.
  // Build #57: EVERY native camera call is validated and
  // guarded. The crash audit's #1 suspect was exactly this
  // path: the 50 ms motion tick's unguarded setCamera/jumpTo
  // landing on a map view mid-remount (the watchdog bumps
  // marker/route epochs by design) — a synchronous native
  // throw inside a setInterval callback is an uncaught JS
  // fatal, which in production reads as "the app just closed."
  // A bad camera input now drops one frame and records a
  // diagnostic instead of taking the process down.
  function validCenter(center?: [number, number]): boolean {
    return (
      !!center &&
      Number.isFinite(center[0]) &&
      Number.isFinite(center[1]) &&
      Math.abs(center[0]) <= 180 &&
      Math.abs(center[1]) <= 90
    );
  }
  function clampZoom(zoom?: number): number | undefined {
    if (zoom === undefined) return undefined;
    if (!Number.isFinite(zoom)) return undefined;
    return Math.min(20, Math.max(10, zoom));
  }
  function camJumpTo(opts: {
    center: [number, number];
    zoom?: number;
    bearing?: number;
  }) {
    try {
      if (!validCenter(opts.center)) return;
      const zoom = clampZoom(opts.zoom);
      const bearing =
        opts.bearing !== undefined && Number.isFinite(opts.bearing)
          ? ((opts.bearing % 360) + 360) % 360
          : undefined;
      if (googleDisplayRef.current) {
        googleMapRef.current?.setCamera?.({
          center: { latitude: opts.center[1], longitude: opts.center[0] },
          ...(zoom !== undefined ? { zoom } : {}),
          ...(bearing !== undefined ? { heading: bearing } : {}),
          pitch: 0,
        });
        return;
      }
      cameraRef.current?.jumpTo({
        center: opts.center,
        ...(zoom !== undefined ? { zoom } : {}),
        ...(bearing !== undefined ? { bearing } : {}),
      });
    } catch (e) {
      void recordDiagnosticError('camJumpTo', e);
    }
  }
  function camFlyTo(opts: {
    center?: [number, number];
    zoom?: number;
    bearing?: number;
    duration?: number;
  }) {
    try {
      if (opts.center !== undefined && !validCenter(opts.center)) return;
      const zoom = clampZoom(opts.zoom);
      const bearing =
        opts.bearing !== undefined && Number.isFinite(opts.bearing)
          ? ((opts.bearing % 360) + 360) % 360
          : undefined;
      if (googleDisplayRef.current) {
        googleMapRef.current?.animateCamera?.(
          {
            ...(opts.center
              ? {
                  center: {
                    latitude: opts.center[1],
                    longitude: opts.center[0],
                  },
                }
              : {}),
            ...(zoom !== undefined ? { zoom } : {}),
            ...(bearing !== undefined ? { heading: bearing } : {}),
            pitch: 0,
          },
          { duration: opts.duration ?? 300 },
        );
        return;
      }
      cameraRef.current?.flyTo({
        ...opts,
        ...(zoom !== undefined ? { zoom } : {}),
        ...(bearing !== undefined ? { bearing } : {}),
      });
    } catch (e) {
      void recordDiagnosticError('camFlyTo', e);
    }
  }
  function camFitBounds(
    bounds: [number, number, number, number],
    opts?: { padding?: any; duration?: number; allowDuringNav?: boolean },
  ) {
    // Build #41: follow-lock is AUTHORITATIVE during navigation.
    // A whole-route fit is a pre-start preview tool; while nav is
    // live the follow camera owns the view and NO fit may reframe
    // the map under the driver — enforced here at the shim so no
    // present or future caller can reintroduce the whole-route
    // yank. The one exception is the PiP overview, an explicit
    // mini-window mode that passes allowDuringNav.
    if (navIndexRef.current !== null && !opts?.allowDuringNav) return;
    // Build #57: same guard discipline as camJumpTo — a fit on
    // garbage bounds drops quietly instead of throwing natively.
    try {
      if (
        !bounds ||
        bounds.length !== 4 ||
        !bounds.every((n) => Number.isFinite(n))
      ) {
        return;
      }
      if (googleDisplayRef.current) {
        googleMapRef.current?.fitToCoordinates?.(
          [
            { latitude: bounds[1], longitude: bounds[0] },
            { latitude: bounds[3], longitude: bounds[2] },
          ],
          {
            edgePadding: opts?.padding ?? {
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
            },
            animated: (opts?.duration ?? 0) > 0,
          },
        );
        return;
      }
      cameraRef.current?.fitBounds(bounds, opts);
    } catch (e) {
      void recordDiagnosticError('camFitBounds', e);
    }
  }
  const [viewBounds, setViewBounds] = useState<PoiBbox | null>(null);
  const viewBoundsRef = useRef<PoiBbox | null>(null);
  const regionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Bumped on every new load request per category; a fetch whose token
  // is no longer current is stale (the map moved on) and its results
  // are dropped instead of overwriting fresher data.
  const osmRequestRef = useRef<Partial<Record<PoiCategory, number>>>({});
  const osmAbortRef = useRef<Partial<Record<PoiCategory, AbortController>>>({});
  // Regions each category has already loaded, so panning inside known
  // territory doesn't refetch, and panning somewhere new does.
  const osmLoadedAreasRef = useRef<Partial<Record<PoiCategory, PoiBbox[]>>>({});
  // Which route (by signature) each category's corridor load covers.
  const corridorKeyRef = useRef<Partial<Record<PoiCategory, string>>>({});
  // Sync mirrors for the debounced viewport loader and result merging,
  // which run outside render and must not act on stale state.
  const poiLayersRef = useRef<PoiLayerPrefs | null>(null);
  const osmPoisRef = useRef<Partial<Record<PoiCategory, Poi[]>>>({});
  const [routing, setRouting] = useState(false);
  const [routeCoords, setRouteCoords] = useState<Coord[]>([]);
  const [routeInfo, setRouteInfo] = useState<{ miles: number; minutes: number } | null>(
    null,
  );
  const [navSteps, setNavSteps] = useState<NavStep[]>([]);
  const [navIndex, setNavIndexState] = useState<number | null>(null);
  // Build #33 (clean map): chrome auto-hide state. cleanHidden
  // drives this screen's floating chrome AND (via the
  // constants/cleanMap store) the tab bar in the layout.
  // Build #34: the 20-second clock is a TIMESTAMP ref
  // (cleanLastTouchRef), stamped by every interaction — map
  // taps, prompts, nav start. #33 kept the timer in an effect
  // whose deps included the prompt state and a tap counter, so
  // ordinary nav churn kept tearing the timer down; combined
  // with the setting defaulting OFF (see routeSettings.ts), the
  // hide simply never engaged on Austin's phone.
  const [cleanHidden, setCleanHiddenState] = useState(false);
  const cleanLastTouchRef = useRef(0);
  const cleanHiddenRef = useRef(false);
  useEffect(() => {
    cleanHiddenRef.current = cleanHidden;
  }, [cleanHidden]);
  const [navDistMi, setNavDistMi] = useState<number | null>(null);
  const [myPos, setMyPos] = useState<Coord | null>(null);
  const [navOptions, setNavOptions] = useState<NavOptions>(DEFAULT_NAV_OPTIONS);
  // Build #58: theme settings (active theme + per-theme
  // profiles) — read here for the banner color / text scale
  // and the Pac-Man theme's ghosts; written in More.
  const [themeSettings, setThemeSettings] = useState<ThemeSettings>(
    DEFAULT_THEME_SETTINGS,
  );
  const [speedMph, setSpeedMph] = useState<number | null>(null);
  const [navRemain, setNavRemain] = useState<{
    miles: number;
    minutes: number;
    arriveLabel: string;
    // Build #27 (item 5): the arrival clock split for its own
    // always-on big cell in the nav strip — arriveShort is the
    // clock ("5:48 PM"), arriveZone the destination's zone
    // abbreviation ("EDT"), which rides in the cell's label
    // instead of shrinking the clock to fit.
    arriveShort: string;
    arriveZone: string;
  } | null>(null);
  // Build #34 (Austin, Nov 21): the far-right trip totals were
  // ONE tappable readout — tap cycled miles / time / arrival.
  // Build #37 (item 4): retired. All three figures are visible
  // at once again in their own cells (Austin's ask), so the
  // cycle state is gone.
  const [routeOptions, setRouteOptions] = useState<RouteOption[]>([]);
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);
  // Low bridges (build #17): clearance points on the ACTIVE route
  // below the truck's height, from the corridor check that runs
  // after every plan / alternate pick / reroute, plus the persistent
  // note shown when a low bridge stays on the route.
  const [lowBridges, setLowBridges] = useState<LowBridgePoint[]>([]);
  const [lowBridgeNote, setLowBridgeNote] = useState<string | null>(null);
  // Stops on the way (build #18): the ordered intermediate stops.
  // routeViasRef below is the ref mirror planRoute reads; the two
  // are only ever changed together through syncVias().
  const [vias, setVias] = useState<ViaPoint[]>([]);
  // Leg summaries of the currently applied route option — drives
  // the per-stop ETAs in the stops panel.
  const [routeLegs, setRouteLegs] = useState<{ miles: number; minutes: number }[]>([]);
  // Transient stops-panel note (e.g. the 10-stop cap message).
  const [stopsMsg, setStopsMsg] = useState<string | null>(null);
  const [trip, setTrip] = useState<TripRecord | null>(null);
  const [weighAlert, setWeighAlert] = useState<string | null>(null);
  // Build #32 (item 9): the truck-stop heads-up also carries its
  // brand badge, so the compact prompt card can show the chain's
  // own badge next to the short text instead of a generic pin.
  // Set only by the truck-stop announcement path; every other
  // prompt clears it.
  const [weighAlertBadge, setWeighAlertBadge] = useState<{
    bg: string;
    fg: string;
    text: string;
  } | null>(null);
  // Build #37 (item 2): the BIG alert card. When an announcement
  // carries one of these, the prompt renders as a large card
  // (SmartTruckRoute-style: what's ahead + how far, big enough to
  // read at a glance) instead of the small compact banner. Only
  // the four approved kinds get cards — weigh stations, fuel /
  // truck stops, low bridges, rest areas; every other prompt
  // keeps the small banner. One card at a time: a single state,
  // and a priority guard in showWeighAlert keeps a low-priority
  // card from knocking a safety card off the screen.
  const [weighAlertCard, setWeighAlertCard] = useState<{
    kind: 'weigh' | 'fuel' | 'rest' | 'stop' | 'bridge';
    title: string;
    detail: string;
  } | null>(null);
  const alertCardRef = useRef<{
    prio: number;
    at: number;
  } | null>(null);
  const [viaQuery, setViaQuery] = useState('');
  const [viaSearching, setViaSearching] = useState(false);
  const [viaDest, setViaDest] = useState<SavedPlace | null>(null);
  // Voice destination search: true while the recognizer is listening.
  const [listening, setListening] = useState(false);
  // Live navigation: camera follows the truck unless the driver grabs the
  // map; the full steps panel is an optional view, closed by default.
  const [navFollow, setNavFollow] = useState(true);
  const [stepsOpen, setStepsOpen] = useState(false);
  // Build #51 (Dec 9, 2026): the cockpit dash (components/
  // CockpitDash) — a full-screen overlay while navigating,
  // opened from the rail's nav pop-up, exited back to the map.
  // Nav ending always closes it (the overlay's render gate
  // also requires a live nav, so a stale flag can never strand
  // a dash over a parked map).
  // Build #52: dashModeRef mirrors the flag for the camera
  // driver (aheadCenter / driveFollowCamera read it every
  // tick — the dash's windshield framing depends on it), so
  // every set goes through this one wrapper.
  const [dashMode, setDashModeState] = useState(false);
  const dashModeRef = useRef(false);
  const setDashMode = (on: boolean) => {
    dashModeRef.current = on;
    setDashModeState(on);
  };
  // (Render-adjust pattern, not an effect: when nav ends, the
  // dash flag clears with it, so the next trip starts on the
  // map — the dash is a deliberate choice each trip.)
  const [dashNavIndex, setDashNavIndex] = useState(navIndex);
  if (navIndex !== dashNavIndex) {
    setDashNavIndex(navIndex);
    if (navIndex === null) setDashMode(false);
  }
  // Build #33 (clean map): the auto-hide timer. While navigating
  // with the Clean map setting ON (and the steps panel closed),
  // 20 seconds without interaction hides the floating chrome +
  // tab bar; the turn banner and the speed-limit trip bar are
  // not chrome — they always stay. Restoring the chrome is
  // event-driven, not effect-driven: map taps, prompts
  // (showWeighAlert), ending navigation (stopNav) and turning
  // the setting off (persistRouteSettings) each unhide directly.
  // Build #34 (clean map, reworked): a 1-second checker while
  // navigating. The clock starts when this effect arms (nav
  // start / setting flip) and restarts from the timestamp ref
  // on every interaction; the checker fires the hide the first
  // second the full 20 s have elapsed with no interaction. It
  // cannot be starved by re-renders or prompt churn the way
  // #33's dep-driven setTimeout could, and once hidden it stays
  // hidden until an interaction unhides (those paths stamp the
  // ref and clear the state directly).
  useEffect(() => {
    if (navIndex === null || !routeSettings?.cleanMap || stepsOpen) {
      return;
    }
    cleanLastTouchRef.current = Date.now();
    const t = setInterval(() => {
      if (cleanHiddenRef.current) return;
      if (Date.now() - cleanLastTouchRef.current >= CLEAN_MAP_HIDE_MS) {
        cleanHiddenRef.current = true;
        setCleanHiddenState(true);
        setCleanHidden(true);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [navIndex, routeSettings?.cleanMap, stepsOpen]);
  // Build #19: the truck marker's amber heading wedge rotates with
  // the smoothed GPS course relative to the map's bearing, and the
  // heading readout chip shows the same course as a cardinal +
  // degrees. Mirrors navHeadingRef into state, throttled to ~2°
  // changes.
  const [navCourseDeg, setNavCourseDeg] = useState<number | null>(null);
  // Build #45: the GOOGLE marker's bearing — the route's own
  // direction at the truck's accepted along-position, smoothed
  // like the course and mirrored to state on the same ~2° gate.
  // Null until the first accepted projection of a nav session;
  // the Google marker falls back to the GPS course until then.
  const [navRouteBearingDeg, setNavRouteBearingDeg] = useState<number | null>(
    null,
  );
  // Current elevation (feet) from the GPS altitude. Build #30
  // (item 11): shown in the top-left stack just below the turn
  // banner, with the Report button directly under it (the
  // bottom-left / bottom-right placements of earlier builds are
  // superseded).
  const [elevationFt, setElevationFt] = useState<number | null>(null);
  // Build #33 (Austin, Nov 21): satellites-used readout ("SAT 28")
  // next to the elevation line — his other GPS shows it and he
  // wants the same here. Fed by the hammerlane-gnss module
  // (GnssStatus, usedInFix count); stays null (chip hidden)
  // whenever satellite data is unavailable — never a fake number.
  const [satUsed, setSatUsed] = useState<number | null>(null);
  useEffect(
    () => subscribeSatelliteStatus((used) => setSatUsed(used)),
    [],
  );
  // Current map bearing in degrees (0 = north up). Tracked from the
  // region-change events so the compass needle can point at true
  // north now that two-finger rotation is enabled (Larry, Nov 7 —
  // this reverses the build #4 north-up lock at his word).
  const [mapHeading, setMapHeading] = useState(0);
  // Build #21: picture-in-picture is showing right now. While true
  // the screen renders ONLY the map + a compact turn banner (the
  // tab layout hides its own bar/header off the same flag in
  // constants/pipState), and the full layout returns on PiP exit.
  const [inPip, setInPip] = useState(false);
  // Build #22 (item 1) framed the WHOLE route (overview) in the
  // PiP mini window; build #27 (item 8) retired that — the mini
  // window now keeps the live follow view. pipOverview survives
  // only as the (now always-off) stand-down flag the camera
  // driver and watchdog still check, and its diagnostic marker.
  const [pipOverview, setPipOverview] = useState(false);
  const pipOverviewRef = useRef(false);
  // Frames the whole route in the PiP mini window. Held in a ref
  // (assigned once by an effect near its definition below). Build
  // #27: no longer called on PiP entry (see the poll effect) —
  // kept wired so the overview can return if Larry asks for it.
  const fitPipOverviewRef = useRef<() => void>(() => {});
  // Build #22 (item 2): the route chip's small X now hides ONLY the
  // card — the route, its line and its stops stay put. A slim pill
  // brings the card back (and the pill's own X is the real clear).
  const [chipHidden, setChipHidden] = useState(false);
  // Build #21: Larry's saved home (constants/home.ts, on-device
  // only) — drives the address card's Set home action and the
  // "Route home" launcher shortcut.
  const [homePlace, setHomePlace] = useState<HomePlace | null>(null);
  const homePlaceRef = useRef<HomePlace | null>(null);
  const routeHomeBusyRef = useRef(false);

  function noteElevation(meters: number | null | undefined) {
    if (meters == null || !Number.isFinite(meters)) return;
    setElevationFt(Math.round(meters * 3.28084));
  }
  // Posted speed limit (mph) for the current road; null = unknown.
  // Build #27 (item 11): the badge now SHOWS the unknown state
  // instead of hiding — a badge that silently vanishes mid-route
  // reads as a glitch, and the 5-over alert rides on this value.
  const [speedLimitMph, setSpeedLimitMph] = useState<number | null>(null);
  const speedLimitRef = useRef<number | null>(null);
  // Build #31 (speed-limit hold): where the last REAL limit was
  // read. When a trace lookup fails or comes back with no data,
  // the last known limit keeps showing while the truck is still
  // within ~0.75 mi of that spot (a brief gap, presumably the
  // same road); past that the badge honestly blanks again rather
  // than carrying a stale limit onto a different road.
  const speedLimitGoodRef = useRef<{
    latitude: number;
    longitude: number;
  } | null>(null);
  // Build #35 (note 7 — WRONG ROAD NAME): the banner's "On …"
  // road label comes from the MAP-MATCHED road under the
  // truck — the names on the same Valhalla trace_attributes
  // response that feeds the speed limit — never from the
  // route's maneuver steps. The old source (navSteps[navIndex]
  // street names) names the road of the segment the NEXT
  // maneuver belongs to, so on I-255 the banner could read
  // "On I 57 North" for a road he was not on. Null = unknown:
  // the label honestly shows nothing rather than a wrong
  // name. The ref remembers where the name was read so a
  // nameless stretch clears it once he has clearly left that
  // road (>1 mi) instead of carrying it forever.
  const [matchedRoad, setMatchedRoad] = useState<string | null>(null);
  const matchedRoadRef = useRef<{
    name: string;
    latitude: number;
    longitude: number;
  } | null>(null);
  // Build #35 (note 4 — MAP TOO TOUCHY + HOLD-TO-ROUTE):
  // the pending hold-to-pin state. MapLibre RN v11 exposes
  // only onPress/onLongPress on the map — no long-press-
  // duration prop — and the native long-press fires at the
  // platform threshold (~500 ms). The hold Austin asked for
  // is therefore composed: native long-press STARTS the hold
  // (and shows the hint), a timer COMPLETES it, and any tap,
  // drag, or second long-press cancels it. The hint state
  // drives the on-screen chip.
  // Build #36 (Austin's live call, Nov 22, 2026 ~5:38 PM
  // CT): the total hold is now TWO seconds (supersedes the
  // #35 3-second spec) — ~500 ms native threshold + a 1.5 s
  // completion timer. Same composed hold on both displays
  // (the Google display's long-press starts it identically).
  const [holdHint, setHoldHint] = useState(false);
  const holdPinRef = useRef<{
    latitude: number;
    longitude: number;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  // Build #27 (item 12): the compass "N" button is a LATCHING
  // north-up toggle. While latched, the follow camera holds
  // bearing 0 no matter the travel direction; unlatching returns
  // the map to exactly the orientation it had before the latch
  // (in follow mode that is the live course-up view; freehand,
  // the bearing saved in preNorthBearingRef). Replaces the old
  // behavior where the follow camera snapped the map back to
  // course-up within a tick of the tap, making north-up a
  // momentary peek.
  const [northLock, setNorthLock] = useState(false);
  const northLockRef = useRef(false);
  const preNorthBearingRef = useRef(0);
  // Build #27 (item 3): repeated interstate shield badges along
  // the route ahead of the truck (positions recomputed in the nav
  // loop while the current road is an interstate), so the cruise
  // view shows the route's number 2–3 times instead of one long
  // unlabelled blue line.
  const [routeShields, setRouteShields] = useState<
    {
      id: string;
      latitude: number;
      longitude: number;
      label: string;
      kind: 'interstate' | 'us' | 'state' | 'county';
    }[]
  >([]);
  const shieldTrackRef = useRef<{ alongMi: number; key: string } | null>(null);
  const navWatchRef = useRef<any>(null);
  const navStepsRef = useRef<NavStep[]>([]);
  const navIndexRef = useRef<number | null>(null);
  const navOptionsRef = useRef<NavOptions>(DEFAULT_NAV_OPTIONS);
  const routeDestRef = useRef<{ latitude: number; longitude: number } | null>(null);
  const routeCoordsRef = useRef<Coord[]>([]);
  const reroutingRef = useRef(false);
  const lastRerouteRef = useRef(0);
  // Build #31 (routing resilience): WHY the last planRoute call
  // failed — 'busy' (network error, timeout, 429/5xx from the
  // free public routing server) vs 'noroute' (the server answered
  // and there genuinely is no truck route). Busy failures retry
  // quietly with backoff via the chain below and never blank the
  // route already on the map; only 'noroute' may tell the driver
  // no route exists.
  const routeFailKindRef = useRef<'busy' | 'noroute' | null>(null);
  // Build #36 (Austin's #35 road test, Nov 22, 2026 ~5:39 PM
  // CT): engine-fallback notices ("Google routing is the main
  // engine, but this build has no Google Routes key yet —
  // routing with Valhalla instead." and the genuine-failure
  // variants) show ONCE PER TRIP, not on every re-route —
  // every redo of directions was bringing the red banner
  // back and he wants it gone. This set holds the notice
  // kinds already shown for the current trip; planRoute
  // clears it on a fresh (non-reroute) plan, and stopNav /
  // clearRoute clear it too. The notice disappears entirely
  // once Google is provisioned and a build carries the
  // Routes key (the no-key path then never runs).
  const fallbackNoticeShownRef = useRef<Set<string>>(new Set());
  function showFallbackNoticeOnce(kind: string, message: string) {
    if (fallbackNoticeShownRef.current.has(kind)) return;
    fallbackNoticeShownRef.current.add(kind);
    setLocationError(message);
  }
  const routeRetryRef = useRef<{
    timer: ReturnType<typeof setTimeout> | null;
    attempts: number;
  }>({ timer: null, attempts: 0 });
  const offRouteStreakRef = useRef(0);
  // Build #30 (item 16): the heads-up ladder's progress for the
  // current REAL maneuver — which step it targets and which rung
  // (1 = 2 mi, 2 = 1 mi, 3 = 0.2 mi) last fired. Keyed to the
  // steps array itself so a replan (new array) resets it.
  const turnLadderRef = useRef<{
    steps: NavStep[];
    stepIdx: number;
    rung: number;
  } | null>(null);
  // Build #30 (item 21): the state the truck was last known to be
  // in (offline polygon lookup, constants/tripLog.stateAbbrAt) —
  // the welcome fires when this changes to a different state.
  const navStateRef = useRef<string | null>(null);
  const tripWatchRef = useRef<any>(null);
  const announcedWeighRef = useRef<Set<string>>(new Set());
  // Build #55 (item 9 — Firestore weigh statuses): the
  // post-pass report prompt (Austin, Dec 11, 2026: the 5-mile
  // notice states OPEN or CLOSED; the "what did you see?"
  // prompt comes 0.5 mi PAST the station). weighAlongRef
  // remembers each nearby station's along-route position
  // (recorded in the approach loop while it is still ahead);
  // weighPromptedRef keeps one prompt per station per trip.
  const [weighReportPrompt, setWeighReportPrompt] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const weighReportPromptRef = useRef<{ id: string; name: string } | null>(
    null,
  );
  const weighAlongRef = useRef<Map<string, number>>(new Map());
  const weighPromptedRef = useRef<Set<string>>(new Set());
  const weighPromptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  // Low-bridge bookkeeping (build #17): ref mirror for the nav
  // warning loop, the corridor candidates from the last check (so
  // alternate picks can be filtered instantly from the same fetch),
  // a sequence guard that drops stale checks, cumulative Valhalla
  // avoid points per destination, and the signature of the route
  // currently applied (a check only ever acts on its own route).
  const lowBridgesRef = useRef<LowBridgePoint[]>([]);
  const lowBridgeCandidatesRef = useRef<LowBridgeCandidate[]>([]);
  const lowBridgeCheckRef = useRef(0);
  const lowBridgeAbortRef = useRef<AbortController | null>(null);
  const lowBridgeAvoidsRef = useRef<{ destKey: string; points: Coord[] }>({
    destKey: '',
    points: [],
  });
  const routeSigRef = useRef<string | null>(null);
  const announcedLowBridgeRef = useRef<Set<string>>(new Set());
  // Route progress (miles along the route) + the trimmed line state:
  // while navigating, the drawn route line starts at the truck so the
  // part already driven disappears behind it.
  const navAlongRef = useRef(0);
  const navTrimIdxRef = useRef(0);
  const [remainingCoords, setRemainingCoords] = useState<Coord[] | null>(null);
  // Build #42 (item 1): mirror of remainingCoords for the nav
  // watcher's self-heal, plus the trim's last-ACCEPTED fix — the
  // leap guard measures each new projection against it. Both are
  // reset wherever a route is (re)applied or nav stops.
  const remainingCoordsRef = useRef<Coord[] | null>(null);
  const trimGuardRef = useRef<{
    lat: number;
    lng: number;
    at: number;
    alongMi: number;
  } | null>(null);
  // 5-mile POI / hazard / weather announcements: once per item per
  // nav session (keys carry a stage suffix where there are two calls).
  const announcedPoiRef = useRef<Set<string>>(new Set());
  // Build #54: spacing clock for the POI announcement path —
  // see the winner-only marking in the fix handler. Deferred
  // candidates are never consumed while they wait.
  const lastPoiAnnounceRef = useRef(0);
  const announcedHazardRef = useRef<Set<string>>(new Set());
  const announcedWeatherRef = useRef<Set<string>>(new Set());
  // Build #33 (double-announcement fix, Austin Nov 21): the
  // key-based dedupe above was NOT enough — the bundled truck
  // stop data carries the same physical stop as multiple
  // records with DIFFERENT ids (689 same-name/same-spot groups,
  // 903 same-name pairs within half a mile: one OSM node for the
  // building, another for the pumps, ...). Each record has its
  // own key, and records a few hundred feet apart enter the
  // 5-mile band on different GPS fixes, so he heard "Truck stop
  // in 5 miles — <same name>" TWICE. The same hole let a bundled
  // stop and its OSM fuel-layer twin announce separately. This
  // list remembers WHERE + WHAT was already announced (name +
  // position); a same-name record within 0.5 mi of an announced
  // spot counts as the same stop and is marked silently.
  const announcedSpotRef = useRef<
    { name: string; latitude: number; longitude: number }[]
  >([]);
  function spotAlreadyAnnounced(
    name: string | null | undefined,
    latitude: number,
    longitude: number,
  ): boolean {
    const n = (name ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!n) return false;
    return announcedSpotRef.current.some(
      (s) =>
        // Same name, or one name containing the other ("Pilot"
        // vs "Pilot Travel Center" — the bundled record and its
        // OSM twin don't always spell it identically).
        (s.name === n || s.name.includes(n) || n.includes(s.name)) &&
        distMi(s.latitude, s.longitude, latitude, longitude) <= 0.5,
    );
  }
  function recordAnnouncedSpot(
    name: string | null | undefined,
    latitude: number,
    longitude: number,
  ) {
    const n = (name ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!n) return;
    if (spotAlreadyAnnounced(n, latitude, longitude)) return;
    announcedSpotRef.current.push({ name: n, latitude, longitude });
  }
  const weatherCheckRef = useRef(0);
  const overspeedRef = useRef(0);
  // Odometer (miles driven, resettable) + hazard reports + the
  // current-conditions readout for the weather chip.
  const [odoMi, setOdoMi] = useState(0);
  const odoShownRef = useRef(0);
  const [hazards, setHazards] = useState<HazardReport[]>([]);
  const hazardsRef = useRef<HazardReport[]>([]);
  const [reportOpen, setReportOpen] = useState(false);
  const [weatherNow, setWeatherNow] = useState<{
    tempF: number;
    label: string;
    windMph: number;
  } | null>(null);
  const weatherNowRef = useRef(0);
  // RainViewer radar frame path (latest), when the radar option is on.
  const [radarPath, setRadarPath] = useState<string | null>(null);
  // Smoothed badge position: the truck icon glides between GPS fixes
  // instead of hopping fix-to-fix.
  const [displayPos, setDisplayPos] = useState<Coord | null>(null);
  const badgePosRef = useRef<Coord | null>(null);
  const badgeAnimRef = useRef<{
    from: Coord;
    to: Coord;
    start: number;
    dur: number;
  } | null>(null);
  const badgeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Build #20 motion engine: the badge no longer animates fix-to-fix
  // on a fixed-duration line. The latest raw fix (plus its speed)
  // feeds a continuous 50 ms tick that dead-reckons the aim point
  // along the smoothed heading between fixes and chases it with an
  // exponential approach — the truck glides and keeps rolling
  // between fixes instead of hopping. The same tick drives the
  // follow camera (see driveFollowCamera).
  const badgeTargetRef = useRef<{
    pos: Coord;
    at: number;
    speedMps: number | null;
  } | null>(null);
  // Build #55 (Austin, Dec 10, 2026, 5:03 PM ET — I-285 /
  // Loop Rd cloverleaf): the truck marker cut across the
  // infield on a tight 270° loop ramp. The marker glides
  // toward RAW GPS fixes, and between fixes the motion tick
  // dead-reckons along the smoothed GPS course — on a loop
  // the smoothed course lags the curve badly, so the aim
  // point runs straight across the inside of the circle and
  // the badge chases it off the road. When the nav watcher
  // accepts a route projection with the truck ON the line
  // (offMi within the snap band), it re-aims the badge at the
  // SNAPPED point and stamps this ref with the accepted
  // along-position + the fix time; while the stamp matches
  // the live target, the tick dead-reckons ALONG THE ROUTE
  // (coordAtAlong) instead of along the course, so the truck
  // hugs the ramp through the whole loop. A raw (unsnapped)
  // glide — off-route driving, no route, a rejected
  // projection — clears the stamp and the marker follows the
  // GPS truthfully again.
  const badgeSnapRef = useRef<{ alongMi: number; at: number } | null>(null);
  const badgeTickRef = useRef({ lastAt: 0, camTicks: 0 });
  // Build #34 (lag): the last position actually pushed into
  // displayPos STATE (and when). The 50 ms motion tick keeps its
  // internal glide math in refs at full rate, but state updates —
  // each one a re-render of this whole screen — are throttled by
  // displayPosDue() below.
  const displayPushRef = useRef<{ pos: Coord; at: number } | null>(null);
  // Follow-camera zoom: the staged turn zoom now only NAMES the
  // target; the camera driver eases the applied zoom toward it, so
  // push-ins are smooth instead of discrete flyTo jumps.
  const navZoomTargetRef = useRef(15);
  // Build #24 (item 7): the current speed-scaled cruise zoom —
  // the staged turn-zoom logic recomputes it from the truck's
  // speed on every nav fix (15 in town, 13.9 at highway speed so
  // ~1–2 more miles of road show ahead).
  const cruiseZoomRef = useRef(15);
  const camZoomRef = useRef(15);
  const lastCamRef = useRef<{
    lat: number;
    lng: number;
    heading: number | null;
    zoom: number;
    at: number;
  } | null>(null);
  // Safe-zone watchdog (build #20): ~once a second while follow is
  // engaged, project the truck to screen pixels; if it ever leaves
  // the safe zone, force a recenter, and if it stays out, remount
  // the truck marker (epoch key) as a recovery.
  const watchdogRef = useRef({
    lastCheck: 0,
    badStreak: 0,
    lastEpochBump: 0,
    bearingStreak: 0,
  });
  // Mirror of the map's actual bearing (from region-change events)
  // for the watchdog's heading-up check.
  const mapHeadingRef = useRef(0);
  const windowDimsRef = useRef({ w: 0, h: 0 });
  const [markerEpoch, setMarkerEpoch] = useState(0);
  // Build #43: route-line remount epoch for the Google display.
  // #42 keyed the Google route polylines by the route's geometry
  // identity (routeLineKey) so a reroute remounts them — but in
  // Austin's #42 session (fresh install over a live drive →
  // re-plan → nav) the polylines never appeared at all, while
  // every piece of JS state behind them was provably healthy.
  // The epoch gives map.tsx deliberate remount moments the
  // geometry key can't express: nav start, a self-heal rebuild,
  // the Google display (re)activating, and the native map
  // reporting ready. It rides inside routeLineKey.
  const [routeLineEpoch, setRouteLineEpoch] = useState(0);
  // Build #43: Pac-Man's chomp frame for the GOOGLE display's
  // image marker (the live-view ChompMarkerImage owns the frame
  // on MapLibre; on Google the chomp is an icon swap between
  // two pre-rendered frames, driven by the effect below).
  // Build #57: the frame is the fixed 2-second cycle state —
  // the old bite state and its dwell gate are gone with the
  // rest of the retired chomp machinery.
  const [googlePacTimerClosed, setGooglePacTimerClosed] = useState(false);
  // Build #50: the truck SMOKE frame for the GOOGLE display —
  // the same icon-swap pattern as the chomp: while a truck pick
  // is navigating and rolling, the marker alternates between
  // the plain icon and the smoke icon (puffs baked over the
  // stack tips, gen_markers_nav50.py), so the stacks visibly
  // puff on this display too. On MapLibre the live SmokePuffs
  // animation already does this job.
  const [googleSmokeOn, setGoogleSmokeOn] = useState(false);
  // Passed-maneuver tracking for the sooner reroute (build #20):
  // distance-to-turn per step — if it bottomed out close to the
  // maneuver and then rises on consecutive fixes, he drove past it.
  const maneuverTrackRef = useRef<{
    stepIdx: number;
    minD: number;
    lastD: number;
    rises: number;
  } | null>(null);
  const weighAlertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const routeViasRef = useRef<ViaPoint[]>([]);
  // Multi-stop nav bookkeeping (build #18): stops already announced
  // as passed this route (by stopKey), how many have been passed
  // (their announcement numbers run in the order they're reached),
  // and the last successful plan's endpoints so stop edits can
  // replan without a fresh GPS fix.
  const announcedStopRef = useRef<Set<string>>(new Set());
  const passedStopsRef = useRef(0);
  const lastPlanRef = useRef<{
    fromLat: number;
    fromLng: number;
    destLat: number;
    destLng: number;
  } | null>(null);
  const routeDestNameRef = useRef<string | null>(null);
  // Build #39: the routed destination's label info — the
  // verified facility name and/or street number the winner's
  // flag carries (see renderDestFlag). Set by truckRouteTo
  // from the destination card; cleared with the route.
  // Build #40: destName rides along (the destination string the
  // route was planned to) so the nav destination chip can still
  // name the place when only part of the label verified, and
  // truckRouteTo derives label info from it when a caller
  // passes none (see deriveDestLabel).
  const [destLabelInfo, setDestLabelInfo] = useState<{
    name?: string;
    streetNumber?: string;
    destName?: string;
  } | null>(null);
  // Build #40: facility name labels drawn by the app itself at
  // the buildings in view (constants/poi.ts fetchFacilityLabels)
  // — Austin's "names on the buildings" ask. Loaded per viewport
  // only at close zoom (see FACILITY_LABEL_MAX_SPAN); the refs
  // mirror the POI viewport loader's machinery (debounce timer,
  // abort/token, covered-area memory).
  const [facilityLabels, setFacilityLabels] = useState<FacilityLabel[]>([]);
  const facilityLabelsRef = useRef<FacilityLabel[]>([]);
  const labelsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const labelsAbortRef = useRef<AbortController | null>(null);
  const labelsTokenRef = useRef(0);
  const labelsLoadedRef = useRef<PoiBbox[]>([]);
  // Build #40: the arrival check-in prompt's dismissal, keyed to
  // the destination it was dismissed for — a new destination
  // re-arms it, the same destination never nags twice.
  const [checkInPromptOffKey, setCheckInPromptOffKey] = useState<string | null>(
    null,
  );
  // Build #40: the truck-entrance SUGGESTION (Austin reopened
  // auto-detection Nov 23, 2026 — "Try again for truck
  // entrance" — under strict high-confidence rules; see
  // fetchEntranceSuggestion in constants/poi.ts). State is the
  // single live suggestion for the working destination;
  // suppressions are the driver's permanent "Not here" verdicts
  // (constants/checkin.ts), mirrored in a ref for the resolver.
  // The suggestion is never stored as a check-in unless he taps
  // "Save as check-in" — and a saved check-in always wins: the
  // resolver clears the suggestion the moment one exists.
  const [entranceSuggestion, setEntranceSuggestion] = useState<
    (EntranceSuggestion & { key: string }) | null
  >(null);
  const [entranceSuppressions, setEntranceSuppressions] = useState<string[]>(
    [],
  );
  const entranceSuppressionsRef = useRef<string[]>([]);
  const [entranceCardOffKey, setEntranceCardOffKey] = useState<string | null>(
    null,
  );
  const entranceAbortRef = useRef<AbortController | null>(null);
  const entranceTokenRef = useRef(0);
  const entranceCacheRef = useRef<Map<string, EntranceSuggestion | null>>(
    new Map(),
  );
  const navFollowRef = useRef(true);
  // Build #19: pending auto re-center — when a map grab pauses
  // follow mid-navigation, this timer re-locks follow after ~5 s
  // without further interaction (Google Maps behavior).
  const autoFollowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Check-in points (Larry, Nov 8): the checkered flag marks the
  // address the route ends at; a second, smaller flag marks where a
  // driver actually checks in. The working destination below is set
  // on every successful route plan and intentionally survives
  // clearRoute() — dropping a pin to mark the check-in spot clears
  // the route, and the pin card still needs to know which
  // destination the point belongs to.
  const [destContext, setDestContext] = useState<{
    latitude: number;
    longitude: number;
    name: string | null;
  } | null>(null);
  const destContextRef = useRef<{
    latitude: number;
    longitude: number;
    name: string | null;
  } | null>(null);
  // Driver-saved check-ins (constants/checkin.ts), keyed by
  // destination. The ref mirror serves the async resolvers.
  const [checkIns, setCheckIns] = useState<CheckInMap>({});
  const checkInsRef = useRef<CheckInMap>({});
  // The second flag, once resolved: the driver's own saved check-in
  // for the working destination, if he has set one. (An automatic
  // map-detected "truck entrance" flag shipped in build #14 and was
  // removed the same day at Larry's call — it flagged wrong spots at
  // rural/unmapped destinations. Saved check-ins are his marks only.)
  const [checkInFlag, setCheckInFlag] = useState<{
    key: string;
    latitude: number;
    longitude: number;
  } | null>(null);
  const resolveCheckInRef = useRef<
    (dest: { latitude: number; longitude: number; name: string | null }) => void
  >(() => {});
  // Smoothed GPS course. It feeds the navigation camera heading
  // (Driver's POV — the map turns with the truck, so the road runs
  // up-and-down; confirmed again by Larry's reference pictures,
  // Nov 8), the ahead-of-truck camera shift (aheadCenter), the
  // marker's heading wedge, and the heading readout chip. Null
  // until the first rolling fix gives us one.
  const navHeadingRef = useRef<number | null>(null);
  // Build #45: smoothed route bearing at the truck (see
  // navRouteBearingDeg) — the ref the watcher smooths into.
  const routeBearingRef = useRef<number | null>(null);

  // Build #47: the follow anchor is measured off the bottom
  // strip itself. stripAnchorRef holds the navStrip's top edge
  // (dp, in the map container's coordinates) and the container's
  // height, captured by measureStripAnchor from the strip's and
  // the container's layout (see the refs' JSX below). It exists
  // because the two chrome layouts put the strip in different
  // places — tab bar up: strip top ≈ 0.69 of the window; clean
  // map (tab bar hidden, scene full-height): ≈ 0.815 — and the
  // map VIEW's height changes with them, so #46's fixed
  // window-height fraction landed the truck under the strip in
  // the tab-bar layout. Null until the strip first lays out;
  // aheadCenter falls back to the #46 shift until then.
  const stripAnchorRef = useRef<{ stripTopY: number; mapH: number } | null>(
    null,
  );
  const mapRootRef = useRef<View>(null);
  const navStripRef = useRef<View>(null);
  function measureStripAnchor() {
    const strip = navStripRef.current;
    const root = mapRootRef.current;
    if (!strip || !root) return;
    strip.measureInWindow((_sx, sy) => {
      root.measureInWindow((_rx, ry, _rw, rh) => {
        if (rh > 0) {
          stripAnchorRef.current = { stripTopY: sy - ry, mapH: rh };
        }
      });
    });
  }
  // The clean-map toggle moves the dock (and changes the
  // container height) without necessarily re-laying the strip
  // out in a way that fires its onLayout — re-measure a beat
  // after it flips.
  useEffect(() => {
    const t = setTimeout(measureStripAnchor, 60);
    return () => clearTimeout(t);
  }, [cleanHidden]);

  // Camera center for the nav follow shots: shifted AHEAD of the
  // given point along the heading, so the point itself renders low
  // on the screen and the driver sees more of what's coming than
  // what's behind. Build #21 raised the anchor from ~28% (build
  // #20): Larry's Nov 9 road test — "I can't see the truck icon,
  // its to far down" — the 28% spot sat too close to the bottom
  // nav strip. A point renders at fraction f up from the bottom
  // when the center is shifted ahead by (0.5 - f) of the window
  // height, so f = 0.40 -> shift 0.10.
  // Build #46 (Austin, Nov 23, 2026, 21:12 CST, on the #45 road
  // test): "We need to move it down lower. So we see more of the
  // map — the icon should be on the bottom just above the speed
  // limit sign." The anchor dropped to f = 0.225 up from the
  // bottom (shift 0.275 of the WINDOW height).
  // Build #47 (Austin's #46 road test, Nov 23, 2026, 22:19-
  // 22:22 CST): the fixed window fraction overshot in the
  // tab-bar layout — there the map view is only ~0.78 of the
  // window, so the same meter shift is a bigger fraction of the
  // view and the truck rendered ~39 dp lower than the clean
  // layout, UNDER the strip (measured: strip top y=1408 of
  // 2048; the truck's art bottom ~29 dp below it, its lower
  // ~half hidden behind the opaque strip; in the clean layout
  // the same build sat it on the strip's edge, ~8 dp of
  // overlap). "Push all of them up a little" — every pick. The
  // anchor is now computed from the strip's MEASURED top edge
  // (stripAnchorRef): the marker's center targets
  // stripTop − 10 dp − halfExtent, where halfExtent is the
  // pick's rendered half-height (truck 48 dp since Build #50 —
  // its rotated half-diagonal at the 50×82 frame, so the art
  // clears the strip at any heading; it was 36 at 38×62;
  // Pac-Man 31; karts 58 at their #47 size). Calibrated
  // against his shots, that raises the truck ~15 dp in the
  // clean layout and ~39 dp in the tab-bar layout, Pac-Man
  // ~13 dp. The shift is clamped to [0, 0.38 × map height];
  // before the strip first measures, the #46 shift stands.
  // The zoom math (zoomForLookahead) is untouched.
  // No heading yet → point unshifted.
  function aheadCenter(
    lat: number,
    lng: number,
    zoom: number,
    heading: number | null,
  ): [number, number] {
    if (heading === null) return [lng, lat];
    const latRad = (lat * Math.PI) / 180;
    const metersPerDp =
      (156543.03392 * Math.cos(latRad)) / Math.pow(2, zoom);
    let shiftDp = windowHeight * 0.275;
    const anchor = stripAnchorRef.current;
    if (dashModeRef.current) {
      // Build #52: DASH framing — the cockpit dash's
      // windshield window occupies the top DASH_WINDSHIELD_FRAC
      // of the screen and the live map shows through it. The
      // truck belongs just inside the window's lower edge
      // (56 dp above it, so the marker + its frame clear the
      // cowl): targetY − H/2 is NEGATIVE (the marker renders
      // above screen center), so the camera center sits BEHIND
      // the truck along the course and the road ahead fills
      // the glass. The strip anchor is irrelevant here — the
      // bottom strip is covered by the dash body.
      shiftDp = windowHeight * DASH_WINDSHIELD_FRAC - 56 - windowHeight / 2;
    } else if (anchor && anchor.mapH > 0) {
      const kind = markerKindFor(navOptionsRef.current.truckMake);
      // Build #50: the truck's halfExtent is its rotated
      // half-diagonal — the frame grew 38×62 → 50×82, so
      // 36 → 48 (sqrt(25² + 41²) ≈ 48). Pac-Man's extent is
      // untouched. (Build #51: the kart extent went with the
      // karts.)
      const halfExtent = kind === 'pacman' ? 31 : 48;
      const centerY = anchor.stripTopY - 10 - halfExtent;
      // Build #48: the shift is centerY − mapH/2 — how far BELOW
      // screen center the marker should render, priced in dp.
      // #47 shipped this as mapH/2 − centerY, which is negative
      // for every below-center target (the whole point), so the
      // clamp silently zeroed the shift whenever the strip had
      // been measured: the follow camera centered dead on the
      // truck and the icon sat at 0.50H (Austin's #47 road test,
      // Nov 23, 23:17 CST — Pac-Man mid-screen at cruise). The
      // #46 fallback only ever showed before the first
      // measurement, which is why the low anchor appeared
      // transiently but never held. With the sign corrected the
      // strip-measured target applies on every follow tick, in
      // both layouts, from nav start through stops and re-plans
      // (driveFollowCamera is the only nav camera path — the
      // fits are pre-start/PiP-only or refuse during nav).
      shiftDp = Math.max(
        0,
        Math.min(anchor.mapH * 0.38, centerY - anchor.mapH / 2),
      );
    }
    const shiftM = metersPerDp * shiftDp;
    const hRad = (heading * Math.PI) / 180;
    const dLat = (shiftM * Math.cos(hRad)) / 111320;
    const dLng = (shiftM * Math.sin(hRad)) / (111320 * Math.cos(latRad));
    return [lng + dLng, lat + dLat];
  }
  const speedCheckRef = useRef<{
    at: number;
    latitude: number;
    longitude: number;
  } | null>(null);
  const prevFixRef = useRef<Coord | null>(null);
  // Speech events are registered once; this ref always points at the
  // latest searchAddress closure so a spoken result searches fresh state.
  const searchByTextRef = useRef<(text: string) => void>(() => {});

  function setFollow(follow: boolean) {
    navFollowRef.current = follow;
    setNavFollow(follow);
  }

  // Build #27 (item 12): the compass "N" button toggles the north
  // latch. Latching remembers the bearing the map sits at right
  // now; while latched, the follow camera holds bearing 0 (see
  // driveFollowCamera) or, freehand, the map flies north and
  // stays. Unlatching restores exactly what was there before:
  // in follow navigation the camera driver simply resumes the
  // live course-up bearing (the pre-tap orientation), and
  // freehand the map flies back to the saved bearing.
  function toggleNorthLock() {
    // Build #30 (item 14): Austin's north-up snap — ONE tap on
    // the compass/N control snaps the map to north-up, every
    // time. If the latch is already on but the map got rotated
    // away from north freehand, the tap re-snaps to north
    // instead of unlatching; the unlatch (back to the pre-tap
    // bearing) only happens when the map is already sitting
    // north-up. Touch-drag panning is untouched either way — it
    // keeps working and stays where he dragged it.
    if (
      northLockRef.current &&
      Math.min(mapHeadingRef.current, 360 - mapHeadingRef.current) > 3
    ) {
      if (navIndexRef.current !== null && navFollowRef.current) {
        lastCamRef.current = null;
      } else {
        camFlyTo({ bearing: 0, duration: 300 });
      }
      return;
    }
    if (!northLockRef.current) {
      preNorthBearingRef.current = mapHeadingRef.current;
      northLockRef.current = true;
      setNorthLock(true);
      if (navIndexRef.current !== null && navFollowRef.current) {
        // The camera driver applies bearing 0 from its next
        // tick; clear its memory so the skip gates can't pass.
        lastCamRef.current = null;
      } else {
        // `bearing`, not `heading` — MapLibre's Camera ignores
        // `heading` (the build #21 fix). (camFlyTo translates
        // for the Google display, Build #36.)
        camFlyTo({ bearing: 0, duration: 300 });
      }
    } else {
      northLockRef.current = false;
      setNorthLock(false);
      if (navIndexRef.current !== null && navFollowRef.current) {
        lastCamRef.current = null;
      } else {
        camFlyTo({
          bearing: preNorthBearingRef.current,
          duration: 300,
        });
      }
    }
  }

  // Build #30 (item 10): the moon button's job — one tap forces
  // night mode on, the next tap hands the map back to the sun
  // (auto). Forcing DAY is the third state of the same setting,
  // reachable in the More tab. Persisted like every other nav
  // option, so the choice survives a restart.
  function cycleNightMode() {
    const cur = navOptionsRef.current;
    const next: NavOptions = {
      ...cur,
      nightMode: cur.nightMode === 'night' ? 'auto' : 'night',
    };
    navOptionsRef.current = next;
    setNavOptions(next);
    void saveNavOptions(next);
  }

  // Build #19: grabbing the map during navigation pauses follow
  // (the long-standing behavior), but only for a few seconds — with
  // no further interaction, follow re-locks onto the truck on its
  // own (Google Maps behavior; Larry's build #18 road test: a stray
  // touch stranded the view while the voice kept guiding). Called
  // from the map tap handler and from user-interaction region
  // changes (pans / pinches / rotations). The amber Follow button
  // stays as the manual override.
  function noteNavMapGrabbed() {
    if (navIndexRef.current === null) return;
    setFollow(false);
    if (autoFollowTimerRef.current) clearTimeout(autoFollowTimerRef.current);
    autoFollowTimerRef.current = setTimeout(() => {
      autoFollowTimerRef.current = null;
      if (navIndexRef.current === null || navFollowRef.current) return;
      // Build #20: no flyTo needed here — the motion tick's camera
      // driver re-anchors on the truck within ~100 ms of follow
      // flipping back on.
      setFollow(true);
    }, 5000);
  }

  // Build #19: picture-in-picture is armed exactly while turn-by-
  // turn navigation is running. Build #33: arming now only
  // pre-applies the PiP params (aspect + source rect) so a manual
  // entry looks right — the native side no longer auto-enters on
  // pause or on the home gesture; entry happens only from the
  // PiP button (Austin's correction, Nov 21).
  useEffect(() => {
    setPipArmed(navIndex !== null);
  }, [navIndex]);

  // Build #33: route-line style follows the marker pick by
  // DEFAULT — switching to Pac-Man turns the pellet 'dots' line
  // on, switching to any other marker turns 'solid' back on.
  // Only marker CHANGES do this (the first run just records the
  // current pick), so a driver's own Route Settings choice is
  // never overridden on load or by unrelated re-renders.
  const prevTruckMakeRef = useRef<string | null>(null);
  useEffect(() => {
    const make = navOptions.truckMake;
    if (prevTruckMakeRef.current === null) {
      prevTruckMakeRef.current = make;
      return;
    }
    if (prevTruckMakeRef.current === make) return;
    prevTruckMakeRef.current = make;
    if (!routeSettings) return;
    const want = markerKindFor(make) === 'pacman' ? 'dots' : 'solid';
    if (routeSettings.routeLineStyle !== want) {
      persistRouteSettings({ ...routeSettings, routeLineStyle: want });
    }
  }, [navOptions.truckMake, routeSettings]);

  // Build #43: the Google display's (re)activation remount is
  // handled at the GoogleMapDisplay call site — a fresh MapView
  // mounts whenever the display activates, and its onMapReady
  // bumps routeLineEpoch + markerEpoch (see routeLineEpoch).

  // Build #30 (item 9): keep the screen awake while the map /
  // navigation is running — Austin's phone sleeps every 10
  // minutes and the screen timed out mid-route. Two tags: the
  // Map tab being focused holds the screen while he is looking
  // at the map; live navigation holds it even if the app is
  // backgrounded into the PiP window. Both release on their own
  // (blur / nav end), so the phone sleeps normally otherwise.
  useFocusEffect(
    useCallback(() => {
      activateKeepAwakeAsync('hammerlane-map').catch(() => {});
      return () => {
        try {
          deactivateKeepAwake('hammerlane-map');
        } catch {}
      };
    }, []),
  );
  // Build #36 (Austin, Nov 22, 2026 ~6:18 PM CT): the Android
  // BACK button on THIS screen — "I hit the back arrow on my
  // phone — it should stop routing and close the app entirely
  // when I hit the back arrow on my phone." One press, no
  // confirmation: if a route/navigation is live it is torn
  // down first (clearRoute — the same full stop the in-app
  // End control performs, speech/watch/route state included),
  // then the app exits. This supersedes the tab layout's
  // Build #33 double-back-to-exit FOR THE MAP SCREEN ONLY:
  // the handler is registered on focus (later than the
  // layout's mount-time registration, so it runs first) and
  // always returns true, so tab navigation never sees the
  // press and the double-back logic never arms here. Other
  // tabs keep the double-back behavior. Registered via
  // useFocusEffect so it is live only while the Map tab is
  // focused.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (navIndexRef.current !== null || routeDestRef.current) {
          clearRoute();
        }
        BackHandler.exitApp();
        return true;
      });
      return () => sub.remove();
    }, []),
  );
  useEffect(() => {
    if (navIndex !== null) {
      activateKeepAwakeAsync('hammerlane-nav').catch(() => {});
    } else {
      try {
        deactivateKeepAwake('hammerlane-nav');
      } catch {}
    }
  }, [navIndex]);

  // Build #30 (item 10): a slow clock so the sun-based day/night
  // switch re-evaluates as time passes (and as the truck moves —
  // myPos changes re-render anyway; this covers a parked truck
  // crossing sunset).
  const [clockTick, setClockTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setClockTick((n) => n + 1), 60000);
    return () => clearInterval(t);
  }, []);

  // Window size mirror for the safe-zone watchdog (refs, so the
  // 50 ms motion tick can read current dims without re-creating
  // its interval on every render).
  useEffect(() => {
    windowDimsRef.current = { w: windowWidth, h: windowHeight };
  }, [windowWidth, windowHeight]);

  // Build #33 (PiP correction, Austin Nov 21): the old fallback
  // here — AppState 'background' during nav → enterPip() — is
  // REMOVED, and the native side no longer auto-enters on the
  // activity pause either. In #32 the app kept dropping into
  // the small floating window when Austin merely TOUCHED
  // things (any transient pause/background blip while PiP was
  // armed read as "leaving the app"). PiP is now MANUAL ONLY:
  // it enters when he taps the PiP button (below) and that's
  // it; tapping the floating window restores full screen as
  // before. What he actually wants from the 20-second timer is
  // the opposite of shrinking — the clean-map behavior above
  // (chrome hides, map goes BIG).

  // Minimized-window layout detection. While navigating (the only
  // time the window can shrink), poll the native side ~3x a second;
  // when the app is in a small window, this screen renders ONLY the
  // map + a compact turn banner and the tab layout hides its
  // bar/header (shared flag in constants/pipState). Exiting the
  // small window restores everything.
  // Build #23 (item 5) — why #21/#22 missed on Larry's phone: both
  // keyed the swap off isInPictureInPictureMode ONLY. On his
  // Samsung, shrinking the app puts it in One UI's freeform POP-UP
  // VIEW, where that flag stays false forever — so the swap never
  // fired and the mini window kept the full layout (its GL map sat
  // above the visible slice; only the tab bar showed). Detection
  // now also reads the native window bounds: multi-window mode, or
  // a window under 60% of the physical screen height while much
  // wider than tall, counts as minimized too. (The manifest half
  // of the fix — declaring the size configChanges so Android stops
  // recreating the activity on the resize — lives in
  // plugins/withPip.js.)
  // Build #57: the EVENT path. Android delivers the real PiP
  // transition to the module, which forwards it here the
  // moment it happens — the layout flips to map-only in the
  // same frame the window shrinks, instead of up to 350 ms
  // later when the poll below notices (the delay that left
  // #54–#56's PiP showing the full app's bottom edge, tab bar
  // included). The poll stays as the backstop for the Samsung
  // freeform pop-up, which is NOT real PiP and fires no event.
  // Build #57 (item 4): on mount, read the persisted trip +
  // crash records once. An unfinished session younger than
  // ~6 h (and not already on its final step) becomes the
  // resume offer; a crash record from the last day is shown
  // with it so a shutdown leaves a visible explanation, not a
  // mystery.
  useEffect(() => {
    let live = true;
    void (async () => {
      const [session, lastErr] = await Promise.all([
        loadNavSession(),
        loadLastDiagnosticError(),
      ]);
      if (!live) return;
      const resumable = resumableNavSession(session);
      if (resumable && resumable.stepIdx < resumable.steps.length - 1) {
        setResumeOffer(resumable);
      }
      if (lastErr && Date.now() - lastErr.at < 24 * 60 * 60 * 1000) {
        setLastCrashNote(lastErr);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  // Build #57 (item 4): reinstall a stored trip and resume
  // guidance from the stored step. Everything comes from the
  // on-device record — no network — so a dead zone can't
  // strand the restore; the app's own off-route reroute then
  // refreshes the plan from the live position if the truck has
  // moved off the stored line.
  function resumeTrip(session: NavSession) {
    setResumeOffer(null);
    setLastCrashNote(null);
    routeDestNameRef.current = session.destName || null;
    const derived = deriveDestLabel(session.destName);
    setDestLabelInfo({
      name: derived.name,
      streetNumber: derived.streetNumber,
      destName: session.destName || undefined,
    });
    applyRouteOption({
      coords: session.coords,
      steps: session.steps as unknown as NavStep[],
      miles: session.routeMiles,
      minutes: session.routeMinutes,
      legs: [],
    });
    // The nav loop reads the shared active-route singleton —
    // install the stored line directly instead of waiting for
    // the routeCoords mirroring effect, so startNav's session
    // persist and the first fixes see this route.
    setActiveRoute(session.coords, {
      miles: session.routeMiles,
      minutes: session.routeMinutes,
    });
    routeDestRef.current = {
      latitude: session.destLat,
      longitude: session.destLng,
    };
    lastPlanRef.current = {
      fromLat: session.coords[0].latitude,
      fromLng: session.coords[0].longitude,
      destLat: session.destLat,
      destLng: session.destLng,
    };
    const plannedDest = {
      latitude: session.destLat,
      longitude: session.destLng,
      name: session.destName || null,
    };
    destContextRef.current = plannedDest;
    setDestContext(plannedDest);
    void startNav().then(() => {
      const idx = Math.min(session.stepIdx, session.steps.length - 1);
      if (idx > 0) setNavIndex(idx);
    });
    showWeighAlert(
      `Trip restored — resuming to ${session.destName || 'your destination'}`,
    );
  }

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const unsub = subscribePipModeChanged((pip) => {
      setInPip((prev) => {
        if (prev === pip) return prev;
        pipOverviewRef.current = false;
        setPipOverview(false);
        lastCamRef.current = null;
        return pip;
      });
      setSharedInPip(pip);
    });
    return unsub;
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'android' || navIndex === null) return;
    let live = true;
    const tick = () => {
      if (!live) return;
      let pip = isInPip();
      if (!pip) {
        const ws = getWindowState();
        if (
          ws &&
          ws.screenHeight > 0 &&
          // Build #27 (item 8): the build #23 test also demanded
          // the window be WIDER THAN TALL — a portrait-ish pop-up
          // view fails that clause, so on Larry's phone the swap
          // still never fired and the mini window kept the full
          // layout (tab bar and all). Any clearly-shrunken window
          // now counts: multi-window, under 60% of the screen
          // height, or under 70% of the screen width.
          // Build #30 (item 13): the swap STILL missed on
          // Austin's phone — his Nov 16 screenshot showed the
          // mini window framing the bottom tab-bar strip instead
          // of the map. A pop-up view parked at ~75–80% of the
          // screen slips past BOTH #27 thresholds, so the bar
          // for "minimized" drops to ANY window under 85% of the
          // screen in either dimension. While navigating, a
          // window that much smaller than the screen is never
          // the full app, so the map-only layout is always the
          // right answer for it. The native half (the PiP
          // transition's source-rect hint aimed at the map area)
          // is in modules/hammerlane-pip.
          (ws.multiWindow ||
            ws.windowHeight < ws.screenHeight * 0.85 ||
            ws.windowWidth < ws.screenWidth * 0.85)
        ) {
          pip = true;
        }
      }
      setInPip((prev) => {
        if (prev === pip) return prev;
        // Build #27 (item 8) REPLACES the build #22 behavior:
        // entering the mini window no longer switches it to the
        // whole-route overview fit. Larry's word: "when it's
        // minimized it's not showing the map. Still need to see
        // the map [and] which way we're going." So the mini
        // window keeps the LIVE follow camera — map centered on
        // the truck, heading up (or north-latched) — exactly the
        // main view, minus the chrome. pipOverview stays off;
        // clearing lastCam forces the camera driver to re-apply
        // a fresh follow shot for the resized window at once.
        pipOverviewRef.current = false;
        setPipOverview(false);
        lastCamRef.current = null;
        return pip;
      });
      setSharedInPip(pip);
    };
    tick();
    const t = setInterval(tick, 350);
    return () => {
      live = false;
      clearInterval(t);
      setInPip(false);
      setSharedInPip(false);
      pipOverviewRef.current = false;
      setPipOverview(false);
    };
  }, [navIndex]);

  // Build #22 (item 1): frame the ENTIRE route inside the PiP mini
  // window — the fix list's acceptance ("minimize mid-route → the
  // small window shows the navigation map, entire green route
  // fitted in frame"). Uses the untrimmed planned line so the whole
  // run is visible even though the main map trims behind the truck.
  // Assigned inside an effect (never during render): the closure
  // only reads refs, so one stable assignment is enough.
  useEffect(() => {
    fitPipOverviewRef.current = () => {
      const coords = routeCoordsRef.current;
      if (!coords || coords.length < 2) return;
      const lngs = coords.map((c) => c.longitude);
      const lats = coords.map((c) => c.latitude);
      camFitBounds(
        [
          Math.min(...lngs),
          Math.min(...lats),
          Math.max(...lngs),
          Math.max(...lats),
        ],
        {
          // Tight padding, and leave room at the top for the compact
          // PiP turn banner that overlays the window.
          padding: { top: 44, right: 10, bottom: 10, left: 10 },
          duration: 0,
          // Build #41: the PiP overview is the one deliberate
          // whole-route framing during nav (mini window only) —
          // it passes the camFitBounds nav guard explicitly.
          allowDuringNav: true,
        },
      );
    };
  }, []);

  // Build #21: load the saved home once on mount (on-device only).
  useEffect(() => {
    loadHome().then((h) => {
      homePlaceRef.current = h;
      setHomePlace(h);
    });
  }, []);

  // Voice search events: interim words fill the search box as they're
  // heard; the final result runs the normal address search, and the
  // driver still confirms with Save / Truck route on the result card.
  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('end', () => setListening(false));
  useSpeechRecognitionEvent('result', (event) => {
    const text = event.results[0]?.transcript?.trim();
    if (!text) return;
    setQuery(text);
    if (event.isFinal) {
      setListening(false);
      searchByTextRef.current(text);
    }
  });
  useSpeechRecognitionEvent('error', (event) => {
    setListening(false);
    if (event.error === 'no-speech' || event.error === 'speech-timeout') {
      setLocationError("Didn't catch that. Tap the mic and say the place again.");
    } else if (
      event.error === 'not-allowed' ||
      event.error === 'service-not-allowed'
    ) {
      setLocationError(
        'Voice search is not allowed on this phone. Type the address instead.',
      );
    } else if (event.error !== 'aborted') {
      setLocationError('Voice search ran into a problem. Type the address instead.');
    }
  });

  useEffect(() => {
    return () => {
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {}
    };
  }, []);

  // Build #27 (item 10): every prompt takes transient DUCKING
  // audio focus (navigation-guidance usage) for exactly its own
  // length, so music/podcasts drop under the voice Google Maps
  // style, then come back. The utterance sequence number guards
  // the release: an interrupted prompt's onStopped must not hand
  // the audio back while its replacement is still speaking.
  const speechSeqRef = useRef(0);

  // Build #57: visible voice trouble. The sound audit found
  // every failure in this path was swallowed — expo-speech
  // latches a native engine-init failure for the life of the
  // process and reports it only through onError, which the old
  // speak() treated as a silent audio-focus release. Now a
  // failure is counted (constants/diagnostics), retried once
  // without the saved voice id, and surfaced on screen when it
  // persists — silence the driver can SEE beats silence he
  // can't. State lives beside lastSpoken (the #24 pattern).
  // Build #57 (item 4): the trip-resume offer + last-crash
  // note, loaded once on mount from the persisted records
  // (constants/navSession + constants/diagnostics). A stored
  // session that never saw a clean exit means the last trip
  // was cut off mid-route — the card offers it back.
  const [resumeOffer, setResumeOffer] = useState<NavSession | null>(null);
  const [lastCrashNote, setLastCrashNote] =
    useState<DiagnosticError | null>(null);
  const [voiceProblem, setVoiceProblem] = useState<string | null>(null);
  const voiceProblemRef = useRef<string | null>(null);
  const voiceFailStreakRef = useRef(0);
  function noteVoiceProblem(msg: string | null) {
    if (voiceProblemRef.current === msg) return;
    voiceProblemRef.current = msg;
    setVoiceProblem(msg);
  }
  function speak(text: string, opts?: { stopFirst?: boolean }) {
    if (!navOptionsRef.current.voice) return;
    try {
      if (opts?.stopFirst !== false) Speech.stop();
      // Volume comes from the More-tab slider (item 10b); the
      // default is full. The phone's media volume is still the
      // ceiling — the ducking focus above is what makes the voice
      // win over Bluetooth audio, not a bigger number here.
      const volume = Math.min(
        1,
        Math.max(0.05, navOptionsRef.current.voiceVolume ?? 1),
      );
      // Build #57: the duck result used to be discarded. A
      // denied duck is recorded with the voice health — it's
      // the earliest observable symptom of the audio-focus path
      // failing, separate from the TTS engine itself.
      void Promise.resolve(duckOtherAudio()).then(
        (granted) => recordVoiceSuccess(granted),
        () => {},
      );
      const seq = ++speechSeqRef.current;
      const releaseIfCurrent = () => {
        if (speechSeqRef.current === seq) releaseDuckedAudio();
      };
      const attempt = (voiceId: string | undefined, isRetry: boolean) => {
        Speech.speak(text, {
          voice: voiceId,
          volume,
          onDone: () => {
            voiceFailStreakRef.current = 0;
            noteVoiceProblem(null);
            recordVoiceSuccess(true);
            releaseIfCurrent();
          },
          onStopped: releaseIfCurrent,
          onError: (e: unknown) => {
            const msg = e instanceof Error ? e.message : String(e ?? 'error');
            recordVoiceFailure(`speak: ${msg}`);
            if (!isRetry) {
              // One retry on the engine's DEFAULT voice: if the
              // saved voice id is what the engine chokes on, the
              // retry speaks; if the engine itself is latched
              // dead, the retry fails too and the streak logic
              // below surfaces it instead of swallowing it.
              attempt(undefined, true);
              return;
            }
            voiceFailStreakRef.current += 1;
            if (voiceFailStreakRef.current >= 2) {
              noteVoiceProblem(
                'Voice guidance is not working — check More → Navigation → Test voice',
              );
            }
            releaseIfCurrent();
          },
        });
      };
      attempt(navOptionsRef.current.voiceId ?? undefined, false);
    } catch (e) {
      void recordDiagnosticError('speak', e);
    }
  }

  function showWeighAlert(
    text: string,
    badge?: { bg: string; fg: string; text: string } | null,
    card?: {
      kind: 'weigh' | 'fuel' | 'rest' | 'stop' | 'bridge';
      title: string;
      detail: string;
    } | null,
  ) {
    // Build #37 (item 2): card priority guard — low bridges (3)
    // outrank weigh stations (2), which outrank fuel / rest /
    // truck stops (1). While a higher-priority card is still on
    // screen, a lower-priority card does NOT replace it (the
    // caller's voice line has already fired; only the visual is
    // held). Same-or-higher priority replaces as usual, and any
    // plain (cardless) prompt behaves exactly as before.
    const CARD_PRIO: Record<string, number> = {
      bridge: 3,
      weigh: 2,
      stop: 1,
      fuel: 1,
      rest: 1,
    };
    if (
      card &&
      alertCardRef.current &&
      Date.now() - alertCardRef.current.at < 9000 &&
      (CARD_PRIO[card.kind] ?? 0) < alertCardRef.current.prio
    ) {
      return;
    }
    // Build #33 (clean map): a prompt brings the chrome back if
    // it auto-hid — he should never have to hunt for a button
    // while a weigh-station / hazard warning is up.
    // Build #34: the 20-second clock restarts by stamping the
    // timestamp ref — both when the prompt appears and when it
    // clears, so the chrome gets a full 20 s after the prompt
    // is gone before it can hide again.
    cleanLastTouchRef.current = Date.now();
    cleanHiddenRef.current = false;
    setCleanHiddenState(false);
    setCleanHidden(false);
    setWeighAlert(text);
    // Build #32 (item 9): only the truck-stop prompt passes a
    // brand badge; anything else explicitly clears the last one.
    setWeighAlertBadge(badge ?? null);
    // Build #37 (item 2): the big card rides with the prompt and
    // clears with it; a cardless prompt explicitly clears it.
    setWeighAlertCard(card ?? null);
    alertCardRef.current = card
      ? { prio: CARD_PRIO[card.kind] ?? 0, at: Date.now() }
      : null;
    if (weighAlertTimerRef.current) clearTimeout(weighAlertTimerRef.current);
    weighAlertTimerRef.current = setTimeout(() => {
      cleanLastTouchRef.current = Date.now();
      setWeighAlert(null);
      setWeighAlertBadge(null);
      setWeighAlertCard(null);
      alertCardRef.current = null;
    }, 9000);
  }

  function setLowBridgesBoth(list: LowBridgePoint[]) {
    lowBridgesRef.current = list;
    setLowBridges(list);
  }

  function lowBridgeNoteText(bridges: LowBridgePoint[]): string {
    const lowest = bridges.reduce((a, b) => (a.clearanceM <= b.clearanceM ? a : b));
    return (
      `⚠️ Low bridge on this route — ${lowest.label} clearance` +
      (bridges.length > 1 ? ` (${bridges.length} found)` : '') +
      `. Warnings at 5 miles and 1 mile.`
    );
  }

  function setNavIndex(i: number | null, opts?: { auto?: boolean }) {
    const prev = navIndexRef.current;
    navIndexRef.current = i;
    setNavIndexState(i);
    if (i !== null && i !== prev) {
      const step = navStepsRef.current[i];
      if (!step) return;
      if (opts?.auto) {
        // Build #30 (items 8 + 17/18): an automatic advance INTO
        // a real maneuver is the turn moment — the short "now"
        // phrase ("Turn left now." / "Continue forward.") plus
        // the Style B double ding for its direction. Advancing
        // into an intermediate step (stay-on / continue / phantom
        // exit) says NOTHING — those steps no longer announce
        // themselves at all.
        if (i > 0 && isRealManeuver(navStepsRef.current, i)) {
          speak(maneuverNowPhrase(step));
          if (navOptionsRef.current.voice) playTurnCue(maneuverDir(step));
        }
      } else {
        speak(instructionForDisplay(step.instruction));
      }
    }
  }

  function stopNav() {
    if (navWatchRef.current) {
      navWatchRef.current.remove();
      navWatchRef.current = null;
    }
    // Build #57 (item 3): the background location service ends
    // with the trip — no foreground-service notification or GPS
    // drain after End.
    void stopBackgroundLocation();
    // Build #57 (item 4): a driver-ended trip is a CLEAN exit —
    // the persisted session is marked so the next launch does
    // not offer to resume a trip he finished on purpose. A
    // session that simply VANISHES (kill / crash) never passes
    // through here, which is exactly what the resume offer
    // keys on.
    if (navSessionRef.current) {
      navSessionRef.current = { ...navSessionRef.current, cleanExit: true };
      void saveNavSession(navSessionRef.current);
      navSessionRef.current = null;
    }
    crumbRef.current = { idx: -1, at: 0 };
    lastFixTsRef.current = 0;
    try {
      Speech.stop();
    } catch {}
    // Build #27 (item 10): stopping speech also hands the audio
    // back — a prompt cut off by End must not leave other audio
    // ducked.
    releaseDuckedAudio();
    turnLadderRef.current = null;
    navStateRef.current = null;
    navHeadingRef.current = null;
    routeBearingRef.current = null;
    // Build #36: the trip is over — once-per-trip fallback
    // notices reset with it.
    fallbackNoticeShownRef.current.clear();
    // Build #33 (clean map): navigation is over — the chrome
    // (and the tab bar) always comes back with it.
    setCleanHiddenState(false);
    setCleanHidden(false);
    if (autoFollowTimerRef.current) clearTimeout(autoFollowTimerRef.current);
    autoFollowTimerRef.current = null;
    setNavCourseDeg(null);
    setNavRouteBearingDeg(null);
    setNavIndex(null);
    setStepsOpen(false);
    setReportOpen(false);
    setFollow(true);
    // Build #27: a fresh navigation starts unlatched (course-up)
    // and shield-free.
    northLockRef.current = false;
    setNorthLock(false);
    shieldTrackRef.current = null;
    setRouteShields([]);
    setSpeedLimitMph(null);
    speedLimitRef.current = null;
    speedLimitGoodRef.current = null;
    speedCheckRef.current = null;
    // Build #35 (note 7): the matched-road label dies with the
    // navigation it belonged to.
    setMatchedRoad(null);
    matchedRoadRef.current = null;
    prevFixRef.current = null;
    setNavDistMi(null);
    setSpeedMph(null);
    setNavRemain(null);
    setWeighAlert(null);
    announcedWeighRef.current = new Set();
    // Build #55 (item 9): a new trip re-arms the weigh
    // report prompts and drops any prompt left on screen.
    weighAlongRef.current = new Map();
    weighPromptedRef.current = new Set();
    dismissWeighReportPrompt();
    announcedLowBridgeRef.current = new Set();
    navAlongRef.current = 0;
    navTrimIdxRef.current = 0;
    offRouteStreakRef.current = 0;
    setRemainingCoords(null);
    remainingCoordsRef.current = null;
    trimGuardRef.current = null;
    announcedPoiRef.current = new Set();
    announcedSpotRef.current = [];
    announcedHazardRef.current = new Set();
    announcedWeatherRef.current = new Set();
    badgeAnimRef.current = null;
    if (badgeTimerRef.current) clearInterval(badgeTimerRef.current);
    badgeTimerRef.current = null;
    badgePosRef.current = null;
    badgeTargetRef.current = null;
    badgeSnapRef.current = null;
    navZoomTargetRef.current = 15;
    camZoomRef.current = 15;
    lastCamRef.current = null;
    maneuverTrackRef.current = null;
    displayPushRef.current = null;
    watchdogRef.current = {
      lastCheck: 0,
      badStreak: 0,
      lastEpochBump: 0,
      bearingStreak: 0,
    };
    setDisplayPos(null);
  }

  // Spoken noun for a POI category, for the 5-mile heads-up calls.
  function poiSpokenNoun(key: string): string {
    switch (key) {
      case 'rest':
        return 'Rest area';
      case 'repair':
        return 'Truck repair shop';
      case 'walmart':
        return 'Walmart';
      case 'parking':
        return 'Truck parking';
      case 'tpc':
        return 'Truck Parking Club location';
      case 'catscale':
        return 'CAT Scale';
      case 'fuel':
        return 'Gas station';
      case 'distcenter':
        return 'Distribution center';
      case 'dealers':
        return 'Truck dealership';
      case 'construction':
        return 'Construction zone';
      default:
        return 'Point of interest';
    }
  }

  // NWS active alerts for a position (US only, no key needed).
  // Severe warnings are spoken once each per nav session.
  async function checkWeatherAlerts(lat: number, lng: number) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const resp = await fetch(
          `https://api.weather.gov/alerts/active?point=${lat},${lng}`,
          {
            headers: { 'User-Agent': 'HammerLaneCo/1.0 (Android trucker app)' },
            signal: controller.signal,
          },
        );
        if (!resp.ok) return;
        const data: any = await resp.json();
        const features: any[] = Array.isArray(data?.features)
          ? data.features
          : [];
        for (const f of features) {
          const props = f?.properties ?? {};
          const id = typeof props.id === 'string' ? props.id : null;
          const event =
            typeof props.event === 'string' ? props.event : null;
          const severity =
            typeof props.severity === 'string' ? props.severity : '';
          if (!id || !event || announcedWeatherRef.current.has(id))
            continue;
          if (
            severity === 'Extreme' ||
            severity === 'Severe' ||
            event.includes('Warning')
          ) {
            announcedWeatherRef.current.add(id);
            speak(`Weather alert: ${event}.`, { stopFirst: false });
            showWeighAlert(`🌩️ Weather alert — ${event}`);
            break;
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {}
  }

  // Current conditions from Open-Meteo (free, no key), for the
  // weather chip. Throttled to one fetch per 15 minutes.
  async function refreshWeatherNow(lat: number, lng: number, now: number) {
    if (now - weatherNowRef.current < 900000) return;
    weatherNowRef.current = now;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const resp = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph`,
          { signal: controller.signal },
        );
        if (!resp.ok) return;
        const data: any = await resp.json();
        const cur = data?.current;
        if (!cur || typeof cur.temperature_2m !== 'number') return;
        const code = typeof cur.weather_code === 'number' ? cur.weather_code : -1;
        const label =
          code === 0
            ? 'Clear'
            : code <= 2
              ? 'Partly cloudy'
              : code === 3
                ? 'Overcast'
                : code === 45 || code === 48
                  ? 'Fog'
                  : code >= 51 && code <= 57
                    ? 'Drizzle'
                    : code >= 61 && code <= 67
                      ? 'Rain'
                      : code >= 71 && code <= 77
                        ? 'Snow'
                        : code >= 80 && code <= 82
                          ? 'Showers'
                          : code >= 95
                            ? 'Thunderstorm'
                            : '—';
        setWeatherNow({
          tempF: Math.round(cur.temperature_2m),
          label,
          windMph:
            typeof cur.wind_speed_10m === 'number'
              ? Math.round(cur.wind_speed_10m)
              : 0,
        });
      } finally {
        clearTimeout(timer);
      }
    } catch {}
  }

  // Build #20 motion engine. The old glide animated the badge from
  // fix to fix over a fixed 1.1 s line while the camera flyTo'd to
  // each raw fix on its own clock — two unsynced motions that read
  // as hops and skips, and when the framing math lost the truck
  // there was no recovery (Larry's build #19 road test: "No truck
  // when drive", "it skips and not a smooth moving"). Now one 50 ms
  // tick owns all motion while the badge is live:
  //  - the aim point is the latest fix DEAD-RECKONED along the
  //    smoothed heading at the fix's speed, so the truck keeps
  //    rolling between fixes instead of waiting for the next one;
  //  - the badge chases the aim point with an exponential approach
  //    (frame-rate independent, no overshoot, blends corrections);
  //  - every other tick the follow camera jumpTo's to the SAME
  //    smoothed position (ahead-shifted as before), so camera and
  //    truck move as one — and the truck, anchored to the position
  //    the camera is derived from, cannot leave the frame;
  //  - ~once a second a watchdog projects the truck to screen
  //    pixels and recovers (recenter, then marker remount) if it
  //    is ever outside the safe zone anyway.
  // Jumps over half a mile (GPS glitches, first fix) snap instantly.
  function glideBadgeTo(
    target: Coord,
    now: number,
    speedMps?: number | null,
    snapAlongMi?: number | null,
  ) {
    const from = badgePosRef.current;
    badgeTargetRef.current = {
      pos: target,
      at: now,
      speedMps: speedMps ?? null,
    };
    // Build #55: a snapped target stamps the snap ref (see
    // badgeSnapRef); any other target clears it.
    badgeSnapRef.current =
      snapAlongMi !== undefined && snapAlongMi !== null
        ? { alongMi: snapAlongMi, at: now }
        : null;
    if (
      !from ||
      distMi(from.latitude, from.longitude, target.latitude, target.longitude) >
        0.5
    ) {
      badgeAnimRef.current = null;
      badgePosRef.current = target;
      // Build #34 (lag): a snap is a real jump — push it at once
      // (through the shared helper so the throttle ref stays
      // truthful), never on the tick's cadence.
      pushDisplayPos(target, now);
    }
    startMotionTick();
  }

  function startMotionTick() {
    if (badgeTimerRef.current) return;
    badgeTickRef.current.lastAt = 0;
    // Build #57 (item 4): the tick runs 20x/sec for the whole
    // drive — an uncaught throw inside it (the crash audit's
    // #1 ranked shutdown cause: a native camera call failing
    // during the watchdog's marker/route-line remounts) was a
    // silent process death. The interval callback now catches
    // and records instead of dying; the camera shims themselves
    // are guarded too (camJumpTo/camFlyTo).
    badgeTimerRef.current = setInterval(() => {
      try {
        motionTick(Date.now());
      } catch (e) {
        void recordDiagnosticError('motion-tick', e);
      }
    }, 50);
  }

  // Build #55 (item 9): keep the Firestore weigh-station
  // statuses fresh while navigating — one pull when a trip
  // starts, then every 10 minutes (reports age out at 3 h;
  // 10 min keeps the 5-mile notice honest without hammering
  // the free tier). Parked: no pulls at all.
  const navigatingNow = navIndex !== null;
  useEffect(() => {
    if (!navigatingNow) return;
    refreshWeighStatuses();
    const t = setInterval(() => refreshWeighStatuses(), 10 * 60 * 1000);
    return () => clearInterval(t);
  }, [navigatingNow]);

  // Build #55 (item 9): show/dismiss the post-pass report
  // prompt, mirrored into a ref so the GPS watcher (which
  // never re-subscribes) can see whether one is already up.
  // A prompt left unanswered dismisses itself after 45 s —
  // a driver who can't tap shouldn't have it sitting on the
  // map; the station simply stays unreported.
  const showWeighReportPrompt = (id: string, name: string) => {
    weighReportPromptRef.current = { id, name };
    setWeighReportPrompt({ id, name });
    if (weighPromptTimerRef.current) clearTimeout(weighPromptTimerRef.current);
    weighPromptTimerRef.current = setTimeout(() => {
      weighReportPromptRef.current = null;
      setWeighReportPrompt(null);
    }, 45000);
  };
  const dismissWeighReportPrompt = () => {
    weighReportPromptRef.current = null;
    setWeighReportPrompt(null);
    if (weighPromptTimerRef.current) {
      clearTimeout(weighPromptTimerRef.current);
      weighPromptTimerRef.current = null;
    }
  };

  // Build #34 (lag — headline): whether the motion tick may push
  // a new position into displayPos state. In #33 EVERY 50 ms tick
  // that moved the badge >0.15 m called setDisplayPos — 20 full
  // re-renders of this 12k-line screen per second, every second
  // of every drive, and every tap (icons panel, character switch)
  // queued behind them. The tick's glide math and the follow
  // camera still run at full rate in refs / native calls; only
  // the React state push is throttled: at most ~5/sec, and only
  // when the badge has actually moved ≥0.4 m from the last pushed
  // position (parked = zero pushes). The on-screen step per push
  // at highway speed is ~5 m — a few pixels at cruise zoom, and
  // the camera glides natively between pushes.
  function displayPosDue(next: Coord, now: number): boolean {
    const last = displayPushRef.current;
    if (!last) return true;
    if (now - last.at < 200) return false;
    return (
      distMi(last.pos.latitude, last.pos.longitude, next.latitude, next.longitude) *
        1609.34 >=
      0.4
    );
  }

  function pushDisplayPos(next: Coord, now: number) {
    displayPushRef.current = { pos: next, at: now };
    setDisplayPos(next);
  }

  function motionTick(now: number) {
   try {
    const tick = badgeTickRef.current;
    const dt = tick.lastAt
      ? Math.min(200, Math.max(1, now - tick.lastAt))
      : 50;
    tick.lastAt = now;
    const target = badgeTargetRef.current;
    const cur = badgePosRef.current;
    if (!target || !cur) return;
    // Dead-reckoned aim point: the last fix carried forward along
    // the smoothed course at its own speed, capped so a stale fix
    // can't run away (2.5 s / 0.25 mi, whichever comes first).
    let aimLat = target.pos.latitude;
    let aimLng = target.pos.longitude;
    const spd = target.speedMps;
    const hdg = navHeadingRef.current;
    if (spd != null && spd > 0.5) {
      const elapsedS = Math.min((now - target.at) / 1000, 2.5);
      const aheadM = Math.min(spd * elapsedS, 0.25 * 1609.34);
      if (aheadM > 1) {
        // Build #55: while a route snap is in force (see
        // badgeSnapRef), carry the aim point ALONG THE ROUTE
        // instead of along the course — on a tight loop the
        // course vector chords across the infield, the route
        // point cannot leave the road.
        const snap = badgeSnapRef.current;
        const snapRoute =
          snap && snap.at === target.at ? getActiveRoute() : null;
        if (snap && snapRoute) {
          const aim = coordAtAlong(
            snapRoute,
            snap.alongMi + aheadM / 1609.34,
          );
          aimLat = aim.latitude;
          aimLng = aim.longitude;
        } else if (hdg !== null) {
          const hRad = (hdg * Math.PI) / 180;
          const latRad = (target.pos.latitude * Math.PI) / 180;
          aimLat += (aheadM * Math.cos(hRad)) / 111320;
          aimLng += (aheadM * Math.sin(hRad)) / (111320 * Math.cos(latRad));
        }
      }
    }
    const k = 1 - Math.exp(-dt / 280);
    const next = {
      latitude: cur.latitude + (aimLat - cur.latitude) * k,
      longitude: cur.longitude + (aimLng - cur.longitude) * k,
    };
    if (
      distMi(cur.latitude, cur.longitude, next.latitude, next.longitude) *
        1609.34 >
      0.15
    ) {
      // Build #34 (lag): the glide position itself stays in the
      // ref at full 20/sec rate (the camera driver below reads
      // it) — only the React state push is throttled (see
      // displayPosDue). In #33 this setDisplayPos fired on every
      // tick and re-rendered the whole screen 20×/sec.
      badgePosRef.current = next;
      if (displayPosDue(next, now)) pushDisplayPos(next, now);
    }
    tick.camTicks += 1;
    if (tick.camTicks % 2 === 0) driveFollowCamera(now);
    if (now - watchdogRef.current.lastCheck >= 1000) {
      watchdogRef.current.lastCheck = now;
      void checkTruckInFrame(now);
    }
   } catch (e) {
    // Build #57: a throw anywhere in the 50 ms tick chain
    // (glide, camera, watchdog) drops this tick and records
    // it — the crash audit's cause 1 — instead of becoming an
    // uncaught fatal inside a setInterval callback.
    void recordDiagnosticError('motionTick', e);
   }
  }

  // The follow camera (build #20): anchored on the SMOOTHED truck
  // position — the exact spot the marker is drawn at — every ~100 ms
  // while follow is engaged. Small zero-duration steps at that
  // cadence read as one continuous glide (at highway speed each
  // step moves the center ~2 m). The zoom eases toward the staged
  // target the turn-zoom logic names, so push-ins glide too. When
  // nothing has meaningfully moved (parked), it re-applies at most
  // every 2 s as a keep-alive so any native drift self-heals.
  function driveFollowCamera(now: number) {
    // Build #22 (item 1): in the PiP overview the camera belongs to
    // fitPipOverview — never chase the truck in the mini window.
    if (pipOverviewRef.current) return;
    if (navIndexRef.current === null || !navFollowRef.current) return;
    const p = badgePosRef.current;
    if (!p) return;
    // Build #52: while the dash is up, ease the zoom in a
    // notch (+0.8, capped at 17) so the windshield window
    // reads closer on the road ahead; exiting glides back to
    // the staged target through the same easing.
    const zt = dashModeRef.current
      ? Math.min(17, navZoomTargetRef.current + 0.8)
      : navZoomTargetRef.current;
    let z = camZoomRef.current;
    const dz = zt - z;
    if (Math.abs(dz) > 0.005) {
      z += Math.max(-0.08, Math.min(0.08, dz));
      camZoomRef.current = z;
    }
    const h = navHeadingRef.current;
    // Build #27 (item 12): while the north latch is on, the camera
    // bearing is 0 (north-up) no matter the course — the center
    // still shifts along the geographic course (aheadCenter), so
    // the road ahead fills the screen in the direction of travel.
    // Unlatching returns bearingOut to the live course, which is
    // exactly the orientation the map had before the latch.
    const bearingOut = northLockRef.current ? 0 : h;
    const last = lastCamRef.current;
    if (last) {
      const movedM =
        distMi(last.lat, last.lng, p.latitude, p.longitude) * 1609.34;
      const dh =
        bearingOut === null || last.heading === null
          ? 0
          : Math.abs(((bearingOut - last.heading + 540) % 360) - 180);
      if (
        movedM < 1 &&
        dh < 0.5 &&
        Math.abs(z - last.zoom) < 0.01 &&
        now - last.at < 2000
      ) {
        return;
      }
    }
    lastCamRef.current = {
      lat: p.latitude,
      lng: p.longitude,
      heading: bearingOut,
      zoom: z,
      at: now,
    };
    // Build #36: on the Google display there are no bearing-
    // carrying region events, so the camera driver stamps the
    // map heading itself from the bearing it is commanding
    // (user rotations are picked up separately by the Google
    // region-complete handler's getCamera read).
    if (googleDisplayRef.current && bearingOut !== null) {
      mapHeadingRef.current = bearingOut;
      setMapHeading((prev) =>
        Math.abs(prev - bearingOut) >= 1 ? Math.round(bearingOut) : prev,
      );
    }
    // BUILD #21 HEADING-UP FIX — the actual bug behind Larry's
    // Nov 9 10:29 AM screenshot (heading readout W / 271°, speed
    // 75, yet the map sat north-up/sideways with the route line
    // running horizontally): this jumpTo used to pass the course
    // as `heading`, but MapLibre RN v11's Camera options have no
    // `heading` field — the native CameraStop only reads `bearing`
    // (Camera.d.ts CameraOptions / android CameraStop.kt), so the
    // rotation was silently dropped on EVERY tick and the map
    // never turned. The course now goes out as `bearing`, which is
    // what actually rotates the map heading-up, Google Maps style.
    camJumpTo({
      center: aheadCenter(p.latitude, p.longitude, z, h),
      zoom: z,
      ...(bearingOut !== null ? { bearing: bearingOut } : {}),
    });
  }

  // Safe-zone watchdog: the camera driver anchors on the truck by
  // construction, but Larry's rule is "in view at all times" — so
  // verify it on screen ~once a second. A truck projected outside
  // the safe zone gets an immediate forced recenter; if it is still
  // out a second later, the marker itself is remounted (epoch key)
  // in case the native marker view is what failed.
  async function checkTruckInFrame(now: number) {
    // Build #22 (item 1): the PiP overview intentionally frames the
    // whole route, truck wherever it falls — no recentering there.
    if (pipOverviewRef.current) return;
    if (navIndexRef.current === null || !navFollowRef.current) return;
    // Build #21 heading-up verification, folded into this watchdog:
    // the map's ACTUAL bearing (region-change events) must track
    // the smoothed course. If it sits >25° off for two straight
    // checks, the rotation is not landing — force the camera driver
    // to re-apply it (lastCam cleared so the moved/heading gates
    // can't skip the shot). This is the tripwire that would have
    // caught the dropped-`heading` bug on the road.
    // Build #26: the tripwire itself was blind through #25 — it
    // reads mapHeadingRef, which the region handlers fed from a
    // nonexistent `heading` event key, so it compared course
    // against a permanent 0. regionBearing() feeds it the real
    // `bearing` now, so this check finally means something.
    // Build #27 (item 12): the tripwire stands down while the
    // north latch is on — there the map bearing is SUPPOSED to
    // sit at 0 while the course points elsewhere.
    const course = navHeadingRef.current;
    if (course !== null && !northLockRef.current) {
      const dh = Math.abs(((course - mapHeadingRef.current + 540) % 360) - 180);
      const wdB = watchdogRef.current;
      if (dh > 25) {
        wdB.bearingStreak += 1;
        if (wdB.bearingStreak >= 2) {
          wdB.bearingStreak = 0;
          lastCamRef.current = null;
          driveFollowCamera(now);
        }
      } else {
        wdB.bearingStreak = 0;
      }
    }
    const p = badgePosRef.current ?? prevFixRef.current;
    // Build #36: the projection comes from whichever display
    // is live — MapLibre's project([lng, lat]) or Google's
    // pointForCoordinate({latitude, longitude}); both answer
    // an {x, y} point in dp.
    const map = googleDisplayRef.current ? googleMapRef.current : mapRef.current;
    if (!p || !(googleDisplayRef.current ? map?.pointForCoordinate : map?.project))
      return;
    try {
      const pt: any = googleDisplayRef.current
        ? await map.pointForCoordinate({
            latitude: p.latitude,
            longitude: p.longitude,
          })
        : await map.project([p.longitude, p.latitude]);
      if (navIndexRef.current === null || !navFollowRef.current) return;
      const x = Array.isArray(pt) ? pt[0] : pt?.x;
      const y = Array.isArray(pt) ? pt[1] : pt?.y;
      const { w, h } = windowDimsRef.current;
      if (
        typeof x !== 'number' ||
        typeof y !== 'number' ||
        !isFinite(x) ||
        !isFinite(y) ||
        !w ||
        !h
      ) {
        return;
      }
      const wd = watchdogRef.current;
      // Safe zone tracks the follow anchor: build #21's sat
      // ~40% up from the bottom (y ≈ 0.60h); Build #46 lowered
      // the anchor to ~22.5% up from the bottom (y ≈ 0.775h,
      // just above the bottom strip — Austin's ask), so the
      // zone's floor drops with it (0.80h → 0.88h) — the
      // watchdog must verify the new framing, not fight it.
      // Build #47: the anchor is measured off the strip's top
      // edge now (see aheadCenter), so the floor follows the
      // strip too: the marker's center must stay at least
      // ~24 dp above the strip's top edge (its target is
      // 10 dp + its half-extent above it). The projected point
      // and stripTopY share the same from-the-top dp frame;
      // without a strip measurement the #46 floor stands.
      const floorY = stripAnchorRef.current
        ? Math.min(h * 0.88, stripAnchorRef.current.stripTopY + 24)
        : h * 0.88;
      if (x >= w * 0.05 && x <= w * 0.95 && y >= h * 0.26 && y <= floorY) {
        wd.badStreak = 0;
        return;
      }
      wd.badStreak += 1;
      lastCamRef.current = null;
      driveFollowCamera(now);
      if (wd.badStreak >= 2 && now - wd.lastEpochBump > 5000) {
        wd.lastEpochBump = now;
        wd.badStreak = 0;
        setMarkerEpoch((e) => e + 1);
      }
    } catch {}
  }

  // Drop a hazard report at the truck's current position.
  function reportHazard(kind: HazardKind, at: number) {
    const pos = prevFixRef.current ?? myPos;
    if (!pos) return;
    const report: HazardReport = {
      id: `hz-${at}`,
      kind,
      latitude: pos.latitude,
      longitude: pos.longitude,
      at,
    };
    const next = pruneHazards([...hazardsRef.current, report]);
    hazardsRef.current = next;
    setHazards(next);
    void saveHazards(next);
    setReportOpen(false);
    speak(`Reported: ${HAZARD_LABELS[kind].replace(' ahead', '')}.`, {
      stopFirst: false,
    });
  }

  function resetOdometerPressed() {
    resetOdometer();
    odoShownRef.current = 0;
    setOdoMi(0);
  }

  // Posted speed limit (mph) for the road under the truck, from
  // Valhalla's trace_attributes (OpenStreetMap maxspeed on the matched
  // edge). Throttled to one lookup per ~20 s and 0.05 mi of travel.
  // Build #33: when the trace feed returns nothing, an OSM maxspeed
  // lookup (Overpass) for the current road segment fills in before
  // the badge gives up. No data from either -> the limit stays null
  // and the badge shows its explicit unknown state (build #27,
  // item 11); it never guesses a limit.
  async function refreshSpeedLimit(lat: number, lng: number, now: number) {
    const last = speedCheckRef.current;
    if (
      last &&
      now - last.at < 20000 &&
      distMi(lat, lng, last.latitude, last.longitude) < 0.05
    ) {
      return;
    }
    speedCheckRef.current = { at: now, latitude: lat, longitude: lng };
    const prev = prevFixRef.current;
    const trailing =
      prev && distMi(lat, lng, prev.latitude, prev.longitude) > 0.01
        ? { lat: prev.latitude, lon: prev.longitude }
        : { lat: lat + 0.0002, lon: lng };
    let limit: number | null = null;
    // Build #36 (Illinois county cap): whether the road under
    // the truck is an interstate, from this lookup's matched
    // edge names — null while unknown (no named edge in this
    // response), decided at the cap below.
    let onInterstateRoad: boolean | null = null;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const resp = await fetch(VALHALLA_TRACE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            shape: [trailing, { lat, lon: lng }],
            costing: 'auto',
            shape_match: 'map_snap',
            units: 'miles',
            filters: {
              // Build #35 (note 7): edge.names rides along —
              // the matched edges name the road ACTUALLY under
              // the truck for the banner's "On …" label.
              attributes: ['edge.speed_limit', 'edge.names'],
              action: 'include',
            },
          }),
          signal: controller.signal,
        });
        if (resp.ok) {
          const data = await resp.json();
          const edges: any[] = Array.isArray(data?.edges) ? data.edges : [];
          const raw = edges.length ? edges[edges.length - 1]?.speed_limit : null;
          limit = typeof raw === 'number' && raw > 0 ? Math.round(raw) : null;
          // Build #35 (note 7): capture the matched road name
          // from the last edge that carries names.
          const nameEdge = [...edges]
            .reverse()
            .find((e) => Array.isArray(e?.names) && e.names.length);
          if (nameEdge) {
            onInterstateRoad =
              interstateKeys(nameEdge.names as string[]).length > 0;
          }
          const matchedName = nameEdge
            ? majorRoadName(nameEdge.names as string[])
            : null;
          if (matchedName) {
            matchedRoadRef.current = {
              name: matchedName,
              latitude: lat,
              longitude: lng,
            };
            setMatchedRoad(matchedName);
          } else if (
            matchedRoadRef.current &&
            distMi(
              lat,
              lng,
              matchedRoadRef.current.latitude,
              matchedRoadRef.current.longitude,
            ) > 1
          ) {
            // A matched stretch with no name on it, well past
            // where the last name was read: the label goes
            // honestly blank rather than carrying a stale road
            // forward. (A FAILED lookup holds the name — no
            // answer is not evidence he left the road.)
            matchedRoadRef.current = null;
            setMatchedRoad(null);
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {}
    // Build #34: true when the limit came from a posted
    // maxspeed:hgv tag — that number is already the truck
    // limit, so the state cap below must not touch it.
    let limitFromHgv = false;
    if (limit === null) {
      // Build #33: the trace feed returned nothing for this
      // stretch (or the request failed) — fall back to the OSM
      // maxspeed tag of the road under the truck via Overpass
      // before giving up and blanking/holding (US 80 road test).
      const osm = await fetchOsmMaxspeedMph(lat, lng);
      if (osm !== null) {
        limit = osm.mph;
        limitFromHgv = osm.fromHgv;
      }
    }
    if (limit !== null && !limitFromHgv) {
      // Build #34 (truck speed limits): both the Valhalla trace
      // value and the OSM general maxspeed are CAR limits. In a
      // split-limit state the truck number is lower — cap it by
      // the state the truck is in (offline polygon lookup, the
      // same one the state-line welcome uses) so the badge and
      // the overspeed alert read the truck limit. Austin's
      // report: I-440 E near Little Rock showed 75; AR trucks
      // run 70.
      limit = truckLimitForState(limit, stateAbbrAt(lat, lng));
      // Build #36: the Illinois six-county truck cap (625 ILCS
      // 5/11-601(e)) — 60 on interstates, 55 on other roads, in
      // Cook/DuPage/Kane/Lake/McHenry/Will only. Interstate
      // identity: this lookup's matched names when they exist,
      // else the last matched road name; with no name evidence
      // at all it reads as a non-interstate, which caps at the
      // lower (safer) 55 inside the six counties.
      if (onInterstateRoad === null && matchedRoadRef.current) {
        onInterstateRoad =
          interstateKeys([matchedRoadRef.current.name]).length > 0;
      }
      limit = truckLimitForIlCounty(
        limit,
        lat,
        lng,
        onInterstateRoad ?? false,
      );
    }
    if (limit !== null) {
      speedLimitGoodRef.current = { latitude: lat, longitude: lng };
      speedLimitRef.current = limit;
      setSpeedLimitMph(limit);
    } else if (
      // Build #31: no data on this lookup — HOLD the last
      // known limit through the gap while the truck is still
      // near where it was read, instead of blanking the badge
      // to "LIMIT —" on every trace hiccup (the WK parkway
      // road test: blank there, 70 on I-24).
      speedLimitRef.current !== null &&
      speedLimitGoodRef.current &&
      distMi(
        lat,
        lng,
        speedLimitGoodRef.current.latitude,
        speedLimitGoodRef.current.longitude,
      ) < 0.75
    ) {
      // Hold: leave speedLimitRef / speedLimitMph untouched.
    } else {
      speedLimitRef.current = null;
      setSpeedLimitMph(null);
    }
  }

  // Build #57 (items 3+4): the per-fix navigation handler,
  // extracted from startNav's foreground watch so the
  // BACKGROUND location task (constants/navBackground) feeds
  // the exact same code path — one handler, two sources,
  // deduped by fix timestamp below. The whole body runs under
  // one guard: the crash audit found the old callback's head
  // unguarded, so a throw in its first lines was a silent
  // process death; a failure now lands in the diagnostics
  // record (constants/diagnostics) instead.
  const lastFixTsRef = useRef(0);
  const bgNoticeShownRef = useRef(false);
  const navSessionRef = useRef<NavSession | null>(null);
  const crumbRef = useRef<{ idx: number; at: number }>({ idx: -1, at: 0 });
  function handleNavFix(pos: Location.LocationObject) {
    try {
      const fixTs = pos.timestamp ?? 0;
      if (fixTs > 0 && fixTs <= lastFixTsRef.current) return;
      if (fixTs > 0) lastFixTsRef.current = fixTs;
      // Build #57 (item 4): the trip breadcrumb — the persisted
      // session tracks the current step (on step change, or
      // every ~30 s), so a relaunch resumes where the truck
      // actually is, not where the trip started.
      {
        const idxNow = navIndexRef.current;
        const now = Date.now();
        if (
          idxNow !== null &&
          navSessionRef.current &&
          (idxNow !== crumbRef.current.idx ||
            now - crumbRef.current.at > 30000)
        ) {
          crumbRef.current = { idx: idxNow, at: now };
          navSessionRef.current = {
            ...navSessionRef.current,
            stepIdx: idxNow,
            lastFixAt: now,
          };
          void saveNavSession(navSessionRef.current);
        }
      }

          const steps = navStepsRef.current;
          const idx = navIndexRef.current;
          if (idx === null || !steps.length) return;
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setMyPos({ latitude: lat, longitude: lng });
          noteElevation(pos.coords.altitude);
          glideBadgeTo(
            { latitude: lat, longitude: lng },
            Date.now(),
            pos.coords.speed,
          );
          // Keep the speed-limit badge current for the road we're on.
          void refreshSpeedLimit(lat, lng, Date.now());
          if (navOptionsRef.current.weather) {
            void refreshWeatherNow(lat, lng, Date.now());
          }
          prevFixRef.current = { latitude: lat, longitude: lng };
          // Drive screen: live speed + remaining miles / ETA.
          const spd = pos.coords.speed;
          // Heading for the driver's-POV camera: GPS course only
          // counts while actually rolling — under ~3 mph it jitters
          // and spins, so the last good heading holds. Shortest-arc
          // smoothing keeps turns from snapping.
          const hdg = pos.coords.heading;
          if (hdg != null && hdg >= 0 && spd != null && spd * 2.23694 > 3) {
            const prevH = navHeadingRef.current;
            if (prevH === null) {
              navHeadingRef.current = hdg;
            } else {
              const dh = ((hdg - prevH + 540) % 360) - 180;
              navHeadingRef.current = (prevH + dh * 0.4 + 360) % 360;
            }
          }
          // Mirror the smoothed course into state for the truck
          // marker's heading wedge (build #19) — only on ~2°+
          // changes so the marker doesn't re-render every fix.
          const hNowDeg = navHeadingRef.current;
          if (hNowDeg !== null) {
            setNavCourseDeg((prev) => {
              if (prev === null) return Math.round(hNowDeg);
              const dh = Math.abs(((hNowDeg - prev + 540) % 360) - 180);
              return dh >= 2 ? Math.round(hNowDeg) : prev;
            });
          }
          setSpeedMph(spd != null && spd >= 0 ? Math.round(spd * 2.23694) : 0);
          // Overspeed prompt: at 5+ mph over the posted limit, call
          // it out — at most once a minute while he stays over.
          const mphNow = spd != null && spd >= 0 ? spd * 2.23694 : null;
          const limitNow = speedLimitRef.current;
          if (
            navOptionsRef.current.speedAlert &&
            mphNow !== null &&
            limitNow !== null &&
            mphNow >= limitNow + 5
          ) {
            const nowMs = Date.now();
            if (nowMs - overspeedRef.current > 60000) {
              overspeedRef.current = nowMs;
              speak(
                `You're ${Math.round(mphNow - limitNow)} over the speed limit. Limit is ${limitNow}.`,
                { stopFirst: false },
              );
              showWeighAlert(
                `🚨 ${Math.round(mphNow)} mph in a ${limitNow} — slow down`,
              );
            }
          }
          const target = steps[Math.min(idx + 1, steps.length - 1)];
          const d = distMi(lat, lng, target.latitude, target.longitude);
          setNavDistMi(d);
          // Build #30 (items 8/16): the next REAL maneuver after
          // the current step, and the true distance to it — the
          // one target the voice ladder and the approach zoom aim
          // at. Intermediate steps (stay-on / continue / phantom
          // exits) are folded into the distance and otherwise
          // invisible.
          const realIdx = nextRealManeuverIndex(steps, idx);
          const distReal =
            realIdx > idx ? distanceToStepMi(steps, idx, d, realIdx) : null;
          // Build #30 (item 21): state-line welcome. The state
          // under the truck comes from the offline Census polygons
          // (the same lookup the IFTA log uses); the first fix of
          // a run sets the baseline silently, and every later
          // CHANGE of state is welcomed once, in the driver's
          // picked voice (speak() carries the voiceId).
          {
            const abbr = stateAbbrAt(lat, lng);
            if (abbr) {
              if (navStateRef.current === null) {
                navStateRef.current = abbr;
              } else if (navStateRef.current !== abbr) {
                navStateRef.current = abbr;
                speak(`Welcome to ${stateName(abbr)}.`, {
                  stopFirst: false,
                });
                showWeighAlert(`🛣️ Welcome to ${stateName(abbr)}`);
              }
            }
          }
          let remainMi = d;
          for (let s = idx + 1; s < steps.length; s++) remainMi += steps[s].miles;
          const avgMph = spd != null && spd * 2.23694 > 5 ? spd * 2.23694 : 45;
          const remainMin = Math.max(1, Math.round((remainMi / avgMph) * 60));
          // Build #24 (item 5): the arrival clock reads in the
          // DESTINATION's local time, not the phone's — Larry
          // crossed into Eastern and the bar showed Central's
          // 4:48 for a 5:48 delivery. The zone comes from the
          // destination's coordinates (tz-lookup, on-device); the
          // zone abbreviation rides in the label ("5:48 PM EDT")
          // so there is no doubt which clock it is. Falls back to
          // the phone zone if the lookup ever fails.
          const arriveAt = new Date(Date.now() + remainMin * 60000);
          let arriveLabel: string | null = null;
          const destForTz = routeDestRef.current;
          if (destForTz) {
            try {
              arriveLabel = new Intl.DateTimeFormat('en-US', {
                hour: 'numeric',
                minute: '2-digit',
                timeZoneName: 'short',
                timeZone: tzLookup(destForTz.latitude, destForTz.longitude),
              }).format(arriveAt);
            } catch {
              arriveLabel = null;
            }
          }
          if (!arriveLabel) {
            arriveLabel = arriveAt
              .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
              .replace(/\s?[AP]M/i, '');
          }
          // Build #27 (item 5): split the zone abbreviation off
          // the clock for the strip's dedicated arrival cell —
          // "5:48 PM EDT" -> clock "5:48 PM", zone "EDT". The
          // phone-zone fallback carries no abbreviation, so the
          // zone simply stays empty there.
          let arriveShort = arriveLabel;
          let arriveZone = '';
          const arriveParts = arriveLabel.split(' ');
          if (arriveParts.length >= 3) {
            arriveZone = arriveParts[arriveParts.length - 1];
            arriveShort = arriveParts.slice(0, -1).join(' ');
          }
          setNavRemain({
            miles: remainMi,
            minutes: remainMin,
            arriveLabel,
            arriveShort,
            arriveZone,
          });
          // Build #27 (item 3): repeated interstate shields along
          // the route ahead. While the current road is an
          // interstate, shield badges ride the route line ahead of
          // the truck, and each is verified to still be ON that
          // interstate: the segment containing the point must
          // carry the same I-key in its street names, so shields
          // stop at the exit where the route leaves the interstate.
          // Recomputed only once the truck has rolled ~0.08 mi
          // since the last pass.
          // Build #29 (Austin, Nov 16, 2026): "let it show I-70 a
          // lot more throughout the route" — badges now ride every
          // ~0.5 mi out to the full 3.5-mile cruise lookahead
          // (was 0.65 / 1.35 / 2.05 mi), so the interstate reads
          // continuously down the whole visible route.
          // Build #30 (item 20): the badges now ride out to the
          // doubled 7-mile cruise lookahead (still every ~0.5 mi,
          // so a 4–5 mile view always carries at least three of
          // them), and US highways join interstates — interstates
          // draw as the red/blue shield, US routes as the white
          // badge with black numbers (roadShieldForStep).
          // Build #31: state routes and county roads join too
          // (roadShieldForStep matches every numbered class now),
          // the badge nearest the truck is skipped (first shown =
          // second one out), and the run extends to the widened
          // 8.5-mile lookahead. The badges are marker children, so
          // they render above EVERY base layer — satellite
          // included — and marker views never rotate with the map
          // bearing, which is what keeps every badge upright and
          // readable regardless of the road's direction.
          {
            const route = getActiveRoute();
            // Build #55: the stretch identity, not the single
            // step's — on a concurrent corridor (I-75 / US-41)
            // the interstate wins for the whole run between
            // maneuvers (see roadShieldForStretch).
            const shieldInfo = roadShieldForStretch(steps, idx);
            const shieldKey = shieldInfo?.key ?? null;
            if (route && shieldKey && route.coords.length > 1) {
              const proj = projectOntoRoute(route, lat, lng);
              const lastShield = shieldTrackRef.current;
              if (
                !lastShield ||
                lastShield.key !== shieldKey ||
                Math.abs(proj.alongMi - lastShield.alongMi) >= 0.08
              ) {
                shieldTrackRef.current = {
                  alongMi: proj.alongMi,
                  key: shieldKey,
                };
                // Segment walk: `d` is the distance to the next
                // maneuver (the end of the current segment); each
                // later segment k spans steps[k].miles.
                const segKeyAt = (aheadMi: number): string | null => {
                  let rem = aheadMi;
                  let k = idx;
                  let segRemain = d;
                  while (rem > segRemain) {
                    rem -= segRemain;
                    k += 1;
                    if (k >= steps.length) return null;
                    segRemain = steps[k].miles;
                  }
                  // Build #55: same stretch identity as the
                  // head badge — a segment whose own names say
                  // only "US-41" still counts as I-75 while the
                  // stretch is the interstate's, so badges no
                  // longer drop out mid-corridor (the density
                  // half of Austin's Dec 10 shield reports).
                  return roadShieldForStretch(steps, k)?.key ?? null;
                };
                const coordAt = (alongMi: number) => {
                  const cum = route.cumulativeMi;
                  let lo = 0;
                  let hi = cum.length - 1;
                  while (lo < hi) {
                    const mid = (lo + hi) >> 1;
                    if (cum[mid] < alongMi) lo = mid + 1;
                    else hi = mid;
                  }
                  const i = Math.max(1, lo);
                  const span = cum[i] - cum[i - 1] || 1;
                  const t = Math.min(
                    1,
                    Math.max(0, (alongMi - cum[i - 1]) / span),
                  );
                  const a = route.coords[i - 1];
                  const b = route.coords[i];
                  return {
                    latitude: a.latitude + (b.latitude - a.latitude) * t,
                    longitude: a.longitude + (b.longitude - a.longitude) * t,
                  };
                };
                const nextShields: {
                  id: string;
                  latitude: number;
                  longitude: number;
                  label: string;
                  kind: 'interstate' | 'us' | 'state' | 'county';
                }[] = [];
                // Build #31 (shield placement, Austin Nov 19):
                // the badge nearest the truck is SKIPPED — the
                // first one shown is the SECOND one out (1.0 mi).
                // Build #36 (Austin's #35 road test, Nov 22,
                // 2026 ~5:36 PM CT): SIX shields on screen at
                // once was too many — "maybe we just stretch
                // those out, put three of them." Spacing doubled
                // ~0.5 → 1.0 mi (first still 1.0 mi out, then
                // every 1.0 mi to the 8.5 mi lookahead), so a
                // cruise view carries about THREE badges. This
                // amends the #30/#31 dense-repeat spec at his
                // word.
                // Build #57 (item 5, Austin's Dec 11 field shot —
                // SIX I-40 shields stacked in one view): the run
                // is capped at TWO badges for the road he is on:
                // the first at 1.0 mi out (the standing rule —
                // the badge nearest the truck is skipped, first
                // shown is the second one out) and one spaced
                // repeat at 4.0 mi, both inside the lookahead and
                // both still verified on this road by segKeyAt.
                for (const ahead of [1.0, 4.0]) {
                  if (segKeyAt(ahead) !== shieldKey) continue;
                  const c = coordAt(proj.alongMi + ahead);
                  nextShields.push({
                    id: `shield-${ahead}`,
                    latitude: c.latitude,
                    longitude: c.longitude,
                    label: shieldInfo!.label,
                    kind: shieldInfo!.kind,
                  });
                }
                setRouteShields(nextShields);
              }
            } else if (shieldTrackRef.current !== null) {
              shieldTrackRef.current = null;
              setRouteShields([]);
            }
          }
          // Weigh-station approach alerts (once per station per nav
          // session): a heads-up at 5 miles, then again at 2 miles.
          // Build #37 (items 2+3): the visual is now the BIG card.
          // Item 3 audit note: this trigger was never the problem —
          // the bundled dataset simply had NO stations on I-55 or
          // I-44 (25 stations, I-70/I-40/I-80/I-35 only), so on
          // Austin's main corridors there was nothing in range to
          // announce. Dataset expanded in #37 (see
          // data/weighStations.json: Bolingbrook + Litchfield on
          // I-55 IL, Frankfort on I-80 IL, St. Clair + Joplin on
          // I-44 MO), verified by a replay harness.
          // Build #54 audit (Austin, Dec 10, 2026): SAME failure
          // class again — he drove I-75 N through north Florida
          // past the White Springs scale with no prompt because
          // the dataset had NO I-75 stations and no FL/GA
          // stations at all. Trigger re-audited: wired on every
          // GPS fix, 5 mi + 2 mi, voice + card, once per session
          // — not the problem. Dataset: + White Springs FL
          // (FDOT official NB point, MM 450) and Valdosta
          // Southside GA (Esri named POI on I-75). The bundled
          // set is still only 32 stations — national coverage
          // waits on the shared backend (staged, Austin's
          // Firestore step).
          for (const ws of weighStations) {
            const dWs = distMi(lat, lng, ws.latitude, ws.longitude);
            // Build #55 (item 9): while a station is in the
            // approach band, remember its along-route position
            // (only when it truly sits on this route) so the
            // post-pass report prompt can fire 0.5 mi PAST it.
            if (dWs <= 6) {
              const r = getActiveRoute();
              if (r && r.coords.length > 1) {
                const p = projectOntoRoute(r, ws.latitude, ws.longitude);
                if (p.offMi <= 0.3) {
                  weighAlongRef.current.set(ws.id, p.alongMi);
                }
              }
            }
            if (
              !announcedWeighRef.current.has(`${ws.id}:5`) &&
              dWs <= 5
            ) {
              announcedWeighRef.current.add(`${ws.id}:5`);
              // Build #55 (item 9 — Austin, Dec 11, 2026): the
              // 5-mile notice STATES the station's status from
              // Firestore driver reports. Unknown is spoken and
              // shown as exactly that — NEVER a guessed "open".
              const wst = getWeighStatus(ws.id);
              const age = weighStatusAgeText(wst);
              const spokenStatus =
                wst.kind === 'open'
                  ? ' — open'
                  : wst.kind === 'closed'
                    ? ' — closed'
                    : // Build #57 (item 2): unknown is SAID, not
                      // just shown — "Weigh station in 5 miles —
                      // status unavailable." A driver who never
                      // looks at the card still hears that a
                      // station is coming.
                      ' — status unavailable';
              speak(`Weigh station in 5 miles${spokenStatus}.`, {
                stopFirst: false,
              });
              showWeighAlert(`⚖️ Weigh station in 5 miles — ${ws.name}`, null, {
                kind: 'weigh',
                title: ws.name,
                detail:
                  wst.kind === 'unavailable'
                    ? 'Weigh station · 5 miles ahead · status unavailable'
                    : `Weigh station · 5 miles ahead · ${wst.kind.toUpperCase()}${age ? ` · ${age}` : ''}`,
              });
              break;
            }
            if (announcedWeighRef.current.has(ws.id)) continue;
            if (dWs <= 2) {
              announcedWeighRef.current.add(ws.id);
              speak('Weigh station in 2 miles.', { stopFirst: false });
              showWeighAlert(`⚖️ Weigh station in 2 miles — ${ws.name}`, null, {
                kind: 'weigh',
                title: ws.name,
                detail: 'Weigh station · 2 miles ahead',
              });
              break;
            }
          }
          // Odometer: every nav fix feeds the miles-driven counter.
          const odoTotal = addOdometerFix(lat, lng);
          if (odoTotal - odoShownRef.current >= 0.1) {
            odoShownRef.current = odoTotal;
            setOdoMi(odoTotal);
          }
          // Route progress: miles along the route, and the drawn
          // route line trims behind the truck — only the road ahead
          // stays on the map.
          const activeRoute = getActiveRoute();
          let truckAlongMi: number | null = null;
          // Build #55: the accepted projection's off-route
          // distance, for the marker snap below.
          let snapOffMi: number | null = null;
          if (activeRoute && activeRoute.coords.length > 1) {
            const proj = projectOntoRoute(activeRoute, lat, lng);
            if (proj.offMi <= 1.5) {
              snapOffMi = proj.offMi;
              // Build #42 (item 1) — LEAP GUARD. projectOntoRoute
              // picks the nearest SAMPLED VERTEX GLOBALLY, then
              // refines around that winner. Where the route passes
              // near itself — an interchange overpass (I-57 exit
              // 335, where Austin's line vanished on the Nov 23
              // Lebanon run), a parallel frontage or surface-road
              // leg — the winner can be a segment MILES ahead, and
              // the 1.5-mi off-route gate above is far too loose
              // to reject it (his own segment is ~0 mi off; a
              // parallel leg can sit well inside 1.5 mi). The
              // along-position only ever ratchets UP and the trim
              // index never retreats, so ONE bad projection used
              // to slice the drawn line to a far-ahead stub
              // permanently: line gone near the truck for the rest
              // of the drive while the step-driven banner kept
              // working. Now a projection is accepted only if its
              // along-advance is plausible travel since the last
              // ACCEPTED fix (distance actually covered + slack +
              // a generous speed allowance, floored at 1 mi); a
              // leap is ignored and the line keeps its last good
              // trim until the projection is sane again.
              const guard = trimGuardRef.current;
              const leapOk =
                !guard ||
                proj.alongMi - guard.alongMi <=
                  Math.max(
                    1.0,
                    distMi(guard.lat, guard.lng, lat, lng) +
                      0.5 +
                      ((Date.now() - guard.at) / 1000) * 0.03,
                  );
              if (leapOk) {
                trimGuardRef.current = {
                  lat,
                  lng,
                  at: Date.now(),
                  alongMi: Math.max(guard?.alongMi ?? 0, proj.alongMi),
                };
                truckAlongMi = Math.max(navAlongRef.current, proj.alongMi);
                navAlongRef.current = truckAlongMi;
                const cum = activeRoute.cumulativeMi;
                let ti = navTrimIdxRef.current;
                while (ti < cum.length - 2 && cum[ti + 1] < truckAlongMi) ti++;
                if (ti !== navTrimIdxRef.current) {
                  navTrimIdxRef.current = ti;
                  const rest = activeRoute.coords.slice(ti);
                  if (rest.length > 1) {
                    remainingCoordsRef.current = rest;
                    setRemainingCoords(rest);
                  }
                }
              } else if (guard) {
                // Rejected leap: progress reporting rides on the
                // last accepted along-position, not the phantom.
                truckAlongMi = navAlongRef.current;
              }
            }
            // Build #42 (item 1) — SELF-HEAL. Whatever happened
            // above (rejected leap, a fix with no usable
            // projection, a state update that never landed), the
            // drawn line must exist and start near the truck
            // while nav is live. If the remaining line is missing
            // or its head sits more than ~1 mi from the truck,
            // rebuild it from the store route: a WINDOWED
            // nearest-vertex search around the last accepted
            // along-position (never the global search that caused
            // the leap), re-anchoring the trim and the guard to
            // the healed vertex. Last resort: draw the full route
            // rather than nothing — a line with a tail behind the
            // truck beats no line at all.
            const drawnLine = remainingCoordsRef.current;
            const drawnHead =
              drawnLine && drawnLine.length > 1 ? drawnLine[0] : null;
            const headDistMi = drawnHead
              ? distMi(lat, lng, drawnHead.latitude, drawnHead.longitude)
              : Infinity;
            if (!drawnHead || headDistMi > 1.0) {
              const cum = activeRoute.cumulativeMi;
              const anchor = navAlongRef.current;
              let bestI = -1;
              let bestD = Infinity;
              for (let i = 0; i < activeRoute.coords.length; i++) {
                if (cum[i] < anchor - 0.5 || cum[i] > anchor + 2.0) continue;
                const dd = distMi(
                  lat,
                  lng,
                  activeRoute.coords[i].latitude,
                  activeRoute.coords[i].longitude,
                );
                if (dd < bestD) {
                  bestD = dd;
                  bestI = i;
                }
              }
              if (bestI >= 0 && bestI < activeRoute.coords.length - 1) {
                const rest = activeRoute.coords.slice(bestI);
                if (rest.length > 1) {
                  navTrimIdxRef.current = bestI;
                  if (cum[bestI] > navAlongRef.current) {
                    navAlongRef.current = cum[bestI];
                  }
                  trimGuardRef.current = {
                    lat,
                    lng,
                    at: Date.now(),
                    alongMi: navAlongRef.current,
                  };
                  remainingCoordsRef.current = rest;
                  setRemainingCoords(rest);
                  // Build #43: a healed line also remounts the
                  // Google polylines — if the native layer lost
                  // them (Austin's #42 session), new state alone
                  // may not bring them back.
                  setRouteLineEpoch((e) => e + 1);
                  if (truckAlongMi === null) {
                    truckAlongMi = navAlongRef.current;
                  }
                }
              } else if (!drawnHead && routeCoordsRef.current.length > 1) {
                remainingCoordsRef.current = routeCoordsRef.current;
                setRemainingCoords(routeCoordsRef.current);
                // Build #43: see the heal branch above — a
                // rebuilt line remounts natively too.
                setRouteLineEpoch((e) => e + 1);
              }
            }
            // Build #45: the GOOGLE marker's bearing comes from
            // the ROUTE at the truck's accepted along-position,
            // not from the raw GPS course. Austin's #44 road test
            // (I-57 S near Farina, IL, north latch on, strip
            // reading 215° HDG): the road under the truck bore
            // ~191°, and the flat Google marker — which takes its
            // rotation in MAP space — faithfully rendered the
            // 215° course feed, so the truck sat ~25° skewed
            // across the road ("All icons not straight"). The
            // MapLibre display never showed it: there the same
            // course drives the camera, so the feed and the frame
            // rotate together and the skew cancels. The route's
            // own direction at the truck is the ground truth the
            // driver means by straight, in BOTH camera modes —
            // map-space rotation cancels the camera bearing, so
            // the icon sits on the road's bearing whether the map
            // is north-up or course-up. Sample the route a short
            // window either side of the accepted along-position
            // and smooth on the same shortest-arc leash as the
            // course. Only accepted projections reach this
            // (truckAlongMi stays null on a rejected leap or an
            // unusable fix), so a phantom projection can't spin
            // the marker; off-route, the last road bearing holds.
            if (truckAlongMi !== null) {
              // Build #47: the bearing is read off the DRAWN
              // LINE itself — remainingCoordsRef, the exact
              // polyline both displays render, settled by the
              // trim/self-heal above in this same pass. #45 read
              // it off the mirror route at the accepted
              // along-position instead, and Austin's #46 road
              // test (I-24 E, strip 137° HDG) showed the marker
              // rendering the GPS course to the degree while the
              // line under the truck ran ~164–174° — a ~32°
              // skew. In code the marker falls back to the
              // course whenever navRouteBearingDeg is null, and
              // the #45 writer sat behind gates (accepted
              // projection + a ±0.03 mi mirror sample yielding
              // distinct points) that evidently never produced
              // a value on his phone. The drawn line has no such
              // gate: whenever the line is on screen — the thing
              // Austin is looking at — its head geometry is
              // here. Bearing = head vertex → the point 0.06 mi
              // along the line (far enough to step over vertex
              // jitter and micro-kinks, short enough to track
              // real bends). The #45 mirror sample remains as
              // the fallback for the brief window before a line
              // exists; the course remains the pre-line fallback
              // at render. Same smoothing + gate as #45.
              let rb: number | null = null;
              const line = remainingCoordsRef.current;
              if (line && line.length > 1) {
                const head = line[0];
                let acc = 0;
                let target: RouteCoord | null = null;
                for (let i = 1; i < line.length; i++) {
                  const seg = distMi(
                    line[i - 1].latitude,
                    line[i - 1].longitude,
                    line[i].latitude,
                    line[i].longitude,
                  );
                  if (acc + seg >= 0.06) {
                    const t = seg > 0 ? (0.06 - acc) / seg : 0;
                    target = {
                      latitude:
                        line[i - 1].latitude +
                        (line[i].latitude - line[i - 1].latitude) * t,
                      longitude:
                        line[i - 1].longitude +
                        (line[i].longitude - line[i - 1].longitude) * t,
                    };
                    break;
                  }
                  acc += seg;
                  target = line[i];
                }
                if (
                  target &&
                  (target.latitude !== head.latitude ||
                    target.longitude !== head.longitude)
                ) {
                  rb = bearingDeg(head, target);
                }
              }
              if (rb === null) {
                const totalMi =
                  activeRoute.cumulativeMi[activeRoute.cumulativeMi.length - 1];
                const ptA = coordAtAlong(
                  activeRoute,
                  Math.max(0, truckAlongMi - 0.03),
                );
                const ptB = coordAtAlong(
                  activeRoute,
                  Math.min(totalMi, truckAlongMi + 0.03),
                );
                if (
                  ptA.latitude !== ptB.latitude ||
                  ptA.longitude !== ptB.longitude
                ) {
                  rb = bearingDeg(ptA, ptB);
                }
              }
              if (rb !== null) {
                const prevB = routeBearingRef.current;
                const smoothed =
                  prevB === null
                    ? rb
                    : (prevB + (((rb - prevB + 540) % 360) - 180) * 0.4 + 360) %
                      360;
                routeBearingRef.current = smoothed;
                setNavRouteBearingDeg((prev) => {
                  if (prev === null) return Math.round(smoothed);
                  const dh = Math.abs(((smoothed - prev + 540) % 360) - 180);
                  return dh >= 2 ? Math.round(smoothed) : prev;
                });
              }
            }
          }
          // Build #55: MARKER SNAP (see badgeSnapRef) — with an
          // accepted projection and the truck ON the line
          // (within ~80 m / 0.05 mi — the GPS noise band, well
          // inside the 1.5 mi route-presence gate), re-aim the
          // badge at the point ON THE ROUTE at the accepted
          // along-position. The raw glide at the top of this
          // callback already ran for this fix; this second
          // glide replaces its target with the snapped one and
          // stamps the snap so the motion tick dead-reckons
          // along the route through curves. Off the band (a
          // parking lot, a frontage road, a detour before the
          // reroute lands) no snap call is made and the raw
          // glide stands — the marker follows the truck, not
          // the plan.
          if (
            activeRoute &&
            truckAlongMi !== null &&
            snapOffMi !== null &&
            snapOffMi <= 0.05
          ) {
            const snapped = coordAtAlong(activeRoute, truckAlongMi);
            glideBadgeTo(
              snapped,
              Date.now(),
              pos.coords.speed,
              truckAlongMi,
            );
          }
          // Build #55 (item 9): the post-pass report prompt —
          // 0.5 mi PAST a station this route passes, ask what
          // the driver actually saw (Austin, Dec 11, 2026).
          // Once per station per trip; never while another
          // prompt is up. The answer posts a Firestore report
          // that becomes every other driver's status.
          if (activeRoute && truckAlongMi !== null) {
            for (const [wsId, wsAlong] of weighAlongRef.current) {
              if (weighPromptedRef.current.has(wsId)) continue;
              if (truckAlongMi - wsAlong < 0.5) continue;
              if (weighReportPromptRef.current) break;
              const ws = weighStations.find((w) => w.id === wsId);
              if (!ws) continue;
              weighPromptedRef.current.add(wsId);
              showWeighReportPrompt(ws.id, ws.name);
              speak(`Did you pass the ${ws.name} weigh station open or closed?`, {
                stopFirst: false,
              });
              break;
            }
          }
          if (activeRoute && truckAlongMi !== null) {
            const along = truckAlongMi;
            const aheadDelta = (pLat: number, pLng: number): number => {
              if (distMi(lat, lng, pLat, pLng) > 6) return -1;
              const p = projectOntoRoute(activeRoute, pLat, pLng);
              const delta = p.alongMi - along;
              return p.offMi <= ALONG_ROUTE_TOLERANCE_MI &&
                delta > 0.1 &&
                delta <= 5
                ? delta
                : -1;
            };
            // 5-mile heads-up for what's coming up: truck stops
            // (bundled) plus every enabled OSM POI layer. One call
            // per fix — the nearest in the band wins it. Build
            // #54: the other in-band items are NO LONGER marked
            // (the old mark-them-all rule silently consumed
            // stops that shared a band with a nearer POI — the
            // flaky-alert root cause); they stay eligible and
            // win a later fix, spaced by lastPoiAnnounceRef.
            const candidates: {
              key: string;
              delta: number;
              text: string;
              shortText?: string;
              badge?: { bg: string; fg: string; text: string } | null;
              // Build #33 (double-announcement fix): where + what
              // this candidate is, for the spot dedupe.
              latitude?: number;
              longitude?: number;
              spotName?: string;
              // Build #37 (item 2): the BIG alert card for the
              // approved kinds (truck stops / fuel / rest areas);
              // other categories leave it unset and keep the
              // small banner.
              card?: {
                kind: 'weigh' | 'fuel' | 'rest' | 'stop' | 'bridge';
                title: string;
                detail: string;
              } | null;
            }[] = [];
            for (const stop of truckStops) {
              const key = `stop:${stop.id}`;
              if (announcedPoiRef.current.has(key)) continue;
              // Build #33: a same-name record of an already
              // announced stop (duplicate dataset record, or the
              // same facility) is the SAME stop — mark it
              // silently instead of speaking it a second time.
              if (
                spotAlreadyAnnounced(stop.name, stop.latitude, stop.longitude)
              ) {
                announcedPoiRef.current.add(key);
                continue;
              }
              const delta = aheadDelta(stop.latitude, stop.longitude);
              if (delta > 0)
                candidates.push({
                  key,
                  delta,
                  latitude: stop.latitude,
                  longitude: stop.longitude,
                  spotName: stop.name,
                  text: `Truck stop in 5 miles — ${stop.name}`,
                  // Build #32 (item 9): the on-screen card gets
                  // the SHORT form + the chain's brand badge (the
                  // dataset's verified chain field, same source
                  // as the map badges); the spoken line above
                  // keeps the full name, unchanged.
                  shortText: `Truck stop 5 mi — ${stop.name}`,
                  badge:
                    stop.chain !== 'Independent'
                      ? (CHAIN_BADGES[stop.chain] ?? null)
                      : null,
                  // Build #37 (item 2): bundled truck stops get
                  // the BIG card — name + the real projected
                  // distance ahead.
                  card: {
                    kind: 'stop',
                    title: stop.name,
                    detail: `Truck stop & fuel · ${
                      delta >= 4.5
                        ? '5 miles ahead'
                        : `${delta.toFixed(1)} miles ahead`
                    }`,
                  },
                });
            }
            const layers = poiLayersRef.current;
            if (layers) {
              for (const meta of POI_CATEGORIES) {
                if (meta.source !== 'osm' || !layers[meta.key]) continue;
                // Build #24 (item 8): EVERY enabled category gets
                // the 5-mile heads-up — the old skip list
                // (milemarkers / weigh / stops) is gone. Stops and
                // weigh are bundled-source categories, so they
                // never reach this OSM loop (their own loops above
                // announce them); the one real exclusion was mile
                // markers, and Larry's rule is now "every enabled
                // category prompts" — he controls the chatter with
                // the category toggles themselves.
                for (const poi of osmPoisRef.current[meta.key] ?? []) {
                  const key = `poi:${poi.id}`;
                  if (announcedPoiRef.current.has(key)) continue;
                  // Build #33: same spot dedupe — a named OSM POI
                  // (classically the fuel-layer twin of a bundled
                  // truck stop) within 0.5 mi of an announced
                  // same-name spot is the same place; don't speak
                  // it twice.
                  if (
                    spotAlreadyAnnounced(poi.name, poi.latitude, poi.longitude)
                  ) {
                    announcedPoiRef.current.add(key);
                    continue;
                  }
                  const delta = aheadDelta(poi.latitude, poi.longitude);
                  if (delta > 0)
                    candidates.push({
                      key,
                      delta,
                      latitude: poi.latitude,
                      longitude: poi.longitude,
                      spotName: poi.name || undefined,
                      text: `${poiSpokenNoun(meta.key)} in 5 miles${
                        poi.name ? ` — ${poi.name}` : ''
                      }`,
                      // Build #32 (item 9): a fuel POI whose own
                      // name names a chain gets that brand badge
                      // in the prompt card too.
                      badge:
                        meta.key === 'fuel'
                          ? chainBadgeForName(poi.name)
                          : undefined,
                      // Build #37 (item 2): fuel and rest-area
                      // POIs get the BIG card (name + distance);
                      // every other category keeps the small
                      // banner.
                      card:
                        meta.key === 'fuel'
                          ? {
                              kind: 'fuel' as const,
                              title: poi.name || 'Gas station',
                              detail: `Fuel · ${
                                delta >= 4.5
                                  ? '5 miles ahead'
                                  : `${delta.toFixed(1)} miles ahead`
                              }`,
                            }
                          : meta.key === 'rest'
                            ? {
                                kind: 'rest' as const,
                                title: poi.name || 'Rest area',
                                detail: `Rest area · ${
                                  delta >= 4.5
                                    ? '5 miles ahead'
                                    : `${delta.toFixed(1)} miles ahead`
                                }`,
                              }
                            : undefined,
                    });
                }
              }
            }
            if (candidates.length) {
              candidates.sort((a, z) => a.delta - z.delta);
              // Build #54 (Austin, Dec 10, 2026 — the flaky
              // proximity alerts): the old code marked EVERY
              // in-band candidate announced and only ever
              // spoke/showed the nearest — so any stop that
              // entered the 5-mile band on the same fix as a
              // nearer POI (an exit cluster: a truck stop, a
              // fuel POI and a rest area inside one band) was
              // consumed SILENTLY and could never prompt. That
              // is the intermittency: whether a stop fired
              // depended on what else happened to be in its
              // band on that one fix. Now only the WINNER is
              // marked (and spot-recorded); the rest stay
              // eligible and win a later fix. A 12-second
              // spacing clock (lastPoiAnnounceRef) keeps an
              // exit cluster from stacking calls back-to-back —
              // deferred, never swallowed: at highway speed a
              // deferred stop is still ~4.7+ miles out when its
              // turn comes.
              const nowPoi = Date.now();
              if (nowPoi - lastPoiAnnounceRef.current >= 12000) {
                lastPoiAnnounceRef.current = nowPoi;
                const winner = candidates[0];
                announcedPoiRef.current.add(winner.key);
                // Build #33: remember the spot too, so duplicate
                // records of this place arriving on later fixes
                // are recognized as the same stop (see
                // announcedSpotRef).
                if (
                  winner.spotName &&
                  winner.latitude !== undefined &&
                  winner.longitude !== undefined
                ) {
                  recordAnnouncedSpot(
                    winner.spotName,
                    winner.latitude,
                    winner.longitude,
                  );
                }
              speak(`${candidates[0].text}.`, { stopFirst: false });
              // Build #32 (item 9): truck-stop prompts show the
              // short text (no 📍 — the brand badge takes the
              // pin's place); other POI prompts keep the pin.
              // Build #37 (item 2): the winner's BIG card rides
              // along when its kind has one.
              showWeighAlert(
                candidates[0].shortText
                  ? candidates[0].shortText
                  : `📍 ${candidates[0].text}`,
                candidates[0].badge ?? null,
                candidates[0].card ?? null,
              );
              }
            }
            // Hazard reports ahead (police, object in the road,
            // accident…): called at 5 miles and again at 1 mile,
            // once each per report per nav session.
            if (navOptionsRef.current.hazards) {
              for (const hz of hazardsRef.current) {
                if (Date.now() - hz.at > HAZARD_TTL_MS) continue;
                if (distMi(lat, lng, hz.latitude, hz.longitude) > 6)
                  continue;
                const p = projectOntoRoute(
                  activeRoute,
                  hz.latitude,
                  hz.longitude,
                );
                if (p.offMi > ALONG_ROUTE_TOLERANCE_MI) continue;
                const delta = p.alongMi - along;
                const label = HAZARD_LABELS[hz.kind];
                if (
                  delta > 1 &&
                  delta <= 5 &&
                  !announcedHazardRef.current.has(`${hz.id}:5`)
                ) {
                  announcedHazardRef.current.add(`${hz.id}:5`);
                  speak(`${label}, in 5 miles.`, { stopFirst: false });
                  showWeighAlert(`⚠️ ${label} — 5 miles ahead`);
                } else if (
                  delta > 0.05 &&
                  delta <= 1 &&
                  !announcedHazardRef.current.has(`${hz.id}:1`)
                ) {
                  announcedHazardRef.current.add(`${hz.id}:1`);
                  speak(`${label}, in 1 mile.`, { stopFirst: false });
                  showWeighAlert(`⚠️ ${label} — 1 mile ahead`);
                }
              }
            }
          }
          // Low bridges on the active route (build #17): spoken +
          // banner at 5 miles out, urgent repeat at 1 mile — once
          // per bridge per stage per nav session. Runs on whatever
          // route is active now, so alternate picks and reroutes
          // (which refresh lowBridgesRef via the corridor check)
          // are covered by the same loop.
          if (activeRoute && truckAlongMi !== null) {
            const alongNow = truckAlongMi;
            for (const b of lowBridgesRef.current) {
              const delta = b.alongMi - alongNow;
              const key = `${b.id}@${b.alongMi.toFixed(2)}`;
              if (
                delta > 1 &&
                delta <= 5 &&
                !announcedLowBridgeRef.current.has(`${key}:5`)
              ) {
                announcedLowBridgeRef.current.add(`${key}:5`);
                speak(`Low bridge ahead. Clearance ${b.label}, in 5 miles.`, {
                  stopFirst: false,
                });
                // Build #37 (item 2): low bridges get the BIG
                // card, danger face, clearance up front.
                showWeighAlert(
                  `⚠️ Low bridge ahead — ${b.label} · 5 miles`,
                  null,
                  {
                    kind: 'bridge',
                    title: 'Low bridge ahead',
                    detail: `Clearance ${b.label} · 5 miles ahead`,
                  },
                );
              } else if (
                delta > 0.05 &&
                delta <= 1 &&
                !announcedLowBridgeRef.current.has(`${key}:1`)
              ) {
                announcedLowBridgeRef.current.add(`${key}:1`);
                speak(`Urgent: low bridge in 1 mile. Clearance ${b.label}.`, {
                  stopFirst: false,
                });
                showWeighAlert(
                  `🚨 Low bridge — ${b.label} · 1 mile ahead`,
                  null,
                  {
                    kind: 'bridge',
                    title: 'Low bridge — 1 mile',
                    detail: `Clearance ${b.label} · 1 mile ahead`,
                  },
                );
              }
            }
          }
          // Stop pass-through (build #18): when the truck reaches
          // the next stop on the way — within ~0.08 mi of it, or
          // past its point on the route line — announce it and drop
          // it from the list, so navigation rolls on to the next
          // leg hands-free and any later reroute only keeps the
          // stops still ahead. Once per stop per route.
          {
            const remaining = routeViasRef.current;
            if (remaining.length) {
              const next = remaining[0];
              const key = stopKey(next);
              if (!announcedStopRef.current.has(key)) {
                let passed =
                  distMi(lat, lng, next.latitude, next.longitude) < 0.08;
                if (!passed && activeRoute && truckAlongMi !== null) {
                  const p = projectOntoRoute(
                    activeRoute,
                    next.latitude,
                    next.longitude,
                  );
                  passed =
                    p.offMi <= 0.5 && p.alongMi < truckAlongMi - 0.05;
                }
                if (passed) {
                  announcedStopRef.current.add(key);
                  passedStopsRef.current += 1;
                  const n = passedStopsRef.current;
                  speak(`Stop ${n}. ${next.name}.`, { stopFirst: false });
                  showWeighAlert(`🚩 Stop ${n} — ${next.name}`);
                  syncVias(remaining.slice(1));
                }
              }
            }
          }
          // Severe weather at our position (NWS active alerts),
          // re-checked at most every 10 minutes while navigating.
          if (navOptionsRef.current.weather) {
            const nowMs = Date.now();
            if (nowMs - weatherCheckRef.current > 600000) {
              weatherCheckRef.current = nowMs;
              void checkWeatherAlerts(lat, lng);
            }
          }
          // Camera follow is owned by the build #20 motion tick
          // (driveFollowCamera): it anchors on the smoothed badge
          // position — the exact spot the truck marker is drawn —
          // so the camera and the truck move as one and the truck
          // cannot slide out of the frame. The old per-fix flyTo
          // chased the raw fix on a separate clock from the gliding
          // badge, which is part of why the truck got lost in
          // build #19. The staged turn zoom below now only names
          // the target zoom; the driver eases the camera there.
          const opts = navOptionsRef.current;
          // Build #30 (item 16): the turn heads-up ladder — for
          // the next REAL maneuver only (realIdx / distReal
          // above), voice at three distances: 2 miles out, 1 mile
          // out, and a final prompt at 0.2 miles. Plain words in
          // Austin's phrasing ("in two miles, turn right"). The
          // rungs are VOICE ONLY — the Style B ding waits for the
          // turn itself (items 17/18, fired from setNavIndex when
          // the index advances into the maneuver). This replaces
          // the old single "announce once under 0.25 mi" call,
          // which also fired for stay-on steps the banner rule
          // now hides.
          if (realIdx > idx && distReal !== null) {
            if (
              !turnLadderRef.current ||
              turnLadderRef.current.steps !== steps ||
              turnLadderRef.current.stepIdx !== realIdx
            ) {
              turnLadderRef.current = { steps, stepIdx: realIdx, rung: 0 };
            }
            const ladder = turnLadderRef.current;
            // Build #58: every rung speaks the FULL maneuver
            // (fullManeuverSpeech — the step's instruction with
            // its exit number / road name, plus the following
            // maneuver after "Then,"), never the bare short
            // phrase. Austin's required form: "In one mile,
            // take exit 43, then turn left."
            const speechText = fullManeuverSpeech(steps, realIdx);
            const speechLead = lowerFirstLetter(speechText);
            // Build #57 (item 3): the HALF-MILE rung Austin asked
            // for — the ladder is now 2 mi / 1 mi / 0.5 mi / final
            // (was 2 / 1 / 0.2 with nothing between 1 and the
            // turn). The else-if chain speaks only the single
            // most-advanced rung crossed, so a fix that jumps a
            // threshold never stacks two calls back to back.
            if (distReal <= 0.2 && ladder.rung < 4) {
              ladder.rung = 4;
              speak(`${capitalizeFirst(speechText)}.`);
            } else if (distReal <= 0.5 && ladder.rung < 3) {
              ladder.rung = 3;
              speak(`In half a mile, ${speechLead}.`);
            } else if (distReal <= 1 && ladder.rung < 2) {
              ladder.rung = 2;
              speak(`In one mile, ${speechLead}.`);
            } else if (distReal <= 2 && ladder.rung < 1) {
              ladder.rung = 1;
              speak(`In two miles, ${speechLead}.`);
            }
          }
          // Staged turn zoom: ease in as the turn gets close so the
          // driver can see exactly where the turn is — starts 0.6 mi
          // out, closer at a quarter mile, and inside ~600 ft the
          // camera sits tight. Build #20: this only names the target
          // zoom — the camera driver eases toward it while staying
          // anchored on the truck. (The old version flew the camera
          // to the TURN point; with the truck low in that framing it
          // could slide off the bottom edge — one of the ways build
          // #19 lost him.) At these zooms the turn ahead still fits
          // in the road shown above the truck.
          // Build #24 (item 7): the cruise zoom is speed-scaled.
          // At highway speed the camera sits further back so Larry
          // sees roughly 1–2 MORE miles of road ahead than build
          // #23's fixed zoom 15 (a zoom-15 viewport shows ~1.6 mi
          // of road vertically at these latitudes; 13.9 shows
          // ~3.5 mi). In town the framing stays at the old 15.
          // The staged turn push-ins keep the same offsets above
          // cruise they had above 15, so close-up turn framing is
          // unchanged relative to cruise.
          // Build #27 (items 1–2): Larry put a number on it — the
          // cruise view must show about 2 MILES of road ahead of
          // the truck (the speed-tier zooms above still read too
          // tight on his phone). The target is now the lookahead
          // itself, converted to a zoom for this phone's viewport
          // height and latitude by zoomForLookahead. The staged
          // turn push-ins below keep their offsets above cruise,
          // so as a turn approaches the camera still eases IN from
          // the cruise view to the tight turn framing, and back
          // out after.
          // Build #29 (Austin, Nov 16, 2026): 2 miles still reads
          // too tight — "make it out wider so one or two mile
          // further out so we can see more of what's ahead of us."
          // Highway lookahead goes 2.0 → 3.5 mi; the in-town steps
          // rise with it (2.5 at 35–55, 1.8 below that) so the
          // framing widens everywhere without erasing street
          // detail at low speed.
          // Build #30 (item 15): STILL not wide enough — Austin's
          // word is DOUBLE it. Every tier doubles: 7.0 mi of road
          // ahead at highway speed, 5.0 at 35–55, 3.6 in town.
          // Build #31: wider AGAIN at highway speed — 8.5 mi of
          // road ahead (Austin, Nov 19 road test: "zoom out
          // another mile or two"). The slower tiers keep their
          // build #30 values so street detail in town survives.
          // Build #35 (note 8 — "I should be zoomed up so I can
          // see my turn. It should be zoomed in", Nov 22, 2026,
          // 28 mph in an interchange): the under-35 tier drops
          // 3.6 → 1.6 mi — the 3.6-mi town frame was too far out
          // to read the turn ahead. The highway tiers are
          // UNTOUCHED (his earlier "wider" asks were all
          // highway-speed asks; the widening lives there).
          // Build #58 (Austin, Dec 11, 2026 PM — REVERSING the
          // #29–#31 widenings at his direction): the regular
          // follow view reads TOO FAR OUT — he estimates ~5
          // miles of visible road and what's coming up doesn't
          // read soon enough. The highway tiers come IN:
          // 8.5 → 4.5 mi at 55+, 5.0 → 3.0 mi at 35–55. The
          // under-35 town tier keeps #35's 1.6 mi (that ask was
          // about reading the turn, and it still holds). The
          // truck's low anchor (aheadCenter) is untouched —
          // this is a closer horizon, not a top-down zoom onto
          // the truck.
          const lookaheadMi =
            mphNow === null
              ? 4.5
              : mphNow >= 55
                ? 4.5
                : mphNow >= 35
                  ? 3.0
                  : 1.6;
          const cruiseZ = zoomForLookahead(lookaheadMi, lat, windowHeight);
          cruiseZoomRef.current = cruiseZ;
          if (opts.zoom && distReal !== null) {
            // Build #30 (item 15, dynamic half): the approach
            // zoom is now a smooth ramp on the distance to the
            // next REAL maneuver (the old fixed stages keyed off
            // whatever step came next, stay-ons included). Inside
            // 2 miles the target rises progressively from cruise
            // to +2.6 at the maneuver; the camera driver eases
            // toward it every tick, so the push-in is continuous
            // — wide at cruise, tight at the turn — and eases
            // back out on its own once the maneuver passes and
            // distReal resets to the following one.
            // Build #35 (note 8): the ramp now starts at 3 mi
            // instead of 2 and tops out at +2.8 instead of +2.6
            // — paired with the tighter low-speed lookahead
            // above, an interchange turn at town speed is framed
            // close well before he is on top of it.
            // Build #57 (item 7): the smooth ramp is replaced by
            // Austin's STAGES — the target steps in at 5 miles,
            // again at 1 mile, again at half a mile, so the exact
            // turn point is framed well before he is on top of
            // it. The camera driver still eases toward the target
            // every tick, so each step lands as a smooth push,
            // not a jump. The closest stage keeps the old ramp's
            // +2.8 top so the at-the-turn framing is unchanged.
            // Build #58 (Austin, Dec 11, 2026 PM — "very
            // important"): in the field the #57 stages don't
            // READ as close enough at the maneuver. Every stage
            // strengthens and a fourth, tightest stage lands
            // inside a quarter mile: +1.0 at 5 mi, +2.2 at 1 mi,
            // +3.2 at 0.5 mi, +3.8 at 0.25 mi. The total target
            // is capped at 17.5 so a town-tier cruise (already
            // tight at 1.6 mi lookahead) can't push past street
            // level into a blur. Banner and lane strip are
            // screen overlays — the tighter map zoom doesn't
            // shrink them.
            const boost =
              distReal <= 0.25
                ? 3.8
                : distReal <= 0.5
                  ? 3.2
                  : distReal <= 1
                    ? 2.2
                    : distReal <= 5
                      ? 1.0
                      : 0;
            const targetZ = Math.min(17.5, cruiseZ + boost);
            if (navZoomTargetRef.current !== targetZ) {
              navZoomTargetRef.current = targetZ;
            }
          } else if (navZoomTargetRef.current !== cruiseZ) {
            navZoomTargetRef.current = cruiseZ;
          }
          // Auto-advance when we reach the next turn point.
          // Build #30: the advance is marked auto — setNavIndex
          // fires the "now" phrase + Style B ding when the step
          // being entered is a real maneuver, and stays silent
          // for intermediate steps (items 8/17/18).
          if (idx < steps.length - 1 && d < 0.03) {
            setNavIndex(idx + 1, { auto: true });
            // Build #20: the camera driver eases the zoom back out
            // to cruise level — no separate flyTo to fight it.
            // Build #24 (item 7): cruise is the speed-scaled zoom.
            navZoomTargetRef.current = cruiseZoomRef.current;
            return;
          }
          // Off-route? Automatically re-plan to the same destination.
          // Distance is measured to the route LINE via
          // projectOntoRoute — never to the shape vertices (the
          // pre-#6 vertex-sampling bug must not come back), and fixes
          // with poor GPS accuracy are skipped so a lone jump can't
          // trip it. Build #20 trips SOONER (Larry confirmed #19's
          // reroute worked, just slowly): TWO straight fixes beyond
          // 0.12 mi off the line (was three beyond 0.2), OR the
          // passed-maneuver signal — the distance to the turn
          // bottomed out close (<0.15 mi) and is now rising on
          // consecutive fixes, which means he drove past it (in #19
          // that count just kept growing with no replan). Cooldown
          // between reroutes: 30 s (was 90).
          if (opts.reroute && routeDestRef.current && !reroutingRef.current) {
            const route = getActiveRoute();
            const acc = pos.coords.accuracy ?? 0;
            if (route && route.coords.length > 1 && acc <= 160) {
              const tripReroute = () => {
                lastRerouteRef.current = Date.now();
                offRouteStreakRef.current = 0;
                maneuverTrackRef.current = null;
                reroutingRef.current = true;
                // Build #31: announce the reroute ONCE. If the
                // server turns out to be busy, the retries below
                // run silently — the driver keeps the route on
                // his map and never hears "rerouting" on a loop.
                const retryActive =
                  routeRetryRef.current.timer !== null ||
                  routeRetryRef.current.attempts > 0;
                if (!retryActive) speak('Rerouting');
                const dest = routeDestRef.current;
                if (!dest) {
                  reroutingRef.current = false;
                  return;
                }
                void planRoute(lat, lng, dest.latitude, dest.longitude, true)
                  .then((ok) => {
                    reroutingRef.current = false;
                    if (!ok && routeFailKindRef.current === 'busy') {
                      // Server busy: keep the current route and
                      // retry quietly with backoff.
                      scheduleRouteRetry(
                        lat,
                        lng,
                        dest.latitude,
                        dest.longitude,
                        true,
                      );
                    }
                  })
                  // Build #57 (item 4): a rejected plan must not
                  // wedge the reroute flag (or die unhandled) —
                  // clear it and leave evidence.
                  .catch((e) => {
                    reroutingRef.current = false;
                    void recordDiagnosticError('reroute', e);
                  });
              };
              let shouldTrip = false;
              const { offMi } = projectOntoRoute(route, lat, lng);
              if (offMi > 0.12) {
                offRouteStreakRef.current += 1;
                if (offRouteStreakRef.current >= 2) shouldTrip = true;
              } else {
                offRouteStreakRef.current = 0;
              }
              const mt = maneuverTrackRef.current;
              if (!mt || mt.stepIdx !== idx) {
                maneuverTrackRef.current = {
                  stepIdx: idx,
                  minD: d,
                  lastD: d,
                  rises: 0,
                };
              } else {
                if (d < mt.minD) mt.minD = d;
                if (d > mt.lastD + 0.005) mt.rises += 1;
                else if (d < mt.lastD - 0.005) mt.rises = 0;
                mt.lastD = d;
                if (mt.minD < 0.15 && mt.rises >= 2 && d > mt.minD + 0.08) {
                  shouldTrip = true;
                }
              }
              if (
                shouldTrip &&
                Date.now() - lastRerouteRef.current > 30000
              ) {
                tripReroute();
              }
            }
          }
    } catch (e) {
      void recordDiagnosticError('nav-fix', e);
    }
  }


  async function startNav() {
    if (!navStepsRef.current.length) return;
    // Start route = live navigation on the map: route line is already
    // drawn, the camera follows the truck, and the next turn lives in a
    // slim banner. The steps panel stays closed unless asked for.
    setStepsOpen(false);
    setRailOpen(false);
    setFollow(true);
    // Build #30 (item 21): the state-line welcome starts from a
    // silent baseline — the first fix of the run names the state
    // he is already in, and only a later CHANGE announces.
    navStateRef.current = null;
    setNavIndex(0);
    // Build #42 (item 2): bump the marker epoch so the truck
    // marker mounts FRESH for this drive on both displays. On the
    // Google display the custom-view marker's native snapshot is
    // the fragile link (Austin's Nov 23 Lebanon run: the marker
    // rendered in the #40 standard-type shot but only Google's
    // blue dot showed in the #41 hybrid follow shots) — a clean
    // mount at nav start is the reliable state.
    setMarkerEpoch((e) => e + 1);
    // Build #43: the same fresh-mount discipline for the route
    // line — nav start remounts the Google polylines with the
    // geometry they are about to trim, instead of trusting the
    // plan-time mount to survive the transition into nav (in
    // Austin's #42 session it did not: state healthy, no line).
    setRouteLineEpoch((e) => e + 1);
    // Build #20: seed the truck marker from the last known fix so
    // it is on the map from the first nav frame instead of waiting
    // for the watch's first fix, and start the camera driver at
    // cruise zoom.
    navZoomTargetRef.current = 15;
    camZoomRef.current = 15;
    lastCamRef.current = null;
    const seed = prevFixRef.current ?? myPos;
    if (seed) {
      setMyPos(seed);
      if (!badgePosRef.current) {
        badgePosRef.current = seed;
        badgeTargetRef.current = { pos: seed, at: 0, speedMps: null };
        setDisplayPos(seed);
        startMotionTick();
      }
    }
    // Build #39: command the follow camera NOW, in this same
    // moment — never leave the plan's whole-route fit standing
    // while nav is live, waiting for a later tick or fix to
    // replace it (Austin's #38 road test, Chicago → Lebanon:
    // banner up, first turn 170 ft away, map still framed on
    // all 476 miles — "Where my road?"). The tick start is
    // unconditional (startMotionTick is idempotent) and the
    // driver applies the first follow shot immediately when a
    // badge position exists; with no position yet, the first
    // watch fix drives it via glideBadgeTo as before.
    startMotionTick();
    driveFollowCamera(Date.now());
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      if (navWatchRef.current) navWatchRef.current.remove();
      // Build #57 (item 3): navigation now runs on BACKGROUND
      // location (foreground service) whenever the "Allow all
      // the time" permission is granted, so guidance — the
      // ladder, step advance, weigh notices — keeps flowing
      // while the app is off-screen, shrunk into PiP, or behind
      // another app. (The sound audit's #1 root cause: every
      // trigger lived in this foreground watch, and leaving the
      // screen suspended it.) handleNavFix consumes both
      // sources and dedupes by fix timestamp, so the two never
      // double-process. Without the background permission the
      // foreground watch carries on exactly as before — the
      // Build #34 cadence (timeInterval caps fixes at ~1/sec,
      // the rate the nav math was built on) — and the driver is
      // told once why guidance may stop off-screen.
      const bgOk = await startBackgroundLocation(handleNavFix);
      if (!bgOk) {
        if (navWatchRef.current) navWatchRef.current.remove();
        navWatchRef.current = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            distanceInterval: 10,
            timeInterval: 1000,
          },
          (pos) => handleNavFix(pos),
        );
        if (!bgNoticeShownRef.current) {
          bgNoticeShownRef.current = true;
          showWeighAlert(
            'Background location is off — guidance may stop when the app leaves the screen. Allow "All the time" location to keep it running.',
          );
        }
      }
      // Build #57 (item 3): warm the speech engine NOW, at nav
      // start — expo-speech builds its native TTS instance
      // lazily, and a cold engine is where the latched-silent
      // failure hides. Asking for the voice list forces the
      // init while the driver is still looking at the screen,
      // and the count lands in the voice-health record the
      // Test voice button reads.
      void Speech.getAvailableVoicesAsync()
        .then((voices) => recordVoiceProbe(voices.length))
        .catch(() => {});
      // Build #57 (item 4): persist the trip. From here on the
      // session record (destination, downsampled route line,
      // steps, current step) is the trip's black box — if the
      // process dies, the next launch restores from it instead
      // of asking for the address again.
      {
        const dest = routeDestRef.current;
        const route = getActiveRoute();
        if (dest && route && route.coords.length > 1) {
          const totalMi =
            route.cumulativeMi[route.cumulativeMi.length - 1] ?? 0;
          const session: NavSession = {
            version: 1,
            destName: routeDestNameRef.current ?? '',
            destLat: dest.latitude,
            destLng: dest.longitude,
            coords: downsampleCoords(route.coords),
            steps: navStepsRef.current.map((s) => ({
              instruction: s.instruction,
              miles: s.miles,
              latitude: s.latitude,
              longitude: s.longitude,
              type: s.type,
              streetNames: s.streetNames,
              lanes: s.lanes,
              maneuver: s.maneuver,
            })),
            stepIdx: 0,
            routeMiles: routeInfo?.miles ?? totalMi,
            routeMinutes:
              routeInfo?.minutes ??
              Math.max(1, Math.round((totalMi / 45) * 60)),
            startedAt: Date.now(),
            lastFixAt: Date.now(),
            cleanExit: false,
          };
          navSessionRef.current = session;
          crumbRef.current = { idx: 0, at: Date.now() };
          void saveNavSession(session);
        }
      }
    } catch {}
  }

  async function startTripWatch() {
    if (tripWatchRef.current) return;
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      tripWatchRef.current = await Location.watchPositionAsync(
        // Build #34 (lag): same 1/sec cap as the nav watcher.
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 10,
          timeInterval: 1000,
        },
        (pos) => {
          noteElevation(pos.coords.altitude);
          if (
            addFix(pos.coords.latitude, pos.coords.longitude) &&
            getTripLog().current
          ) {
            setTrip({ ...getTripLog().current! });
          }
          const odoTotal = addOdometerFix(
            pos.coords.latitude,
            pos.coords.longitude,
          );
          if (odoTotal - odoShownRef.current >= 0.1) {
            odoShownRef.current = odoTotal;
            setOdoMi(odoTotal);
          }
          if (navOptionsRef.current.weather) {
            void refreshWeatherNow(
              pos.coords.latitude,
              pos.coords.longitude,
              Date.now(),
            );
          }
        },
      );
    } catch {}
  }

  function stopTripWatch() {
    if (tripWatchRef.current) {
      tripWatchRef.current.remove();
      tripWatchRef.current = null;
    }
  }

  function toggleTrip() {
    if (trip) {
      endTripLog();
      stopTripWatch();
      setTrip(null);
    } else {
      startTripLog();
      setTrip({ ...getTripLog().current! });
      void startTripWatch();
    }
  }

  useEffect(() => {
    loadTripLog().then((log) => {
      if (log.current) {
        setTrip(log.current);
        void startTripWatch();
      }
    });
    AsyncStorage.getItem(SAVED_PLACES_KEY)
      .then((raw) => {
        if (raw) setSavedPlaces(JSON.parse(raw) as SavedPlace[]);
      })
      .catch(() => {});
    loadRecentAddresses().then((list) => {
      recentAddressesRef.current = list;
      setRecentAddresses(list);
    });
    AsyncStorage.getItem(TRUCK_PROFILE_KEY)
      .then((raw) => {
        if (raw) setTruck({ ...DEFAULT_TRUCK, ...(JSON.parse(raw) as TruckProfile) });
      })
      .catch(() => {});
    loadNavOptions().then((opts) => {
      navOptionsRef.current = opts;
      setNavOptions(opts);
    });
    loadThemeSettings().then(setThemeSettings);
    loadOdometer().then((total) => {
      odoShownRef.current = total;
      setOdoMi(total);
    });
    loadHazards().then((list) => {
      hazardsRef.current = list;
      setHazards(list);
    });
    loadRouteSettings().then(setRouteSettings);
    loadPoiLayers().then(setPoiLayers);
    loadCheckIns().then((map) => {
      checkInsRef.current = map;
      setCheckIns(map);
      // If a route was already planned before the store finished
      // loading (tab handoff), resolve its saved check-in now.
      const dest = destContextRef.current;
      if (dest && routeCoordsRef.current.length > 1) {
        resolveCheckInRef.current(dest);
      }
    });
    loadEntranceSuppressions().then((keys) => {
      entranceSuppressionsRef.current = keys;
      setEntranceSuppressions(keys);
    });
  }, []);

  // Keep the ref mirror current for the debounced viewport loader.
  useEffect(() => {
    poiLayersRef.current = poiLayers;
  }, [poiLayers]);

  // Weather radar (RainViewer, free): keep the latest radar frame
  // path fresh while the radar option is on.
  useEffect(() => {
    if (!navOptions.radar) return;
    let live = true;
    const fetchRadar = async () => {
      try {
        const r = await fetch(
          'https://api.rainviewer.com/public/weather-maps.json',
        );
        if (!r.ok) return;
        const data: any = await r.json();
        const past: any[] = Array.isArray(data?.radar?.past)
          ? data.radar.past
          : [];
        const last = past.length ? past[past.length - 1] : null;
        if (live && last && typeof last.path === 'string') {
          setRadarPath(last.path);
        }
      } catch {}
    };
    void fetchRadar();
    const t = setInterval(fetchRadar, 600000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [navOptions.radar]);

  // Build #23 (item 3): the Report button used to live in the tab
  // header (headerRight) — but build #22 hides that header for the
  // whole of navigation, so the button vanished with it (Larry:
  // "the report button has been hidden"). It now renders ON THE MAP
  // under the elevation readout at bottom left (see the JSX below);
  // the header copy is gone so there is exactly one Report button.

  // Build #30 (item 10): is the dark night base in effect right
  // now? 'night' forces it, 'day' forbids it, 'auto' asks the sun
  // at the truck's position. Recomputed on every render (the
  // 60-second clock tick above keeps it honest while parked).
  void clockTick;
  const nightPos = myPos ?? INITIAL_CENTER;
  const nightActive =
    navOptions.nightMode === 'night'
      ? true
      : navOptions.nightMode === 'day'
        ? false
        : isNightAt(new Date(), nightPos.latitude, nightPos.longitude);

  // The live map style: base tiles plus the radar overlay layer
  // when the option is on and a radar frame is loaded.
  const activeMapStyle = useMemo(() => {
    const base =
      mapType === 'standard'
        ? nightActive
          ? NIGHT_STYLE
          : OSM_STYLE
        : SAT_STYLE;
    if (!navOptions.radar || !radarPath) return base;
    return {
      ...base,
      sources: {
        ...base.sources,
        radar: {
          type: 'raster' as const,
          tiles: [
            `https://tilecache.rainviewer.com${radarPath}/256/{z}/{x}/{y}/2/1_1.png`,
          ],
          tileSize: 256,
          attribution: 'Radar © RainViewer',
        },
      },
      layers: [
        ...base.layers,
        {
          id: 'radar',
          type: 'raster' as const,
          source: 'radar',
          paint: { 'raster-opacity': 0.55 },
        },
      ],
    };
  }, [mapType, navOptions.radar, radarPath, nightActive]);


  function persistTruck(profile: TruckProfile) {
    setTruck(profile);
    AsyncStorage.setItem(TRUCK_PROFILE_KEY, JSON.stringify(profile)).catch(() => {});
  }

  function persistRouteSettings(next: RouteSettings) {
    setRouteSettings(next);
    void saveRouteSettings(next);
    // Build #33 (clean map): turning the setting off restores
    // the chrome immediately, even mid-drive.
    if (!next.cleanMap) {
      setCleanHiddenState(false);
      setCleanHidden(false);
    }
  }

  // POI layers are centered on the driver's GPS position when we have it,
  // else the last searched place, else the middle of the country.
  function poiFocus(): Coord {
    if (myPos) return myPos;
    if (searchResult) {
      return { latitude: searchResult.latitude, longitude: searchResult.longitude };
    }
    return INITIAL_CENTER;
  }

  // Resolve a REAL focus point for POI lookups. myPos is only populated
  // while live navigation is running, so a driver who just opens the map
  // and taps POI used to get queries centered on the middle of Kansas
  // (INITIAL_CENTER) — hundreds of miles from where he actually was.
  // Grab a fix the same way routing does (last-known first, then a live
  // fix raced against a timeout) and keep it in myPos so the marker
  // math, distances, and bundled datasets all center on him too.
  async function resolvePoiFocus(): Promise<Coord> {
    if (myPos) return myPos;
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        let position: any = await Location.getLastKnownPositionAsync({});
        if (!position) {
          try {
            position = await Promise.race([
              Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
              }),
              new Promise((_, reject) =>
                setTimeout(() => reject(new Error('gps timeout')), 10000),
              ),
            ]);
          } catch {}
        }
        if (position) {
          const coord: Coord = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          setMyPos(coord);
          return coord;
        }
      }
    } catch {}
    return poiFocus();
  }

  // ---- OSM POI loading: GPS radius, viewport, route corridor --------
  // Three paths, one per-category cache. GPS-radius is the first-open
  // fallback; viewport loading covers wherever the driver pans, anywhere
  // in the country; corridor loading covers the planned route end to
  // end. Every load takes a request token — if a newer load for the
  // category starts while this one is in flight, the older fetch is
  // aborted and its results dropped, so stale data never overwrites
  // fresher data.

  function nextOsmRequest(category: PoiCategory): {
    token: number;
    signal: AbortSignal;
  } {
    const token = (osmRequestRef.current[category] ?? 0) + 1;
    osmRequestRef.current[category] = token;
    osmAbortRef.current[category]?.abort();
    const controller = new AbortController();
    osmAbortRef.current[category] = controller;
    return { token, signal: controller.signal };
  }

  function osmRequestCurrent(category: PoiCategory, token: number): boolean {
    return osmRequestRef.current[category] === token;
  }

  // Merge fresh results into the category cache, de-duplicated by id
  // (viewport, GPS, and corridor loads overlap near the driver). The
  // cache is capped so a coast-to-coast session can't grow it without
  // bound — on overflow, pins farthest from the newest load go first.
  function mergeOsmPois(category: PoiCategory, incoming: Poi[], center: Coord) {
    const byId = new Map<string, Poi>();
    for (const p of osmPoisRef.current[category] ?? []) byId.set(p.id, p);
    for (const p of incoming) byId.set(p.id, p);
    let merged = [...byId.values()];
    if (merged.length > 1500) {
      merged = merged
        .map((p) => ({
          p,
          d: distMi(center.latitude, center.longitude, p.latitude, p.longitude),
        }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 1500)
        .map((x) => x.p);
    }
    osmPoisRef.current = { ...osmPoisRef.current, [category]: merged };
    setOsmPois(osmPoisRef.current);
  }

  function noteLoadedArea(category: PoiCategory, area: PoiBbox) {
    const list = [...(osmLoadedAreasRef.current[category] ?? []), area];
    if (list.length > 24) list.splice(0, list.length - 24);
    osmLoadedAreasRef.current[category] = list;
  }

  function areaCovered(category: PoiCategory, bounds: PoiBbox): boolean {
    return (osmLoadedAreasRef.current[category] ?? []).some(
      (a) =>
        a.west <= bounds.west &&
        a.east >= bounds.east &&
        a.south <= bounds.south &&
        a.north >= bounds.north,
    );
  }

  // A region this wide spans several states — one Overpass bbox query
  // over it would be slow and capped long before it covered the ground.
  // At that zoom the chip asks for a zoom-in instead; city/region zooms
  // load live.
  function boundsTooWide(b: PoiBbox): boolean {
    const latSpan = b.north - b.south;
    let lngSpan = b.east - b.west;
    if (lngSpan < 0) lngSpan += 360;
    return latSpan > 3.2 || lngSpan > 3.2;
  }

  // Shared tail of every load path: freshness check, honest errors,
  // merge. A failure only surfaces as "couldn't load" when the category
  // has nothing cached — if pins from an earlier load are on the map, a
  // failed refresh keeps them quietly instead of crying wolf.
  function applyOsmResult(
    category: PoiCategory,
    token: number,
    result: { pois: Poi[]; error: string | null; aborted?: boolean },
    center: Coord,
    area?: PoiBbox,
  ): boolean {
    if (result.aborted || !osmRequestCurrent(category, token)) return false;
    if (result.error) {
      if ((osmPoisRef.current[category]?.length ?? 0) === 0) {
        setPoiError((prev) => ({ ...prev, [category]: result.error! }));
      }
      return false;
    }
    if (area) noteLoadedArea(category, area);
    mergeOsmPois(category, result.pois, center);
    setPoiError((prev) => {
      if (!prev[category]) return prev;
      const next = { ...prev };
      delete next[category];
      return next;
    });
    return true;
  }

  // Cached OSM results only count if the driver's area is covered and
  // the last load didn't fail — otherwise a pick must (re)fetch.
  function osmNeedsLoad(category: PoiCategory, focus: Coord): boolean {
    if (poiError[category]) return true;
    if (!osmPois[category]) return true;
    return !areaCovered(
      category,
      bboxAround(focus.latitude, focus.longitude, 40000),
    );
  }

  // GPS-radius load — the original path, kept as the fallback when the
  // map hasn't been moved and for explicit refreshes.
  async function loadOsmCategory(
    category: PoiCategory,
    opts?: { focus?: Coord; fly?: boolean },
  ) {
    const { token, signal } = nextOsmRequest(category);
    setPoiLoading(category);
    try {
      const focus = opts?.focus ?? (await resolvePoiFocus());
      const result = await fetchOsmPois(
        category,
        focus.latitude,
        focus.longitude,
        40000,
        signal,
      );
      const ok = applyOsmResult(
        category,
        token,
        result,
        focus,
        bboxAround(focus.latitude, focus.longitude, 40000),
      );
      if (ok) {
        osmCenterRef.current[category] = focus;
        // A fresh pick that found places: if the driver is staring at a
        // zoomed-out map (and not planning a route), bring him to where
        // the pins actually are.
        if (
          opts?.fly &&
          result.pois.length > 0 &&
          navIndexRef.current === null &&
          routeCoordsRef.current.length < 2
        ) {
          flyTo(focus.latitude, focus.longitude, 0.6);
        }
      }
    } finally {
      if (osmRequestCurrent(category, token)) setPoiLoading(null);
    }
  }

  // Viewport load — everything in the category inside the region the
  // map is showing right now.
  async function loadOsmForViewport(category: PoiCategory, bounds: PoiBbox) {
    const { token, signal } = nextOsmRequest(category);
    setPoiLoading(category);
    try {
      const result = await fetchOsmPoisBbox(category, bounds, signal);
      applyOsmResult(
        category,
        token,
        result,
        {
          latitude: (bounds.south + bounds.north) / 2,
          longitude: (bounds.west + bounds.east) / 2,
        },
        bounds,
      );
    } finally {
      if (osmRequestCurrent(category, token)) setPoiLoading(null);
    }
  }

  // Debounced viewport refresh: once the map settles somewhere new,
  // load every switched-on OSM category for the visible region — unless
  // that ground is already covered or the view is too wide to query.
  function scheduleViewportPoiLoad(bounds: PoiBbox) {
    if (regionTimerRef.current) clearTimeout(regionTimerRef.current);
    regionTimerRef.current = setTimeout(() => {
      regionTimerRef.current = null;
      const layers = poiLayersRef.current;
      if (!layers || boundsTooWide(bounds)) return;
      for (const meta of POI_CATEGORIES) {
        if (meta.source !== 'osm' || !layers[meta.key]) continue;
        if (!areaCovered(meta.key, bounds)) {
          void loadOsmForViewport(meta.key, bounds);
        }
      }
    }, 800);
  }

  // Build #40: FACILITY NAME LABELS — the app draws the names of
  // named facilities/businesses at their buildings when the map
  // is zoomed in close. The zoom gate: a longitude span of
  // 0.012° ≈ web-mercator zoom 14.9 — at that zoom a warehouse
  // fills a good part of the screen and a name printed at its
  // center reads as "on the building"; any wider and the labels
  // would just be noise across a whole industrial park. Both map
  // displays feed the same viewBounds state, so one gate and one
  // loader serve both.
  const FACILITY_LABEL_MAX_SPAN = 0.012;

  function labelsAreaCovered(bounds: PoiBbox): boolean {
    return labelsLoadedRef.current.some(
      (b) =>
        bounds.west >= b.west &&
        bounds.east <= b.east &&
        bounds.south >= b.south &&
        bounds.north <= b.north,
    );
  }

  // Debounced viewport load for the labels, mirroring the POI
  // loader's shape: settle 900 ms, skip covered ground, abort
  // superseded requests, merge by replacement inside the fetched
  // box (stale names in re-mapped ground don't linger).
  function scheduleFacilityLabelLoad(bounds: PoiBbox) {
    if (labelsTimerRef.current) clearTimeout(labelsTimerRef.current);
    labelsTimerRef.current = setTimeout(() => {
      labelsTimerRef.current = null;
      if (labelsAreaCovered(bounds)) return;
      labelsAbortRef.current?.abort();
      const controller = new AbortController();
      labelsAbortRef.current = controller;
      const token = ++labelsTokenRef.current;
      void (async () => {
        const result = await fetchFacilityLabels(bounds, controller.signal);
        if (token !== labelsTokenRef.current || result.aborted) return;
        if (result.error) return; // labels are garnish — fail silent
        labelsLoadedRef.current = [
          ...labelsLoadedRef.current.slice(-11),
          bounds,
        ];
        const inside = (l: FacilityLabel) =>
          l.latitude >= bounds.south &&
          l.latitude <= bounds.north &&
          l.longitude >= bounds.west &&
          l.longitude <= bounds.east;
        const merged = [
          ...facilityLabelsRef.current.filter((l) => !inside(l)),
          ...result.labels,
        ].slice(-80);
        facilityLabelsRef.current = merged;
        setFacilityLabels(merged);
      })();
    }, 900);
  }

  // Build #19: continuous region changes flagged as user
  // interaction (pans, pinches, two-finger rotations) count as
  // grabbing the map during navigation — they pause follow and
  // (re)start the ~5 s auto re-center clock. Programmatic camera
  // moves (the follow cam's own flyTos) are not user interactions
  // and never trip this.
  function handleRegionIsChanging(event: any) {
    const ne = event?.nativeEvent ?? event;
    // Build #26: track the bearing CONTINUOUSLY from this event
    // too (same view-state payload as did-change), so the truck
    // marker's counter-rotation and the compass stay glued to the
    // map while it turns — including the follow camera's own
    // course-up jumpTos — instead of only updating when a gesture
    // ends. See regionBearing for the build #19–#25 wrong-key bug
    // this fixes.
    const h = regionBearing(ne);
    if (h !== null) {
      mapHeadingRef.current = h;
      setMapHeading((prev) => (Math.abs(prev - h) >= 1 ? Math.round(h) : prev));
    }
    const ui = ne?.userInteraction ?? ne?.properties?.userInteraction;
    if (ui) {
      noteNavMapGrabbed();
      // Build #35 (note 4): a drag cancels a pending
      // hold-to-pin — the hold only counts while the finger
      // stays planted on the one spot.
      cancelHoldPin();
    }
  }

  function handleRegionDidChange(event: any) {
    const ne = event?.nativeEvent ?? event;
    const b = ne?.bounds;
    if (!Array.isArray(b) || b.length !== 4) return;
    const bounds: PoiBbox = { west: b[0], south: b[1], east: b[2], north: b[3] };
    viewBoundsRef.current = bounds;
    setViewBounds(bounds);
    scheduleViewportPoiLoad(bounds);
    // Build #40: facility name labels load on the same settle,
    // gated to close zoom inside the scheduler's caller here.
    if (bounds.east - bounds.west <= FACILITY_LABEL_MAX_SPAN) {
      scheduleFacilityLabelLoad(bounds);
    }
    // Keep the compass needle honest while the map is rotated.
    // Build #26: read the payload's `bearing` key (regionBearing)
    // — this line read a nonexistent `heading` key through build
    // #25, which froze the map bearing at 0 and broke the truck
    // marker's heading lock (see the build #26 note at
    // truckScreenDeg).
    const h = regionBearing(ne);
    if (h !== null) {
      mapHeadingRef.current = h;
      setMapHeading((prev) => (Math.abs(prev - h) >= 1 ? Math.round(h) : prev));
    }
  }

  // Build #36 (Google Maps display): region adapters for
  // react-native-maps — they feed the same state the MapLibre
  // handlers above feed (viewBounds for POI loading, the map
  // heading for the compass + marker counter-rotation, the
  // nav-grab / hold-cancel gesture effects), translated from
  // Google region events, which carry a center + deltas and
  // no bearing. The bearing comes from getCamera() when a
  // gesture settles, and from the follow driver itself while
  // it is commanding the camera (see driveFollowCamera).
  function handleGoogleRegionChange(_region: any, details?: any) {
    if (details?.isGesture) {
      noteNavMapGrabbed();
      cancelHoldPin();
    }
  }

  async function handleGoogleRegionChangeComplete(
    region: any,
    details?: any,
  ) {
    if (details?.isGesture) {
      noteNavMapGrabbed();
      cancelHoldPin();
    }
    if (
      region &&
      typeof region.latitude === 'number' &&
      typeof region.longitudeDelta === 'number'
    ) {
      const bounds: PoiBbox = {
        west: region.longitude - region.longitudeDelta / 2,
        south: region.latitude - region.latitudeDelta / 2,
        east: region.longitude + region.longitudeDelta / 2,
        north: region.latitude + region.latitudeDelta / 2,
      };
      viewBoundsRef.current = bounds;
      setViewBounds(bounds);
      scheduleViewportPoiLoad(bounds);
      // Build #40: facility name labels, same gate as MapLibre.
      if (bounds.east - bounds.west <= FACILITY_LABEL_MAX_SPAN) {
        scheduleFacilityLabelLoad(bounds);
      }
      // Build #41: follow-lock drift tripwire. While nav is live
      // and follow is locked, the settled region's zoom must be
      // the follow driver's zoom. A settle landing >1.5 zoom
      // levels away (a native camera reset, a stray fit that
      // predates the shim guard, a display remount) clears the
      // driver's memory so the next motion tick forcibly
      // re-applies the street-level follow shot instead of
      // trusting its skip gates. Gestures never reach here with
      // follow locked (a gesture unlocks follow first).
      if (
        navIndexRef.current !== null &&
        navFollowRef.current &&
        region.longitudeDelta > 0
      ) {
        const actualZoom = Math.log2(360 / region.longitudeDelta);
        if (Math.abs(actualZoom - camZoomRef.current) > 1.5) {
          lastCamRef.current = null;
        }
      }
    }
    try {
      const cam = await googleMapRef.current?.getCamera?.();
      const h = cam?.heading;
      if (typeof h === 'number' && isFinite(h)) {
        mapHeadingRef.current = h;
        setMapHeading((prev) =>
          Math.abs(prev - h) >= 1 ? Math.round(h) : prev,
        );
      }
    } catch {}
  }

  function routeSignature(route: {
    miles: number;
    coords: { latitude: number; longitude: number }[];
  }): string {
    const first = route.coords[0];
    const last = route.coords[route.coords.length - 1];
    return `${route.miles.toFixed(1)}|${first.latitude.toFixed(3)},${first.longitude.toFixed(3)}|${last.latitude.toFixed(3)},${last.longitude.toFixed(3)}`;
  }

  // Route-corridor load — sampled every ~25 miles down the planned
  // route, so the far end of a 500+ mile run is covered too. Runs once
  // per route per category; a new route re-runs it.
  async function loadOsmCorridor(category: PoiCategory) {
    const route = getActiveRoute();
    if (!route || route.coords.length < 2) return;
    const key = routeSignature(route);
    if (corridorKeyRef.current[category] === key) return;
    const { token, signal } = nextOsmRequest(category);
    setPoiLoading(category);
    try {
      const samples = sampleAlongRoute(route, 25, 40);
      const result = await fetchOsmPoisAlongRoute(category, samples, 25000, signal);
      const mid = samples[Math.floor(samples.length / 2)] ?? samples[0];
      const ok = applyOsmResult(category, token, result, {
        latitude: mid.latitude,
        longitude: mid.longitude,
      });
      if (ok) corridorKeyRef.current[category] = key;
    } finally {
      if (osmRequestCurrent(category, token)) setPoiLoading(null);
    }
  }

  // Chip retry: reload the category for the region on screen first
  // (that's where he's looking), else around him — plus the corridor
  // when a route is up.
  function retryPoiLoad(category: PoiCategory) {
    void (async () => {
      const bounds = viewBoundsRef.current;
      if (bounds && !boundsTooWide(bounds)) {
        await loadOsmForViewport(category, bounds);
      } else {
        await loadOsmCategory(category, { fly: true });
      }
      if (routeCoordsRef.current.length >= 2) {
        await loadOsmCorridor(category);
      }
    })();
  }

  function togglePoiCategory(category: PoiCategory) {
    if (!poiLayers) return;
    const next = { ...poiLayers, [category]: !poiLayers[category] };
    setPoiLayers(next);
    void savePoiLayers(next);
    const meta = POI_CATEGORIES.find((c) => c.key === category);
    if (next[category] && meta?.source === 'osm') {
      void (async () => {
        const focus = await resolvePoiFocus();
        if (osmNeedsLoad(category, focus)) {
          await loadOsmCategory(category, { focus });
        }
        const bounds = viewBoundsRef.current;
        if (bounds && !boundsTooWide(bounds) && !areaCovered(category, bounds)) {
          await loadOsmForViewport(category, bounds);
        }
        if (routeCoordsRef.current.length >= 2) {
          await loadOsmCorridor(category);
        }
      })();
    }
  }

  // POI picker (build #24, item 8): MULTI-select. Tapping a tile
  // flips ONLY that category in the shared layer prefs — every
  // other category stays exactly as it was, so Larry can stack
  // Rest Areas + Gas Stations + Truck Stops (or all nine) and
  // every enabled set renders on the map together. The picker
  // stays open so he can tap several in a row; the X in its
  // header closes it. Turning a category ON runs the same load
  // paths the old single-pick used (GPS radius, viewport,
  // corridor); turning one OFF just removes its pins.
  function pickPoiCategory(category: PoiCategory) {
    if (!poiLayers) return;
    const turningOn = !poiLayers[category];
    const next = { ...poiLayers, [category]: turningOn };
    setPoiLayers(next);
    void savePoiLayers(next);
    if (!turningOn) return;
    setSelectedPoi(null);
    const meta = poiCategoryMeta(category);
    void (async () => {
      const focus = await resolvePoiFocus();
      if (meta.source === 'osm') {
        if (osmNeedsLoad(category, focus)) {
          await loadOsmCategory(category, { focus, fly: true });
        } else if (
          navIndexRef.current === null &&
          routeCoordsRef.current.length < 2 &&
          (osmPois[category]?.length ?? 0) > 0
        ) {
          // Already loaded around here — just show him where they are.
          flyTo(focus.latitude, focus.longitude, 0.6);
        }
        // Whatever region is on screen and whatever route is planned
        // get their coverage too — the pick works across the USA.
        const bounds = viewBoundsRef.current;
        if (bounds && !boundsTooWide(bounds) && !areaCovered(category, bounds)) {
          await loadOsmForViewport(category, bounds);
        }
        if (routeCoordsRef.current.length >= 2) {
          await loadOsmCorridor(category);
        }
      } else if (navIndexRef.current === null) {
        // Bundled pick: center on the driver so the nearest pins show.
        flyTo(focus.latitude, focus.longitude, 0.6);
      }
    })();
  }

  // Picker footer action (build #24): every category off at once.
  function clearAllPoiCategories() {
    if (poiLayers) {
      const next = { ...poiLayers };
      for (const meta of POI_CATEGORIES) next[meta.key] = false;
      setPoiLayers(next);
      void savePoiLayers(next);
    }
    setSelectedPoi(null);
  }

  function refreshOsmLayers() {
    if (!poiLayers) return;
    for (const meta of POI_CATEGORIES) {
      if (meta.source === 'osm' && poiLayers[meta.key]) {
        // Refresh every coverage path: around him, the region on
        // screen, and the route corridor.
        void (async () => {
          await loadOsmCategory(meta.key);
          const bounds = viewBoundsRef.current;
          if (bounds && !boundsTooWide(bounds)) {
            await loadOsmForViewport(meta.key, bounds);
          }
          if (routeCoordsRef.current.length >= 2) {
            corridorKeyRef.current[meta.key] = undefined;
            await loadOsmCorridor(meta.key);
          }
        })();
      }
    }
  }

  // Distance from a point to the planned route, sampled every few shape
  // points — close enough to decide "along my route" (within ~3 miles).
  // Uses the routeCoords state (not the ref) so it is safe during render.
  function poiVisible(lat: number, lng: number): boolean {
    if (!poiAlongRoute || routeCoords.length < 2) return true;
    let best = Infinity;
    for (let i = 0; i < routeCoords.length; i += 4) {
      const d = distMi(lat, lng, routeCoords[i].latitude, routeCoords[i].longitude);
      if (d < best) best = d;
    }
    return best <= 3;
  }

  // ---- Multiple stops (build #18) --------------------------------
  // One writer for the stops list: state (panel + markers) and the
  // ref planRoute reads always move together.
  function syncVias(list: ViaPoint[]) {
    routeViasRef.current = list;
    setVias(list);
  }

  // Replan the on-screen route after a stop edit, keeping the same
  // destination. While navigating, the replan starts from the last
  // GPS fix like an ordinary reroute; while planning, it reuses the
  // last plan's origin. With no route on screen there's nothing to
  // replan — the stops ride along on the next plan instead.
  function replanForStops() {
    const last = lastPlanRef.current;
    if (!last || routeCoordsRef.current.length < 2) return;
    const navigating = navIndexRef.current !== null;
    const fix = prevFixRef.current ?? myPos;
    const fromLat = navigating && fix ? fix.latitude : last.fromLat;
    const fromLng = navigating && fix ? fix.longitude : last.fromLng;
    void planRoute(fromLat, fromLng, last.destLat, last.destLng, navigating);
  }

  // Add a stop at the end of the list. Returns false (with the cap
  // message up) when the list already holds MAX_STOPS.
  function addStop(v: ViaPoint): boolean {
    const current = routeViasRef.current;
    if (current.length >= MAX_STOPS) {
      setStopsMsg(
        `That's the ${MAX_STOPS}-stop max — remove one to add another.`,
      );
      return false;
    }
    setStopsMsg(null);
    syncVias([...current, v]);
    replanForStops();
    return true;
  }

  function removeStop(i: number) {
    const current = routeViasRef.current;
    if (i < 0 || i >= current.length) return;
    setStopsMsg(null);
    syncVias(current.filter((_, j) => j !== i));
    replanForStops();
  }

  function moveStop(i: number, dir: -1 | 1) {
    const current = routeViasRef.current;
    const j = i + dir;
    if (i < 0 || i >= current.length || j < 0 || j >= current.length) return;
    const next = [...current];
    const [item] = next.splice(i, 1);
    next.splice(j, 0, item);
    syncVias(next);
    replanForStops();
  }

  function clearRoute() {
    stopNav();
    // Build #31: a cleared route also cancels any quiet routing
    // retry still pending for it.
    cancelRouteRetry();
    // Drop any in-flight low-bridge check and its results with the
    // route — a stale check must never act on the next route.
    lowBridgeCheckRef.current++;
    lowBridgeAbortRef.current?.abort();
    setLowBridgesBoth([]);
    setLowBridgeNote(null);
    lowBridgeCandidatesRef.current = [];
    routeSigRef.current = null;
    setRouteCoords([]);
    routeCoordsRef.current = [];
    routeDestRef.current = null;
    // Build #39: the flag's label dies with the route.
    setDestLabelInfo(null);
    setRouteInfo(null);
    setNavSteps([]);
    navStepsRef.current = [];
    setRouteOptions([]);
    setSelectedRouteIdx(0);
    // Clearing the route clears all stops with it (build #18).
    syncVias([]);
    setViaDest(null);
    setViaQuery('');
    setRouteLegs([]);
    setStopsMsg(null);
    setChipHidden(false);
    announcedStopRef.current = new Set();
    passedStopsRef.current = 0;
    // Build #36: route cleared — once-per-trip fallback
    // notices reset with it.
    fallbackNoticeShownRef.current.clear();
    lastPlanRef.current = null;
  }

  // Build #33: remember a destination he actually routed to in
  // the previous-addresses list (newest first, deduped, capped).
  // The name comes from the caller; when a card routed without
  // one, fall back to the on-screen destination's name if it's
  // the same spot, else a plain pin label.
  function recordRecent(destLat: number, destLng: number, destName?: string) {
    let label = (destName ?? '').trim();
    if (
      !label &&
      searchResult &&
      Math.abs(searchResult.latitude - destLat) < 0.001 &&
      Math.abs(searchResult.longitude - destLng) < 0.001
    ) {
      label = searchResult.name;
    }
    if (!label) label = 'Pinned location';
    const next = pushRecentAddress(recentAddressesRef.current, {
      name: label,
      latitude: destLat,
      longitude: destLng,
    });
    recentAddressesRef.current = next;
    setRecentAddresses(next);
    void saveRecentAddresses(next);
  }

  function deleteRecent(id: string) {
    const next = removeRecentAddress(recentAddressesRef.current, id);
    recentAddressesRef.current = next;
    setRecentAddresses(next);
    void saveRecentAddresses(next);
  }

  // Build #33 (Austin, Nov 21): delete-ALL — one tap clears the
  // whole previous-addresses list, alongside the per-entry
  // trash buttons.
  function clearRecents() {
    recentAddressesRef.current = [];
    setRecentAddresses([]);
    void saveRecentAddresses([]);
  }

  // Tapping a previous address lands it exactly like a fresh
  // search pick — destination card, pin, no new geocode (the
  // stored coordinates ride along).
  function applyRecent(place: RecentAddress) {
    setQuery(place.name);
    setRecentsDismissed(true);
    Keyboard.dismiss();
    applySearchPlace({
      id: place.id,
      name: place.name,
      latitude: place.latitude,
      longitude: place.longitude,
    });
  }

  // Build #40: derive the destination's label info from the
  // destination string itself, for the callers that carry no
  // geocoder label (POI cards, saved places, route-home, stop
  // targets). An address-shaped string ("825 Maddox-Simpson
  // Parkway, Lebanon") yields its street number — the number is
  // IN the string Austin picked, not a guess. Anything else is
  // a place name he picked ("Newcold", a truck stop's name,
  // "Home") and rides as the name. This closes the #39 hole
  // Austin photographed on Nov 23, 2026: routes started from an
  // autocomplete suggestion carried no label info at all (the
  // suggestion builders never populated it), so the flag flew
  // bare through his whole Lebanon run.
  function deriveDestLabel(destName?: string | null): {
    name?: string;
    streetNumber?: string;
  } {
    const s = (destName ?? '').trim();
    if (!s) return {};
    const m = s.match(/^(\d+[A-Za-z]?)\s+\S/);
    if (m) return { streetNumber: m[1] };
    return { name: s.split(',')[0].trim() || undefined };
  }

  async function truckRouteTo(
    destLat: number,
    destLng: number,
    destName?: string,
    startImmediately = false,
    // Build #39: the destination's label info for the winner's
    // flag (verified facility name / street number from the
    // search card). Callers without label info clear it — the
    // flag never carries a stale label to a new destination.
    // Build #40: an explicit label with actual content still
    // wins; an empty/absent one falls back to deriveDestLabel
    // so NO route flies a bare flag when its destination string
    // carries a number or a name.
    destLabel?: { name?: string; streetNumber?: string } | null,
  ) {
    routeDestNameRef.current = destName ?? null;
    const explicit =
      destLabel && (destLabel.name?.trim() || destLabel.streetNumber?.trim())
        ? destLabel
        : null;
    const derived = deriveDestLabel(destName);
    setDestLabelInfo({
      name: explicit?.name ?? derived.name,
      streetNumber: explicit?.streetNumber ?? derived.streetNumber,
      destName: destName ?? undefined,
    });
    if (routing) return;
    // Build #31: a fresh plan supersedes any quiet-retry chain
    // still pending for an older one.
    cancelRouteRetry();
    setRouting(true);
    setLocationError(null);
    Keyboard.dismiss();
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationError('Truck routing needs your location for the start point.');
        return;
      }
      // Android GPS fixes can hang indefinitely — race a 12s timeout, then
      // fall back to the last known position instead of spinning forever.
      let position: any = null;
      try {
        position = await Promise.race([
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          }),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('gps timeout')), 12000),
          ),
        ]);
      } catch {}
      if (!position) {
        position = await Location.getLastKnownPositionAsync({});
      }
      if (!position) {
        setLocationError(
          'Could not get your location. Make sure Location is ON, then try again.',
        );
        return;
      }
      const pos = position;
      const ok = await planRoute(
        pos.coords.latitude,
        pos.coords.longitude,
        destLat,
        destLng,
        false,
      );
      if (!ok) {
        // Build #31: say WHICH failure it was. A genuine no-route
        // gets the plain no-route message; a busy server gets the
        // busy message AND a quiet automatic retry chain — the
        // route appears on its own when the server answers (the
        // Terrell road test: the route loaded fine on retry).
        if (routeFailKindRef.current === 'noroute') {
          setLocationError('No truck route found for that destination.');
        } else {
          setLocationError(
            'Routing server is busy — retrying automatically…',
          );
          scheduleRouteRetry(
            pos.coords.latitude,
            pos.coords.longitude,
            destLat,
            destLng,
            false,
          );
        }
      } else {
        // Build #33: a route that actually planned earns the
        // destination a spot in previous addresses.
        recordRecent(destLat, destLng, destName);
        if (startImmediately) {
          // "Start route" on the address card: the best route is already
          // applied by planRoute — skip the summary chip and go straight
          // into live map navigation.
          void startNav();
        }
      }
    } catch {
      // Build #31: an unexpected failure while planning reads as
      // the busy case (the old combined message blamed "no route"
      // for what was almost always the server).
      setLocationError('Routing server is busy — try again in a moment.');
    } finally {
      setRouting(false);
    }
  }

  // Low-bridge corridor check for a freshly applied route (build
  // #17). Runs asynchronously — planning never waits on Overpass.
  // When it lands, if this route is still the applied one:
  //  - no low bridges: clear any stale points/note;
  //  - low bridges + avoidance allowed + attempts left: replan via
  //    planRoute with the bridge points as Valhalla avoid locations
  //    (cumulative per destination, max 2 avoid-replans per route
  //    request) and announce the detour;
  //  - otherwise (avoidance off, attempts exhausted, or the replan
  //    failed): keep the route, arm the 5 mi / 1 mi warnings, and
  //    show the persistent note once.
  // A failed lookup (error) leaves the route simply unchecked —
  // never a fake all-clear, never a spurious replan.
  function scheduleLowBridgeCheck(
    opt: RouteOption,
    cfg: {
      allowAvoid: boolean;
      attempt: number;
      from?: Coord;
      dest?: Coord;
    },
  ) {
    const route = buildActiveRoute(opt.coords, {
      miles: opt.miles,
      minutes: opt.minutes,
    });
    if (!route) return;
    const seq = ++lowBridgeCheckRef.current;
    lowBridgeAbortRef.current?.abort();
    const controller = new AbortController();
    lowBridgeAbortRef.current = controller;
    const heightM = truckHeightM(truck.heightFt, truck.heightIn);
    const sig = routeSignature({ miles: opt.miles, coords: opt.coords });
    void (async () => {
      const res = await checkRouteLowBridges(route, heightM, controller.signal);
      if (res.aborted || seq !== lowBridgeCheckRef.current) return;
      if (routeSigRef.current !== sig) return;
      if (res.error) return;
      lowBridgeCandidatesRef.current = res.candidates;
      if (res.bridges.length === 0) {
        setLowBridgesBoth([]);
        setLowBridgeNote(null);
        return;
      }
      if (cfg.allowAvoid && cfg.attempt < 2 && cfg.from && cfg.dest) {
        const destKey = `${cfg.dest.latitude.toFixed(4)},${cfg.dest.longitude.toFixed(4)}`;
        const prev =
          lowBridgeAvoidsRef.current.destKey === destKey
            ? lowBridgeAvoidsRef.current.points
            : [];
        const merged = [...prev];
        for (const b of res.bridges) {
          if (
            !merged.some(
              (p) => distMi(p.latitude, p.longitude, b.latitude, b.longitude) < 0.05,
            )
          ) {
            merged.push({ latitude: b.latitude, longitude: b.longitude });
          }
        }
        lowBridgeAvoidsRef.current = { destKey, points: merged };
        const ok = await planRoute(
          cfg.from.latitude,
          cfg.from.longitude,
          cfg.dest.latitude,
          cfg.dest.longitude,
          navIndexRef.current !== null,
          { avoidLocations: merged, lowBridgeAttempt: cfg.attempt + 1 },
        );
        if (ok) {
          speak('Rerouted around a low bridge.', { stopFirst: false });
          showWeighAlert('↩️ Rerouted around a low bridge');
          return;
        }
        // Replan failed — fall through and warn on the checked
        // route, if it is still the applied one.
        if (seq !== lowBridgeCheckRef.current || routeSigRef.current !== sig) {
          return;
        }
      }
      setLowBridgesBoth(res.bridges);
      setLowBridgeNote(lowBridgeNoteText(res.bridges));
    })();
  }

  // Build #31 (routing resilience): cancel any pending quiet
  // retry chain (new plan, route cleared, or a plan succeeded).
  function cancelRouteRetry() {
    if (routeRetryRef.current.timer) {
      clearTimeout(routeRetryRef.current.timer);
      routeRetryRef.current.timer = null;
    }
    routeRetryRef.current.attempts = 0;
  }

  // Build #31: after a BUSY failure, retry the same plan quietly
  // in the background with backoff. The route already on the map
  // is never touched by a failed attempt (planRoute only applies
  // on success), nothing is spoken, and a reroute retry starts
  // from the freshest GPS fix rather than the stale trip point.
  function scheduleRouteRetry(
    fromLat: number,
    fromLng: number,
    destLat: number,
    destLng: number,
    isReroute: boolean,
  ) {
    if (routeRetryRef.current.timer) return;
    const attempt = routeRetryRef.current.attempts;
    if (attempt >= ROUTE_RETRY_DELAYS_MS.length) return;
    routeRetryRef.current.timer = setTimeout(() => {
      routeRetryRef.current.timer = null;
      routeRetryRef.current.attempts += 1;
      const fix = isReroute ? prevFixRef.current : null;
      void planRoute(
        fix ? fix.latitude : fromLat,
        fix ? fix.longitude : fromLng,
        destLat,
        destLng,
        isReroute,
      ).then((ok) => {
        if (ok) {
          routeRetryRef.current.attempts = 0;
          // Clear the busy notice if it is still the one showing.
          setLocationError((cur) =>
            cur && cur.startsWith('Routing server is busy') ? null : cur,
          );
        } else if (routeFailKindRef.current === 'busy') {
          scheduleRouteRetry(fromLat, fromLng, destLat, destLng, isReroute);
        } else {
          routeRetryRef.current.attempts = 0;
        }
      });
    }, ROUTE_RETRY_DELAYS_MS[attempt]);
  }

  // Commit a finished plan (either engine): apply the primary
  // option, remember the endpoints, run the low-bridge check and
  // frame a fresh plan. Extracted from planRoute so the HERE
  // engine lands its result in exactly the same state.
  function finishPlan(
    options: RouteOption[],
    fromLat: number,
    fromLng: number,
    destLat: number,
    destLng: number,
    isReroute: boolean,
    lowBridgeAttempt: number,
  ) {
    setRouteOptions(options);
    setSelectedRouteIdx(0);
    applyRouteOption(options[0]);
    routeDestRef.current = { latitude: destLat, longitude: destLng };
    // Remember the plan's endpoints so a stop edit can replan to
    // the same destination without a fresh GPS fix (build #18).
    lastPlanRef.current = { fromLat, fromLng, destLat, destLng };
    // The check-in flag's working destination (see destContext):
    // every successful plan — fresh route, alternate pick, or
    // reroute — refreshes it.
    const plannedDest = {
      latitude: destLat,
      longitude: destLng,
      name: routeDestNameRef.current,
    };
    destContextRef.current = plannedDest;
    setDestContext(plannedDest);
    // Low-bridge check on the produced route (build #17): fresh
    // plans, reroutes, and avoid-replans all run it against the
    // route just applied; it may itself trigger an avoid-replan
    // (bounded by lowBridgeAttempt, max 2 per route request).
    scheduleLowBridgeCheck(options[0], {
      allowAvoid: true,
      attempt: lowBridgeAttempt,
      from: { latitude: fromLat, longitude: fromLng },
      dest: { latitude: destLat, longitude: destLng },
    });
    if (isReroute) {
      // Build #30: a replan replaces the steps array, which
      // resets the turn ladder by itself (it is keyed to the
      // array) — nothing else to clear here.
      setNavIndex(0);
    } else {
      // A fresh plan starts the stop pass-through count over —
      // reroutes keep it, since passed stops are already gone
      // from the list by then (build #18).
      announcedStopRef.current = new Set();
      passedStopsRef.current = 0;
      setSelected(null);
      setSearchResult(null);
      setSavedOpen(false);
      // Frame every route option, not just the primary — an
      // alternate the driver can't see is one he can't tap.
      // Build #39: this whole-route fit is the PRE-START
      // preview only. While navigation is live the follow
      // camera owns the view — a fresh plan landing mid-nav
      // (redoing directions) must never yank the map out to
      // the whole route under the driver.
      const coords = options.flatMap((o) => o.coords);
      if (coords.length > 1 && navIndexRef.current === null) {
        const lngs = coords.map((c) => c.longitude);
        const lats = coords.map((c) => c.latitude);
        camFitBounds(
          [
            Math.min(...lngs),
            Math.min(...lats),
            Math.max(...lngs),
            Math.max(...lats),
          ],
          { padding: { top: 140, right: 60, bottom: 180, left: 60 }, duration: 800 },
        );
      }
    }
  }

  // Google LVR engine (Build #35 — the MAIN engine, Austin's
  // Nov 22, 2026 decision): one attempt per planRoute call.
  // Returns true when Google produced the route (already
  // committed via finishPlan). Returns false — with the reason
  // already on screen — when the caller should fall back to
  // Valhalla for this request. Until Google provisions his
  // project for LVR and a Routes-API key exists, EVERY call
  // lands in one of the false paths below by design: no key in
  // this build, or Google answering 403 (not provisioned).
  // That is the expected state, not a defect — Valhalla routes
  // and the banner says why.
  async function tryGooglePlan(
    fromLat: number,
    fromLng: number,
    destLat: number,
    destLng: number,
    isReroute: boolean,
    opts?: { avoidLocations?: Coord[]; lowBridgeAttempt?: number },
  ): Promise<boolean> {
    const rawKey = Constants.expoConfig?.extra?.googleRoutesKey;
    const apiKey = typeof rawKey === 'string' ? rawKey.trim() : '';
    if (!apiKey) {
      showFallbackNoticeOnce(
        'google-nokey',
        'Google routing is the main engine, but this build has no Google Routes key yet — routing with Valhalla instead.',
      );
      return false;
    }
    // Truck profile in Google's units, ROUNDED DOWN (floor):
    // Google warns that rounding up misclassifies the truck —
    // width 8'6" is 2590.8 mm and must go as 2590, not 2591.
    // Defaults land exactly on Google's own example figures:
    // 13'6" → 4114 mm, 8'6" → 2590 mm, 72' → 21945 mm,
    // 80,000 lb → 36287 kg. The app profile carries no axle
    // field; a standard tractor-trailer runs 5 axles.
    const heightMm = Math.floor(
      truckHeightM(truck.heightFt, truck.heightIn) * 1000,
    );
    const widthMm = Math.floor(
      ((parseInt(truck.widthFt || '8', 10) || 8) * 12 +
        (parseInt(truck.widthIn || '6', 10) || 0)) *
        25.4,
    );
    const lengthMm = Math.floor(
      ((parseInt(truck.lengthFt || '72', 10) || 72) * 12 +
        (parseInt(truck.lengthIn || '0', 10) || 0)) *
        25.4,
    );
    const weightKg = Math.floor(
      (parseInt(truck.weightLbs || '80000', 10) || 80000) * 0.45359237,
    );
    const result = await fetchGoogleRoute({
      apiKey,
      fromLat,
      fromLng,
      vias: routeViasRef.current.map((v) => ({
        latitude: v.latitude,
        longitude: v.longitude,
      })),
      destLat,
      destLng,
      heightMm,
      widthMm,
      lengthMm,
      weightKg,
      axleCount: 5,
      hazmat: truck.hazmat,
      avoidTolls: Boolean(routeSettings?.avoidTolls),
      avoidHighways: Boolean(routeSettings?.avoidHighways),
      avoidFerries: Boolean(routeSettings?.avoidFerries),
      timeoutMs: 25000,
    });
    if (!result.ok) {
      showFallbackNoticeOnce(
        'google-fail',
        `Google routing failed (${result.error}) — routing with Valhalla instead.`,
      );
      return false;
    }
    // Build #54 (Austin, Dec 8, 2026): Google now returns
    // every alternative it found for a plain A→B plan
    // (computeAlternativeRoutes — see constants/
    // googleRouting.ts), each one planned with the SAME
    // truck profile above. finishPlan defaults to the first
    // (fastest) and the rest land in the route card as
    // tappable options; when Google finds only one
    // truck-safe route the card says so instead of padding
    // the list.
    finishPlan(
      result.routes,
      fromLat,
      fromLng,
      destLat,
      destLng,
      isReroute,
      opts?.lowBridgeAttempt ?? 0,
    );
    if (result.routes[0]?.restrictionsPartiallyIgnored) {
      // Google's own safety flag: no fully truck-legal route
      // exists for this trip, and this best-effort route may
      // cross a restricted road. The driver sees it
      // prominently, on top of the standing "Always obey
      // posted signs" notice in the route card.
      setLocationError(
        '⚠ Google could not find a fully truck-legal route for this trip — this route may cross a restricted road. Always obey posted signs.',
      );
    }
    return true;
  }

  // HERE trial engine (Austin, Nov 21, 2026): one attempt per
  // planRoute call. Returns true when HERE produced the route
  // (already committed via finishPlan). Returns false — with the
  // reason already on screen — when the caller should fall back
  // to Valhalla for this request. Never retries HERE in a loop:
  // the bounded Valhalla quiet-retry chain is the only retry,
  // and it re-enters here at most once per attempt.
  async function tryHerePlan(
    fromLat: number,
    fromLng: number,
    destLat: number,
    destLng: number,
    isReroute: boolean,
    opts?: { avoidLocations?: Coord[]; lowBridgeAttempt?: number },
  ): Promise<boolean> {
    const rawKey = Constants.expoConfig?.extra?.hereApiKey;
    const apiKey = typeof rawKey === 'string' ? rawKey.trim() : '';
    if (!apiKey) {
      showFallbackNoticeOnce(
        'here-nokey',
        'HERE routing is picked, but this build has no HERE key — routing with Valhalla instead.',
      );
      return false;
    }
    // Same truck-profile math as the Valhalla costing below,
    // converted to HERE's units: dimensions in whole centimeters,
    // gross weight in whole kilograms.
    const heightCm = Math.round(
      truckHeightM(truck.heightFt, truck.heightIn) * 100,
    );
    const lengthCm = Math.round(
      ((parseInt(truck.lengthFt || '72', 10) || 72) * 12 +
        (parseInt(truck.lengthIn || '0', 10) || 0)) *
        2.54,
    );
    const widthCm = Math.round(
      ((parseInt(truck.widthFt || '8', 10) || 8) * 12 +
        (parseInt(truck.widthIn || '6', 10) || 0)) *
        2.54,
    );
    const grossWeightKg = Math.round(
      (parseInt(truck.weightLbs || '80000', 10) || 80000) * 0.45359237,
    );
    const result = await fetchHereRoute({
      apiKey,
      fromLat,
      fromLng,
      vias: routeViasRef.current.map((v) => ({
        latitude: v.latitude,
        longitude: v.longitude,
      })),
      destLat,
      destLng,
      heightCm,
      widthCm,
      lengthCm,
      grossWeightKg,
      hazmat: truck.hazmat,
      avoidTolls: Boolean(routeSettings?.avoidTolls),
      avoidHighways: Boolean(routeSettings?.avoidHighways),
      avoidFerries: Boolean(routeSettings?.avoidFerries),
      shortest: routeSettings?.routeType === 'shortest',
      avoidPoints: opts?.avoidLocations ?? [],
      timeoutMs: 25000,
    });
    if (!result.ok) {
      showFallbackNoticeOnce(
        'here-fail',
        `HERE routing failed (${result.error}) — routing with Valhalla instead.`,
      );
      return false;
    }
    finishPlan(
      [result.route],
      fromLat,
      fromLng,
      destLat,
      destLng,
      isReroute,
      opts?.lowBridgeAttempt ?? 0,
    );
    return true;
  }

  async function planRoute(
    fromLat: number,
    fromLng: number,
    destLat: number,
    destLng: number,
    isReroute: boolean,
    opts?: { avoidLocations?: Coord[]; lowBridgeAttempt?: number },
  ): Promise<boolean> {
    // Build #36: a fresh (non-reroute) plan starts a new trip
    // — the once-per-trip fallback notices may show again.
    if (!isReroute) fallbackNoticeShownRef.current.clear();
    // Build #31: classify this call's failure for the caller —
    // starts as 'busy' (network/timeout/HTTP overload); the two
    // spots where the server ANSWERED with no route flip it to
    // 'noroute' before throwing.
    let failKind: 'busy' | 'noroute' = 'busy';
    try {
      // Google LVR (Build #35): the MAIN engine. When picked,
      // try it first; any failure falls through to Valhalla
      // below with the reason already on screen (tryGooglePlan
      // sets it) — including the not-provisioned-yet period.
      if (routeSettings?.routingEngine === 'google') {
        const googleDone = await tryGooglePlan(
          fromLat,
          fromLng,
          destLat,
          destLng,
          isReroute,
          opts,
        );
        if (googleDone) {
          routeFailKindRef.current = null;
          cancelRouteRetry();
          return true;
        }
      }
      // HERE trial engine: when the driver picked HERE, try it
      // first; any failure falls through to Valhalla below with
      // the reason already on screen (tryHerePlan sets it).
      if (routeSettings?.routingEngine === 'here') {
        const hereDone = await tryHerePlan(
          fromLat,
          fromLng,
          destLat,
          destLng,
          isReroute,
          opts,
        );
        if (hereDone) {
          // Build #31: success clears the failure classification
          // and any quiet-retry chain still pending for an older
          // plan.
          routeFailKindRef.current = null;
          cancelRouteRetry();
          return true;
        }
      }
      // AUDIT (build #17): this request already used Valhalla truck
      // costing with the truck profile's height before this build —
      // costing 'truck' plus height/width/length/weight below. The
      // height now comes from the shared truckHeightM helper (same
      // math, same 13'6" default) so the corridor check and the
      // costing can never disagree about the truck's height.
      const heightM = truckHeightM(truck.heightFt, truck.heightIn);
      const lengthM =
        ((parseInt(truck.lengthFt || '72', 10) || 72) * 12 +
          (parseInt(truck.lengthIn || '0', 10) || 0)) *
        0.0254;
      const widthM =
        ((parseInt(truck.widthFt || '8', 10) || 8) * 12 +
          (parseInt(truck.widthIn || '6', 10) || 0)) *
        0.0254;
      const weightTons = (parseInt(truck.weightLbs || '80000', 10) || 80000) * 0.000453592;
      // Stops ride as Valhalla 'break' locations (build #18): a
      // break splits the trip into one leg per segment, which is
      // what gives each stop its own leg summary (per-stop ETAs)
      // and an arrival maneuver in the steps. ('via' pass-through
      // points return a single merged leg — verified against the
      // live server 2026-11-08; the break route was identical in
      // miles/minutes on the test corridor.)
      const locations: { lat: number; lon: number; type?: string }[] = [
        { lat: fromLat, lon: fromLng },
        ...routeViasRef.current.map((v) => ({
          lat: v.latitude,
          lon: v.longitude,
          type: 'break' as const,
        })),
        { lat: destLat, lon: destLng },
      ];
      const body: Record<string, unknown> = {
        locations,
        costing: 'truck',
        costing_options: {
          truck: {
            height: Math.round(heightM * 100) / 100,
            width: Math.round(widthM * 100) / 100,
            length: Math.round(lengthM * 100) / 100,
            weight: Math.round(weightTons * 100) / 100,
            hazmat: truck.hazmat,
            // Route preferences (Route panel). Valhalla scales these
            // 0..1: 0 = avoid as much as the router can.
            use_tolls: routeSettings?.avoidTolls ? 0 : 1,
            // Build #24 (item 6, layer 1): do NOT force
            // use_highways: 1. Live-verified on the I-70 IL ->
            // Lebanon IN corridor, that single forced flag DOUBLED
            // the interstate off-and-back-on hops (8 -> 14) — the
            // router's own default balances highways correctly, so
            // the key is only sent when Larry picks avoid-highways.
            // Build #35 (note 1 — "I need mostly interstates, not
            // highway to the interstates", Nov 22, 2026): REVERSED.
            // His Nov 22 route took a US-highway diagonal NE of
            // Little Rock instead of the interstate — the opposite
            // failure: too LITTLE highway preference. The flag is
            // back at max for the normal case, and the two layers
            // #24 built to police the old failure stay in force:
            // maneuver_penalty 300 (layer 2, below) makes every
            // hop earn its place, and the post-route dip guard
            // re-plans any route that dips off a parallel
            // interstate. All three layers run together now; the
            // road test is the verdict.
            use_highways: routeSettings?.avoidHighways ? 0 : 1,
            use_ferry: routeSettings?.avoidFerries ? 0 : 1,
            // Build #24 (item 6, layer 2): every maneuver has to
            // EARN its place — an exit/re-entry must save real time
            // to survive a 300 s penalty. Live-verified: penalty
            // 300 takes the test corridor from 14 exit maneuvers
            // (5 real off-and-back-on dips) to ZERO dips at
            // 225.8 mi / 235 min, and leaves the Columbia ->
            // Hughesville corridor unchanged (51.2 mi / 57 min,
            // dips 2 -> 0). 120 still dipped once; 600 regressed
            // Hughesville, so 300 is the value.
            maneuver_penalty: 300,
            shortest: routeSettings?.routeType === 'shortest',
          },
        },
        units: 'miles',
        directions_options: { units: 'miles' },
        // Build #24 (item 1): lane guidance — maneuvers carry a
        // per-lane directions/valid/active bitmask array where
        // OpenStreetMap has turn:lanes mapped.
        turn_lanes: true,
      };
      // Low-bridge auto-avoid (build #17): when the corridor check
      // found a sub-height bridge on the previous route, its points
      // ride along as Valhalla avoid locations so the new route
      // steers around them.
      if (opts?.avoidLocations?.length) {
        body.avoid_locations = opts.avoidLocations.map((p) => ({
          lat: p.latitude,
          lon: p.longitude,
        }));
      }
      // Alternate routes (Larry, build #16 — Google-style options)
      // only make sense for a simple A->B plan with no via points.
      // Fresh plans and reroutes both ask: a reroute that returns
      // alternates just refreshes the options list, and one that
      // returns none leaves the single route, exactly as before.
      // Verified 2026-11-08: this Valhalla instance answers with
      // up to 2 alternates on the Columbia -> Hughesville corridor.
      if (locations.length === 2) {
        body.alternates = 2;
      }
      const controller = new AbortController();
      const fetchTimer = setTimeout(() => controller.abort(), 25000);
      let resp: Response;
      try {
        resp = await fetch(VALHALLA_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(fetchTimer);
      }
      if (!resp.ok) {
        // Build #31: Valhalla answers a genuine no-path request
        // with HTTP 400 (error_code 442, "No path could be
        // found") — that is a real "no route", not a busy server.
        // Anything else (429, 5xx) leaves failKind at 'busy'.
        if (resp.status === 400) {
          try {
            const txt = await resp.text();
            if (/no path|442/i.test(txt)) failKind = 'noroute';
          } catch {}
        }
        throw new Error(`routing ${resp.status}`);
      }
      const data = await resp.json();
      const parseTrip = (t: any): RouteOption | null => {
        if (!t?.legs?.length) return null;
        let coords: Coord[] = [];
        const steps: NavStep[] = [];
        const legs: { miles: number; minutes: number }[] = [];
        for (const leg of t.legs) {
          legs.push({
            miles: (leg.summary?.length as number) ?? 0,
            minutes: Math.round(((leg.summary?.time as number) ?? 0) / 60),
          });
          const legCoords = decodePolyline6(leg.shape as string);
          for (const m of (leg.maneuvers as any[]) ?? []) {
            const idx = Math.min(
              (m.begin_shape_index as number) ?? 0,
              legCoords.length - 1,
            );
            const c = legCoords[idx] ?? legCoords[0];
            if (c && m.instruction) {
              steps.push({
                instruction: m.instruction as string,
                miles: (m.length as number) ?? 0,
                latitude: c.latitude,
                longitude: c.longitude,
                type: typeof m.type === 'number' ? m.type : undefined,
                streetNames: (m.street_names ?? m.begin_street_names) as
                  | string[]
                  | undefined,
                lanes: Array.isArray(m.lanes)
                  ? (m.lanes as NavLane[])
                  : undefined,
              });
            }
          }
          coords = coords.concat(coords.length ? legCoords.slice(1) : legCoords);
        }
        if (!coords.length || !steps.length) return null;
        return {
          coords,
          steps,
          miles: t.summary.length as number,
          minutes: Math.round((t.summary.time as number) / 60),
          legs,
          hasToll: Boolean(t.summary?.has_toll),
        };
      };
      const options: RouteOption[] = [];
      const primary = parseTrip(data?.trip);
      if (!primary) {
        // The server answered but returned no usable trip — a
        // genuine no-route, not a busy server.
        failKind = 'noroute';
        throw new Error('no route');
      }
      options.push(primary);
      const alternates: any[] = Array.isArray(data?.alternates)
        ? data.alternates
        : [];
      for (const alt of alternates) {
        const parsed = parseTrip(alt?.trip);
        if (parsed) options.push(parsed);
      }
      // Build #24 (item 6, layer 3): the dip guard. If the router's
      // primary still hops off an interstate and back on while one
      // of the alternates runs clean, the clean route becomes the
      // primary — even if the router scored it a couple of minutes
      // slower. Only a zero-dip alternate can displace the primary,
      // and the driver's own later tap on an alternate
      // (selectRouteOption) is never overridden.
      if (options.length > 1 && countRouteDips(options[0].steps) > 0) {
        let bestIdx = -1;
        for (let i = 1; i < options.length; i++) {
          if (countRouteDips(options[i].steps) === 0) {
            if (
              bestIdx === -1 ||
              options[i].minutes < options[bestIdx].minutes
            ) {
              bestIdx = i;
            }
          }
        }
        if (bestIdx > 0) {
          const [clean] = options.splice(bestIdx, 1);
          options.unshift(clean);
        }
      }
      finishPlan(
        options,
        fromLat,
        fromLng,
        destLat,
        destLng,
        isReroute,
        opts?.lowBridgeAttempt ?? 0,
      );
      // Build #31: success clears the failure classification and
      // any quiet-retry chain still pending for an older plan.
      routeFailKindRef.current = null;
      cancelRouteRetry();
      return true;
    } catch {
      routeFailKindRef.current = failKind;
      return false;
    }
  }

  function applyRouteOption(opt: RouteOption) {
    setNavSteps(opt.steps);
    navStepsRef.current = opt.steps;
    setRouteLegs(opt.legs);
    setRouteCoords(opt.coords);
    routeCoordsRef.current = opt.coords;
    routeSigRef.current = routeSignature({
      miles: opt.miles,
      coords: opt.coords,
    });
    navAlongRef.current = 0;
    navTrimIdxRef.current = 0;
    setRemainingCoords(null);
    remainingCoordsRef.current = null;
    trimGuardRef.current = null;
    // Build #33 ROOT-CAUSE FIX (Austin, Nov 21 ~6:00 PM CT —
    // the same stop announced 2×, then 4×, on one drive): this
    // function used to CLEAR all the announcement memory
    // (announcedPoi/Spot/Hazard/LowBridge). But applyRouteOption
    // runs on EVERY reroute and replan, not just trip start — so
    // each reroute forgot every stop already announced, and any
    // stop still inside its 5-mi band got announced again on the
    // next GPS fixes. Reroute frequency varies, so the repeat
    // count varied. Announcement memory is now SESSION-scoped:
    // it lives from route start until navigation ends (the
    // end/reset path clears it), surviving reroutes — a stop
    // heard once is never repeated this trip. (Weigh-station
    // announcements were already session-scoped, which is why
    // they never doubled.)
    // A newly applied route starts with no low-bridge points; the
    // corridor check for it (scheduled by the caller) fills them in.
    setLowBridgesBoth([]);
    setLowBridgeNote(null);
    setRouteInfo({ miles: opt.miles, minutes: opt.minutes });
    // Build #22 (item 2): a fresh route always shows its card.
    setChipHidden(false);
  }

  function selectRouteOption(i: number) {
    const opt = routeOptions[i];
    if (!opt || i === selectedRouteIdx) return;
    setSelectedRouteIdx(i);
    stopNav();
    applyRouteOption(opt);
    // Low bridges on the picked alternate (build #17): an instant
    // pass from the primary plan's corridor candidates — cheap,
    // same fetch — then a fresh warnings-only corridor check for
    // full coverage of this line. The driver's explicit pick is
    // never auto-replanned away from.
    const cand = lowBridgeCandidatesRef.current;
    if (cand.length) {
      const list = lowBridgesForCoords(
        opt.coords,
        { miles: opt.miles, minutes: opt.minutes },
        cand,
        truckHeightM(truck.heightFt, truck.heightIn),
      );
      if (list.length) {
        setLowBridgesBoth(list);
        setLowBridgeNote(lowBridgeNoteText(list));
      }
    }
    scheduleLowBridgeCheck(opt, { allowAvoid: false, attempt: 2 });
    if (opt.coords.length > 1) {
      const lngs = opt.coords.map((c) => c.longitude);
      const lats = opt.coords.map((c) => c.latitude);
      camFitBounds(
        [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)],
        { padding: { top: 140, right: 60, bottom: 180, left: 60 }, duration: 800 },
      );
    }
  }

  function persistSaved(places: SavedPlace[]) {
    setSavedPlaces(places);
    AsyncStorage.setItem(SAVED_PLACES_KEY, JSON.stringify(places)).catch(() => {});
  }

  function flyTo(latitude: number, longitude: number, delta = 0.08) {
    camFlyTo({
      center: [longitude, latitude],
      zoom: deltaToZoom(delta),
      duration: 800,
    });
  }

  async function locateMe() {
    // Build #41: during live navigation the target button is the
    // RECENTER control — it must re-lock follow AND snap to the
    // street-level follow framing, not fly out to the wide
    // delta-3 span below (Austin's Nov 23 16:44 tap re-centered
    // him but left the multi-state zoom standing). The follow
    // driver owns the framing; clear its memory so the snap
    // lands on the next tick (~100 ms) at the follow zoom.
    if (navIndexRef.current !== null) {
      setFollow(true);
      lastCamRef.current = null;
      driveFollowCamera(Date.now());
      return;
    }
    setLocating(true);
    setLocationError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationError('Location permission denied.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      noteElevation(pos.coords.altitude);
      flyTo(pos.coords.latitude, pos.coords.longitude, 3);
      setTimeout(() => {
        if (navOptionsRef.current.weather) {
          void refreshWeatherNow(
            pos.coords.latitude,
            pos.coords.longitude,
            Date.now(),
          );
        }
      }, 0);
    } catch {
      setLocationError('Could not get your location.');
    } finally {
      setLocating(false);
    }
  }

  // Mirror the planned route into a shared snapshot so other tabs (the
  // Fuel tab's "fuel along my route" list) can read it. Watching the state
  // covers planning, picking another route option, reroutes, and clearing.
  useEffect(() => {
    if (routeCoords.length >= 2 && routeInfo) {
      setActiveRoute(routeCoords, routeInfo);
    } else if (routeCoords.length === 0) {
      clearActiveRoute();
    }
  }, [routeCoords, routeInfo]);

  // When a route is planned, prefetch every switched-on OSM category
  // along its corridor, so pins exist down the whole line — not just
  // around the start. loadOsmCorridor no-ops when that route's corridor
  // is already loaded for the category.
  useEffect(() => {
    if (routeCoords.length < 2 || !poiLayers) return;
    for (const meta of POI_CATEGORIES) {
      if (meta.source === 'osm' && poiLayers[meta.key]) {
        void loadOsmCorridor(meta.key);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeCoords, routeInfo]);

  // Keep the check-in resolver pointed at the latest state (the
  // searchByTextRef pattern above). The second flag is the driver's
  // own saved check-in for the destination, or nothing — no
  // automatic detection (removed Nov 8 at Larry's call).
  useEffect(() => {
    resolveCheckInRef.current = (dest) => {
      const key = checkInKey(dest.latitude, dest.longitude, dest.name);
      const saved = findCheckIn(
        checkInsRef.current,
        dest.latitude,
        dest.longitude,
        dest.name,
      );
      setCheckInFlag(
        saved
          ? { key, latitude: saved.latitude, longitude: saved.longitude }
          : null,
      );
    };
  });

  // Resolve the check-in flag whenever a route to the working
  // destination is (re)planned. Clearing the route leaves the flag
  // state alone — the render gate decides visibility.
  // Build #40 (item 3a verification): the saved flag DOES render
  // during active navigation — destContext is set at plan time
  // and survives nav start, and checkInFlagUi's gate passes on
  // routeDest alone. One soft spot hardened here: the resolver
  // previously re-ran only on plan changes, so a check-in store
  // that finished loading (or changed) after the plan could
  // leave the flag unplanted until the next replan. checkIns is
  // a dep now — any store change re-resolves against the live
  // destination, nav included.
  const destContextKey = destContext
    ? checkInKey(destContext.latitude, destContext.longitude, destContext.name)
    : null;
  const hasActiveRoute = routeCoords.length > 1;
  useEffect(() => {
    if (!hasActiveRoute) return;
    const dest = destContextRef.current;
    if (dest) resolveCheckInRef.current(dest);
  }, [destContextKey, hasActiveRoute, checkIns]);

  // Build #40 (item 3c): the truck-entrance SUGGESTION resolver.
  // Austin reopened auto-detection on Nov 23, 2026 ("Try again
  // for truck entrance") after Build #14's version was removed
  // for firing at his rural home. Every gate below exists
  // because of that failure:
  //  - A working destination must exist.
  //  - A saved check-in ALWAYS wins — his point exists, no
  //    suggestion is ever computed or shown.
  //  - A destination he dismissed ("Not here") never suggests
  //    again (persisted suppressions).
  //  - A verified FACILITY context must exist for the
  //    destination: the geocoder-verified facility name
  //    (destLabelInfo / the search result's facility name). A
  //    plain address — a house, a rural drop — carries no
  //    facility name, so the lookup never even RUNS there.
  // The fetch itself applies the strong-signal rules
  // (constants/poi.ts): gate on a service way, or a
  // delivery/service/HGV entrance; one unambiguous cluster or
  // silence. Results cache per destination for the session; a
  // failed lookup is silence, never a guess.
  // Build #50: the context gate widens by one rung — a routed
  // destination with a verified STREET NUMBER now also runs
  // the lookup. Austin's Nov 25, 2026 ask: show the truck
  // entrance ON THE MAP at destinations, pickups and
  // deliveries — but his real deliveries are numbered street
  // addresses (1201 N Missouri Ave, Sedalia; 1842 Georgia
  // Highway 42, McDonough), which carry a street number and
  // usually no facility name, so under the #40 gate the
  // suggestion could never appear for them at all. The #14
  // protections are NOT loosened: the candidate classes stay
  // the strong ones only (a gate on a service way, or a
  // delivery/service/HGV-tagged entrance — generic entrances
  // and junctions, the classes that fired at his house, still
  // never qualify), one unambiguous cluster or silence, the
  // point must sit > 40 m from the destination flag, a saved
  // check-in still wins outright, "Not here" still suppresses
  // permanently, and the marker still renders as a QUESTION.
  const entranceFacilityName =
    destLabelInfo?.name ?? searchResult?.facilityName ?? null;
  const entranceContextOk =
    entranceFacilityName !== null ||
    (destLabelInfo?.streetNumber?.trim() ?? '') !== '';
  useEffect(() => {
    const dest = destContext;
    const key = destContextKey;
    if (
      !dest ||
      !key ||
      savedCheckInForDest ||
      entranceSuppressionsRef.current.includes(key) ||
      !entranceContextOk
    ) {
      setEntranceSuggestion(null);
      return;
    }
    const cached = entranceCacheRef.current.get(key);
    if (cached !== undefined) {
      setEntranceSuggestion(cached ? { ...cached, key } : null);
      return;
    }
    const token = ++entranceTokenRef.current;
    entranceAbortRef.current?.abort();
    const ctrl = new AbortController();
    entranceAbortRef.current = ctrl;
    void fetchEntranceSuggestion(dest.latitude, dest.longitude, ctrl.signal).then(
      (res) => {
        if (ctrl.signal.aborted || token !== entranceTokenRef.current) return;
        if (res.error) return;
        entranceCacheRef.current.set(key, res.suggestion);
        setEntranceSuggestion(res.suggestion ? { ...res.suggestion, key } : null);
      },
    );
    // savedCheckInForDest is derived from destContext + checkIns;
    // destContextKey + checkIns cover its changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destContext, destContextKey, checkIns, entranceFacilityName, entranceContextOk, entranceSuppressions]);

  // Build #21: "Route home" — run the saved home through the normal
  // truck-routing + startNav flow (voice guidance per his usual
  // nav options). No home saved yet: stay on the Map and say so
  // plainly, with how to set it. A 5 s busy guard swallows the
  // duplicate triggers the deep link can produce (router route +
  // Linking event + focus effect can all fire for one tap).
  async function routeHome() {
    if (routeHomeBusyRef.current) return;
    routeHomeBusyRef.current = true;
    setTimeout(() => {
      routeHomeBusyRef.current = false;
    }, 5000);
    const home = homePlaceRef.current ?? (await loadHome());
    homePlaceRef.current = home;
    setHomePlace(home);
    if (!home) {
      setLocationError(
        'No home set yet. Search your home address on the Map, then tap "Set as home" on its card — it stays on your phone.',
      );
      speak('No home set yet. Set your home on the map first.', {
        stopFirst: false,
      });
      return;
    }
    setLocationError(null);
    setSearchResult(null);
    setSelected(null);
    setSelectedPoi(null);
    clearRoute();
    await truckRouteTo(home.latitude, home.longitude, home.name ?? 'Home', true);
  }

  // Shortcut deep link arriving while the app is already running
  // (the app/route-home.tsx route + focus effect cover cold start;
  // this covers a tap that lands while the Map is already focused).
  useEffect(() => {
    const handleUrl = (url: string | null) => {
      if (url && /route-home/.test(url)) {
        requestRouteHome();
        if (takeRouteHomeRequest()) void routeHome();
      }
    };
    Linking.getInitialURL().then(handleUrl).catch(() => {});
    const sub = Linking.addEventListener('url', (e) => handleUrl(e.url));
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-read settings whenever the Map tab is focused, so changes made in
  // the More tab apply without restarting navigation. Also consume the
  // Truck Stops tab handoff here (declared late so clearRoute/flyTo above
  // are in scope). Dropping the pin shows the usual Save / Truck route card.
  useFocusEffect(
    useCallback(() => {
      loadNavOptions().then((opts) => {
        navOptionsRef.current = opts;
        setNavOptions(opts);
      });
      // Build #58: theme picks made in More apply on focus,
      // same as navOptions above.
      loadThemeSettings().then(setThemeSettings);
      // Build #56: POI switches now also live in More -> Navigation;
      // reload the shared saved prefs on focus so edits made there
      // apply here without restarting the app.
      loadPoiLayers().then(setPoiLayers);
      // Keep the trip pill in sync with whatever the More tab shows.
      loadTripLog().then((log) => setTrip(log.current));
      // Build #21: keep the saved home fresh (the More tab can
      // clear it) and consume a pending "Route home" shortcut tap.
      loadHome().then((h) => {
        homePlaceRef.current = h;
        setHomePlace(h);
      });
      if (takeRouteHomeRequest()) void routeHome();
      const pending = takePendingNav();
      if (pending) {
        if (pending.latitude != null && pending.longitude != null) {
          const place: SavedPlace = {
            id: `stop-${pending.latitude},${pending.longitude}`,
            name: pending.name,
            latitude: pending.latitude,
            longitude: pending.longitude,
          };
          setSearchResult(place);
          setSelected(null);
          setSavedOpen(false);
          setTruckOpen(false);
          clearRoute();
          flyTo(place.latitude, place.longitude);
        } else if (pending.query) {
          setQuery(pending.query);
        }
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  // Geocoding (build #22 widened the chain — Larry, Nov 11: "904
  // Edwards Dr, Lebanon, IN" is a real address, Google finds it,
  // and the app said "Address not found"). Verified live that day:
  // Nominatim AND the Census geocoder return empty for it in every
  // spelling — the street's house numbers are missing from BOTH
  // free databases, and even the street itself is absent from their
  // road data — while Esri's World geocoder (the same source the
  // app's satellite imagery comes from) resolves it exactly
  // (PointAddress, score 100) with no key or account.
  // The chain now runs, in order:
  //   1. Nominatim with STRUCTURED, range-aware ranking — the old
  //      limit=1 free-text query let interpolation guess pins rank
  //      as "the answer" (it ranked a same-name Walmart's street
  //      over the searched address in Sedalia) and buried exacts.
  //   2. Census onelineaddress (TIGER address ranges; rural cover).
  //   3. Esri World findAddressCandidates, exact tiers only
  //      (rooftop / point / street-address matches with a strong
  //      score) — this is the tier that finds Edwards Dr.
  //   4. Photon (Komoot's OSM search), strict: only a result on the
  //      named street in the named city/state counts.
  //   5. Street-level fallback: if every exact tier missed, drop
  //      the house number and pin the STREET in that city/state
  //      (Esri street tiers, then Photon, then Nominatim) — a
  //      trucker would rather land on the right street than hit a
  //      dead-end "not found" (Larry's requirement).
  //   6. City-center last resort, with the same street rule.
  // Every tier validates its answer against the parsed address
  // (city/state/ZIP) before it counts — a same-name street two
  // states away is a MISS, never a pin. If all tiers miss, the
  // search throws 'not found' exactly as before.
  //
  // Build #29 (Nov 16, 2026): BOTH of Austin's failed addresses
  // (200 N Banquet Dr, Marshall, MO and 904 Edwards Dr, Lebanon,
  // IN) turned out to be sitting in Esri's data all along —
  // PointAddress, score 100, verified live against the endpoint —
  // yet build #28 still said "not found." Two validation bugs:
  //   (a) Esri spells the state out in Match_addr ("Marshall,
  //       Missouri") while matchLevel's state gate only accepted
  //       the 2-letter code as a standalone token, so EVERY Esri
  //       exact hit was rejected as a state mismatch. The gate now
  //       accepts the full state name too (STATE_NAME_BY_CODE),
  //       and the Esri tier passes its real City/Region fields
  //       instead of the county (Subregion) it used for "city".
  //   (b) A comma-less query ("904 edwards dr lebanon in" — how a
  //       driver actually types) never yielded a parsed city, so
  //       the street/city fallback tiers were skipped entirely.
  //       parseUsAddress now peels the city off the tail of a
  //       comma-less address (everything after the street suffix).
  // Plus the Austin-approved Google tier: when a key is configured
  // (extra.googleGeocodeKey, from the GOOGLE_GEOCODING_API_KEY
  // build-time env var — see app.config.js), Google's Geocoding
  // API runs as one more exact tier after Esri, with the same
  // validation (address components must agree; ROOFTOP /
  // RANGE_INTERPOLATED only; partial matches rejected). No key →
  // the tier is inert and the chain behaves exactly as before.
  const GEOCODE_UA = { 'User-Agent': 'HammerLaneCo/1.0 (Android trucker app)' };

  // Full state name by 2-letter code — geocoder results spell
  // states out ("Missouri") as often as they abbreviate them.
  const STATE_NAME_BY_CODE: Record<string, string> = {
    AL: 'ALABAMA', AK: 'ALASKA', AZ: 'ARIZONA', AR: 'ARKANSAS',
    CA: 'CALIFORNIA', CO: 'COLORADO', CT: 'CONNECTICUT',
    DE: 'DELAWARE', DC: 'DISTRICT OF COLUMBIA', FL: 'FLORIDA',
    GA: 'GEORGIA', HI: 'HAWAII', ID: 'IDAHO', IL: 'ILLINOIS',
    IN: 'INDIANA', IA: 'IOWA', KS: 'KANSAS', KY: 'KENTUCKY',
    LA: 'LOUISIANA', ME: 'MAINE', MD: 'MARYLAND', MA: 'MASSACHUSETTS',
    MI: 'MICHIGAN', MN: 'MINNESOTA', MS: 'MISSISSIPPI',
    MO: 'MISSOURI', MT: 'MONTANA', NE: 'NEBRASKA', NV: 'NEVADA',
    NH: 'NEW HAMPSHIRE', NJ: 'NEW JERSEY', NM: 'NEW MEXICO',
    NY: 'NEW YORK', NC: 'NORTH CAROLINA', ND: 'NORTH DAKOTA',
    OH: 'OHIO', OK: 'OKLAHOMA', OR: 'OREGON', PA: 'PENNSYLVANIA',
    RI: 'RHODE ISLAND', SC: 'SOUTH CAROLINA', SD: 'SOUTH DAKOTA',
    TN: 'TENNESSEE', TX: 'TEXAS', UT: 'UTAH', VT: 'VERMONT',
    VA: 'VIRGINIA', WA: 'WASHINGTON', WV: 'WEST VIRGINIA',
    WI: 'WISCONSIN', WY: 'WYOMING',
  };

  // The Google Geocoding key baked in at build time (empty unless
  // GOOGLE_GEOCODING_API_KEY was set for the build — see
  // app.config.js). Read once; the tier checks it per call.
  const GOOGLE_GEOCODE_KEY = ((): string => {
    const k = Constants.expoConfig?.extra?.googleGeocodeKey;
    return typeof k === 'string' ? k.trim() : '';
  })();

  async function fetchJsonTimeout(
    url: string,
    ms: number,
    headers?: Record<string, string>,
  ): Promise<any | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
      const r = await fetch(url, { headers, signal: controller.signal });
      if (!r.ok) return null;
      return await r.json();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  type ParsedAddress = {
    house: string | null;
    streetCore: string | null; // "EDWARDS" for "904 Edwards Dr"
    streetQuery: string | null; // "Edwards Dr"
    // Build #37 (item 6): the street directional, normalized to a
    // letter form ("S" for "3000 S Ashland Ave"). Before #37 the
    // parser stripped directionals entirely — see matchLevel for
    // what that broke.
    streetDir: string | null;
    city: string | null;
    state: string | null; // 2-letter code
    zip: string | null;
    // Build #55 (Austin, Dec 8, 2026): for a numberless query
    // with NO street suffix ("Lake city fl"), the whole query
    // minus state/ZIP is a bare place/city name. It rides here
    // as a GUESS only — the locality tier must still prove a
    // geocoder's locality record carries this exact name
    // before anything pins (see geocodeViaNominatimLocality).
    // Deliberately NOT folded into `city`: for place+city
    // queries ("Newcold Lebanon Indiana") the guess is the
    // whole string ("NEWCOLD LEBANON"), which is no city at
    // all, and the Esri place tier's name math depends on
    // `city` staying null there.
    cityGuess: string | null;
  };

  // Light US address parser for the geocode tiers: pulls the house
  // number + street name, city, state and ZIP out of free text like
  // "904 Edwards Dr, Lebanon, IN 46052" (comma-less and state-name
  // spellings too). Anything it can't identify stays null and the
  // tiers simply validate less strictly.
  function parseUsAddress(raw: string): ParsedAddress {
    const text = raw.replace(/\s+/g, ' ').trim();
    const out: ParsedAddress = {
      house: null,
      streetCore: null,
      streetQuery: null,
      streetDir: null,
      city: null,
      state: null,
      zip: null,
      cityGuess: null,
    };
    // Build #52: the ZIP is chosen AFTER the house number is
    // known (below) — a 5-digit house number ("19744 McCurdy
    // Rd") matched this regex first and poisoned every ZIP
    // gate downstream. Candidates are collected here and the
    // pick lands once `house` is parsed.
    const zipCandidates = [...text.matchAll(/\b(\d{5})(?:-\d{4})?\b/g)];
    const STATE_CODES: Record<string, string> = {
      ALABAMA: 'AL', ALASKA: 'AK', ARIZONA: 'AZ', ARKANSAS: 'AR',
      CALIFORNIA: 'CA', COLORADO: 'CO', CONNECTICUT: 'CT',
      DELAWARE: 'DE', FLORIDA: 'FL', GEORGIA: 'GA', HAWAII: 'HI',
      IDAHO: 'ID', ILLINOIS: 'IL', INDIANA: 'IN', IOWA: 'IA',
      KANSAS: 'KS', KENTUCKY: 'KY', LOUISIANA: 'LA', MAINE: 'ME',
      MARYLAND: 'MD', MASSACHUSETTS: 'MA', MICHIGAN: 'MI',
      MINNESOTA: 'MN', MISSISSIPPI: 'MS', MISSOURI: 'MO',
      MONTANA: 'MT', NEBRASKA: 'NE', NEVADA: 'NV',
      'NEW HAMPSHIRE': 'NH', 'NEW JERSEY': 'NJ', 'NEW MEXICO': 'NM',
      'NEW YORK': 'NY', 'NORTH CAROLINA': 'NC', 'NORTH DAKOTA': 'ND',
      OHIO: 'OH', OKLAHOMA: 'OK', OREGON: 'OR', PENNSYLVANIA: 'PA',
      'RHODE ISLAND': 'RI', 'SOUTH CAROLINA': 'SC',
      'SOUTH DAKOTA': 'SD', TENNESSEE: 'TN', TEXAS: 'TX', UTAH: 'UT',
      VERMONT: 'VT', VIRGINIA: 'VA', WASHINGTON: 'WA',
      'WEST VIRGINIA': 'WV', WISCONSIN: 'WI', WYOMING: 'WY',
      'DISTRICT OF COLUMBIA': 'DC',
    };
    const upper = text.toUpperCase();
    // Build #54 (suite find, Dec 10, 2026): the state is the
    // LAST state token in the string, never the first match.
    // The old first-match scan read "601 W Buchanan St,
    // California, MO" as CA — the CITY is named California —
    // and every state gate downstream then worked against the
    // wrong state (the same hijack hits "Kansas City, MO",
    // "Washington, MO", "Nevada, MO", any state-named city or
    // street). In a US address the state rides at the tail,
    // after the city, so among every state-name and
    // state-code match the one that STARTS LATEST is the
    // state; earlier matches are the city/street wearing a
    // state name.
    let statePos = -1;
    for (const [name, code] of Object.entries(STATE_CODES)) {
      const re = new RegExp(`\\b${name}\\b`, 'g');
      let m: RegExpExecArray | null;
      while ((m = re.exec(upper)) !== null) {
        if (m.index > statePos) {
          statePos = m.index;
          out.state = code;
        }
      }
    }
    const codeRe =
      /\b(AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b/g;
    let cm: RegExpExecArray | null;
    while ((cm = codeRe.exec(upper)) !== null) {
      if (cm.index > statePos) {
        statePos = cm.index;
        out.state = cm[1];
      }
    }
    const parts = text
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    // Build #52: a facility-prefixed query ("Performance Food
    // Group, 401 Maddox Simpson Pkwy, Lebanon, TN 37090" — the
    // Kroger-style pickup shape) puts the NAME in parts[0] and
    // the street in parts[1]. The parser used to read parts[1]
    // as the CITY, so the city gate rejected every correct hit
    // and the address chain never ran with a house number at
    // all. When parts[0] carries no house number and parts[1]
    // starts with one, the street lives in parts[1] and the
    // city shifts one part later.
    const streetIdx =
      parts.length >= 3 && !/^\d/.test(parts[0]) && /^\d+\s/.test(parts[1])
        ? 1
        : 0;
    const first = parts[streetIdx] ?? text;
    const houseM = first.match(/^(\d+)\s+(.+)$/);
    let streetPart = houseM ? houseM[2] : first;
    if (houseM) out.house = houseM[1];
    // Build #54: the comma-less facility prefix — "Performance
    // Food Group 401 Maddox Simpson Pkwy Lebanon TN" typed
    // with NO commas defeats both the leading-number match
    // above (the string starts with the facility NAME) and
    // the comma streetIdx shift, so the parse carried no
    // house number at all and the address tiers never ran.
    // Pattern: <name words> <number> <street words> <suffix>.
    // When the primary parse found no house number and the
    // query is a single comma-less part, find the street
    // suffix, walk back over the street's alphabetic name
    // words, and take a digit token in front of them as the
    // house number when at least one name word precedes it.
    // The tiers still validate the result exactly as strictly
    // — this only gives them the parse the comma form gets.
    if (!out.house && parts.length === 1) {
      const SUFFIX_WORDS = new Set([
        'DR', 'DRIVE', 'ST', 'STREET', 'AVE', 'AVENUE', 'RD',
        'ROAD', 'BLVD', 'BOULEVARD', 'LN', 'LANE', 'CT',
        'COURT', 'HWY', 'HIGHWAY', 'PKWY', 'PARKWAY', 'CIR',
        'CIRCLE', 'TRL', 'TRAIL', 'WAY', 'PL', 'PLACE',
      ]);
      const words = streetPart.split(/\s+/).filter(Boolean);
      const up = words.map((w) =>
        w.toUpperCase().replace(/[^A-Z0-9]/g, ''),
      );
      const sIdx = up.findIndex((w) => SUFFIX_WORDS.has(w));
      if (sIdx >= 2) {
        let j = sIdx - 1;
        while (j >= 0 && /^[A-Z]+$/.test(up[j])) j--;
        if (j >= 1 && /^\d+$/.test(up[j])) {
          out.house = up[j];
          streetPart = words.slice(j + 1).join(' ');
        }
      }
    }
    // Build #52: ZIP pick — scan candidates from the end and
    // take the first that is not the house number itself; the
    // ZIP rides at the tail of a US address, the house number
    // at its head.
    // Build #53: when the ONLY 5-digit token in the query IS
    // the house number ("19744 mccurdy rd Hughesville mo" —
    // no ZIP typed), the #52 pick still landed on it (it
    // initialized to the first candidate and the scan only
    // ever REPLACED it), so the parser walked away believing
    // ZIP = 19744. That bogus ZIP then poisoned every tier
    // that sends it (Nominatim's postalcode param, HERE's
    // query suffix, the street-fallback text) and printed on
    // the destination card ("Hughesville, MO 19744"). No
    // qualifying candidate now means NO ZIP — the tiers
    // validate fine without one.
    for (let i = zipCandidates.length - 1; i >= 0; i--) {
      if (zipCandidates[i][1] !== out.house) {
        out.zip = zipCandidates[i][1];
        break;
      }
    }
    const SUFFIX: Record<string, string> = {
      DR: 'DR', DRIVE: 'DR', ST: 'ST', STREET: 'ST', AVE: 'AVE',
      AVENUE: 'AVE', RD: 'RD', ROAD: 'RD', BLVD: 'BLVD',
      BOULEVARD: 'BLVD', LN: 'LN', LANE: 'LN', CT: 'CT',
      COURT: 'CT', HWY: 'HWY', HIGHWAY: 'HWY', PKWY: 'PKWY',
      PARKWAY: 'PKWY', CIR: 'CIR', CIRCLE: 'CIR', TRL: 'TRL',
      TRAIL: 'TRL', WAY: 'WAY', PL: 'PL', PLACE: 'PL',
    };
    const tokens = streetPart
      .toUpperCase()
      .replace(/[^A-Z0-9 ]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    const dirs = new Set(['N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW',
      'NORTH', 'SOUTH', 'EAST', 'WEST']);
    if (parts.length >= streetIdx + 2) {
      const cityPart = parts[streetIdx + 1]
        .replace(/\b\d{5}(?:-\d{4})?\b/g, ' ')
        .replace(
          /\b(AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b/gi,
          ' ',
        )
        .replace(/\s+/g, ' ')
        .trim();
      if (cityPart) out.city = cityPart;
    }
    // Build #53 (Austin field failure, Dec 10, 2026): the
    // comma-less tail peel (Build #29, below in git history)
    // recovered the CITY from tokens after the street suffix —
    // but it left those same city/state tokens INSIDE the
    // token list the street name is built from. "19744
    // mccurdy rd Hughesville mo" parsed to streetCore
    // "MCCURDY HUGHESVILLE MO" / streetQuery "MCCURDY
    // HUGHESVILLE MO RD", and every tier's street validation
    // then rejected the CORRECT hits (their street is just
    // "McCurdy Rd"), so the chain fell through to the city
    // centroid — the exact #51 failure, one layer down. The
    // peel is now a SPLIT: when no comma part yields a city,
    // the tail after the street suffix is divided — leading
    // pure-digit tokens stay with the street (route numbers,
    // "US Highway 441"), the rest is the city — and the
    // street core/query are built from the street's tokens
    // only. Trailing state (code or spelled-out name, with
    // the #29 keep-it-when-it-IS-the-city guard) and the ZIP
    // token are stripped from the tail first. Conservative
    // on purpose: no suffix token, or an empty city after
    // the split → no split at all (the exact tiers don't
    // need the city, and the old full-token street stands).
    let streetTokens = tokens;
    if (!out.city) {
      const suffixIdx = tokens.findIndex((t) => t in SUFFIX);
      if (suffixIdx >= 0) {
        const seg = tokens
          .slice(suffixIdx + 1)
          .filter((t) => !dirs.has(t));
        if (seg.length && out.zip && seg[seg.length - 1] === out.zip) {
          seg.pop();
        }
        while (seg.length && seg[seg.length - 1] === out.state) {
          seg.pop();
        }
        if (seg.length && out.zip && seg[seg.length - 1] === out.zip) {
          seg.pop();
        }
        const stateName = out.state
          ? Object.keys(STATE_CODES).find(
              (n) => STATE_CODES[n] === out.state,
            )
          : undefined;
        if (stateName) {
          const words = stateName.split(' ');
          // Strip the spelled-out state only when a city remains
          // in front of it ("… Kansas City Missouri"); when the
          // tail IS the state name ("… New York NY") it is the
          // city — keep it.
          if (seg.length > words.length) {
            const endsWithName = words.every(
              (w, i) => seg[seg.length - words.length + i] === w,
            );
            if (endsWithName) seg.length -= words.length;
          }
        }
        let leadDigits = 0;
        while (leadDigits < seg.length && /^\d+$/.test(seg[leadDigits])) {
          leadDigits++;
        }
        const cityTokens = seg
          .slice(leadDigits)
          .filter((t) => !/^\d{5}$/.test(t));
        if (cityTokens.length) {
          out.city = cityTokens.join(' ');
          streetTokens = [
            ...tokens.slice(0, suffixIdx + 1),
            ...seg.slice(0, leadDigits),
          ];
        }
      }
    }
    const coreTokens = streetTokens.filter(
      (t) => !dirs.has(t) && !(t in SUFFIX) && !/^\d+$/.test(t),
    );
    // Build #53: a NUMBERED street ("873 SE 10 Rd, Knob
    // Noster" — rural county roads are often just a number)
    // leaves the alphabetic core EMPTY: the only name the
    // street has is a pure-digit token, which the filter
    // above drops. With no streetCore, matchLevel's street
    // check can never pass and every exact tier rejects the
    // address in EVERY form, ZIP or not. When the alphabetic
    // core is empty, the street's digit tokens (house number
    // excluded) ARE the core.
    if (!coreTokens.length) {
      for (const t of streetTokens) {
        if (/^\d+$/.test(t) && t !== out.house) coreTokens.push(t);
      }
    }
    if (coreTokens.length) {
      out.streetCore = coreTokens.join(' ');
      // Build #37 (item 6): KEEP the directional — normalized to
      // its letter form — and put it back into the street query
      // in prefix position ("S ASHLAND AVE"). Dropping it made
      // "3000 S Ashland Ave, Chicago" geocode to 3000 NORTH
      // Ashland Ave, ~7 miles wrong (Austin, Nov 22, 2026): the
      // structured Nominatim query went out without the S, and
      // matchLevel had no way to tell the two sides apart. The
      // directional is read off the FULL token list (a
      // post-directional rides in the tail the split removes).
      const DIR_NORM: Record<string, string> = {
        N: 'N', NORTH: 'N', S: 'S', SOUTH: 'S', E: 'E', EAST: 'E',
        W: 'W', WEST: 'W', NE: 'NE', NORTHEAST: 'NE', NW: 'NW',
        NORTHWEST: 'NW', SE: 'SE', SOUTHEAST: 'SE', SW: 'SW',
        SOUTHWEST: 'SW',
      };
      const dirTok = tokens.find((t) => t in DIR_NORM);
      if (dirTok) out.streetDir = DIR_NORM[dirTok];
      const suffixTok = streetTokens.find((t) => t in SUFFIX);
      const dirPrefix = out.streetDir ? `${out.streetDir} ` : '';
      // Build #52: a route NUMBER in the street part ("US
      // Highway 441", "State Route 65") is part of the street's
      // name — the pure-digit filter above drops it from the
      // core, which left streetQuery as "S US HWY" and HERE's
      // bare-address retry had no route to match. Trailing
      // digit tokens ride at the end of the street query.
      const routeNums = streetTokens.filter(
        (t) =>
          /^\d+$/.test(t) && t !== out.house && !coreTokens.includes(t),
      );
      const numSuffix = routeNums.length ? ` ${routeNums.join(' ')}` : '';
      out.streetQuery = suffixTok
        ? `${dirPrefix}${coreTokens.join(' ')} ${SUFFIX[suffixTok]}${numSuffix}`
        : `${dirPrefix}${coreTokens.join(' ')}${numSuffix}`;
    }
    // Build #55: the bare place/city guess (see the field's
    // note on ParsedAddress). Only for numberless queries
    // whose street part carries no street suffix — with a
    // suffix ("Edwards Dr, Lebanon, IN") the query names a
    // street, not a place, and no guess is made. The guess is
    // the whole query with the state (code or spelled-out
    // name) and ZIP lifted out; matching stays the tiers' job.
    if (!out.house && !tokens.some((t) => t in SUFFIX)) {
      let g = ` ${upper} `;
      if (out.zip) g = g.replace(` ${out.zip} `, ' ');
      if (out.state) {
        const stateName = Object.keys(STATE_CODES).find(
          (n) => STATE_CODES[n] === out.state,
        );
        if (stateName) g = g.replace(` ${stateName} `, ' ');
        g = g.replace(` ${out.state} `, ' ');
      }
      g = g.replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (g) out.cityGuess = g;
    }
    return out;
  }

  // Does a candidate's address text agree with the parsed input?
  // 'exact' = same street + city/state/ZIP all check out;
  // 'street' = the street itself matches in the right place;
  // 'city' = right town only; null = does not agree (hard miss).
  function matchLevel(
    text: string,
    want: ParsedAddress,
    street?: string | null,
    city?: string | null,
    state?: string | null,
    zip?: string | null,
    house?: string | null,
  ): 'exact' | 'street' | 'city' | null {
    const T = ` ${text.toUpperCase().replace(/[^A-Z0-9]+/g, ' ')} `;
    const has = (needle: string | null | undefined) =>
      !!needle && T.includes(` ${needle.toUpperCase()} `);
    // Build #37 (item 6): directional hard-miss. When the wanted
    // address names a directional ("3000 S Ashland Ave") and the
    // candidate names the OPPOSITE one ("3000 North Ashland
    // Avenue"), the candidate is a different address miles away —
    // reject it outright instead of letting it validate as
    // 'exact'. The candidate's directional comes from its street
    // field when the tier provides one, else from the token
    // sitting directly in front of the street name in its
    // address text. A candidate that states NO directional keeps
    // the old behavior (nothing to contradict).
    if (want.streetDir) {
      const DIR_NORM: Record<string, string> = {
        N: 'N', NORTH: 'N', S: 'S', SOUTH: 'S', E: 'E', EAST: 'E',
        W: 'W', WEST: 'W', NE: 'NE', NORTHEAST: 'NE', NW: 'NW',
        NORTHWEST: 'NW', SE: 'SE', SOUTHEAST: 'SE', SW: 'SW',
        SOUTHWEST: 'SW',
      };
      const OPPOSITE: Record<string, string> = {
        N: 'S', S: 'N', E: 'W', W: 'E',
        NE: 'SW', SW: 'NE', NW: 'SE', SE: 'NW',
      };
      let candDir: string | null = null;
      if (street) {
        for (const tok of street
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, ' ')
          .split(/\s+/)) {
          if (tok in DIR_NORM) {
            candDir = DIR_NORM[tok];
            break;
          }
        }
      }
      if (!candDir && want.streetCore) {
        const coreFirst = want.streetCore.split(' ')[0];
        const m = T.match(
          new RegExp(
            ` (NORTH|SOUTH|EAST|WEST|NORTHEAST|NORTHWEST|SOUTHEAST|SOUTHWEST|N|S|E|W) ${coreFirst} `,
          ),
        );
        if (m) candDir = DIR_NORM[m[1]];
      }
      if (candDir && OPPOSITE[want.streetDir] === candDir) return null;
    }
    if (want.state) {
      // Build #29: a candidate's state agrees when it matches the
      // wanted code OR the full state name — Esri's Match_addr
      // spells it out ("Marshall, Missouri"), and the old
      // code-token-only check rejected every such exact hit.
      const wantName = STATE_NAME_BY_CODE[want.state];
      if (state) {
        const s = state.toUpperCase();
        if (s !== want.state && s !== wantName) return null;
      } else if (!has(want.state) && !has(wantName)) {
        return null;
      }
    }
    const cityOk =
      !want.city ||
      (!!city && city.toUpperCase() === want.city.toUpperCase()) ||
      has(want.city);
    const streetOk =
      !!want.streetCore &&
      ((!!street &&
        street.toUpperCase().includes(want.streetCore)) ||
        has(want.streetCore));
    // Build #37 (item 6): a candidate house number also matches
    // when it is a RANGE containing the wanted number — OSM
    // commonly tags one pin for a whole building frontage
    // ("3000-3002" for 3000 S Ashland Ave). Exact-equality-only
    // rejected the CORRECT South Ashland hit, leaving the
    // wrong-side North hit as the best 'exact' (see above).
    const houseMatches = (cand: string, wanted: string): boolean => {
      if (cand === wanted) return true;
      const range = cand.match(/^(\d+)\s*-\s*(\d+)$/);
      if (!range) return false;
      const lo = parseInt(range[1], 10);
      const hi = parseInt(range[2], 10);
      const w = parseInt(wanted, 10);
      return (
        isFinite(w) && w >= Math.min(lo, hi) && w <= Math.max(lo, hi)
      );
    };
    const houseOk =
      !want.house ||
      (!!house && houseMatches(house, want.house)) ||
      T.trimStart().startsWith(`${want.house} `);
    if (streetOk && cityOk && houseOk) return 'exact';
    if (streetOk && cityOk) return 'street';
    if (want.zip && zip && zip === want.zip) {
      return streetOk ? 'street' : 'city';
    }
    if (cityOk && !street) return 'city';
    return null;
  }

  // Build #52: what every geocode tier returns — the point plus
  // the tier's own full spelling of the resolved address, which
  // rides to the destination card (see GeocodeResult).
  type TierHit = {
    latitude: number;
    longitude: number;
    resolvedAddress?: string;
    // Build #52: true when the tier's point is rooftop-grade
    // (Esri PointAddress/Subaddress, Google ROOFTOP, HERE
    // houseNumber) — a verified address point. The facility
    // check may attach a name to such a point but never MOVE
    // it to a facility centroid (see geocodeAddress).
    rooftop?: boolean;
    // Build #54: the tier's own address parts, when it
    // reported them — the candidate gather (below) groups and
    // labels picker candidates by the city/state the SOURCE
    // claims, never by what the driver typed.
    parts?: {
      street?: string | null;
      city?: string | null;
      state?: string | null;
      zip?: string | null;
    };
  };

  // Build #52: display-case one address part. Geocoder parts
  // arrive in whatever case the source uses (Census is ALL
  // CAPS, the parser's streetQuery is ALL CAPS); the card shows
  // a normal address line. Words of 1–2 letters stay uppercase
  // (US, N, S, state codes ride separately), "Mc" names keep
  // their second capital ("MCCURDY" → "McCurdy").
  function titleCaseAddrPart(s: string): string {
    const capWord = (w: string): string => {
      if (!w) return w;
      if (w.length <= 2) return w.toUpperCase();
      if (/^mc[a-z]/.test(w)) {
        return `Mc${w.charAt(2).toUpperCase()}${w.slice(3)}`;
      }
      return w.charAt(0).toUpperCase() + w.slice(1);
    };
    return s
      .toLowerCase()
      .split(/\s+/)
      .map((w) => w.split('-').map(capWord).join('-'))
      .join(' ');
  }

  // Build #52: compose the full resolved address line the card
  // shows — "19744 McCurdy Rd, Hughesville, MO 65334" — from
  // whatever parts a tier reported. The state normalizes to its
  // 2-letter code whether the tier sent the code or the spelled
  // name. Missing parts simply drop out; an empty composition
  // returns undefined so the card falls back honestly.
  function formatResolvedAddress(parts: {
    street?: string | null;
    city?: string | null;
    state?: string | null;
    zip?: string | null;
  }): string | undefined {
    const street = parts.street
      ? titleCaseAddrPart(String(parts.street).trim())
      : '';
    const city = parts.city
      ? titleCaseAddrPart(String(parts.city).trim())
      : '';
    let state = '';
    if (parts.state) {
      const raw = String(parts.state).trim().toUpperCase();
      if (/^[A-Z]{2}$/.test(raw)) {
        state = raw;
      } else {
        state =
          Object.keys(STATE_NAME_BY_CODE).find(
            (code) => STATE_NAME_BY_CODE[code] === raw,
          ) ?? titleCaseAddrPart(String(parts.state).trim());
      }
    }
    const zip = parts.zip ? String(parts.zip).trim().slice(0, 5) : '';
    const tail = [city, [state, zip].filter(Boolean).join(' ')]
      .filter(Boolean)
      .join(', ');
    const out = [street, tail].filter(Boolean).join(', ');
    return out || undefined;
  }

  // Tier 1: Nominatim, structured + ranked. Structured params do
  // the house interpolation themselves and return address parts to
  // validate against; falls back to a validated free-text pass.
  async function geocodeViaNominatim(
    address: string,
    want: ParsedAddress,
  ): Promise<TierHit | null> {
    const rank = (it: any): number => {
      const a = it.address ?? {};
      const lvl = matchLevel(
        typeof it.display_name === 'string' ? it.display_name : '',
        want,
        a.road,
        a.city || a.town || a.village || a.hamlet,
        // Build #29: pass Nominatim's own state field (spelled
        // out — matchLevel accepts the full name now) instead of
        // relying on the display-name text alone.
        a.state ? String(a.state) : null,
        a.postcode ? String(a.postcode).slice(0, 5) : null,
        a.house_number ? String(a.house_number) : null,
      );
      if (lvl === 'exact') return 3;
      if (lvl === 'street') return 2;
      if (lvl === 'city') return 1;
      return 0;
    };
    const pickBest = (results: any[]): TierHit | null => {
      let best: any = null;
      let bestRank = 0;
      for (const it of results) {
        const r = rank(it);
        if (r > bestRank) {
          best = it;
          bestRank = r;
        }
      }
      if (!best || bestRank < 3) return null;
      const latitude = parseFloat(best.lat as string);
      const longitude = parseFloat(best.lon as string);
      if (!isFinite(latitude) || !isFinite(longitude)) return null;
      // Build #52: the winner's own address parts spell the
      // resolved address for the card.
      const a = best.address ?? {};
      const resolvedAddress = formatResolvedAddress({
        street: [a.house_number, a.road].filter(Boolean).join(' ') || null,
        city: a.city || a.town || a.village || a.hamlet || null,
        state: a.state ? String(a.state) : null,
        zip: a.postcode ? String(a.postcode) : null,
      });
      return { latitude, longitude, resolvedAddress };
    };
    if (want.house && want.streetQuery && want.city && want.state) {
      const q =
        `street=${encodeURIComponent(`${want.house} ${want.streetQuery}`)}` +
        `&city=${encodeURIComponent(want.city)}&state=${want.state}` +
        (want.zip ? `&postalcode=${want.zip}` : '');
      const data = await fetchJsonTimeout(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=us&addressdetails=1&${q}`,
        15000,
        GEOCODE_UA,
      );
      if (Array.isArray(data)) {
        const hit = pickBest(data);
        if (hit) return hit;
      }
    }
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=us&addressdetails=1&q=${encodeURIComponent(
      address,
    )}`;
    // One automatic retry: a single dropped/slow request (VPN hops,
    // weak signal) shouldn't fail the whole search.
    for (let attempt = 0; attempt < 2; attempt++) {
      const data = await fetchJsonTimeout(url, 20000, GEOCODE_UA);
      if (Array.isArray(data)) return pickBest(data);
      if (attempt === 0) {
        await new Promise((res) => setTimeout(res, 900));
      }
    }
    return null;
  }

  // Tier 2: US Census Bureau geocoder — TIGER address ranges cover
  // rural addresses OpenStreetMap doesn't know (Larry's own
  // Hughesville address included). Returns null on any miss.
  // Build #55: Census used to be the one tier that took its
  // first match BLIND — no agreement check at all, so a fuzzy
  // TIGER match in the wrong city would pin confidently. Every
  // match now validates through matchLevel like the other
  // tiers (street + city/state must agree, house number inside
  // the matched range); the first match that validates wins,
  // and if none does, the tier misses and the chain moves on.
  async function geocodeViaCensus(
    address: string,
    want: ParsedAddress,
  ): Promise<TierHit | null> {
    const url = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=${encodeURIComponent(
      address,
    )}&benchmark=Public_AR_Current&format=json`;
    const data = await fetchJsonTimeout(url, 15000);
    const matches: any[] = Array.isArray(data?.result?.addressMatches)
      ? data.result.addressMatches
      : [];
    for (const m of matches) {
      const latitude = m?.coordinates?.y;
      const longitude = m?.coordinates?.x;
      if (typeof latitude !== 'number' || typeof longitude !== 'number') {
        continue;
      }
      if (!isFinite(latitude) || !isFinite(longitude)) continue;
      const comp = m?.addressComponents ?? {};
      const street = [comp.preDirection, comp.streetName, comp.suffixType]
        .filter(Boolean)
        .join(' ');
      const house =
        comp.fromAddress && comp.toAddress
          ? `${comp.fromAddress}-${comp.toAddress}`
          : comp.fromAddress
            ? String(comp.fromAddress)
            : null;
      const lvl = matchLevel(
        String(m?.matchedAddress ?? ''),
        want,
        street || null,
        comp.city ? String(comp.city) : null,
        comp.state ? String(comp.state) : null,
        comp.zip ? String(comp.zip).slice(0, 5) : null,
        house,
      );
      if (lvl === 'exact' || lvl === 'street') {
        // Build #52: spell the resolved address from the match
        // components — the wanted house number (it sits inside
        // the matched range by the validation above) on the
        // matched street.
        const resolvedAddress = formatResolvedAddress({
          street:
            [want.house, street].filter(Boolean).join(' ') || null,
          city: comp.city ? String(comp.city) : null,
          state: comp.state ? String(comp.state) : null,
          zip: comp.zip ? String(comp.zip) : null,
        });
        return { latitude, longitude, resolvedAddress };
      }
    }
    return null;
  }

  // Tier 3 (exact) / tier 5 (street): Esri World geocoder — free
  // keyless single-address lookups on the public endpoint (the same
  // Esri service family as the app's satellite imagery). It carries
  // commercial-grade US address data the free databases miss.
  const ESRI_ADDR_TYPES = [
    'PointAddress',
    'Subaddress',
    'StreetAddressExt',
    'StreetAddress',
  ];
  async function geocodeViaEsri(
    query: string,
    want: ParsedAddress,
    streetOnly: boolean,
  ): Promise<TierHit | null> {
    const url =
      'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates' +
      `?SingleLine=${encodeURIComponent(query)}&countryCode=USA` +
      // Build #29: ask for the real City + Region fields too — the
      // tier used to validate "city" against Subregion, which is
      // the COUNTY, and state against nothing at all.
      '&outFields=Match_addr,Addr_type,Postal,City,Region,Subregion' +
      '&maxLocations=5&f=json';
    const data = await fetchJsonTimeout(url, 15000);
    const candidates: any[] = Array.isArray(data?.candidates)
      ? data.candidates
      : [];
    let bestStreet: TierHit | null = null;
    for (const c of candidates) {
      const score = typeof c?.score === 'number' ? c.score : 0;
      if (score < 85) continue;
      const x = c?.location?.x;
      const y = c?.location?.y;
      if (typeof x !== 'number' || typeof y !== 'number') continue;
      if (!isFinite(x) || !isFinite(y)) continue;
      const type = String(c?.attributes?.Addr_type ?? '');
      const lvl = matchLevel(
        String(c?.attributes?.Match_addr ?? c?.address ?? ''),
        want,
        null,
        c?.attributes?.City ?? c?.attributes?.Subregion ?? null,
        c?.attributes?.Region ?? null,
        c?.attributes?.Postal
          ? String(c.attributes.Postal).slice(0, 5)
          : null,
      );
      if (lvl === null) continue;
      const isExactType = ESRI_ADDR_TYPES.includes(type);
      // Build #52: the resolved address from the candidate's own
      // fields — Match_addr's first segment is the street line
      // ("19744 McCurdy Rd"), City/Region/Postal ride alongside.
      const resolvedAddress = formatResolvedAddress({
        street:
          String(c?.attributes?.Match_addr ?? c?.address ?? '')
            .split(',')[0]
            ?.trim() || null,
        city: c?.attributes?.City ?? null,
        state: c?.attributes?.Region ?? null,
        zip: c?.attributes?.Postal ? String(c.attributes.Postal) : null,
      });
      if (!streetOnly && isExactType && lvl === 'exact') {
        return {
          latitude: y,
          longitude: x,
          resolvedAddress,
          rooftop: type === 'PointAddress' || type === 'Subaddress',
        };
      }
      if (
        streetOnly &&
        lvl === 'street' &&
        (isExactType || type === 'StreetName' || type === 'StreetMid')
      ) {
        if (!bestStreet) {
          bestStreet = { latitude: y, longitude: x, resolvedAddress };
        }
      }
    }
    return streetOnly ? bestStreet : null;
  }

  // Build #29: Google Geocoding API — the Austin-approved
  // fallback for address SEARCH only (Nov 16, 2026). Runs only
  // when a key was baked in at build time (GOOGLE_GEOCODE_KEY);
  // with no key it returns null immediately and the chain is
  // unchanged. Same discipline as every other tier: the answer
  // must validate as 'exact' against the parsed address, only
  // ROOFTOP / RANGE_INTERPOLATED locations count, and Google's
  // own partial_match flag is a rejection — an approximation is
  // not a pin. Google returns structured address_components, so
  // street / city / state / ZIP / house number all validate from
  // fields, not text scraping.
  async function geocodeViaGoogle(
    address: string,
    want: ParsedAddress,
  ): Promise<TierHit | null> {
    if (!GOOGLE_GEOCODE_KEY) return null;
    const url =
      'https://maps.googleapis.com/maps/api/geocode/json' +
      `?address=${encodeURIComponent(address)}` +
      '&components=country:US' +
      `&key=${encodeURIComponent(GOOGLE_GEOCODE_KEY)}`;
    const data = await fetchJsonTimeout(url, 15000);
    if (!data || data.status !== 'OK' || !Array.isArray(data.results)) {
      return null;
    }
    for (const r of data.results) {
      const loc = r?.geometry?.location;
      if (typeof loc?.lat !== 'number' || typeof loc?.lng !== 'number') {
        continue;
      }
      if (!isFinite(loc.lat) || !isFinite(loc.lng)) continue;
      const locType = String(r?.geometry?.location_type ?? '');
      if (locType !== 'ROOFTOP' && locType !== 'RANGE_INTERPOLATED') {
        continue;
      }
      if (r?.partial_match) continue;
      const comps: any[] = Array.isArray(r?.address_components)
        ? r.address_components
        : [];
      const comp = (type: string, short: boolean): string | null => {
        const c = comps.find(
          (x) => Array.isArray(x?.types) && x.types.includes(type),
        );
        if (!c) return null;
        const v = short ? c.short_name : c.long_name;
        return typeof v === 'string' && v ? v : null;
      };
      const lvl = matchLevel(
        String(r?.formatted_address ?? ''),
        want,
        comp('route', true),
        comp('locality', false) ??
          comp('sublocality_level_1', false) ??
          comp('administrative_area_level_3', false),
        comp('administrative_area_level_1', true),
        comp('postal_code', true)?.slice(0, 5) ?? null,
        comp('street_number', true),
      );
      if (lvl === 'exact') {
        // Build #52: Google's own formatted address, minus the
        // trailing country, is the resolved address.
        const resolvedAddress =
          String(r?.formatted_address ?? '')
            .replace(/,\s*(USA|United States)\s*$/i, '')
            .trim() || undefined;
        return {
          latitude: loc.lat,
          longitude: loc.lng,
          resolvedAddress,
          rooftop: locType === 'ROOFTOP',
        };
      }
    }
    return null;
  }

  // Build #34 (HERE address search): a HERE Geocoding tier.
  // Diagnosis of Austin's Nov 21 road test ("flipped to HERE,
  // typed an address, it kept saying not found"): the address
  // search NEVER consulted HERE at all — geocodeAddress is
  // engine-independent, so flipping the engine changed only
  // routing, and his searches still lived or died on the free
  // tiers (OSM/Census/Esri/Google/Photon), which swallow every
  // failure — weak signal included — into the same "not found".
  // HERE's commercial address database (the same account/key
  // as HERE routing) gets a real say, validated to the same
  // 'exact' standard as the Google tier: HERE's structured
  // address fields must agree with the parsed query and the
  // match must be house-number level (resultType
  // 'houseNumber'), never a street/city centroid. Build #52
  // removed the engine gate (see the note inside the tier) and
  // made it one of the three consensus sources — the routing
  // engine pick no longer decides whose address data counts.
  async function geocodeViaHere(
    address: string,
    want: ParsedAddress,
  ): Promise<TierHit | null> {
    // Build #52: the engine gate from Build #34 is GONE. The
    // routing-engine pick still governs ROUTING, but address
    // SEARCH now always consults HERE's houseNumber database
    // (its key was already baked in for the engine option):
    // measured against the address-pin suite, HERE's
    // houseNumber points are entrance-grade and it is the
    // only source that lands several suite addresses exactly.
    const rawKey = Constants.expoConfig?.extra?.hereApiKey;
    const apiKey = typeof rawKey === 'string' ? rawKey.trim() : '';
    if (!apiKey) return null;
    const scan = async (q: string): Promise<TierHit | null> => {
      const url =
        'https://geocode.search.hereapi.com/v1/geocode' +
        `?q=${encodeURIComponent(q)}` +
        '&in=countryCode:USA' +
        '&limit=5' +
        `&apiKey=${encodeURIComponent(apiKey)}`;
      const data = await fetchJsonTimeout(url, 15000);
      if (!data || !Array.isArray(data.items)) return null;
      for (const it of data.items) {
        if (it?.resultType !== 'houseNumber') continue;
        const pos = it?.position;
        if (typeof pos?.lat !== 'number' || typeof pos?.lng !== 'number') {
          continue;
        }
        if (!isFinite(pos.lat) || !isFinite(pos.lng)) continue;
        const a = it?.address ?? {};
        const lvl = matchLevel(
          String(it?.title ?? ''),
          want,
          typeof a.street === 'string' ? a.street : null,
          typeof a.city === 'string' ? a.city : null,
          typeof a.stateCode === 'string'
            ? a.stateCode
            : typeof a.state === 'string'
              ? a.state
              : null,
          typeof a.postalCode === 'string' ? a.postalCode.slice(0, 5) : null,
          typeof a.houseNumber === 'string' ? a.houseNumber : null,
        );
        if (lvl === 'exact') {
          // Build #52: HERE's address label, minus the trailing
          // country, is the resolved address.
          const resolvedAddress =
            (typeof a.label === 'string'
              ? a.label.replace(/,\s*(USA|United States)\s*$/i, '').trim()
              : '') || undefined;
          return {
            latitude: pos.lat,
            longitude: pos.lng,
            resolvedAddress,
            // HERE answers here are houseNumber-level by the
            // tier's own gate — rooftop-grade points.
            rooftop: true,
          };
        }
      }
      return null;
    };
    const direct = await scan(address);
    if (direct) return direct;
    // Build #52: a facility-prefixed query ("TravelCenters of
    // America, 14197 S US Highway 441, …") makes HERE answer
    // with its PLACE record only — no houseNumber item at all
    // (verified live). Retry with the bare parsed address,
    // which HERE answers at houseNumber level.
    if (want.house && want.streetQuery && want.city && want.state) {
      const bare = `${want.house} ${want.streetQuery}, ${want.city}, ${want.state}${
        want.zip ? ` ${want.zip}` : ''
      }`;
      if (bare.toUpperCase() !== address.toUpperCase()) {
        return scan(bare);
      }
    }
    return null;
  }

  // Build #55 (Austin, Dec 8, 2026): LOCALITY tier for bare
  // city searches. Austin typed "Lake city fl" and the pin
  // landed on TAMPA — root cause, verified live against the
  // same endpoints the app calls: NO tier in the chain could
  // resolve the query as a city at all (parseUsAddress reads
  // "LAKE CITY FL" as a street name and never extracts a
  // city, so the city-center tier — gated on a parsed city —
  // was unreachable), and the one tier that answered was the
  // Esri PLACE tier: Esri's top POI hit for "Lake city fl" is
  // a hotel literally named "Lake City" in DUNEDIN, FL
  // (score 100), and with want.city null its city gate never
  // ran, so a same-named business ~190 miles from the real
  // Lake City pinned as the "found" address. This tier runs
  // FIRST for numberless, suffix-less queries and resolves
  // the query as the locality it names: a Nominatim result
  // counts only when the locality it belongs to IS the
  // guessed name (its own feature name on pass 1, its
  // address city/town/village on pass 2) and the state
  // agrees with the parsed state. A same-named business in
  // another city can never satisfy that — and place+city
  // queries ("Newcold Lebanon Indiana", guess "NEWCOLD
  // LEBANON") fail the equality cleanly and fall through to
  // the place tier exactly as before. The resolved label
  // ("Lake City, FL", spelled as the geocoder spells it)
  // rides along so the destination card shows what matched.
  async function geocodeViaNominatimLocality(
    want: ParsedAddress,
  ): Promise<{
    latitude: number;
    longitude: number;
    resolvedLabel: string;
  } | null> {
    const guess = want.cityGuess;
    if (!guess) return null;
    const q = want.state ? `${guess}, ${want.state}` : guess;
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=us&addressdetails=1&q=${encodeURIComponent(
      q,
    )}`;
    const data = await fetchJsonTimeout(url, 15000, GEOCODE_UA);
    if (!Array.isArray(data)) return null;
    const norm = (s: string) =>
      s
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, ' ')
        .trim();
    const guessN = norm(guess);
    const wantStateName = want.state
      ? STATE_NAME_BY_CODE[want.state]
      : null;
    for (const pass of [1, 2]) {
      for (const it of data) {
        const a = it?.address ?? {};
        if (want.state) {
          const s = a.state ? String(a.state).toUpperCase() : '';
          if (s !== want.state && s !== wantStateName) continue;
        }
        const loc =
          a.city || a.town || a.village || a.hamlet || null;
        const locHit = !!loc && norm(String(loc)) === guessN;
        const nameHit =
          typeof it?.name === 'string' && norm(it.name) === guessN;
        // Pass 1: the locality's own record (feature name IS
        // the guessed city). Pass 2: anything addressed in
        // that locality — still inside the named city, never
        // a same-named place across the state.
        if (pass === 1 ? !nameHit : !locHit) continue;
        const latitude = parseFloat(it.lat as string);
        const longitude = parseFloat(it.lon as string);
        if (!isFinite(latitude) || !isFinite(longitude)) continue;
        const cityName =
          (typeof it.name === 'string' && it.name) ||
          (loc ? String(loc) : guess);
        const st = want.state ?? (a.state ? String(a.state) : '');
        return {
          latitude,
          longitude,
          resolvedLabel: st ? `${cityName}, ${st}` : cityName,
        };
      }
    }
    return null;
  }

  // Build #23 (item 6a): PLACE-NAME search. A query with NO house
  // number ("Newcold Lebanon Indiana") is a place, not an address —
  // the address tiers were never going to find it. Esri's POI data
  // carries it: verified live Nov 11, findAddressCandidates with
  // category=POI returns "NewCold", Addr_type POI, Type Warehouse,
  // score 100, at 40.023678, −86.496391. The SAME agreement rule
  // applies, enforced from the candidate's City/Region fields: the
  // parsed city and state must both check out, the type must be a
  // place (never an address tier), and the match name must agree
  // with the name Larry typed — wrong-city junk never pins.
  async function geocodeViaEsriPlace(
    address: string,
    want: ParsedAddress,
  ): Promise<{
    latitude: number;
    longitude: number;
    name?: string;
    // Build #55: the place's own city/state as Esri reports
    // them ("Lebanon, IN") — the destination card shows it so
    // the driver can see WHERE the match actually is.
    resolvedLabel?: string;
  } | null> {
    // The name = the raw query minus the parsed city, the state
    // name/code, and any ZIP — "Newcold Lebanon Indiana" minus
    // Lebanon/Indiana leaves "Newcold".
    const STATE_NAME_BY_CODE: Record<string, string> = {
      AL: 'ALABAMA', AK: 'ALASKA', AZ: 'ARIZONA', AR: 'ARKANSAS',
      CA: 'CALIFORNIA', CO: 'COLORADO', CT: 'CONNECTICUT',
      DE: 'DELAWARE', DC: 'DISTRICT OF COLUMBIA', FL: 'FLORIDA',
      GA: 'GEORGIA', HI: 'HAWAII', ID: 'IDAHO', IL: 'ILLINOIS',
      IN: 'INDIANA', IA: 'IOWA', KS: 'KANSAS', KY: 'KENTUCKY',
      LA: 'LOUISIANA', ME: 'MAINE', MD: 'MARYLAND', MA: 'MASSACHUSETTS',
      MI: 'MICHIGAN', MN: 'MINNESOTA', MS: 'MISSISSIPPI',
      MO: 'MISSOURI', MT: 'MONTANA', NE: 'NEBRASKA', NV: 'NEVADA',
      NH: 'NEW HAMPSHIRE', NJ: 'NEW JERSEY', NM: 'NEW MEXICO',
      NY: 'NEW YORK', NC: 'NORTH CAROLINA', ND: 'NORTH DAKOTA',
      OH: 'OHIO', OK: 'OKLAHOMA', OR: 'OREGON', PA: 'PENNSYLVANIA',
      RI: 'RHODE ISLAND', SC: 'SOUTH CAROLINA', SD: 'SOUTH DAKOTA',
      TN: 'TENNESSEE', TX: 'TEXAS', UT: 'UTAH', VT: 'VERMONT',
      VA: 'VIRGINIA', WA: 'WASHINGTON', WV: 'WEST VIRGINIA',
      WI: 'WISCONSIN', WY: 'WYOMING',
    };
    let nameQuery = ` ${address
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, ' ')} `;
    if (want.zip) nameQuery = nameQuery.replace(` ${want.zip} `, ' ');
    if (want.state) {
      const stateName = STATE_NAME_BY_CODE[want.state];
      if (stateName) nameQuery = nameQuery.replace(` ${stateName} `, ' ');
      nameQuery = nameQuery.replace(` ${want.state} `, ' ');
    }
    if (want.city) {
      nameQuery = nameQuery.replace(
        ` ${want.city.toUpperCase()} `,
        ' ',
      );
    }
    const nameCore = nameQuery.replace(/\s+/g, ' ').trim();
    if (!nameCore) return null;
    const url =
      'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates' +
      `?SingleLine=${encodeURIComponent(address)}&countryCode=USA` +
      '&category=POI' +
      '&outFields=Match_addr,Addr_type,Postal,City,Region,Type' +
      '&maxLocations=5&f=json';
    const data = await fetchJsonTimeout(url, 15000);
    const candidates: any[] = Array.isArray(data?.candidates)
      ? data.candidates
      : [];
    for (const c of candidates) {
      const score = typeof c?.score === 'number' ? c.score : 0;
      if (score < 85) continue;
      const x = c?.location?.x;
      const y = c?.location?.y;
      if (typeof x !== 'number' || typeof y !== 'number') continue;
      if (!isFinite(x) || !isFinite(y)) continue;
      const type = String(c?.attributes?.Addr_type ?? '');
      // Places only — an address-tier candidate here means the
      // query really was an address after all; the address chain
      // owns those.
      if (ESRI_ADDR_TYPES.includes(type)) continue;
      // City/state agreement, from the candidate's own fields.
      const region = String(c?.attributes?.Region ?? '').toUpperCase();
      if (want.state) {
        const regionOk =
          region === want.state ||
          region === STATE_NAME_BY_CODE[want.state];
        if (!regionOk) continue;
      }
      const city = String(c?.attributes?.City ?? '').toUpperCase();
      if (want.city) {
        if (city !== want.city.toUpperCase()) continue;
      } else {
        // Build #55: with no parsed city (a bare place/city
        // query — "Lake city fl"), the old code skipped this
        // gate ENTIRELY, which is how a Dunedin hotel named
        // "Lake City" pinned for Lake City (see the locality
        // tier above). Now the candidate's own city must at
        // least be NAMED in what the driver typed: "Lebanon"
        // is in "Newcold Lebanon Indiana", "Dunedin" is not
        // in "Lake city fl". A candidate with no city at all
        // can't prove where it is — rejected.
        const queryText = ` ${address
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, ' ')} `;
        if (!city || !queryText.includes(` ${city} `)) continue;
      }
      // Build #24 (item 2): the name check runs against the
      // candidate's short labels — c.address AND Match_addr —
      // never Match_addr alone: for place hits Match_addr is the
      // full street address, which is how Larry's "new Cold
      // Storage Lebanon Indiana" was rejected in #23 even though
      // Esri's top hit WAS the warehouse ("Newcold Advanced Cold
      // Storage Logistics", score 91.32, pin on the facility).
      // A label agrees when (a) either squashed string contains
      // the other, or (b) the label's tokens, walked in order,
      // consume the whole squashed query core — a token counts
      // when it is a prefix of the remaining core; other label
      // tokens are skipped. "NEW COLD STORAGE" consumes
      // NEWCOLDADVANCEDCOLDSTORAGELOGISTICS as NEW + (skip
      // ADVANCED) + COLD + STORAGE. "US COLD STORAGE" and
      // "UNITED STATES COLD STORAGE" both fail — no token is a
      // prefix of NEWCOLDSTORAGE — so wrong-name same-city
      // places stay rejected. Score >= 85, POI-type, and
      // city/state gates above are unchanged.
      const coreSquashed = nameCore.replace(/[^A-Z0-9]+/g, '');
      if (!coreSquashed) continue;
      const labelOk = (raw: unknown): boolean => {
        const label = String(raw ?? '')
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, ' ')
          .trim();
        if (!label) return false;
        const squashed = label.replace(/ /g, '');
        if (
          squashed.includes(coreSquashed) ||
          coreSquashed.includes(squashed)
        ) {
          return true;
        }
        let rest = coreSquashed;
        for (const tok of label.split(' ')) {
          if (!tok) continue;
          if (rest.startsWith(tok)) {
            rest = rest.slice(tok.length);
            if (!rest) return true;
          }
        }
        return rest.length === 0;
      };
      const addressLabelOk = labelOk(c?.address);
      if (!addressLabelOk && !labelOk(c?.attributes?.Match_addr)) {
        continue;
      }
      // Build #39: keep the facility NAME this tier matched.
      // Through #38 the function returned bare coordinates and
      // threw the name away, so the destination card could only
      // ever show the typed string. The name is the candidate's
      // short label (c.address) when THAT label is the one that
      // agreed — for place hits Match_addr is the full street
      // address, never a name, so a Match_addr-only agreement
      // returns no name instead of dressing an address up as
      // one.
      let name: string | undefined;
      if (addressLabelOk) {
        const rawName = String(c?.address ?? '').trim();
        const matchAddr = String(
          c?.attributes?.Match_addr ?? '',
        ).trim();
        if (rawName && rawName !== matchAddr) name = rawName;
      }
      // Build #55: resolved "City, ST" from the candidate's
      // own fields (Region arrives spelled out — reverse it
      // through the name map; if it won't reverse, the bare
      // city still beats nothing).
      const cityRaw = String(c?.attributes?.City ?? '').trim();
      const regionRaw = String(
        c?.attributes?.Region ?? '',
      ).trim();
      const regionCode = regionRaw
        ? (Object.keys(STATE_NAME_BY_CODE).find(
            (code) =>
              STATE_NAME_BY_CODE[code] === regionRaw.toUpperCase(),
          ) ?? regionRaw)
        : '';
      const resolvedLabel = cityRaw
        ? regionCode
          ? `${cityRaw}, ${regionCode}`
          : cityRaw
        : undefined;
      return {
        latitude: y,
        longitude: x,
        ...(name ? { name } : {}),
        ...(resolvedLabel ? { resolvedLabel } : {}),
      };
    }
    return null;
  }

  // Tier 4 (exact) / tier 5 (street): Photon (Komoot) — a second
  // OSM-derived index with different coverage. STRICT validation:
  // Photon's loose ranking returns same-name streets anywhere on
  // Earth, so only a US result matching street + city + state is
  // ever accepted.
  async function geocodeViaPhoton(
    query: string,
    want: ParsedAddress,
    streetOnly: boolean,
  ): Promise<TierHit | null> {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      query,
    )}&limit=5&lang=en`;
    const data = await fetchJsonTimeout(url, 12000, GEOCODE_UA);
    const features: any[] = Array.isArray(data?.features) ? data.features : [];
    for (const f of features) {
      const p = f?.properties ?? {};
      if (p.countrycode && p.countrycode !== 'US') continue;
      const coords = f?.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) continue;
      const longitude = Number(coords[0]);
      const latitude = Number(coords[1]);
      if (!isFinite(latitude) || !isFinite(longitude)) continue;
      const lvl = matchLevel(
        [p.housenumber, p.street, p.city, p.state, p.postcode]
          .filter(Boolean)
          .join(' '),
        want,
        p.street,
        p.city,
        null,
        p.postcode ? String(p.postcode).slice(0, 5) : null,
        p.housenumber ? String(p.housenumber) : null,
      );
      // Build #52: the resolved address from Photon's parts.
      const resolvedAddress = formatResolvedAddress({
        street:
          [p.housenumber, p.street].filter(Boolean).join(' ') || null,
        city: p.city ?? null,
        state: p.state ?? null,
        zip: p.postcode ? String(p.postcode) : null,
      });
      if (!streetOnly && lvl === 'exact') {
        return { latitude, longitude, resolvedAddress };
      }
      if (streetOnly && lvl === 'street') {
        return { latitude, longitude, resolvedAddress };
      }
    }
    return null;
  }

  // Tier 5/6 street + city resolution: pin the street itself in the
  // named city (Nominatim free-text on "Street, City, ST"), or as a
  // last resort the city center, so a real address never dead-ends.
  async function geocodeViaNominatimStreet(
    want: ParsedAddress,
  ): Promise<TierHit | null> {
    if (!want.streetQuery || !want.city || !want.state) return null;
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=us&addressdetails=1&q=${encodeURIComponent(
      `${want.streetQuery}, ${want.city}, ${want.state}`,
    )}`;
    const data = await fetchJsonTimeout(url, 15000, GEOCODE_UA);
    if (!Array.isArray(data)) return null;
    for (const it of data) {
      const a = it.address ?? {};
      const lvl = matchLevel(
        typeof it.display_name === 'string' ? it.display_name : '',
        want,
        a.road,
        a.city || a.town || a.village || a.hamlet,
        a.state ? String(a.state) : null,
        a.postcode ? String(a.postcode).slice(0, 5) : null,
        null,
      );
      // Build #54: a street-ONLY query (no house number)
      // classifies its street hits 'exact' in matchLevel —
      // there is no number for them to be exact ABOUT — so
      // the street tiers accept that level too when the
      // query carries no number. Numbered queries keep the
      // street-only filter exactly as before.
      if (lvl !== 'street' && !(lvl === 'exact' && !want.house)) continue;
      const latitude = parseFloat(it.lat as string);
      const longitude = parseFloat(it.lon as string);
      if (isFinite(latitude) && isFinite(longitude)) {
        // Build #52: the closest-match label for the card — the
        // street itself in the searched city/state.
        const resolvedAddress = formatResolvedAddress({
          street: a.road ?? want.streetQuery,
          city: a.city || a.town || a.village || a.hamlet || want.city,
          state: a.state ? String(a.state) : want.state,
          zip: a.postcode ? String(a.postcode) : want.zip,
        });
        return { latitude, longitude, resolvedAddress };
      }
    }
    return null;
  }

  // Build #53: street-level attempt on the address AS TYPED.
  // The composed street query ("McCurdy Rd, Hughesville, MO")
  // can miss in OSM even when Nominatim's free-text ranking
  // resolves the street segment of the raw query (it weighs
  // the house number's road context differently). A 'street'
  // validation here — right street, right city, house number
  // unproven — still beats the town centroid below, which is
  // the last resort and nothing more.
  async function geocodeViaNominatimStreetRaw(
    address: string,
    want: ParsedAddress,
  ): Promise<TierHit | null> {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=us&addressdetails=1&q=${encodeURIComponent(
      address,
    )}`;
    const data = await fetchJsonTimeout(url, 15000, GEOCODE_UA);
    if (!Array.isArray(data)) return null;
    for (const it of data) {
      const a = it.address ?? {};
      const lvl = matchLevel(
        typeof it.display_name === 'string' ? it.display_name : '',
        want,
        a.road,
        a.city || a.town || a.village || a.hamlet,
        a.state ? String(a.state) : null,
        a.postcode ? String(a.postcode).slice(0, 5) : null,
        a.house_number ? String(a.house_number) : null,
      );
      // Build #54: a street-ONLY query (no house number)
      // classifies its street hits 'exact' in matchLevel —
      // there is no number for them to be exact ABOUT — so
      // the street tiers accept that level too when the
      // query carries no number. Numbered queries keep the
      // street-only filter exactly as before.
      if (lvl !== 'street' && !(lvl === 'exact' && !want.house)) continue;
      const latitude = parseFloat(it.lat as string);
      const longitude = parseFloat(it.lon as string);
      if (isFinite(latitude) && isFinite(longitude)) {
        const resolvedAddress = formatResolvedAddress({
          street: a.road ?? want.streetQuery,
          city: a.city || a.town || a.village || a.hamlet || want.city,
          state: a.state ? String(a.state) : want.state,
          zip: a.postcode ? String(a.postcode) : want.zip,
        });
        return { latitude, longitude, resolvedAddress };
      }
    }
    return null;
  }

  async function geocodeViaNominatimCity(
    want: ParsedAddress,
  ): Promise<TierHit | null> {
    if (!want.city || !want.state) return null;
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&q=${encodeURIComponent(
      `${want.city}, ${want.state}`,
    )}`;
    const data = await fetchJsonTimeout(url, 15000, GEOCODE_UA);
    if (!Array.isArray(data) || !data.length) return null;
    const latitude = parseFloat(data[0].lat as string);
    const longitude = parseFloat(data[0].lon as string);
    if (!isFinite(latitude) || !isFinite(longitude)) return null;
    // Build #52: the closest-match label — the city itself.
    const resolvedAddress = formatResolvedAddress({
      city: want.city,
      state: want.state,
      zip: want.zip,
    });
    return { latitude, longitude, resolvedAddress };
  }

  // The widened chain (build #22): exact tiers first, then the
  // street-level fallback, then the city — a real US address lands
  // somewhere true instead of "not found."
  // Build #39: the facility check for NUMBERED addresses.
  // Through #38 the Esri place tier only ran for numberless
  // queries, so "825 Maddox-Simpson Parkway, Lebanon, TN"
  // resolved to a street-interpolated point on the parkway —
  // the flag landed on the street in front of the warehouse
  // complex and no name ever surfaced (Austin's Lebanon road
  // test: "it doesn't even show the number on the building...
  // I can get lost very easily"). This check asks Esri's POI
  // index what named facility sits at the searched address.
  // AGREEMENT RULE (all four must hold, else the address point
  // stands and NO name is shown):
  //  1. Score >= 85 and a true POI type (never an address-tier
  //     type — those are the address chain's own answers).
  //  2. The facility's OWN street address (Place_addr — for
  //     POI candidates Match_addr is the place name, not an
  //     address) validates 'exact' against the searched
  //     address through matchLevel — house number, street,
  //     directional, city and state all agree, the same
  //     standard every address tier answers to. And when
  //     Esri reports the facility's own street number
  //     (AddNum), it must equal the wanted number outright.
  //  3. The candidate's short label is a NAME (present, and not
  //     itself just the street address) — a nameless hit never
  //     moves the pin and never invents a label.
  //  4. The facility point sits within FACILITY_AGREEMENT_MI
  //     of the address point. Warehouses sit on big lots and a
  //     street-interpolated point can land a few hundred meters
  //     from the building; half a mile is the outer bound. The
  //     exact-address match (rule 2) is the real gate — the
  //     distance only guards against same-address data errors
  //     and duplicate listings across town.
  // When several candidates qualify, the closest one wins.
  const FACILITY_AGREEMENT_MI = 0.5;
  async function geocodeFacilityForAddress(
    address: string,
    want: ParsedAddress,
    point: { latitude: number; longitude: number },
  ): Promise<{ latitude: number; longitude: number; name: string } | null> {
    if (!want.house || !want.streetCore || !want.city || !want.state) {
      return null;
    }
    const url =
      'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates' +
      `?SingleLine=${encodeURIComponent(address)}&countryCode=USA` +
      '&category=POI' +
      '&outFields=Match_addr,Addr_type,Postal,City,Region,Type,AddNum,Place_addr' +
      '&maxLocations=5&f=json';
    const data = await fetchJsonTimeout(url, 15000);
    const candidates: any[] = Array.isArray(data?.candidates)
      ? data.candidates
      : [];
    let best: { latitude: number; longitude: number; name: string } | null =
      null;
    let bestD = Infinity;
    for (const c of candidates) {
      const score = typeof c?.score === 'number' ? c.score : 0;
      if (score < 85) continue;
      const x = c?.location?.x;
      const y = c?.location?.y;
      if (typeof x !== 'number' || typeof y !== 'number') continue;
      if (!isFinite(x) || !isFinite(y)) continue;
      const type = String(c?.attributes?.Addr_type ?? '');
      if (ESRI_ADDR_TYPES.includes(type)) continue;
      // For a POI candidate, Match_addr is the place NAME —
      // the facility's own street address rides in Place_addr
      // ("321 Maddox Simpson Pkwy, Lebanon, Tennessee,
      // 37090"). Validate THAT against the searched address;
      // fall back to Match_addr only when no Place_addr is
      // reported.
      const ownAddr =
        String(c?.attributes?.Place_addr ?? '').trim() ||
        String(c?.attributes?.Match_addr ?? '');
      const lvl = matchLevel(
        ownAddr,
        want,
        null,
        c?.attributes?.City ?? null,
        c?.attributes?.Region ?? null,
        c?.attributes?.Postal
          ? String(c.attributes.Postal).slice(0, 5)
          : null,
      );
      if (lvl !== 'exact') continue;
      const name = String(c?.address ?? '').trim();
      if (!name) continue;
      if (/^\d/.test(name)) continue;
      // The name must not BE the street address. (No
      // Match_addr comparison here: for POI candidates Esri
      // sets Match_addr to the place name itself, so name ===
      // Match_addr is the NORMAL shape of a good hit — the
      // ownAddr comparison below is the real guard.)
      if (name === ownAddr.trim()) continue;
      // The candidate's OWN street number, when Esri reports
      // one (AddNum), must equal the wanted number — a named
      // facility at a different number on the same street is
      // a different building. Live example (Nov 23, 2026):
      // "Pennant - Lebanon TN" answers the 825 Maddox-Simpson
      // query, but its own address is 321 Maddox Simpson Pkwy
      // and its point sits 0.66 mi away — correctly NOT
      // attached to Austin's 825 destination.
      const candNum = String(c?.attributes?.AddNum ?? '').trim();
      if (candNum && candNum !== want.house) continue;
      const d = distMi(point.latitude, point.longitude, y, x);
      if (d > FACILITY_AGREEMENT_MI) continue;
      if (d < bestD) {
        bestD = d;
        best = { latitude: y, longitude: x, name };
      }
    }
    return best;
  }

  // ============================================================
  // Build #54 (Dec 10, 2026): CANDIDATE GATHERING + THE PICKER.
  //
  // Field failure F2, reproduced live against this code before
  // the rebuild: "825 Maddox Simpson Parkway Lebanon Indiana"
  // pinned 40.04837, -86.46917 — the downtown Lebanon, INDIANA
  // city centroid (approx 'city'). Root cause: every exact tier
  // validates against the PARSED state and discards cross-state
  // hits entirely, so the correct Lebanon, TENNESSEE rooftop
  // answers (the street exists only there) were thrown away by
  // the state gate; with nothing left, the fallback ladder
  // degraded street → city and presented a town-center pin for
  // a street that does not exist in the typed state. The same
  // shape silently pinned "Maddox Simpson Parkway Lebanon" (no
  // state typed) as an exact match.
  //
  // The rebuild: for a street address, resolution first GATHERS
  // every exact candidate the tiers can prove — validated
  // against a state-relaxed parse, each candidate carrying the
  // city/state its own source claims — and then decides:
  //   - typed state + exact candidates IN that state → the
  //     historical consensus pin (unchanged behavior);
  //   - typed state + exact candidates ONLY elsewhere → the
  //     strict chain still gets its say (free tiers / street
  //     fallback in the typed state), then a PICKER — never a
  //     centroid, never a silent cross-state pin;
  //   - no state typed → a street address is ambiguous by
  //     definition (the same street+city can exist in many
  //     states) → PICKER whenever any exact or street-grade
  //     candidate exists, ordered by the driver's GPS state,
  //     then grade;
  //   - nothing anywhere → the strict chain, then street-grade
  //     candidates as a picker, then an honest "not found".
  // The chain's city-centroid fallback is GONE for street
  // queries (see geocodeAddressChain): worst case is the
  // picker or "not found", never a town pin in address clothes.
  // ============================================================

  // Normalize a source-reported state (code or spelled name)
  // to its 2-letter code; null when it won't normalize.
  function stateCodeOf(raw: string | null | undefined): string | null {
    if (!raw) return null;
    const s = String(raw).trim().toUpperCase();
    if (!s) return null;
    if (/^[A-Z]{2}$/.test(s)) return STATE_NAME_BY_CODE[s] ? s : null;
    return (
      Object.keys(STATE_NAME_BY_CODE).find(
        (code) => STATE_NAME_BY_CODE[code] === s,
      ) ?? null
    );
  }

  type PickerCandidate = TierHit & {
    grade: 'exact' | 'street';
    stateCode: string | null;
    cityKey: string;
    clusterSize: number;
  };

  // Label a gathered hit with the city/state ITS SOURCE
  // claims (parts first, the composed resolved address as
  // fallback) — never with what the driver typed.
  function toCandidate(hit: TierHit, grade: 'exact' | 'street'): PickerCandidate {
    let city = hit.parts?.city ? String(hit.parts.city).trim() : '';
    let stateCode = stateCodeOf(hit.parts?.state);
    if ((!city || !stateCode) && hit.resolvedAddress) {
      const segs = hit.resolvedAddress.split(',').map((s) => s.trim());
      if (!city && segs.length >= 2) city = segs[segs.length - 2] ?? '';
      if (!stateCode && segs.length >= 1) {
        const m = (segs[segs.length - 1] ?? '').match(/^([A-Z]{2})\b/);
        if (m) stateCode = stateCodeOf(m[1]);
      }
    }
    return {
      ...hit,
      grade,
      stateCode,
      cityKey: `${city.toUpperCase()}|${stateCode ?? ''}`,
      clusterSize: 1,
    };
  }

  // Merge candidates within the consensus agreement distance
  // — the same place reported by several sources is ONE
  // candidate (its cluster size feeds the picker ordering).
  function clusterCandidates(cands: PickerCandidate[]): PickerCandidate[] {
    const out: PickerCandidate[] = [];
    for (const c of cands) {
      const host = out.find(
        (o) =>
          distMi(o.latitude, o.longitude, c.latitude, c.longitude) <=
          CONSENSUS_AGREE_MI,
      );
      if (host) {
        host.clusterSize++;
      } else {
        out.push({ ...c });
      }
    }
    return out;
  }

  // Esri, collecting EVERY exact candidate (the single-hit
  // tier returns only its first). Same gates as geocodeViaEsri.
  async function geocodeViaEsriMulti(
    query: string,
    want: ParsedAddress,
  ): Promise<TierHit[]> {
    const url =
      'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates' +
      `?SingleLine=${encodeURIComponent(query)}&countryCode=USA` +
      '&outFields=Match_addr,Addr_type,Postal,City,Region,Subregion' +
      '&maxLocations=5&f=json';
    const data = await fetchJsonTimeout(url, 15000);
    const candidates: any[] = Array.isArray(data?.candidates)
      ? data.candidates
      : [];
    const out: TierHit[] = [];
    for (const c of candidates) {
      const score = typeof c?.score === 'number' ? c.score : 0;
      if (score < 85) continue;
      const x = c?.location?.x;
      const y = c?.location?.y;
      if (typeof x !== 'number' || typeof y !== 'number') continue;
      if (!isFinite(x) || !isFinite(y)) continue;
      const type = String(c?.attributes?.Addr_type ?? '');
      if (!ESRI_ADDR_TYPES.includes(type)) continue;
      const lvl = matchLevel(
        String(c?.attributes?.Match_addr ?? c?.address ?? ''),
        want,
        null,
        c?.attributes?.City ?? c?.attributes?.Subregion ?? null,
        c?.attributes?.Region ?? null,
        c?.attributes?.Postal
          ? String(c.attributes.Postal).slice(0, 5)
          : null,
      );
      if (lvl !== 'exact') continue;
      const street =
        String(c?.attributes?.Match_addr ?? c?.address ?? '')
          .split(',')[0]
          ?.trim() || null;
      const parts = {
        street,
        city: c?.attributes?.City ?? null,
        state: c?.attributes?.Region ?? null,
        zip: c?.attributes?.Postal ? String(c.attributes.Postal) : null,
      };
      out.push({
        latitude: y,
        longitude: x,
        resolvedAddress: formatResolvedAddress(parts),
        rooftop: type === 'PointAddress' || type === 'Subaddress',
        parts,
      });
    }
    return out;
  }

  // Google, collecting every ROOFTOP / RANGE_INTERPOLATED
  // non-partial exact result. Same gates as geocodeViaGoogle.
  async function geocodeViaGoogleMulti(
    address: string,
    want: ParsedAddress,
  ): Promise<TierHit[]> {
    if (!GOOGLE_GEOCODE_KEY) return [];
    const url =
      'https://maps.googleapis.com/maps/api/geocode/json' +
      `?address=${encodeURIComponent(address)}` +
      '&components=country:US' +
      `&key=${encodeURIComponent(GOOGLE_GEOCODE_KEY)}`;
    const data = await fetchJsonTimeout(url, 15000);
    if (!data || data.status !== 'OK' || !Array.isArray(data.results)) {
      return [];
    }
    const out: TierHit[] = [];
    for (const r of data.results) {
      const loc = r?.geometry?.location;
      if (typeof loc?.lat !== 'number' || typeof loc?.lng !== 'number') {
        continue;
      }
      if (!isFinite(loc.lat) || !isFinite(loc.lng)) continue;
      const locType = String(r?.geometry?.location_type ?? '');
      if (locType !== 'ROOFTOP' && locType !== 'RANGE_INTERPOLATED') {
        continue;
      }
      if (r?.partial_match) continue;
      const comps: any[] = Array.isArray(r?.address_components)
        ? r.address_components
        : [];
      const comp = (type: string, short: boolean): string | null => {
        const c = comps.find(
          (x) => Array.isArray(x?.types) && x.types.includes(type),
        );
        if (!c) return null;
        const v = short ? c.short_name : c.long_name;
        return typeof v === 'string' && v ? v : null;
      };
      const city =
        comp('locality', false) ??
        comp('sublocality_level_1', false) ??
        comp('administrative_area_level_3', false);
      const lvl = matchLevel(
        String(r?.formatted_address ?? ''),
        want,
        comp('route', true),
        city,
        comp('administrative_area_level_1', true),
        comp('postal_code', true)?.slice(0, 5) ?? null,
        comp('street_number', true),
      );
      if (lvl !== 'exact') continue;
      out.push({
        latitude: loc.lat,
        longitude: loc.lng,
        resolvedAddress:
          String(r?.formatted_address ?? '')
            .replace(/,\s*(USA|United States)\s*$/i, '')
            .trim() || undefined,
        rooftop: locType === 'ROOFTOP',
        parts: {
          street:
            [comp('street_number', true), comp('route', false)]
              .filter(Boolean)
              .join(' ') || null,
          city,
          state: comp('administrative_area_level_1', true),
          zip: comp('postal_code', true),
        },
      });
    }
    return out;
  }

  // HERE, collecting every houseNumber exact item (the typed
  // query plus the bare parsed-address retry, as in the
  // single-hit tier — the bare form here carries no state,
  // because gathering is state-relaxed by design).
  async function geocodeViaHereMulti(
    address: string,
    want: ParsedAddress,
  ): Promise<TierHit[]> {
    const rawKey = Constants.expoConfig?.extra?.hereApiKey;
    const apiKey = typeof rawKey === 'string' ? rawKey.trim() : '';
    if (!apiKey) return [];
    const scan = async (q: string): Promise<TierHit[]> => {
      const url =
        'https://geocode.search.hereapi.com/v1/geocode' +
        `?q=${encodeURIComponent(q)}` +
        '&in=countryCode:USA' +
        '&limit=5' +
        `&apiKey=${encodeURIComponent(apiKey)}`;
      const data = await fetchJsonTimeout(url, 15000);
      if (!data || !Array.isArray(data.items)) return [];
      const out: TierHit[] = [];
      for (const it of data.items) {
        if (it?.resultType !== 'houseNumber') continue;
        const pos = it?.position;
        if (typeof pos?.lat !== 'number' || typeof pos?.lng !== 'number') {
          continue;
        }
        if (!isFinite(pos.lat) || !isFinite(pos.lng)) continue;
        const a = it?.address ?? {};
        const lvl = matchLevel(
          String(it?.title ?? ''),
          want,
          typeof a.street === 'string' ? a.street : null,
          typeof a.city === 'string' ? a.city : null,
          typeof a.stateCode === 'string'
            ? a.stateCode
            : typeof a.state === 'string'
              ? a.state
              : null,
          typeof a.postalCode === 'string' ? a.postalCode.slice(0, 5) : null,
          typeof a.houseNumber === 'string' ? a.houseNumber : null,
        );
        if (lvl !== 'exact') continue;
        out.push({
          latitude: pos.lat,
          longitude: pos.lng,
          resolvedAddress:
            (typeof a.label === 'string'
              ? a.label.replace(/,\s*(USA|United States)\s*$/i, '').trim()
              : '') || undefined,
          rooftop: true,
          parts: {
            street:
              [a.houseNumber, a.street].filter(Boolean).join(' ') || null,
            city: typeof a.city === 'string' ? a.city : null,
            state:
              typeof a.stateCode === 'string'
                ? a.stateCode
                : typeof a.state === 'string'
                  ? a.state
                  : null,
            zip: typeof a.postalCode === 'string' ? a.postalCode : null,
          },
        });
      }
      return out;
    };
    let out = await scan(address);
    if (want.house && want.streetQuery && want.city) {
      const bare = `${want.house} ${want.streetQuery}, ${want.city}${
        want.zip ? ` ${want.zip}` : ''
      }`;
      if (bare.toUpperCase() !== address.toUpperCase()) {
        out = [...out, ...(await scan(bare))];
      }
    }
    return out;
  }

  // Nominatim, collecting every 'exact'-validating result
  // (the single-hit tier keeps only its best-ranked one).
  async function geocodeViaNominatimMulti(
    address: string,
    want: ParsedAddress,
  ): Promise<TierHit[]> {
    const collect = (results: any[]): TierHit[] => {
      const out: TierHit[] = [];
      for (const it of results) {
        const a = it.address ?? {};
        const lvl = matchLevel(
          typeof it.display_name === 'string' ? it.display_name : '',
          want,
          a.road,
          a.city || a.town || a.village || a.hamlet,
          a.state ? String(a.state) : null,
          a.postcode ? String(a.postcode).slice(0, 5) : null,
          a.house_number ? String(a.house_number) : null,
        );
        if (lvl !== 'exact') continue;
        const latitude = parseFloat(it.lat as string);
        const longitude = parseFloat(it.lon as string);
        if (!isFinite(latitude) || !isFinite(longitude)) continue;
        const parts = {
          street:
            [a.house_number, a.road].filter(Boolean).join(' ') || null,
          city: a.city || a.town || a.village || a.hamlet || null,
          state: a.state ? String(a.state) : null,
          zip: a.postcode ? String(a.postcode) : null,
        };
        out.push({
          latitude,
          longitude,
          resolvedAddress: formatResolvedAddress(parts),
          parts,
        });
      }
      return out;
    };
    let out: TierHit[] = [];
    if (want.house && want.streetQuery && want.city && want.state) {
      const q =
        `street=${encodeURIComponent(`${want.house} ${want.streetQuery}`)}` +
        `&city=${encodeURIComponent(want.city)}&state=${want.state}` +
        (want.zip ? `&postalcode=${want.zip}` : '');
      const data = await fetchJsonTimeout(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=us&addressdetails=1&${q}`,
        15000,
        GEOCODE_UA,
      );
      if (Array.isArray(data)) out = [...out, ...collect(data)];
    }
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=us&addressdetails=1&q=${encodeURIComponent(
      address,
    )}`;
    const data = await fetchJsonTimeout(url, 20000, GEOCODE_UA);
    if (Array.isArray(data)) out = [...out, ...collect(data)];
    return out;
  }

  // Census, collecting every 'exact'-validating match (the
  // single-hit tier also accepts 'street' range hits for its
  // pin; the gather wants address-grade only).
  async function geocodeViaCensusMulti(
    address: string,
    want: ParsedAddress,
  ): Promise<TierHit[]> {
    const url = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=${encodeURIComponent(
      address,
    )}&benchmark=Public_AR_Current&format=json`;
    const data = await fetchJsonTimeout(url, 15000);
    const matches: any[] = Array.isArray(data?.result?.addressMatches)
      ? data.result.addressMatches
      : [];
    const out: TierHit[] = [];
    for (const m of matches) {
      const latitude = m?.coordinates?.y;
      const longitude = m?.coordinates?.x;
      if (typeof latitude !== 'number' || typeof longitude !== 'number') {
        continue;
      }
      if (!isFinite(latitude) || !isFinite(longitude)) continue;
      const comp = m?.addressComponents ?? {};
      const street = [comp.preDirection, comp.streetName, comp.suffixType]
        .filter(Boolean)
        .join(' ');
      const house =
        comp.fromAddress && comp.toAddress
          ? `${comp.fromAddress}-${comp.toAddress}`
          : comp.fromAddress
            ? String(comp.fromAddress)
            : null;
      const lvl = matchLevel(
        String(m?.matchedAddress ?? ''),
        want,
        street || null,
        comp.city ? String(comp.city) : null,
        comp.state ? String(comp.state) : null,
        comp.zip ? String(comp.zip).slice(0, 5) : null,
        house,
      );
      if (lvl !== 'exact') continue;
      const parts = {
        street: [want.house, street].filter(Boolean).join(' ') || null,
        city: comp.city ? String(comp.city) : null,
        state: comp.state ? String(comp.state) : null,
        zip: comp.zip ? String(comp.zip) : null,
      };
      out.push({
        latitude,
        longitude,
        resolvedAddress: formatResolvedAddress(parts),
        parts,
      });
    }
    return out;
  }

  // Photon, collecting every 'exact'-validating feature.
  async function geocodeViaPhotonMulti(
    query: string,
    want: ParsedAddress,
  ): Promise<TierHit[]> {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      query,
    )}&limit=5&lang=en`;
    const data = await fetchJsonTimeout(url, 12000, GEOCODE_UA);
    const features: any[] = Array.isArray(data?.features) ? data.features : [];
    const out: TierHit[] = [];
    for (const f of features) {
      const p = f?.properties ?? {};
      if (p.countrycode && p.countrycode !== 'US') continue;
      const coords = f?.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) continue;
      const longitude = Number(coords[0]);
      const latitude = Number(coords[1]);
      if (!isFinite(latitude) || !isFinite(longitude)) continue;
      const lvl = matchLevel(
        [p.housenumber, p.street, p.city, p.state, p.postcode]
          .filter(Boolean)
          .join(' '),
        want,
        p.street,
        p.city,
        null,
        p.postcode ? String(p.postcode).slice(0, 5) : null,
        p.housenumber ? String(p.housenumber) : null,
      );
      if (lvl !== 'exact') continue;
      const parts = {
        street:
          [p.housenumber, p.street].filter(Boolean).join(' ') || null,
        city: p.city ?? null,
        state: p.state ?? null,
        zip: p.postcode ? String(p.postcode) : null,
      };
      out.push({
        latitude,
        longitude,
        resolvedAddress: formatResolvedAddress(parts),
        parts,
      });
    }
    return out;
  }

  // Street-grade variants for the picker of last resort (the
  // street itself, house number unproven): Esri street types,
  // Photon street features, Nominatim street segments.
  async function geocodeViaEsriStreetMulti(
    query: string,
    want: ParsedAddress,
  ): Promise<TierHit[]> {
    const url =
      'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates' +
      `?SingleLine=${encodeURIComponent(query)}&countryCode=USA` +
      '&outFields=Match_addr,Addr_type,Postal,City,Region,Subregion' +
      '&maxLocations=5&f=json';
    const data = await fetchJsonTimeout(url, 15000);
    const candidates: any[] = Array.isArray(data?.candidates)
      ? data.candidates
      : [];
    const out: TierHit[] = [];
    for (const c of candidates) {
      const score = typeof c?.score === 'number' ? c.score : 0;
      if (score < 85) continue;
      const x = c?.location?.x;
      const y = c?.location?.y;
      if (typeof x !== 'number' || typeof y !== 'number') continue;
      if (!isFinite(x) || !isFinite(y)) continue;
      const type = String(c?.attributes?.Addr_type ?? '');
      const lvl = matchLevel(
        String(c?.attributes?.Match_addr ?? c?.address ?? ''),
        want,
        null,
        c?.attributes?.City ?? c?.attributes?.Subregion ?? null,
        c?.attributes?.Region ?? null,
        c?.attributes?.Postal
          ? String(c.attributes.Postal).slice(0, 5)
          : null,
      );
      // Build #54: a street-ONLY query (no house number)
      // classifies its street hits 'exact' in matchLevel —
      // there is no number for them to be exact ABOUT — so
      // the street tiers accept that level too when the
      // query carries no number. Numbered queries keep the
      // street-only filter exactly as before.
      if (lvl !== 'street' && !(lvl === 'exact' && !want.house)) continue;
      if (
        !ESRI_ADDR_TYPES.includes(type) &&
        type !== 'StreetName' &&
        type !== 'StreetMid'
      ) {
        continue;
      }
      const parts = {
        street:
          String(c?.attributes?.Match_addr ?? c?.address ?? '')
            .split(',')[0]
            ?.trim() || null,
        city: c?.attributes?.City ?? null,
        state: c?.attributes?.Region ?? null,
        zip: c?.attributes?.Postal ? String(c.attributes.Postal) : null,
      };
      out.push({
        latitude: y,
        longitude: x,
        resolvedAddress: formatResolvedAddress(parts),
        parts,
      });
    }
    return out;
  }

  async function geocodeViaPhotonStreetMulti(
    query: string,
    want: ParsedAddress,
  ): Promise<TierHit[]> {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      query,
    )}&limit=5&lang=en`;
    const data = await fetchJsonTimeout(url, 12000, GEOCODE_UA);
    const features: any[] = Array.isArray(data?.features) ? data.features : [];
    const out: TierHit[] = [];
    for (const f of features) {
      const p = f?.properties ?? {};
      if (p.countrycode && p.countrycode !== 'US') continue;
      const coords = f?.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) continue;
      const longitude = Number(coords[0]);
      const latitude = Number(coords[1]);
      if (!isFinite(latitude) || !isFinite(longitude)) continue;
      const lvl = matchLevel(
        [p.housenumber, p.street, p.city, p.state, p.postcode]
          .filter(Boolean)
          .join(' '),
        want,
        p.street,
        p.city,
        null,
        p.postcode ? String(p.postcode).slice(0, 5) : null,
        p.housenumber ? String(p.housenumber) : null,
      );
      // Build #54: a street-ONLY query (no house number)
      // classifies its street hits 'exact' in matchLevel —
      // there is no number for them to be exact ABOUT — so
      // the street tiers accept that level too when the
      // query carries no number. Numbered queries keep the
      // street-only filter exactly as before.
      if (lvl !== 'street' && !(lvl === 'exact' && !want.house)) continue;
      const parts = {
        street:
          [p.housenumber, p.street].filter(Boolean).join(' ') || null,
        city: p.city ?? null,
        state: p.state ?? null,
        zip: p.postcode ? String(p.postcode) : null,
      };
      out.push({
        latitude,
        longitude,
        resolvedAddress: formatResolvedAddress(parts),
        parts,
      });
    }
    return out;
  }

  async function geocodeViaNominatimStreetMulti(
    query: string,
    want: ParsedAddress,
  ): Promise<TierHit[]> {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=us&addressdetails=1&q=${encodeURIComponent(
      query,
    )}`;
    const data = await fetchJsonTimeout(url, 15000, GEOCODE_UA);
    if (!Array.isArray(data)) return [];
    const out: TierHit[] = [];
    for (const it of data) {
      const a = it.address ?? {};
      const lvl = matchLevel(
        typeof it.display_name === 'string' ? it.display_name : '',
        want,
        a.road,
        a.city || a.town || a.village || a.hamlet,
        a.state ? String(a.state) : null,
        a.postcode ? String(a.postcode).slice(0, 5) : null,
        a.house_number ? String(a.house_number) : null,
      );
      // Build #54: a street-ONLY query (no house number)
      // classifies its street hits 'exact' in matchLevel —
      // there is no number for them to be exact ABOUT — so
      // the street tiers accept that level too when the
      // query carries no number. Numbered queries keep the
      // street-only filter exactly as before.
      if (lvl !== 'street' && !(lvl === 'exact' && !want.house)) continue;
      const latitude = parseFloat(it.lat as string);
      const longitude = parseFloat(it.lon as string);
      if (!isFinite(latitude) || !isFinite(longitude)) continue;
      const parts = {
        street: a.road ?? want.streetQuery,
        city: a.city || a.town || a.village || a.hamlet || want.city,
        state: a.state ? String(a.state) : null,
        zip: a.postcode ? String(a.postcode) : null,
      };
      out.push({
        latitude,
        longitude,
        resolvedAddress: formatResolvedAddress(parts),
        parts,
      });
    }
    return out;
  }

  // The gather: every exact candidate the tiers can prove for
  // a street address, validated against a state-relaxed parse.
  // Commercial sources run first (two query forms each: the
  // address as typed, and the composed bare address with no
  // state in it — a typed wrong state must not hide the right
  // street from the sources either); the free tiers run only
  // when the commercial three found nothing at all, the same
  // discipline as the chain. perTier carries each consulted
  // tier's first hit for the consensus pick.
  async function gatherExactCandidates(
    address: string,
    want: ParsedAddress,
  ): Promise<{
    perTier: { tier: string; hit: TierHit | null }[];
    all: PickerCandidate[];
  }> {
    const composed =
      want.house && want.streetQuery && want.city
        ? `${want.house} ${want.streetQuery}, ${want.city}${
            want.zip ? ` ${want.zip}` : ''
          }`
        : address;
    const queries =
      composed.toUpperCase() === address.toUpperCase()
        ? [address]
        : [address, composed];
    const collect = async (
      fn: (q: string) => Promise<TierHit[]>,
    ): Promise<TierHit[]> => {
      const out: TierHit[] = [];
      for (const q of queries) out.push(...(await fn(q)));
      return out;
    };
    const [esriHits, googleHits, hereHits] = await Promise.all([
      collect((q) => geocodeViaEsriMulti(q, want)),
      collect((q) => geocodeViaGoogleMulti(q, want)),
      collect((q) => geocodeViaHereMulti(q, want)),
    ]);
    let perTier: { tier: string; hit: TierHit | null }[] = [
      { tier: 'here', hit: hereHits[0] ?? null },
      { tier: 'esri', hit: esriHits[0] ?? null },
      { tier: 'google', hit: googleHits[0] ?? null },
    ];
    let pooled: TierHit[] = [...hereHits, ...esriHits, ...googleHits];
    if (!pooled.length) {
      const [nomHits, cenHits, phoHits] = await Promise.all([
        geocodeViaNominatimMulti(address, want),
        geocodeViaCensusMulti(address, want),
        geocodeViaPhotonMulti(address, want),
      ]);
      perTier = [
        { tier: 'nominatim', hit: nomHits[0] ?? null },
        { tier: 'census', hit: cenHits[0] ?? null },
        { tier: 'photon', hit: phoHits[0] ?? null },
      ];
      pooled = [...nomHits, ...cenHits, ...phoHits];
    }
    return {
      perTier,
      all: clusterCandidates(pooled.map((h) => toCandidate(h, 'exact'))),
    };
  }

  // Street-grade candidates nationwide (right street + city,
  // house number unproven) — the picker's last resort before
  // "not found".
  async function gatherStreetCandidates(
    address: string,
    want: ParsedAddress,
  ): Promise<PickerCandidate[]> {
    if (!want.streetQuery) return [];
    const text = want.city ? `${want.streetQuery}, ${want.city}` : null;
    const [esri, photon, nomRaw, nomText] = await Promise.all([
      text ? geocodeViaEsriStreetMulti(text, want) : Promise.resolve([]),
      text ? geocodeViaPhotonStreetMulti(text, want) : Promise.resolve([]),
      geocodeViaNominatimStreetMulti(address, want),
      text
        ? geocodeViaNominatimStreetMulti(text, want)
        : Promise.resolve([]),
    ]);
    return clusterCandidates(
      [...esri, ...photon, ...nomRaw, ...nomText].map((h) =>
        toCandidate(h, 'street'),
      ),
    );
  }

  // Picker ordering (Build #54 mandate): the driver's GPS
  // state first — an ordering hint only, never a silent
  // override — then exact before street-grade, rooftop before
  // interpolated, and the most-corroborated cluster first.
  // The list prefers one candidate per distinct city+state
  // (that diversity is the point of the picker), capped at 3.
  function orderPickerCandidates(
    cands: PickerCandidate[],
    gpsState: string | null,
  ): PickerCandidate[] {
    const scored = cands.map((c, i) => ({ c, i }));
    scored.sort((a, b) => {
      const gpsA = gpsState && a.c.stateCode === gpsState ? 0 : 1;
      const gpsB = gpsState && b.c.stateCode === gpsState ? 0 : 1;
      if (gpsA !== gpsB) return gpsA - gpsB;
      const gradeA = a.c.grade === 'exact' ? 0 : 1;
      const gradeB = b.c.grade === 'exact' ? 0 : 1;
      if (gradeA !== gradeB) return gradeA - gradeB;
      const roofA = a.c.rooftop ? 0 : 1;
      const roofB = b.c.rooftop ? 0 : 1;
      if (roofA !== roofB) return roofA - roofB;
      if (b.c.clusterSize !== a.c.clusterSize) {
        return b.c.clusterSize - a.c.clusterSize;
      }
      return a.i - b.i;
    });
    const out: PickerCandidate[] = [];
    const seenCity = new Set<string>();
    for (const { c } of scored) {
      if (out.length >= 3) break;
      if (!seenCity.has(c.cityKey)) {
        seenCity.add(c.cityKey);
        out.push(c);
      }
    }
    if (out.length < 3) {
      for (const { c } of scored) {
        if (out.length >= 3) break;
        if (!out.includes(c)) out.push(c);
      }
    }
    return out;
  }

  function candidateToResult(
    c: PickerCandidate,
    want: ParsedAddress,
  ): GeocodeResult {
    return {
      latitude: c.latitude,
      longitude: c.longitude,
      streetNumber: want.house,
      approx: c.grade === 'street' ? 'street' : undefined,
      resolvedAddress: c.resolvedAddress,
      rooftop: c.rooftop,
    };
  }

  // The Build #39 facility treatment for a resolved point,
  // factored out of the old geocodeAddress so a direct pin
  // and a picker pick get exactly the same handling: the
  // verified facility NAME always attaches; the pin MOVES to
  // the facility point only when the address point is not
  // rooftop-grade.
  async function attachFacilityResult(
    address: string,
    want: ParsedAddress,
    point: {
      latitude: number;
      longitude: number;
      approx?: 'street' | 'city';
      resolvedAddress?: string;
      rooftop?: boolean;
    },
  ): Promise<GeocodeResult> {
    if (want.house) {
      const fac = await geocodeFacilityForAddress(address, want, point);
      if (fac) {
        const movePin = !point.rooftop;
        return {
          latitude: movePin ? fac.latitude : point.latitude,
          longitude: movePin ? fac.longitude : point.longitude,
          facilityName: fac.name,
          streetNumber: want.house,
          resolvedAddress: point.resolvedAddress,
          rooftop: point.rooftop,
        };
      }
    }
    return {
      latitude: point.latitude,
      longitude: point.longitude,
      streetNumber: want.house,
      approx: point.approx,
      resolvedAddress: point.resolvedAddress,
      rooftop: point.rooftop,
    };
  }

  // Build #54, ARCHITECTURE FLIP (Austin's directive, Dec 10,
  // 2026): GOOGLE FIRST. For a street address, Google
  // Geocoding's top result is the PRIMARY answer — the app's
  // own parser/consensus no longer sits in front
  // re-interpreting the query. This layer's only jobs:
  //   (1) sanity-check Google's top result against the typed
  //       query — street number, street name, city and state
  //       must all be present in the result (the 'exact'
  //       validation) and, when a state was typed, the
  //       result's state must BE that state; a typed ZIP must
  //       not contradict the result's ZIP;
  //   (2) when Google's own candidates disagree on city or
  //       state, show the picker;
  //   (3) fall back to the other engines (the gather +
  //       consensus + chain below) only when Google returns
  //       nothing usable.
  // Returns Google's exact candidates (state-relaxed
  // validation, ZIP-checked), best first — Google's own order.
  async function googleFirstCandidates(
    address: string,
    want: ParsedAddress,
  ): Promise<PickerCandidate[]> {
    let hits = await geocodeViaGoogleMulti(address, want);
    if (!hits.length && want.house && want.streetQuery && want.city) {
      // The bare parsed address, state-free — a facility
      // prefix in the typed text can starve Google the same
      // way it starved HERE in Build #52.
      const bare = `${want.house} ${want.streetQuery}, ${want.city}${
        want.zip ? ` ${want.zip}` : ''
      }`;
      if (bare.toUpperCase() !== address.toUpperCase()) {
        hits = await geocodeViaGoogleMulti(bare, want);
      }
    }
    const sane = hits.filter((h) => {
      // A typed ZIP the result contradicts kills the
      // candidate's sanity — everything else about it already
      // validated 'exact'.
      if (want.zip && h.parts?.zip && h.parts.zip.slice(0, 5) !== want.zip) {
        return false;
      }
      return true;
    });
    return clusterCandidates(sane.map((h) => toCandidate(h, 'exact')));
  }

  // Build #54 (suite find, Dec 10, 2026): a chain result may
  // PIN from the fallback layer only when it is exact-grade
  // AND, when a state was typed, its own resolved address
  // agrees with that state. The chain's street tier is not
  // state-gated the way the exact tiers are — left unchecked
  // it pinned a San Francisco street for a "California, MO"
  // query whose parse had been hijacked (the parser is fixed
  // too — see parseUsAddress — but the gate now refuses ANY
  // street/city-grade or cross-state chain pin on principle:
  // from the fallback, an inexact answer belongs in the
  // picker, never in a silent pin).
  function chainPinAcceptable(
    point: GeocodeResult,
    want: ParsedAddress,
  ): boolean {
    if (point.approx) return false;
    if (want.state) {
      const m = (point.resolvedAddress ?? '').match(
        /, ([A-Z]{2})(?: \d{5}(?:-\d{4})?)?$/,
      );
      if (m && m[1] !== want.state) return false;
    }
    return true;
  }

  // The fallback layer (job 3 above): the multi-engine
  // gather, the consensus, the strict chain and the street
  // picker — everything resolveAddressDetailed did before the
  // flip. seedCands are candidates an earlier stage already
  // proved (Google's out-of-state hits); they join any picker
  // this layer produces.
  async function fallbackResolve(
    address: string,
    want: ParsedAddress,
    gpsState: string | null,
    seedCands: PickerCandidate[],
  ): Promise<ResolveOutcome> {
    const relaxed: ParsedAddress = { ...want, state: null };
    const g = await gatherExactCandidates(address, relaxed);
    const all = clusterCandidates([...seedCands, ...g.all]);
    if (want.state) {
      const inState = all.filter((c) => c.stateCode === want.state);
      if (inState.length) {
        const perTierIn = g.perTier.filter(
          (t) => t.hit && stateCodeOf(t.hit.parts?.state) === want.state,
        );
        const consensus = pickConsensusHit(perTierIn);
        const point = consensus ?? inState[0];
        return {
          kind: 'pin',
          result: await attachFacilityResult(address, want, point),
        };
      }
      if (all.length) {
        // Candidates exist ONLY in other states. The strict
        // chain still gets its say first (its free tiers or
        // street fallback may hold an in-state answer the
        // gather missed) — a 'city' approximation from it is
        // the F2 centroid and is refused — then the driver
        // picks.
        try {
          const point = await geocodeAddressChain(address, want);
          if (chainPinAcceptable(point, want)) {
            return {
              kind: 'pin',
              result: await attachFacilityResult(address, want, point),
            };
          }
        } catch {
          // fall through to the picker
        }
        return {
          kind: 'picker',
          candidates: orderPickerCandidates(all, gpsState).map((c) =>
            candidateToResult(c, want),
          ),
        };
      }
      // No exact candidate anywhere: the strict chain (it may
      // still pin via its own paths), then street-grade
      // candidates as a picker, then not found.
      try {
        const point = await geocodeAddressChain(address, want);
        if (chainPinAcceptable(point, want)) {
          return {
            kind: 'pin',
            result: await attachFacilityResult(address, want, point),
          };
        }
      } catch {
        // fall through to the street picker
      }
      const streetCands = await gatherStreetCandidates(address, relaxed);
      if (streetCands.length) {
        return {
          kind: 'picker',
          candidates: orderPickerCandidates(streetCands, gpsState).map(
            (c) => candidateToResult(c, want),
          ),
        };
      }
      throw new Error('not found');
    }
    // No state typed: the picker whenever anything defensible
    // exists, GPS state ordering the list.
    if (all.length) {
      return {
        kind: 'picker',
        candidates: orderPickerCandidates(all, gpsState).map((c) =>
          candidateToResult(c, want),
        ),
      };
    }
    const streetCands = await gatherStreetCandidates(address, relaxed);
    if (streetCands.length) {
      return {
        kind: 'picker',
        candidates: orderPickerCandidates(streetCands, gpsState).map(
          (c) => candidateToResult(c, want),
        ),
      };
    }
    throw new Error('not found');
  }

  type ResolveOutcome =
    | { kind: 'pin'; result: GeocodeResult }
    | { kind: 'picker'; candidates: GeocodeResult[] };

  // Build #54: the resolution entry point the search handlers
  // call. Returns a PIN (one defensible answer) or a PICKER
  // (the candidates the driver chooses between) — the full
  // decision table lives in the block comment above the
  // gather. Throws 'not found' when nothing defensible exists.
  async function resolveAddressDetailed(
    address: string,
    gpsState: string | null,
  ): Promise<ResolveOutcome> {
    const want = parseUsAddress(address);
    if (!want.house) {
      // Bare city / place-name head of the old geocodeAddress,
      // unchanged: locality first, then the Esri place tier.
      const locality = await geocodeViaNominatimLocality(want);
      if (locality) {
        return {
          kind: 'pin',
          result: {
            latitude: locality.latitude,
            longitude: locality.longitude,
            resolvedLabel: locality.resolvedLabel,
          },
        };
      }
      const place = await geocodeViaEsriPlace(address, want);
      if (place) {
        return {
          kind: 'pin',
          result: {
            latitude: place.latitude,
            longitude: place.longitude,
            facilityName: place.name,
            resolvedLabel: place.resolvedLabel,
          },
        };
      }
      if (want.streetCore && !want.state) {
        // A numberless STREET query with no state ("Maddox
        // Simpson Parkway Lebanon"): the street exists in
        // exactly one Lebanon, but the app cannot know the
        // driver means that one — picker or not found, never
        // the silent pin the old chain produced here.
        const streetCands = await gatherStreetCandidates(address, {
          ...want,
          state: null,
        });
        if (streetCands.length) {
          return {
            kind: 'picker',
            candidates: orderPickerCandidates(streetCands, gpsState).map(
              (c) => candidateToResult(c, want),
            ),
          };
        }
        throw new Error('not found');
      }
      const point = await geocodeAddressChain(address, want);
      return {
        kind: 'pin',
        result: await attachFacilityResult(address, want, point),
      };
    }
    if (want.streetCore) {
      // GOOGLE FIRST (Austin's directive — see
      // googleFirstCandidates): Google's top result is the
      // primary answer when it passes the sanity check.
      const relaxed: ParsedAddress = { ...want, state: null };
      const gCands = await googleFirstCandidates(address, relaxed);
      if (want.state) {
        if (gCands.length && gCands[0].stateCode === want.state) {
          // Google's TOP result IS the typed address — street
          // number, street name, city and state all present
          // and agreeing. Pin it; no other engine is asked.
          return {
            kind: 'pin',
            result: await attachFacilityResult(address, want, gCands[0]),
          };
        }
        if (
          gCands.length &&
          gCands.some((c) => c.stateCode === want.state)
        ) {
          // Google's candidates disagree on state (its top is
          // elsewhere, but the typed state is among them) —
          // the driver picks from Google's own list.
          return {
            kind: 'picker',
            candidates: orderPickerCandidates(gCands, gpsState).map(
              (c) => candidateToResult(c, want),
            ),
          };
        }
        // Google returned nothing usable for the typed state
        // (nothing at all, or only other states' matches):
        // the other engines decide, with Google's candidates
        // seeded into any picker they produce.
        return fallbackResolve(address, want, gpsState, gCands);
      }
      // No state typed: Google's candidates, when it has any,
      // go to the picker as-is (a no-state street address is
      // ambiguous by definition); only an empty Google sends
      // the search to the other engines.
      if (gCands.length) {
        return {
          kind: 'picker',
          candidates: orderPickerCandidates(gCands, gpsState).map((c) =>
            candidateToResult(c, want),
          ),
        };
      }
      return fallbackResolve(address, want, gpsState, []);
    }
    const point = await geocodeAddressChain(address, want);
    return {
      kind: 'pin',
      result: await attachFacilityResult(address, want, point),
    };
  }

  // The pre-#54 single-answer entry point, kept as a thin
  // wrapper: a pin or a throw. The search handlers call
  // resolveAddressDetailed directly so a picker outcome is
  // never flattened into a fake "not found" for them.
  async function geocodeAddress(address: string): Promise<GeocodeResult> {
    const outcome = await resolveAddressDetailed(address, null);
    if (outcome.kind === 'pin') return outcome.result;
    throw new Error('not found');
  }

  // Build #52: pick the winning point from the commercial
  // tiers' exact hits. `entries` arrive in priority order
  // (here, esri, google). A pair of sources agreeing within
  // CONSENSUS_AGREE_MI corroborates a point — the higher-
  // priority member of the first agreeing pair wins. With no
  // agreement, the highest-priority lone hit wins: a single
  // strict-gated exact answer is still an address-level point,
  // and HERE's houseNumber data leads the priority order
  // because it is entrance-grade (see the chain's note).
  const CONSENSUS_AGREE_MI = 0.05;
  // Build #53: a follower pair may only override the leader
  // when the leader is FAR from the pair — a different place
  // entirely, not the same address measured from a different
  // spot on the parcel. The Lake City truck stop (suite case
  // 4) exposed the flaw: HERE's entrance-grade point sits
  // ~0.13 mi east of the Esri/Google parcel-centroid cluster,
  // and Google's own point jitters by ~0.06 mi between calls,
  // so whether the Esri+Google pair dipped under the 0.05 mi
  // agreement line — and outvoted the verified entrance
  // point — was a coin flip per search. Correlated sources
  // agreeing with EACH OTHER is not the corroboration the
  // pair rule was built for; a gross leader error (wrong
  // street, wrong town) is what it guards against, and those
  // are never a tenth of a mile.
  const CONSENSUS_LEADER_OVERRIDE_MI = 0.25;
  // Build #53 (second pass): agreement QUALITY is the other
  // half of the signal. Two independent sources placing a
  // rooftop-grade point within a hundred feet of each other
  // is true corroboration of a building — strong enough to
  // outvote the leader outright (the Knob Noster county-road
  // address, suite case 8: Esri and Google rooftops agree to
  // ~0.001 mi while HERE's rural point sits 0.25 mi down the
  // road). A LOOSE pair (same parcel, centroid-grade) only
  // overrides a leader that stands far away, per the rule
  // above.
  const CONSENSUS_TIGHT_AGREE_MI = 0.02;
  function pickConsensusHit(
    entries: { tier: string; hit: TierHit | null }[],
  ): TierHit | null {
    const hits = entries.filter(
      (e): e is { tier: string; hit: TierHit } => !!e.hit,
    );
    if (!hits.length) return null;
    const leader = hits[0].hit;
    const apart = (a: TierHit, b: TierHit) =>
      distMi(a.latitude, a.longitude, b.latitude, b.longitude);
    // A pair that includes the leader corroborates the leader.
    for (let j = 1; j < hits.length; j++) {
      if (apart(leader, hits[j].hit) <= CONSENSUS_AGREE_MI) return leader;
    }
    // Follower pairs: a tight pair wins outright; a loose
    // pair wins only when the leader is far from it (a
    // different place, not a different spot on the parcel);
    // otherwise the leader's point stands.
    for (let i = 1; i < hits.length; i++) {
      for (let j = i + 1; j < hits.length; j++) {
        const pairDist = apart(hits[i].hit, hits[j].hit);
        if (pairDist <= CONSENSUS_TIGHT_AGREE_MI) return hits[i].hit;
        if (
          pairDist <= CONSENSUS_AGREE_MI &&
          apart(leader, hits[i].hit) > CONSENSUS_LEADER_OVERRIDE_MI
        ) {
          return hits[i].hit;
        }
      }
    }
    return leader;
  }

  // The address chain proper (tiers in order, first validated
  // hit wins; throws 'not found'). Split out of geocodeAddress
  // in Build #39 so the facility check can refine its result.
  async function geocodeAddressChain(
    address: string,
    want: ParsedAddress,
  ): Promise<{
    latitude: number;
    longitude: number;
    // Build #55: set when the pin is an APPROXIMATION of the
    // searched address — 'street' (right street, house number
    // dropped) or 'city' (city center, last resort). Absent =
    // an exact-tier hit. The destination card reads it to
    // label the pin honestly.
    approx?: 'street' | 'city';
    // Build #52: the winning tier's full resolved address (or,
    // for the fallbacks, the closest match's label).
    resolvedAddress?: string;
    // Build #52: rooftop-grade provenance (see TierHit).
    rooftop?: boolean;
  }> {
    // Build #52 (Austin, Dec 9, 2026 — "I need the entire
    // country to be correct when I put in a address"): the
    // exact tiers no longer run as a first-answer-wins ladder.
    // Measured live against the address-pin acceptance suite,
    // each commercial source is the best on some addresses
    // and off by 0.1–0.2 mi on others (Esri dead-on for
    // Maddox Simpson Pkwy but 0.12 mi off at the Lake City
    // truck stop; HERE houseNumber dead-on there and at
    // McCurdy Rd; Google between them) — a ladder ships
    // whichever point its first tier happens to hold. The
    // three commercial sources now answer IN PARALLEL and
    // pickConsensusHit decides: a point two sources agree on
    // (<= 0.05 mi) beats any lone answer; with no agreement,
    // HERE's houseNumber point leads (entrance-grade), then
    // Esri's, then Google's. All three keep their own strict
    // gates (Esri score >= 85 + exact types, Google ROOFTOP /
    // RANGE_INTERPOLATED with partial matches rejected, HERE
    // houseNumber only — every hit matchLevel-'exact').
    // Only when all three miss do the free tiers run, in the
    // historical order: Nominatim, Census (rural TIGER
    // ranges), Photon.
    const [esriHit, googleHit, hereHit] = await Promise.all([
      geocodeViaEsri(address, want, false),
      geocodeViaGoogle(address, want),
      geocodeViaHere(address, want),
    ]);
    const consensus = pickConsensusHit([
      { tier: 'here', hit: hereHit },
      { tier: 'esri', hit: esriHit },
      { tier: 'google', hit: googleHit },
    ]);
    if (consensus) return consensus;
    const nominatim = await geocodeViaNominatim(address, want);
    if (nominatim) return nominatim;
    const census = await geocodeViaCensus(address, want);
    if (census) return census;
    const photon = await geocodeViaPhoton(address, want, false);
    if (photon) return photon;
    // Street-level fallback: same street, house number dropped.
    if (want.streetQuery && want.city && want.state) {
      const streetText = `${want.streetQuery}, ${want.city}, ${want.state}${
        want.zip ? ` ${want.zip}` : ''
      }`;
      const esriStreet = await geocodeViaEsri(streetText, want, true);
      if (esriStreet) return { ...esriStreet, approx: 'street' as const };
      const photonStreet = await geocodeViaPhoton(streetText, want, true);
      if (photonStreet) return { ...photonStreet, approx: 'street' as const };
      const nominatimStreet = await geocodeViaNominatimStreet(want);
      if (nominatimStreet) {
        return { ...nominatimStreet, approx: 'street' as const };
      }
      // Build #53: one more street-level attempt — the raw
      // typed address through Nominatim free-text — before
      // the city centroid. The fallback's promise is that a
      // town-center pin only ever lands when NO street-level
      // candidate exists anywhere; the Dec 10 field failure
      // reached the centroid with the right street sitting in
      // this pass's results, discarded by the exact tier's
      // rank gate.
      const nominatimStreetRaw = await geocodeViaNominatimStreetRaw(
        address,
        want,
      );
      if (nominatimStreetRaw) {
        return { ...nominatimStreetRaw, approx: 'street' as const };
      }
      // Build #54: the city-centroid last resort that used to
      // land here is GONE for street queries. Verified for
      // Lebanon IN: Edwards Dr exists in NONE of the free road
      // databases, so even the street misses — and through #53
      // the chain then pinned the city center, which is
      // exactly the F2 failure shape (a town pin wearing the
      // address's name) whenever the exact tiers also missed.
      // A street that resolves nowhere is now a picker /
      // not-found outcome in resolveAddressDetailed.
    }
    // A query with NO street at all that still reaches the
    // chain (locality + place tiers already missed) may
    // resolve as the city itself — that is what a bare city
    // search means, and it lands labeled approx 'city'.
    if (!want.streetQuery && want.city && want.state) {
      const city = await geocodeViaNominatimCity(want);
      if (city) return { ...city, approx: 'city' as const };
    }
    throw new Error('not found');
  }

  // Build #54: the driver's current state for the picker's
  // ordering hint — the OFFLINE polygon lookup (stateAbbrAt,
  // the IFTA boundaries) over the live position, cached for
  // five minutes. No network, no reverse-geocode call; null
  // when there's no position yet (the picker then orders by
  // grade alone). Ordering only — never a filter, never an
  // override (see resolveAddressDetailed).
  function currentGpsState(): string | null {
    const now = Date.now();
    if (now - gpsStateRef.current.at < 5 * 60 * 1000) {
      return gpsStateRef.current.state;
    }
    const pos = displayPos ?? myPos;
    if (!pos) return gpsStateRef.current.state;
    const state = stateAbbrAt(pos.latitude, pos.longitude);
    gpsStateRef.current = { state, at: now };
    return state;
  }

  // Build #54: apply the driver's picker tap. A numbered
  // exact candidate gets the same facility treatment a direct
  // pin gets (attachFacilityResult) before it lands; a
  // street-grade candidate lands as-is with its honest
  // approx flag.
  async function pickDestCandidate(candidate: GeocodeResult) {
    const pending = destPicker;
    if (!pending) return;
    setDestPicker(null);
    const want = parseUsAddress(pending.query);
    let r = candidate;
    if (want.house && candidate.approx !== 'street') {
      try {
        r = await attachFacilityResult(pending.query, want, candidate);
      } catch {
        r = candidate;
      }
    }
    if (pending.context === 'via') {
      setViaDest({
        id: `via-${r.latitude},${r.longitude}`,
        name: pending.query,
        latitude: r.latitude,
        longitude: r.longitude,
        facilityName: r.facilityName,
        streetNumber: r.streetNumber ?? undefined,
        resolvedLabel: r.resolvedLabel,
        approx: r.approx,
        resolvedAddress: r.resolvedAddress,
      });
    } else {
      applySearchPlace({
        id: `search-${r.latitude},${r.longitude}`,
        name: pending.query,
        latitude: r.latitude,
        longitude: r.longitude,
        facilityName: r.facilityName,
        streetNumber: r.streetNumber ?? undefined,
        resolvedLabel: r.resolvedLabel,
        approx: r.approx,
        resolvedAddress: r.resolvedAddress,
      });
    }
  }

  async function searchViaAddress() {
    const address = viaQuery.trim();
    if (!address || viaSearching) return;
    setViaSearching(true);
    setLocationError(null);
    Keyboard.dismiss();
    try {
      const outcome = await resolveAddressDetailed(
        address,
        currentGpsState(),
      );
      if (outcome.kind === 'picker') {
        setDestPicker({
          context: 'via',
          query: address,
          candidates: outcome.candidates,
        });
        return;
      }
      const r = outcome.result;
      setViaDest({
        id: `via-${r.latitude},${r.longitude}`,
        name: address,
        latitude: r.latitude,
        longitude: r.longitude,
        facilityName: r.facilityName,
        streetNumber: r.streetNumber ?? undefined,
        resolvedLabel: r.resolvedLabel,
        approx: r.approx,
        resolvedAddress: r.resolvedAddress,
      });
    } catch {
      setLocationError('Stop address not found. Check it and try again.');
    } finally {
      setViaSearching(false);
    }
  }

  // Mic button: tap, say a place ("Dallas Texas"), and the words land in
  // the search box and run the same geocode flow as typing them.
  async function startVoiceSearch() {
    if (listening) {
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {}
      return;
    }
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        setLocationError('Voice search is not available on this phone.');
        return;
      }
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) {
        setLocationError(
          'Voice search needs microphone permission. Allow it when asked, or type the address instead.',
        );
        return;
      }
      setLocationError(null);
      Keyboard.dismiss();
      ExpoSpeechRecognitionModule.start({
        lang: 'en-US',
        interimResults: true,
        continuous: false,
        maxAlternatives: 1,
      });
    } catch {
      setLocationError('Voice search could not start. Type the address instead.');
    }
  }

  // Land a chosen place on the map: destination card, marker, the
  // works — shared by typed search and autocomplete taps.
  function applySearchPlace(place: SavedPlace) {
    setSuggestions([]);
    setSearchResult(place);
    setSelected(null);
    setSavedOpen(false);
    setTruckOpen(false);
    clearRoute();
    flyTo(place.latitude, place.longitude);
  }

  // Autocomplete lookup (debounced by handleQueryChange). Results
  // shorten Nominatim's long display names to the first three parts.
  // Build #22: the suggestions share the geocoder's gaps (a full
  // address like the Lebanon one returned NOTHING while typing),
  // so when Nominatim comes up empty for a full-looking address,
  // the Esri + Photon tiers fill the list instead.
  async function fetchSuggestions(text: string) {
    const seq = ++suggestSeqRef.current;
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=us&addressdetails=1&q=${encodeURIComponent(
        text,
      )}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const r = await fetch(url, {
          headers: { 'User-Agent': 'HammerLaneCo/1.0 (Android trucker app)' },
          signal: controller.signal,
        });
        if (!r.ok) return;
        const results = (await r.json()) as any[];
        if (seq !== suggestSeqRef.current) return;
        const places: SavedPlace[] = [];
        for (const item of results) {
          const latitude = parseFloat(item.lat as string);
          const longitude = parseFloat(item.lon as string);
          if (!isFinite(latitude) || !isFinite(longitude)) continue;
          const display =
            typeof item.display_name === 'string' ? item.display_name : '';
          const name = display
            .split(',')
            .slice(0, 3)
            .map((s: string) => s.trim())
            .filter(Boolean)
            .join(', ');
          if (!name) continue;
          places.push({
            id: `sugg-${latitude},${longitude}`,
            name,
            latitude,
            longitude,
            // Build #40: Nominatim's address details carry the
            // house number — carry it onto the place so the pin
            // and the flag can show it (through #39 suggestion
            // picks carried NO label info and the flag flew
            // bare for the whole route).
            streetNumber: item.address?.house_number
              ? String(item.address.house_number)
              : undefined,
          });
        }
        if (places.length > 0) {
          setSuggestions(places);
          return;
        }
        // Widened fallback: only for full-looking addresses (house
        // number + city/state) — partial typing stays Nominatim-only
        // so the list doesn't churn while he types.
        const want = parseUsAddress(text);
        // Build #23 (item 6a): a numberless query with a city +
        // state reads as a place name — offer the Esri place hit
        // as a suggestion ("Newcold Lebanon Indiana" types to the
        // warehouse, not silence).
        if (!want.house && want.city && want.state) {
          const poi = await geocodeViaEsriPlace(text, want);
          if (seq !== suggestSeqRef.current) return;
          if (poi) {
            setSuggestions([
              {
                id: `sugg-${poi.latitude},${poi.longitude}`,
                // Build #39: the verified place name when the
                // tier returned one — the suggestion reads as
                // the warehouse, not the raw typed string.
                name: poi.name ?? text,
                latitude: poi.latitude,
                longitude: poi.longitude,
                facilityName: poi.name,
              },
            ]);
          }
          return;
        }
        if (!want.house || !want.city || !want.state) return;
        const fill: SavedPlace[] = [];
        const esri = await geocodeViaEsri(text, want, false);
        if (esri) {
          fill.push({
            id: `sugg-${esri.latitude},${esri.longitude}`,
            name: text,
            latitude: esri.latitude,
            longitude: esri.longitude,
            // Build #40: the parsed house number rides along.
            streetNumber: want.house,
          });
        }
        if (seq !== suggestSeqRef.current) return;
        if (fill.length === 0) {
          const photon = await geocodeViaPhoton(text, want, false);
          if (photon) {
            fill.push({
              id: `sugg-${photon.latitude},${photon.longitude}`,
              name: text,
              latitude: photon.latitude,
              longitude: photon.longitude,
              // Build #40: the parsed house number rides along.
              streetNumber: want.house,
            });
          }
        }
        if (seq !== suggestSeqRef.current) return;
        if (fill.length > 0) setSuggestions(fill);
      } finally {
        clearTimeout(timer);
      }
    } catch {}
  }

  function handleQueryChange(text: string) {
    setQuery(text);
    // Build #33: clearing the search text brings the previous-
    // addresses list back (it hides while typing / after a pick).
    if (text.trim().length === 0) setRecentsDismissed(false);
    if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current);
    if (text.trim().length < 4) {
      setSuggestions([]);
      return;
    }
    suggestTimerRef.current = setTimeout(() => {
      void fetchSuggestions(text.trim());
    }, 450);
  }

  function applySuggestion(place: SavedPlace) {
    setQuery(place.name);
    Keyboard.dismiss();
    applySearchPlace(place);
  }

  async function searchAddress(addressOverride?: string) {
    const address = (addressOverride ?? query).trim();
    if (!address || searching) return;
    setSearching(true);
    setLocationError(null);
    Keyboard.dismiss();
    try {
      const outcome = await resolveAddressDetailed(
        address,
        currentGpsState(),
      );
      if (outcome.kind === 'picker') {
        // Build #54: ambiguous — the driver chooses before any
        // pin is set (see destPicker's render below).
        setDestPicker({
          context: 'main',
          query: address,
          candidates: outcome.candidates,
        });
        return;
      }
      const r = outcome.result;
      applySearchPlace({
        id: `search-${r.latitude},${r.longitude}`,
        name: address,
        latitude: r.latitude,
        longitude: r.longitude,
        facilityName: r.facilityName,
        streetNumber: r.streetNumber ?? undefined,
        resolvedLabel: r.resolvedLabel,
        approx: r.approx,
        resolvedAddress: r.resolvedAddress,
      });
    } catch (e) {
      setLocationError(
        e instanceof Error && e.message === 'not found'
          ? 'Address not found. Check it and try again.'
          : 'Search failed. Check your connection and try again.',
      );
    } finally {
      setSearching(false);
    }
  }

  // Reverse geocode for a dropped pin, through the same Nominatim
  // service the address search uses. Best-effort and quick (8s cap):
  // any failure or empty answer returns null and the pin keeps its
  // "Dropped pin" label — the pin card never waits on this lookup.
  async function reverseGeocodePin(
    latitude: number,
    longitude: number,
  ): Promise<string | null> {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const r = await fetch(url, {
        headers: { 'User-Agent': 'HammerLaneCo/1.0 (Android trucker app)' },
        signal: controller.signal,
      });
      if (!r.ok) return null;
      const data: any = await r.json();
      const a = data?.address ?? {};
      const road = [a.house_number, a.road].filter(Boolean).join(' ');
      const town = a.city || a.town || a.village || a.county || '';
      const short = [road, town, a.state].filter(Boolean).join(', ');
      if (short) return short;
      const display =
        typeof data?.display_name === 'string' ? data.display_name : '';
      const firstTwo = display
        .split(',')
        .slice(0, 2)
        .map((s: string) => s.trim())
        .filter(Boolean)
        .join(', ');
      return firstTwo || null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  // Build #35 (note 4): hold-to-pin helpers — see holdPinRef.
  // cancelHoldPin runs on any tap, drag, or fresh long-press:
  // a hold only completes while the finger stays down on the
  // same spot, which is the whole point (a bump in the cab
  // must not reroute the truck).
  function cancelHoldPin() {
    if (holdPinRef.current) {
      clearTimeout(holdPinRef.current.timer);
      holdPinRef.current = null;
    }
    setHoldHint(false);
  }

  function startHoldPin(latitude: number, longitude: number) {
    cancelHoldPin();
    const timer = setTimeout(() => {
      const held = holdPinRef.current;
      holdPinRef.current = null;
      setHoldHint(false);
      if (held) dropPin(held.latitude, held.longitude);
    }, 1500);
    holdPinRef.current = { latitude, longitude, timer };
    setHoldHint(true);
  }

  // Press-and-hold the map. Three cases (build #24, item 11
  // rework — the old version ignored holds during navigation and
  // cleared any planned route):
  // 1. A route/destination is active: the hold MOVES the
  //    destination to the pressed point and replans to that exact
  //    spot — Larry's address pin lands near the dock, not on it,
  //    and the hold is how he puts the endpoint where he actually
  //    has to go. The address label is kept for reference
  //    (routeDestNameRef is untouched). This replaces the
  //    endpoint; the amber tap-to-set Check-in point is a
  //    separate saved marker and stays as-is.
  // 2. An address card is up but nothing is routed yet: the hold
  //    moves THAT pin (name kept), so Truck route / Start route
  //    then route to the pressed point.
  // 3. Nothing is up: the classic dropped pin + destination card
  //    (Save / Truck route / Start route ride the searchResult
  //    state, marker included).
  // A plain tap or pan never drops a pin; the map's onPress only
  // clears selections.
  function dropPin(latitude: number, longitude: number) {
    if (!isFinite(latitude) || !isFinite(longitude)) return;
    if (routeDestRef.current) {
      void moveDestinationTo(latitude, longitude);
      return;
    }
    if (searchResult) {
      setSearchResult({ ...searchResult, latitude, longitude });
      setSelected(null);
      setSelectedPoi(null);
      setLocationError(null);
      Keyboard.dismiss();
      return;
    }
    const pin: SavedPlace = {
      id: `pin-${latitude},${longitude}`,
      name: 'Dropped pin',
      latitude,
      longitude,
    };
    setSearchResult(pin);
    setSelected(null);
    setSelectedPoi(null);
    setSavedOpen(false);
    setTruckOpen(false);
    clearRoute();
    setLocationError(null);
    Keyboard.dismiss();
    // Name the pin from the map data if we can. If the lookup comes
    // back empty, or the pin was closed/replaced meanwhile, leave the
    // card exactly as it is.
    void reverseGeocodePin(latitude, longitude).then((label) => {
      if (!label) return;
      setSearchResult((cur) =>
        cur && cur.id === pin.id ? { ...cur, name: label } : cur,
      );
    });
  }

  // Build #24 (item 11): replan to a long-pressed point as the new
  // destination. Origin is the truck's current position (the
  // smoothed badge position while navigating), falling back to the
  // last plan's origin when no fix exists yet. Mid-navigation the
  // replan rides planRoute's reroute path, so nav restarts on the
  // new route hands-free; a planned-but-not-started route just
  // re-frames. Stops on the way are kept — only the endpoint
  // moves.
  async function moveDestinationTo(latitude: number, longitude: number) {
    const origin =
      badgePosRef.current ??
      myPos ??
      (lastPlanRef.current
        ? {
            latitude: lastPlanRef.current.fromLat,
            longitude: lastPlanRef.current.fromLng,
          }
        : null);
    if (!origin) {
      setLocationError('No position yet — can’t move the destination.');
      return;
    }
    const navigating = navIndexRef.current !== null;
    const ok = await planRoute(
      origin.latitude,
      origin.longitude,
      latitude,
      longitude,
      navigating,
    );
    if (ok) {
      showWeighAlert('📍 Destination moved to your pin');
      if (navigating) {
        speak('Destination moved. New route.', { stopFirst: false });
      }
    } else {
      setLocationError('Couldn’t reroute to the new pin — destination unchanged.');
    }
  }

  // Pin-card action: save this dropped pin as the check-in point
  // for the working destination. The point is the driver's own mark
  // (constants/checkin.ts), remembered on-device; it plants the
  // second flag immediately and on every later route to the same
  // destination.
  function setCheckInFromPin(pin: SavedPlace) {
    const dest = destContextRef.current;
    if (!dest) return;
    const point: CheckInPoint = {
      key: checkInKey(dest.latitude, dest.longitude, dest.name),
      destLatitude: dest.latitude,
      destLongitude: dest.longitude,
      destName: dest.name,
      latitude: pin.latitude,
      longitude: pin.longitude,
      at: Date.now(),
    };
    const next = upsertCheckIn(checkInsRef.current, point);
    checkInsRef.current = next;
    setCheckIns(next);
    void saveCheckIns(next);
    setCheckInFlag({
      key: point.key,
      latitude: point.latitude,
      longitude: point.longitude,
    });
  }

  // Build #40 (item 3b): save the check-in from RIGHT HERE —
  // Austin's own GPS spot, claimed for the working destination
  // in one tap. Through #39 the only way in was dropping a pin,
  // which clears the route he just drove — at the gate, at
  // night, that flow was never going to happen. This is the
  // same driver-saved mark (constants/checkin.ts), planted from
  // the arrival prompt / destination card instead of a pin: the
  // point is where HE is standing when he taps. (The separate
  // truck-entrance SUGGESTION below never writes to this store
  // unless he taps "Save as check-in" on it.)
  function saveCheckInHere() {
    const pos = displayPos ?? myPos;
    if (!pos || !destContextRef.current) return;
    setCheckInFromPin({
      id: `here-${pos.latitude},${pos.longitude}`,
      name: destContextRef.current.name ?? 'Destination',
      latitude: pos.latitude,
      longitude: pos.longitude,
    });
    setCheckInPromptOffKey(destContextKey);
  }

  // Build #40 (item 3c): convert the truck-entrance suggestion
  // into his saved check-in — one tap from the suggestion card.
  // From this moment the point is HIS mark (amber flag, saved
  // wins), and the suggestion machinery stands down for this
  // destination.
  function saveEntranceSuggestion() {
    const s = entranceSuggestion;
    const dest = destContextRef.current;
    if (!s || !dest) return;
    setCheckInFromPin({
      id: `suggested-${s.latitude},${s.longitude}`,
      name: dest.name ?? 'Destination',
      latitude: s.latitude,
      longitude: s.longitude,
    });
    setEntranceSuggestion(null);
  }

  // Build #40 (item 3c): "Not here" — the suggestion is wrong
  // for this destination; suppress it PERMANENTLY (persisted)
  // and clear it now. The destination can still get a check-in
  // the normal way (his own point) at any time.
  function dismissEntranceSuggestion() {
    const s = entranceSuggestion;
    if (!s) return;
    const next = Array.from(
      new Set([...entranceSuppressionsRef.current, s.key]),
    );
    entranceSuppressionsRef.current = next;
    setEntranceSuppressions(next);
    void saveEntranceSuppressions(next);
    setEntranceSuggestion(null);
  }

  // Pin-card action: forget the saved check-in for the working
  // destination. While a route to it is up, resolve again (which
  // now simply clears the flag — there is no other source).
  function clearCheckInForDest() {
    const dest = destContextRef.current;
    if (!dest) return;
    const next = removeCheckIn(
      checkInsRef.current,
      dest.latitude,
      dest.longitude,
      dest.name,
    );
    checkInsRef.current = next;
    setCheckIns(next);
    void saveCheckIns(next);
    if (routeCoordsRef.current.length > 1) {
      resolveCheckInRef.current(dest);
    } else {
      setCheckInFlag(null);
    }
  }

  // Keep the speech-result handler pointed at the latest searchAddress.
  useEffect(() => {
    searchByTextRef.current = (text: string) => {
      void searchAddress(text);
    };
  });

  function isSaved(place: SavedPlace) {
    return savedPlaces.some(
      (p) => p.latitude === place.latitude && p.longitude === place.longitude,
    );
  }

  function savePlace(place: SavedPlace) {
    if (isSaved(place)) return;
    const entry: SavedPlace = {
      id: `saved-${Date.now()}`,
      name: place.name,
      latitude: place.latitude,
      longitude: place.longitude,
    };
    persistSaved([entry, ...savedPlaces]);
    setSearchResult(null);
    setSavedOpen(true);
  }

  // Build #21: Set home / clear home for the "Route home" shortcut.
  // The place comes from the open address/pin card; the record is
  // saved on-device only (constants/home.ts) and never leaves the
  // phone. Feedback rides the location-error line, the same channel
  // the card area already uses for plain-language messages.
  function setHomeFromPlace(place: SavedPlace) {
    const home: HomePlace = makeHomePlace(
      place.latitude,
      place.longitude,
      place.name,
    );
    homePlaceRef.current = home;
    setHomePlace(home);
    void saveHome(home);
    setLocationError(
      'Home saved on this phone. Long-press the app icon to place the "Route home" button on your home screen.',
    );
  }

  function clearHomePlace() {
    homePlaceRef.current = null;
    setHomePlace(null);
    void clearHome();
    setLocationError('Home cleared. The "Route home" button will ask you to set it again.');
  }

  function deletePlace(id: string) {
    persistSaved(savedPlaces.filter((p) => p.id !== id));
  }

  function openSaved(place: SavedPlace) {
    setSearchResult(place);
    setSelected(null);
    setSavedOpen(false);
    flyTo(place.latitude, place.longitude);
  }

  // Drive stats row (MPH / miles left / ETA / arrive) — shared by the
  // slim navigation strip and the full steps panel.
  function renderDriveStats() {
    return (
      <View style={styles.driveStats}>
        <View style={styles.driveStat}>
          <Text
            style={styles.driveStatValue}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}>
            {speedMph !== null ? speedMph : '–'}
          </Text>
          <Text style={styles.driveStatLabel} numberOfLines={1}>
            MPH
          </Text>
        </View>
        <View style={styles.driveStat}>
          <Text
            style={styles.driveStatValue}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}>
            {navRemain
              ? navRemain.miles < 0.1
                ? `${Math.max(0, Math.round(navRemain.miles * 5280))}`
                : `${navRemain.miles.toFixed(1)}`
              : '–'}
          </Text>
          <Text style={styles.driveStatLabel} numberOfLines={1}>
            {navRemain && navRemain.miles < 0.1 ? 'FT LEFT' : 'MI LEFT'}
          </Text>
        </View>
        <View style={styles.driveStat}>
          <Text
            style={styles.driveStatValue}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}>
            {navRemain
              ? navRemain.minutes >= 60
                ? `${Math.floor(navRemain.minutes / 60)}h ${navRemain.minutes % 60}m`
                : `${navRemain.minutes} min`
              : '–'}
          </Text>
          <Text style={styles.driveStatLabel} numberOfLines={1}>
            ETA
          </Text>
        </View>
        <View style={styles.driveStat}>
          <Text
            style={styles.driveStatValue}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}>
            {navRemain ? navRemain.arriveLabel : '–'}
          </Text>
          <Text style={styles.driveStatLabel} numberOfLines={1}>
            ARRIVE
          </Text>
        </View>
      </View>
    );
  }

  // POI markers. The OSM cache is nationwide (GPS + viewport +
  // corridor loads all merge into it), so pins render only for the
  // region actually on screen — padded a touch so they don't pop at
  // the edges mid-pan. Bundled datasets are local data: they show for
  // the visible region, along the planned route's corridor, or (before
  // the map has reported a region) within 75 miles of the focus point.
  // "Along my route" narrows everything to the route line.
  function inView(lat: number, lng: number, padFrac = 0.25): boolean {
    const b = viewBounds;
    if (!b) return true;
    const latPad = (b.north - b.south) * padFrac;
    let lngSpan = b.east - b.west;
    if (lngSpan < 0) lngSpan += 360;
    const lngPad = lngSpan * padFrac;
    if (lat < b.south - latPad || lat > b.north + latPad) return false;
    let off = lng - b.west;
    if (off < -180) off += 360;
    if (off > 180) off -= 360;
    return off >= -lngPad && off <= lngSpan + lngPad;
  }

  const bundledStopMarkers = useMemo(() => {
    const route = routeCoords.length >= 2 ? getActiveRoute() : null;
    // Build #32 (item 7): while NAVIGATING, the truck stops on
    // his route show with their brand badges whether or not the
    // Truck Stops layer toggle is on — Austin, Nov 20: "all the
    // little icons put those on the map, on my route, that way I
    // can see all the truck stops." Off-route browsing still
    // honors the toggle exactly as before.
    const navigating = navIndex !== null && route !== null;
    if (!poiLayers?.stops && !navigating) return [];
    const b = viewBounds;
    const center = b
      ? {
          latitude: (b.south + b.north) / 2,
          longitude: (b.west + b.east) / 2,
        }
      : poiFocus();
    // Build #33 (corridor perf fix — the prime suspect in Build
    // #32's nav-time "glitching"): #32 projected EVERY one of the
    // 7,722 bundled stops onto the route on every memo run, and
    // myPos in the deps meant that reran ~once a second while
    // moving (worst case ~15M haversine calls per pass). Now:
    //  (1) a coarse lat/lng box around the route (bbox expanded
    //      by the corridor tolerance) pre-filters the stops —
    //      only stops inside the box ever pay for a projection;
    //  (2) corridor badges are capped to stops AHEAD within the
    //      next ~50 route-miles of the truck (plus a 2-mile grace
    //      behind), not the whole remaining route;
    //  (3) myPos is OUT of the memo deps — the truck's along-route
    //      position is read once per run for the ahead window,
    //      and the memo recomputes on route / viewBounds changes
    //      only (the follow camera moves viewBounds as he drives,
    //      so the window still advances with him).
    let corridor: {
      minLat: number;
      maxLat: number;
      minLng: number;
      maxLng: number;
      truckAlongMi: number;
    } | null = null;
    if (route) {
      let minLat = Infinity;
      let maxLat = -Infinity;
      let minLng = Infinity;
      let maxLng = -Infinity;
      for (const c of route.coords) {
        if (c.latitude < minLat) minLat = c.latitude;
        if (c.latitude > maxLat) maxLat = c.latitude;
        if (c.longitude < minLng) minLng = c.longitude;
        if (c.longitude > maxLng) maxLng = c.longitude;
      }
      const latPad = (ALONG_ROUTE_TOLERANCE_MI + 0.5) / 69;
      const midLat = ((minLat + maxLat) / 2) * (Math.PI / 180);
      const lngPad =
        (ALONG_ROUTE_TOLERANCE_MI + 0.5) / (69 * Math.max(0.2, Math.cos(midLat)));
      corridor = {
        minLat: minLat - latPad,
        maxLat: maxLat + latPad,
        minLng: minLng - lngPad,
        maxLng: maxLng + lngPad,
        truckAlongMi: myPos
          ? projectOntoRoute(route, myPos.latitude, myPos.longitude).alongMi
          : 0,
      };
    }
    return truckStops
      .filter((stop) => {
        if (!poiVisible(stop.latitude, stop.longitude)) return false;
        if (poiLayers?.stops && b && inView(stop.latitude, stop.longitude))
          return true;
        if (route && corridor) {
          // Coarse box first: a stop outside it cannot be within
          // the corridor tolerance of the route line.
          if (
            stop.latitude >= corridor.minLat &&
            stop.latitude <= corridor.maxLat &&
            stop.longitude >= corridor.minLng &&
            stop.longitude <= corridor.maxLng
          ) {
            const proj = projectOntoRoute(route, stop.latitude, stop.longitude);
            if (
              proj.offMi <= ALONG_ROUTE_TOLERANCE_MI &&
              proj.alongMi >= corridor.truckAlongMi - 2 &&
              proj.alongMi <= corridor.truckAlongMi + CORRIDOR_AHEAD_MI
            ) {
              return true;
            }
          }
        }
        if (!b) {
          return (
            distMi(center.latitude, center.longitude, stop.latitude, stop.longitude) <= 75
          );
        }
        return false;
      })
      .map((stop) => ({
        stop,
        d: distMi(center.latitude, center.longitude, stop.latitude, stop.longitude),
      }))
      .sort((a, z) => a.d - z.d)
      .slice(0, 200)
      .map((x) => x.stop);
    // Build #33: myPos deliberately NOT a dep (see the corridor
    // note above) — the exhaustive-deps rule is silenced for this
    // memo on purpose, same as before.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poiLayers?.stops, viewBounds, routeCoords, poiAlongRoute, searchResult, navIndex]);

  const bundledWeighMarkers = useMemo(() => {
    if (!poiLayers?.weigh) return [];
    const b = viewBounds;
    const center = b
      ? {
          latitude: (b.south + b.north) / 2,
          longitude: (b.west + b.east) / 2,
        }
      : poiFocus();
    const route = routeCoords.length >= 2 ? getActiveRoute() : null;
    return weighStations
      .filter((ws) => {
        if (!poiVisible(ws.latitude, ws.longitude)) return false;
        if (b && inView(ws.latitude, ws.longitude)) return true;
        if (
          route &&
          projectOntoRoute(route, ws.latitude, ws.longitude).offMi <=
            ALONG_ROUTE_TOLERANCE_MI
        ) {
          return true;
        }
        if (!b) {
          return (
            distMi(center.latitude, center.longitude, ws.latitude, ws.longitude) <= 75
          );
        }
        return false;
      })
      .map((ws) => ({
        ws,
        d: distMi(center.latitude, center.longitude, ws.latitude, ws.longitude),
      }))
      .sort((a, z) => a.d - z.d)
      .slice(0, 200)
      .map((x) => x.ws);
    // Build #33 (perf): myPos dropped from the deps — it was
    // never read directly (only through poiFocus() for the
    // no-bounds fallback center), and it cost a FULL recompute
    // on every GPS fix (~1/second while driving), each pass
    // projecting every weigh station onto the whole route.
    // Same call the corridor memo above already made.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poiLayers?.weigh, viewBounds, routeCoords, poiAlongRoute, searchResult]);

  // Build #27 (item 6): an enabled OSM category now shows its
  // pins along the WHOLE route, not just inside the current
  // viewport — Larry plans fuel and parking stops hundreds of
  // miles ahead, and the corridor load (loadOsmCorridor) already
  // fetches that ground; the old inView-only filter threw it
  // away at render time. A pin now renders when it is in view OR
  // within the along-route tolerance of the route line (checked
  // against route samples every ~4 mi, the same tolerance the
  // bundled stops/weigh markers use). The along-route set is
  // capped so a 500-mile corridor can't bury the map in pins;
  // in-view pins always make the cut first.
  const osmMarkers: Poi[] = useMemo(() => {
    if (!poiLayers) return [];
    const route = routeCoords.length >= 2 ? getActiveRoute() : null;
    const samples = route ? sampleAlongRoute(route, 4, 220) : [];
    const nearRoute = (lat: number, lng: number) =>
      samples.some(
        (s) =>
          distMi(lat, lng, s.latitude, s.longitude) <=
          ALONG_ROUTE_TOLERANCE_MI + 0.6,
      );
    const inViewPois: Poi[] = [];
    const alongPois: Poi[] = [];
    for (const meta of POI_CATEGORIES) {
      if (meta.source !== 'osm' || !poiLayers[meta.key]) continue;
      for (const p of osmPois[meta.key] ?? []) {
        if (!poiVisible(p.latitude, p.longitude)) continue;
        if (inView(p.latitude, p.longitude)) inViewPois.push(p);
        else if (route && nearRoute(p.latitude, p.longitude)) {
          alongPois.push(p);
        }
      }
    }
    return [...inViewPois, ...alongPois].slice(0, 400);
    // Build #33 (perf): myPos dropped from the deps — the body
    // never reads it, so the memo was re-running its full
    // sample-and-distance pass on every GPS fix for nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poiLayers, osmPois, viewBounds, routeCoords, poiAlongRoute]);

  // Build #39 (marker declutter): Austin's #38 screenshot had
  // the fuel/POI badges and his own Pac-Man marker piled into
  // one unreadable stack at his position. Two simple rules,
  // applied to the three POI marker families AFTER their own
  // memos, so the heavy corridor scans keep their #33/#34
  // perf shape (this pass is a few hundred distance checks):
  //  1. TRUCK RADIUS: a POI badge within DECLUTTER_TRUCK_MI
  //     (~420 ft) of the truck is not drawn — at follow zoom
  //     it sits under/behind the truck marker, and it comes
  //     back on its own as he drives away from it. The truck
  //     position is bucketed to ~0.001° (~350 ft) cells, so
  //     this memo re-runs when he crosses a cell boundary,
  //     not on every GPS fix.
  //  2. SAME-SPOT STACKS: a badge within DECLUTTER_STACK_MI
  //     (~160 ft) of an already-kept badge collapses into it.
  //     Priority: weigh stations (safety) > bundled truck
  //     stops > OSM POIs.
  // The badge whose card is open is exempt from both rules —
  // tapping a badge must never make it vanish. The truck
  // marker itself always renders on top: zIndex 10 on the
  // Google display, and on MapLibre (whose markers expose no
  // z-order) the truck-radius rule is what guarantees it —
  // nothing is left close enough to draw over him.
  const truckBucketLat =
    (displayPos ?? myPos) != null
      ? Math.round((displayPos ?? myPos)!.latitude / 0.001)
      : null;
  const truckBucketLng =
    (displayPos ?? myPos) != null
      ? Math.round((displayPos ?? myPos)!.longitude / 0.001)
      : null;
  const declutteredMarkers = useMemo(() => {
    // Build #56: declutter is span-aware again. The #39 fixed
    // 0.03 mi stack radius is right at follow zoom, but at a
    // regional span it lets hundreds of badges draw on top of
    // each other (Austin's #55 nav screenshot). The stack radius
    // now scales with the visible span (2% of it, clamped to the
    // old follow-zoom floor and a 2.5 mi regional ceiling), and
    // wide views also get a total kept-badge cap, filled in the
    // existing priority order: weigh > stops > OSM.
    const spanMi = (() => {
      if (!viewBounds) return 0;
      const midLat =
        ((viewBounds.south + viewBounds.north) / 2) * (Math.PI / 180);
      const widthMi =
        Math.abs(viewBounds.east - viewBounds.west) *
        69.17 *
        Math.max(0.2, Math.cos(midLat));
      const heightMi = Math.abs(viewBounds.north - viewBounds.south) * 69.17;
      return Math.max(widthMi, heightMi);
    })();
    const stackMi = Math.min(
      2.5,
      Math.max(DECLUTTER_STACK_MI, spanMi * 0.02),
    );
    // Build #57: the tight-span tier was Infinity — at nav zoom
    // every badge in the (route-wide) candidate list rendered,
    // and the crash audit names unbounded marker counts as a
    // native-side suspect. Hard cap 40 at every span now; the
    // pass order (weigh stations first, then stops, then the
    // open-service badges) plus the selected-badge exemption
    // below mean the cap sheds the least important badges.
    const badgeCap = spanMi > 80 ? 36 : spanMi > 30 ? 60 : 40;
    const origin =
      truckBucketLat !== null && truckBucketLng !== null
        ? {
            latitude: truckBucketLat * 0.001,
            longitude: truckBucketLng * 0.001,
          }
        : null;
    const kept: { latitude: number; longitude: number }[] = [];
    const pass = <T extends { latitude: number; longitude: number }>(
      items: T[],
      isSelected: (item: T) => boolean,
    ): T[] =>
      items.filter((it) => {
        if (isSelected(it)) {
          kept.push(it);
          return true;
        }
        if (kept.length >= badgeCap) return false;
        if (
          origin &&
          distMi(
            origin.latitude,
            origin.longitude,
            it.latitude,
            it.longitude,
          ) <= DECLUTTER_TRUCK_MI
        ) {
          return false;
        }
        if (
          kept.some(
            (k) =>
              distMi(k.latitude, k.longitude, it.latitude, it.longitude) <=
              stackMi,
          )
        ) {
          return false;
        }
        kept.push(it);
        return true;
      });
    const weigh = pass(
      bundledWeighMarkers,
      (ws) => selectedPoi?.id === `bundled-weigh-${ws.id}`,
    );
    const stops = pass(
      bundledStopMarkers,
      (s) => selected !== null && selected.id === s.id,
    );
    const osm = pass(
      osmMarkers,
      (p) => selectedPoi !== null && selectedPoi.id === p.id,
    );
    return { weigh, stops, osm };
  }, [
    bundledWeighMarkers,
    bundledStopMarkers,
    osmMarkers,
    viewBounds,
    truckBucketLat,
    truckBucketLng,
    selected,
    selectedPoi,
  ]);

  // Build #40: the facility name labels to DRAW — the loaded
  // OSM names inside the current close-zoom view, thinned so
  // the map stays readable: nearest-to-center first, at most
  // 24, none within ~290 ft of another kept label, none under
  // a POI badge (~160 ft), none under the truck himself (the
  // #39 truck-radius rule). The DESTINATION's verified name is
  // then merged: when the data already names his building near
  // the destination (PFG at Lebanon: OSM names the site ~0.5 mi
  // from the street point), that label is flagged isDest and
  // renders bigger/highlighted ON the building; when it doesn't
  // (NewCold: OSM names nothing there), the name rides at the
  // destination point itself so it still reaches the map.
  const facilityLabelMarkers = useMemo(() => {
    type Label = FacilityLabel & { isDest?: boolean };
    if (!viewBounds) return [] as Label[];
    if (viewBounds.east - viewBounds.west > FACILITY_LABEL_MAX_SPAN) {
      return [] as Label[];
    }
    const center = {
      latitude: (viewBounds.south + viewBounds.north) / 2,
      longitude: (viewBounds.west + viewBounds.east) / 2,
    };
    const truckOrigin =
      truckBucketLat !== null && truckBucketLng !== null
        ? { latitude: truckBucketLat * 0.001, longitude: truckBucketLng * 0.001 }
        : null;
    const badgePts: { latitude: number; longitude: number }[] = [
      ...declutteredMarkers.weigh,
      ...declutteredMarkers.stops,
      ...declutteredMarkers.osm,
    ];
    const inView = (l: FacilityLabel) =>
      l.latitude >= viewBounds.south - 0.001 &&
      l.latitude <= viewBounds.north + 0.001 &&
      l.longitude >= viewBounds.west - 0.001 &&
      l.longitude <= viewBounds.east + 0.001;
    const sorted = facilityLabels
      .filter(inView)
      .sort(
        (a, b) =>
          distMi(center.latitude, center.longitude, a.latitude, a.longitude) -
          distMi(center.latitude, center.longitude, b.latitude, b.longitude),
      );
    const out: Label[] = [];
    for (const l of sorted) {
      if (out.length >= 24) break;
      if (
        truckOrigin &&
        distMi(truckOrigin.latitude, truckOrigin.longitude, l.latitude, l.longitude) <=
          DECLUTTER_TRUCK_MI
      ) {
        continue;
      }
      if (badgePts.some((b) => distMi(b.latitude, b.longitude, l.latitude, l.longitude) <= 0.03)) {
        continue;
      }
      if (out.some((k) => distMi(k.latitude, k.longitude, l.latitude, l.longitude) <= 0.055)) {
        continue;
      }
      out.push(l);
    }
    const destName = (destLabelInfo?.name ?? searchResult?.facilityName)?.trim();
    // The route's endpoint, derived from routeCoords directly —
    // the routeDest const is declared later in this component
    // than this memo, so it can't be referenced here.
    const routeEnd =
      routeCoords.length > 1 ? routeCoords[routeCoords.length - 1] : null;
    const destPoint = routeEnd
      ? { latitude: routeEnd.latitude, longitude: routeEnd.longitude }
      : searchResult && !searchResult.id.startsWith('pin-')
        ? { latitude: searchResult.latitude, longitude: searchResult.longitude }
        : null;
    if (destName && destPoint) {
      const norm = destName.toLowerCase();
      const idx = out.findIndex(
        (l) =>
          l.name.toLowerCase() === norm &&
          distMi(l.latitude, l.longitude, destPoint.latitude, destPoint.longitude) <= 0.75,
      );
      if (idx >= 0) {
        out[idx] = { ...out[idx], isDest: true };
      } else if (
        inView({
          id: 'dest',
          name: destName,
          latitude: destPoint.latitude,
          longitude: destPoint.longitude,
        })
      ) {
        out.unshift({
          id: 'faclabel-dest',
          name: destName,
          latitude: destPoint.latitude,
          longitude: destPoint.longitude,
          isDest: true,
        });
      }
    }
    return out;
  }, [
    facilityLabels,
    viewBounds,
    declutteredMarkers,
    truckBucketLat,
    truckBucketLng,
    destLabelInfo,
    searchResult,
    routeCoords,
  ]);

  // Build #58: the active theme's profile drives the banner
  // color / text scale below, and the Pac-Man theme's ghosts.
  const activeThemeProfile =
    themeSettings.profiles[themeSettings.activeTheme];
  const pacmanThemeActive = themeSettings.activeTheme === 'pacman';

  // Build #58: the Pac-Man theme's four ghosts, spaced along
  // the REMAINING route ahead of the truck — Clyde (orange)
  // closest at 0.5 mi, then Inky at 1.0, Pinky at 1.5, Blinky
  // (red) furthest at 2.0 mi — so Pac-Man chases them up the
  // road as he eats the dots. A ghost whose distance is past
  // the end of the remaining route is simply not placed (he
  // catches them one by one on the final approach). Only
  // during live navigation, only in the Pac-Man theme.
  const ghostPlacements = useMemo(() => {
    if (!pacmanThemeActive || navIndex === null) return [];
    const coords =
      remainingCoords && remainingCoords.length > 1 ? remainingCoords : null;
    if (!coords) return [];
    const targetsMi = [0.5, 1.0, 1.5, 2.0];
    const out: { name: GhostName; latitude: number; longitude: number }[] =
      [];
    let acc = 0;
    let gi = 0;
    for (let i = 1; i < coords.length && gi < targetsMi.length; i++) {
      const a = coords[i - 1];
      const b = coords[i];
      const seg = distMi(a.latitude, a.longitude, b.latitude, b.longitude);
      while (gi < targetsMi.length && acc + seg >= targetsMi[gi]) {
        const t = seg > 0 ? (targetsMi[gi] - acc) / seg : 0;
        out.push({
          name: GHOST_ORDER[gi],
          latitude: a.latitude + (b.latitude - a.latitude) * t,
          longitude: a.longitude + (b.longitude - a.longitude) * t,
        });
        gi++;
      }
      acc += seg;
    }
    return out;
  }, [pacmanThemeActive, navIndex, remainingCoords]);

  // Build #33 (Austin, Nov 21): route PELLETS for the 'dots'
  // route-line style. Points are walked along the REMAINING
  // route (remainingCoords starts at the truck, so pellets he
  // has passed are simply not drawn — eaten), one every
  // PELLET_SPACING_MI (0.09 mi in #33–#35; widened to 0.12 mi
  // in Build #36 per Austin's #35 road test — "space them out
  // a little bit further"; doubled to 0.24 mi in Build #47
  // per his #46 road test — at cruise zoom 0.12 still read as
  // one beaded strand), for the next ~12 route-miles;
  // beyond that the faint base line in the route source keeps
  // the path readable. In planning (no remainingCoords) the
  // walk starts at the route's first coordinate.
  const routePelletData = useMemo(() => {
    if (routeSettings?.routeLineStyle !== 'dots') return null;
    const coords =
      remainingCoords && remainingCoords.length > 1
        ? remainingCoords
        : routeCoords;
    if (coords.length < 2) return null;
    const SPACING_MI = PELLET_SPACING_MI;
    const WINDOW_MI = 12;
    const pts: [number, number][] = [];
    let nextIn = SPACING_MI;
    let acc = 0;
    for (let i = 1; i < coords.length; i++) {
      const a = coords[i - 1];
      const b = coords[i];
      const seg = distMi(a.latitude, a.longitude, b.latitude, b.longitude);
      while (seg > 0 && nextIn <= seg && acc + nextIn <= WINDOW_MI) {
        const t = nextIn / seg;
        pts.push([
          a.longitude + (b.longitude - a.longitude) * t,
          a.latitude + (b.latitude - a.latitude) * t,
        ]);
        nextIn += SPACING_MI;
      }
      nextIn -= seg;
      acc += seg;
      if (acc > WINDOW_MI) break;
    }
    if (!pts.length) return null;
    return {
      type: 'FeatureCollection' as const,
      features: pts.map((c) => ({
        type: 'Feature' as const,
        properties: {},
        geometry: { type: 'Point' as const, coordinates: c },
      })),
    };
  }, [routeSettings?.routeLineStyle, remainingCoords, routeCoords]);

  // Build #24 (item 13): the branded badge faces. Each returns the
  // badge's inner view; the marker Pressable drops its generic
  // colored-circle style (poiBadgeClear) when one of these shows.
  // The white rim + dark edge keeps them readable on satellite.
  function renderBrandBadge(b: { bg: string; fg: string; text: string }) {
    return (
      <View style={[styles.brandBadge, { backgroundColor: b.bg }]}>
        <Text style={[styles.brandBadgeText, { color: b.fg }]}>{b.text}</Text>
      </View>
    );
  }
  function renderCatBadge() {
    return (
      <View style={[styles.brandBadge, styles.catBadge]}>
        <Text style={styles.catBadgeText}>CAT</Text>
        <Text style={styles.catBadgeSub}>SCALE</Text>
      </View>
    );
  }
  function renderParkingBadge() {
    return (
      <View style={[styles.brandBadge, styles.parkingBadge]}>
        <Text style={styles.parkingBadgeText}>P</Text>
      </View>
    );
  }

  // Bottom clearance for pop-up panels and cards: while navigating,
  // the nav strip (or the taller steps panel) owns the bottom of the
  // map, so panels ride above it instead of hiding their bottoms
  // behind it (Larry, Nov 7: "I can't see the bottom — move up").
  const bottomPanelLift =
    navIndex !== null ? { bottom: stepsOpen ? 244 : 104 } : null;

  // Top turn banner (build #19): while navigating, the NEXT maneuver
  // and the distance to it sit permanently at the top of the map —
  // Larry's SmartTruckRoute reference. The maneuver paired with
  // navDistMi is the one at the END of the current step (the same
  // pairing the voice announcements use): navSteps[navIndex + 1].
  // The following maneuver rides along as the small "Then" line.
  const turnBannerUp =
    navIndex !== null && !!navSteps[navIndex] && !stepsOpen;
  // Build #22 (item 3): while the turn banner is up, the tab layout
  // hides its "Hammerlaneco" header so the banner is the very top
  // thing on the screen (constants/navBanner, same store pattern
  // as PiP). Cleanup drops the flag if the screen unmounts mid-nav.
  useEffect(() => {
    setSharedNavBannerUp(turnBannerUp);
    return () => setSharedNavBannerUp(false);
  }, [turnBannerUp]);
  // Build #30 (items 8/8b/8c/8d): the banner's target is the
  // next REAL maneuver (nextRealManeuverIndex), not the raw next
  // step. Intermediate steps between the truck and that maneuver
  // (stay-ons, continues, phantom exits) fold into its distance
  // and never reach the banner.
  const bannerStepIdx =
    navIndex !== null && navSteps.length > 0
      ? nextRealManeuverIndex(navSteps, navIndex)
      : -1;
  const turnNextStep = bannerStepIdx >= 0 ? navSteps[bannerStepIdx] : null;
  const bannerDistMi =
    navIndex !== null && bannerStepIdx >= 0 && navDistMi !== null
      ? distanceToStepMi(navSteps, navIndex, navDistMi, bannerStepIdx)
      : null;
  // While intermediate steps sit between the truck and the real
  // maneuver, the route continues straight — the banner says
  // exactly that, with the distance to the real maneuver.
  // Build #34 (Austin, Nov 21, I-30): ALSO a straight run when
  // the next real maneuver is simply FAR away (>= 25 mi), even
  // when it is the immediate next step in the list. #33's banner
  // showed that maneuver's own instruction ("Take exit …") with
  // a "TO TURN" label at ~180 miles out on I-30 — reading as
  // "turn now" when he stays on I-30 the whole way. A maneuver
  // that far off is not a turn instruction yet; the banner
  // reads Continue straight + the distance until it is close.
  const bannerContinuesStraight =
    navIndex !== null &&
    (bannerStepIdx > navIndex + 1 ||
      (bannerDistMi !== null && bannerDistMi >= 25));
  const thenStepIdx =
    bannerStepIdx >= 0 ? nextRealManeuverIndex(navSteps, bannerStepIdx) : -1;
  const turnThenStep =
    thenStepIdx > bannerStepIdx ? navSteps[thenStepIdx] : null;
  const turnDistText =
    bannerDistMi === null
      ? null
      : bannerDistMi < 0.1
        ? `${Math.max(10, Math.round((bannerDistMi * 5280) / 10) * 10)} ft`
        : bannerDistMi < 10
          ? `${bannerDistMi.toFixed(1)} mi`
          : `${Math.round(bannerDistMi)} mi`;
  // Build #54: the display/voice text for a step — the raw
  // engine instruction with a premature state-entry clause
  // stripped (see stripPrematureStateEntry). One choke point
  // so the banner, the dash, the PiP banner, tap-to-speak and
  // the automatic announcements can never disagree about what
  // the maneuver says.
  const instructionForDisplay = (text: string): string => {
    const pos = displayPos ?? myPos;
    if (!pos) return text;
    return stripPrematureStateEntry(
      text,
      stateAbbrAt(pos.latitude, pos.longitude),
    );
  };
  const bannerMainText = !turnNextStep
    ? null
    : bannerContinuesStraight
      ? 'Continue straight'
      : instructionForDisplay(turnNextStep.instruction);
  // Build #58: bannerMainText keeps the FULL instruction for
  // any consumer that wants it; the banner surfaces render
  // bannerMainOnly (the maneuver, parenthetical split off)
  // with bannerSubText on the sub-line.
  const bannerSplit = splitBannerParenthetical(bannerMainText ?? '');
  const bannerMainOnly = bannerMainText ? bannerSplit.main : null;
  const bannerSubText = bannerMainText ? bannerSplit.sub : null;
  // Build #24 (item 3): the road the truck is ON right now —
  // the persistent readout Larry pointed at in SmartTruckRoute
  // ("showing I-270 going along the route").
  // Build #35 (note 7 — WRONG ROAD NAME): the source is now
  // the MAP-MATCHED road from the trace feed (matchedRoad,
  // captured in refreshSpeedLimit), NOT this maneuver's street
  // names. The step names belong to the segment the maneuver
  // starts — on I-255 they read "I 57 North" for the road
  // ahead while he was still on I-255. Unknown matched road =
  // no label at all, never a guessed one.
  const currentRoad = navIndex !== null ? matchedRoad : null;
  // Build #57 (item 11): the Pac-Man dot-phase computation that
  // lived here (#35/#36/#47) is GONE with the bite it fed — the
  // chomp is a fixed 2-second cycle now and reads no phase.
  // Build #44: pellet radius for the GOOGLE display, in ground
  // METERS (a native Circle knows no pixels). The MapLibre
  // display draws the same pellets as circle layers with a
  // PIXEL radius interpolated by zoom (4 @ z10 → 6.5 @ z14 →
  // 9 @ z17); the Google port hardcoded radius={24} meters,
  // which is ~1 screen pixel at cruise zoom — the 'dots' line
  // was effectively invisible there (Austin's 2026-11-23 19:27
  // shot). Mirror the interpolation here: derive the zoom from
  // the live viewBounds (the follow driver's zoom memory is the
  // fallback before the first region settles), convert the
  // pixel radius to meters at the view's latitude, and clamp so
  // a wild bounds can never draw a pellet the size of a county.
  const pelletRadiusMeters = ((): number => {
    const latDeg = viewBounds
      ? (viewBounds.south + viewBounds.north) / 2
      : ((displayPos ?? myPos)?.latitude ?? INITIAL_CENTER.latitude);
    // Build #45: while nav follow is live, key off the follow
    // driver's own zoom — the exact quantity the MapLibre circle
    // interpolation sees — so Google pellets land at the same
    // on-screen size as MapLibre's instead of braiding thicker.
    // The bounds fallback now prices in the viewport width:
    // log2(360/span) alone assumes a 256-dp-wide map, which
    // understated the zoom ~0.5 on this full-screen phone and
    // inflated every pellet ~1.4x.
    const zoom =
      navIndexRef.current !== null && camZoomRef.current > 0
        ? camZoomRef.current
        : viewBounds
          ? Math.log2(
              (360 * Math.max(1, windowWidth)) /
                (256 * Math.max(1e-4, viewBounds.east - viewBounds.west)),
            )
          : camZoomRef.current;
    const radiusDp =
      zoom <= 10
        ? 4
        : zoom >= 17
          ? 9
          : zoom <= 14
            ? 4 + ((zoom - 10) * 2.5) / 4
            : 6.5 + ((zoom - 14) * 2.5) / 3;
    const metersPerDp =
      (156543.03392 * Math.cos((latDeg * Math.PI) / 180)) /
      Math.pow(2, zoom);
    return Math.min(1500, Math.max(30, radiusDp * metersPerDp));
  })();
  // Build #55 (item 8 — Austin, Dec 10, 2026, 3:29 PM ET:
  // "I thought this app had live traffic colors — I can't see
  // them"): the Google basemap's own traffic layer WAS on
  // (showsTraffic, default true) — but it colors the roads
  // AROUND him; on his own route ahead, the app's opaque neon
  // line covers the basemap traffic entirely, so the one road
  // he cares about showed no traffic at all. The fix paints
  // Google's speed-reading intervals for THIS route over the
  // line: SLOW amber, TRAFFIC_JAM red, NORMAL unpainted. The
  // intervals index the FULL route's coords; the drawn line
  // is the remaining suffix (remainingCoords is always a
  // suffix slice of routeCoords — the trim in the watcher),
  // so indices shift by the trim offset, and an interval
  // already driven past clips away. No intervals (Google
  // returned none) = plain line, never a painted guess.
  const routeTrafficSegments = ((): {
    coords: Coord[];
    color: string;
  }[] => {
    const opt = routeOptions[selectedRouteIdx];
    const intervals = opt?.trafficIntervals;
    if (!intervals || !opt || opt.coords.length < 2) return [];
    const drawn =
      remainingCoords && remainingCoords.length > 1
        ? remainingCoords
        : routeCoords;
    if (drawn.length < 2) return [];
    const offset = Math.max(0, opt.coords.length - drawn.length);
    const segs: { coords: Coord[]; color: string }[] = [];
    for (const iv of intervals) {
      if (iv.speed === 'NORMAL') continue;
      const s = Math.max(0, iv.startIndex - offset);
      const e = Math.min(drawn.length - 1, iv.endIndex - offset);
      if (e - s < 1) continue;
      segs.push({
        coords: drawn.slice(s, e + 1),
        color: iv.speed === 'TRAFFIC_JAM' ? '#E53935' : '#FB8C00',
      });
    }
    return segs;
  })();
  // The same segments as GeoJSON for the MapLibre display.
  const routeTrafficGeoJSON = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: routeTrafficSegments.map((seg) => ({
        type: 'Feature' as const,
        properties: { color: seg.color },
        geometry: {
          type: 'LineString' as const,
          coordinates: seg.coords.map(
            (c) => [c.longitude, c.latitude] as [number, number],
          ),
        },
      })),
    }),
    [routeTrafficSegments],
  );
  // Build #55 (item 3 — chevron normalization): the chevron
  // spacing/size the displays draw, computed HERE from the
  // same live zoom source the pellet radius uses (the follow
  // driver's camZoomRef during nav), instead of each
  // display's region-change memory, which went stale during
  // follow and produced the Perry carpet (stale-small span)
  // and the I-675 giant fanning arrows (stale-huge span).
  // Same proportions the component always used — spacing =
  // 22% of the visible span, glyph = 16% of spacing — with
  // the span priced from the live zoom and the window height.
  // Null when neither source knows a zoom: the component's
  // own fallback then applies (parked browsing).
  const chevronGeom = ((): {
    spacingM: number;
    sizeM: number;
  } | null => {
    const latDeg =
      (displayPos ?? myPos)?.latitude ?? INITIAL_CENTER.latitude;
    let zoom: number | null = null;
    if (camZoomRef.current > 0) zoom = camZoomRef.current;
    else if (viewBounds) {
      zoom = Math.log2(
        (360 * Math.max(1, windowWidth)) /
          (256 * Math.max(1e-4, viewBounds.east - viewBounds.west)),
      );
    }
    if (zoom === null || !Number.isFinite(zoom)) return null;
    const metersPerDp =
      (156543.03392 * Math.cos((latDeg * Math.PI) / 180)) /
      Math.pow(2, zoom);
    const spanM = metersPerDp * Math.max(1, windowHeight);
    // Build #57 (item 6, Austin's Dec 11 field shot): chevrons
    // were carpeting the solid line — 10+ in view, some doubled.
    // Spacing widens 0.22 -> 0.34 of the visible span and the
    // arrowhead trims 0.16 -> 0.13 of spacing; the Google display
    // additionally caps the run at 5 chevrons from the truck
    // (see buildRouteChevrons), so 3-4 ride in view, never
    // stacked.
    const spacingM = Math.min(120000, Math.max(300, spanM * 0.34));
    const sizeM = Math.min(12000, Math.max(40, spacingM * 0.13));
    return { spacingM, sizeM };
  })();
  // Build #57 (item 11): Pac-Man's chomp frame for the GOOGLE
  // display — the same fixed 2-second cycle as the MapLibre
  // marker (chompFrameMs), full stop. The dot-phase bite window
  // and its minimum-dwell gate (#35/#36/#51) and the speed curve
  // (#54/#56) are GONE at Austin's word: one timer flips the
  // icon every second in dots and solid modes alike; parked
  // (< 1 mph) he idles open, matching the MapLibre marker.
  useEffect(() => {
    if (
      !googleDisplayActive ||
      navIndex === null ||
      markerKindFor(navOptions.truckMake) !== 'pacman'
    ) {
      return;
    }
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (!alive) return;
      setGooglePacTimerClosed((c) =>
        (speedMph ?? 0) >= 1 ? !c : false,
      );
      timer = setTimeout(tick, chompFrameMs());
    };
    timer = setTimeout(tick, chompFrameMs());
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [googleDisplayActive, navIndex, navOptions.truckMake, speedMph]);
  // Build #50: the truck smoke swap for the GOOGLE display —
  // the chomp pattern above, for the stacks. While a truck
  // pick is navigating and rolling (>= 1 mph), the icon flips
  // plain <-> smoke about every 800 ms; parked or not
  // navigating it rests on the plain icon. The puffs' size is
  // baked into the smoke icon (gen_markers_nav50.py) — Austin
  // has not ruled bigger vs small, so nothing about the puff
  // size changes here, only that Google now shows them at all.
  useEffect(() => {
    if (
      !googleDisplayActive ||
      navIndex === null ||
      markerKindFor(navOptions.truckMake) !== 'truck'
    ) {
      return;
    }
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (!alive) return;
      setGoogleSmokeOn((on) => ((speedMph ?? 0) >= 1 ? !on : false));
      timer = setTimeout(tick, 800);
    };
    timer = setTimeout(tick, 800);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [googleDisplayActive, navIndex, navOptions.truckMake, speedMph]);
  // Build #24 (item 1): lane strip data for the NEXT maneuver.
  // The strip renders only when the maneuver carries lane data
  // AND at least one lane is marked as following the route —
  // no data (or no route lane named) means no strip, never a
  // guessed one.
  // Build #55: Google steps carry no lanes (the Routes REST
  // API has none — see synthesizeLanesForStep), so when the
  // maneuver has no measured lanes the strip is synthesized
  // from the maneuver + road class. Measured Valhalla lanes
  // always win when present.
  const turnLanes: NavLane[] =
    turnNextStep?.lanes ??
    (turnNextStep
      ? (synthesizeLanesForStep(
          turnNextStep,
          roadShieldForStretch(navSteps, navIndex ?? 0)?.kind ===
            'interstate',
        ) ?? [])
      : []);
  // Build #30: the lane strip belongs to the maneuver you are
  // about to drive — it shows only when the banner's real
  // maneuver is the immediate next step and close (the old code
  // keyed it to the raw next step; a stay-on's lanes, or a real
  // maneuver still miles away, must not light it).
  // Build #55: the window widens 0.6 → 1.0 mi — at an
  // interchange a driver needs the lane picture a mile out to
  // cross three lanes of traffic, which is when SmartTruckRoute
  // shows its strip too.
  // Build #57 (item 10): the !bannerContinuesStraight clause
  // is GONE. It suppressed the strip whenever an intermediate
  // step sat between the truck and the real maneuver — exactly
  // the interchange case the strip exists for. Within the
  // 1.0 mi window the strip now follows the real maneuver
  // regardless of intermediate steps; the far case the clause
  // also guarded (>= 25 mi) is already excluded by the
  // distance term below.
  const laneStripOn =
    bannerDistMi !== null &&
    bannerDistMi < 1.0 &&
    turnLanes.length > 0 &&
    turnLanes.some((l) => (l.directions & laneRouteMask(l)) !== 0);
  // Build #24 (item 9): tapping the banner speaks the current
  // instruction (with its distance) and the "Then:" maneuver
  // after it, through the same speak() path as the automatic
  // announcements.
  const speakTurnBanner = () => {
    if (!turnNextStep) return;
    const distPart = turnDistText ? `In ${turnDistText}, ` : '';
    if (bannerContinuesStraight) {
      // Build #30: the tap speaks what the banner shows — the
      // straight run first, then the real maneuver it ends at.
      speak(
        `Continue straight. ${distPart}${instructionForDisplay(turnNextStep.instruction)}`,
      );
      return;
    }
    speak(
      `${distPart}${instructionForDisplay(turnNextStep.instruction)}${
        turnThenStep
          ? ` Then, ${instructionForDisplay(turnThenStep.instruction)}`
          : ''
      }`,
    );
  };

  // Heading readout (build #19, Larry's SmartTruckRoute pictures):
  // the direction of travel as a cardinal + degrees for the bottom
  // bar. (The on-screen angle that rotated the marker wedge went
  // away with the wedge itself in build #23, item 2.)
  const headingCardinal =
    navCourseDeg === null
      ? null
      : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][
          Math.round(navCourseDeg / 45) % 8
        ];
  // Build #24 (item 4): the truck cutout is heading-locked — it
  // rotates by (course − map bearing) so the cab/front of the
  // rear-view cutout always leads up-route, at any map rotation.
  // Build #19's never-rotate call is superseded: under drive-up
  // rotation the un-rotated cutout read as a truck lying sideways
  // / backing down the road on Larry's satellite screenshot. When
  // the follow camera is doing its job the map bearing ≈ course
  // and the rotation sits near zero; when Larry free-rotates the
  // map, the truck keeps pointing along its true course.
  // Build #26 ROOT FIX ("the truck did it again", I-74 W, course
  // 295°): the formula was right but its map-bearing input was
  // dead — the region handlers read a `heading` key MapLibre
  // never sends (the payload's key is `bearing`), so mapHeading
  // sat at 0, the cutout rendered rotated by the full 295° course
  // (pointing west) while the course-up camera had the road
  // running vertically, and the bearing watchdog compared course
  // against the same stuck-at-0 feed so it could never see the
  // mismatch. regionBearing() now feeds real bearings from both
  // region events; with the camera course-up this difference
  // sits at ~0 and the truck points straight UP the road.
  // Build #54: the gold/silver art is FRONT-view (see
  // truckArtForwardOffsetDeg) — its forward offset joins the
  // screen-space rotation so the grille leads up-route
  // instead of facing the driver.
  const truckScreenDeg =
    (navCourseDeg ?? 0) -
    mapHeading +
    truckArtForwardOffsetDeg(navOptions.truckMake);

  // Parking size for the open truck-stop card (build #19): null
  // unless the stop carries a verified spot count.
  const selectedSize = selected ? parkingSize(selected.spots) : null;

  // Final destination for the winner's flag: the LAST coordinate of
  // the full route. routeCoords is never trimmed (only the rendered
  // line is), so this stays the destination for the route's whole
  // life and empties out when the route is cleared.
  const routeDest =
    routeCoords.length > 1 ? routeCoords[routeCoords.length - 1] : null;
  // When the route was planned to the very place the amber pin marks,
  // the flag replaces the pin instead of stacking on top of it.
  const searchResultIsRouteDest =
    !!routeDest &&
    !!searchResult &&
    Math.abs(searchResult.latitude - routeDest.latitude) < 0.0005 &&
    Math.abs(searchResult.longitude - routeDest.longitude) < 0.0005;

  // Second (check-in) flag visibility: it belongs to the working
  // destination and shows while that destination is on screen —
  // routed (next to the checkered flag) or while the dropped-pin
  // card that set it is open. After a plain route clear with no pin
  // card up, it hides with the rest of the route furniture.
  const checkInFlagUi =
    checkInFlag &&
    destContext &&
    destContextKey !== null &&
    checkInFlag.key === destContextKey &&
    (routeDest !== null || (searchResult?.id.startsWith('pin-') ?? false))
      ? checkInFlag
      : null;
  // Build #40 (item 3c): the live truck-entrance suggestion,
  // gated for render like the saved flag — it belongs to the
  // working destination and shows while that destination is
  // routed. (The resolver already guarantees: no saved
  // check-in, not suppressed, a verified facility context, one
  // strong candidate.)
  const entranceUi =
    entranceSuggestion &&
    destContext &&
    destContextKey !== null &&
    entranceSuggestion.key === destContextKey &&
    routeDest !== null
      ? entranceSuggestion
      : null;
  // The suggestion's face: a light pill with a DASHED violet
  // border and a question in the label — visually unrelated to
  // the navy destination chip and the amber saved flag, so it
  // can never be mistaken for either. Tapping it re-opens the
  // action card (Save as check-in / Not here).
  function renderEntranceSuggest() {
    return (
      <Pressable
        style={styles.entranceSuggestWrap}
        onPress={() => setEntranceCardOffKey(null)}>
        <View style={styles.entranceSuggestPill}>
          {/* Build #50: icon-font truck, not the 🚚 emoji —
              same snapshot-hardening as the destination flag
              (emoji text is what vanished from the Google
              marker snapshots in the black-box instances). */}
          <MaterialCommunityIcons name="truck" size={13} color="#5B21B6" />
          <Text style={styles.entranceSuggestText}>Truck entrance?</Text>
        </View>
        <View style={styles.entranceSuggestStem} />
      </Pressable>
    );
  }
  // The saved check-in for the working destination — drives the
  // pin card's "Set check-in here" / "Clear check-in point" action.
  const savedCheckInForDest = destContext
    ? findCheckIn(
        checkIns,
        destContext.latitude,
        destContext.longitude,
        destContext.name,
      )
    : null;
  // True when the open dropped pin IS (within ~25 m) the saved
  // check-in — the card action then offers to clear it instead of
  // setting it again.
  const pinIsSavedCheckIn =
    !!searchResult &&
    searchResult.id.startsWith('pin-') &&
    savedCheckInForDest !== null &&
    distMi(
      searchResult.latitude,
      searchResult.longitude,
      savedCheckInForDest.latitude,
      savedCheckInForDest.longitude,
    ) *
      1609.34 <
      25;
  // Build #40 (item 3b): "save check-in here" availability — a
  // working destination with NO saved check-in yet, and the
  // truck physically at the yard (within half a mile of the
  // destination point). Drives the arrival prompt in the strip
  // dock and the destination card's primary-area row. The point
  // saved is his GPS spot at tap time (saveCheckInHere) — his
  // own mark, per his Build #14 decision; nothing is detected
  // or guessed.
  const checkInHerePos = displayPos ?? myPos;
  const canSaveCheckInHere =
    !!destContext &&
    !savedCheckInForDest &&
    !!checkInHerePos &&
    distMi(
      checkInHerePos.latitude,
      checkInHerePos.longitude,
      destContext.latitude,
      destContext.longitude,
    ) <= 0.5;
  // Stops panel (build #18): the ordered stops list with per-stop
  // ETAs, reorder (up/down) and remove controls, the pending
  // candidate row, and the "add a stop" search. Rendered inside the
  // destination card (while building a route) and inside the route
  // chip (once planned) — same controls both places. Per-stop ETAs
  // are cumulative leg summaries from the applied route; they only
  // line up when the leg count matches the stop list exactly.
  const legsLineUp = routeLegs.length === vias.length + 1 && vias.length > 0;
  function stopsPanel() {
    let cumMin = 0;
    let cumMi = 0;
    return (
      <View>
        {vias.length > 0 ? (
          <Text style={styles.stopsHeader}>
            Stops on the way · {vias.length} of {MAX_STOPS}
          </Text>
        ) : null}
        {vias.map((v, i) => {
          let eta: string | null = null;
          if (legsLineUp) {
            cumMin += routeLegs[i].minutes;
            cumMi += routeLegs[i].miles;
            eta = `ETA ≈ ${fmtDur(cumMin)} · ${cumMi.toFixed(0)} mi in`;
          }
          return (
            <View key={stopKey(v)} style={styles.viaRow}>
              <View style={styles.stopNum}>
                <Text style={styles.stopNumText}>{i + 1}</Text>
              </View>
              <View style={styles.stopTextWrap}>
                <Text style={styles.viaText} numberOfLines={1}>
                  {v.name}
                </Text>
                {eta ? <Text style={styles.stopEta}>{eta}</Text> : null}
              </View>
              <Pressable
                onPress={() => moveStop(i, -1)}
                disabled={i === 0}
                accessibilityRole="button"
                accessibilityLabel={`Move stop ${i + 1} up`}
                hitSlop={8}
                style={i === 0 && styles.stopBtnOff}>
                <Ionicons
                  name="chevron-up"
                  size={22}
                  color={i === 0 ? colors.muted : colors.text}
                />
              </Pressable>
              <Pressable
                onPress={() => moveStop(i, 1)}
                disabled={i === vias.length - 1}
                accessibilityRole="button"
                accessibilityLabel={`Move stop ${i + 1} down`}
                hitSlop={8}
                style={i === vias.length - 1 && styles.stopBtnOff}>
                <Ionicons
                  name="chevron-down"
                  size={22}
                  color={i === vias.length - 1 ? colors.muted : colors.text}
                />
              </Pressable>
              <Pressable
                onPress={() => removeStop(i)}
                accessibilityRole="button"
                accessibilityLabel={`Remove stop ${i + 1}: ${v.name}`}
                hitSlop={8}>
                <Ionicons name="close-circle" size={22} color={colors.danger} />
              </Pressable>
            </View>
          );
        })}
        {viaDest ? (
          <View style={styles.viaRow}>
            <Ionicons name="flag-outline" size={18} color={colors.primary} />
            <View style={styles.stopTextWrap}>
              <Text style={styles.viaText} numberOfLines={1}>
                {viaDest.name}
              </Text>
              {/* Build #52: a stop candidate shows its full
                  resolved address too — and an approximate pin
                  says so — before the driver adds it. */}
              {viaDest.approx ? (
                <Text style={styles.stopEta} numberOfLines={2}>
                  {`Couldn't pin the exact address — closest match: ${viaDest.resolvedAddress ?? viaDest.name}`}
                </Text>
              ) : viaDest.resolvedAddress ? (
                <Text style={styles.stopEta} numberOfLines={1}>
                  {viaDest.resolvedAddress}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={() => {
                const v: ViaPoint = {
                  name: viaDest.name,
                  latitude: viaDest.latitude,
                  longitude: viaDest.longitude,
                };
                if (addStop(v)) {
                  setViaDest(null);
                  setViaQuery('');
                }
              }}
              accessibilityRole="button"
              accessibilityLabel="Use this as a stop on the way"
              style={({ pressed }) => [
                styles.viaAddButton,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.viaAddText}>Add stop</Text>
            </Pressable>
            <Pressable
              onPress={() => setViaDest(null)}
              accessibilityRole="button"
              accessibilityLabel="Cancel adding a stop"
              hitSlop={10}>
              <Ionicons name="close-circle" size={22} color={colors.muted} />
            </Pressable>
          </View>
        ) : vias.length >= MAX_STOPS ? (
          <Text style={styles.stopCapText}>
            {MAX_STOPS} stops is the max — remove one to add another.
          </Text>
        ) : (
          <View style={[styles.viaSearchRow, styles.viaSearchRowClear]}>
            <TextInput
              style={styles.viaInput}
              value={viaQuery}
              onChangeText={setViaQuery}
              placeholder="Add a stop on the way (optional)"
              placeholderTextColor={colors.muted}
              returnKeyType="search"
              onSubmitEditing={searchViaAddress}
              autoCorrect={false}
              multiline
              blurOnSubmit
              textAlignVertical="center"
              allowFontScaling={false}
              maxFontSizeMultiplier={1}
            />
            <Pressable
              onPress={searchViaAddress}
              accessibilityRole="button"
              accessibilityLabel="Search for the stop address"
              style={({ pressed }) => [
                styles.viaSearchButton,
                pressed && styles.pressed,
              ]}>
              {viaSearching ? (
                <ActivityIndicator color={colors.text} size="small" />
              ) : (
                <Ionicons name="add" size={22} color={colors.text} />
              )}
            </Pressable>
          </View>
        )}
        {stopsMsg ? <Text style={styles.stopCapText}>{stopsMsg}</Text> : null}
      </View>
    );
  }

  // Build #36 (Google Maps display): the map tap, shared by
  // both displays — extracted from the MapLibre onPress so the
  // Google display behaves identically: cancel any pending
  // hold-to-pin, poke the clean map, clear any selection. A
  // tap never drops a pin and never pauses follow (Build #35).
  function handleMapTap() {
    // Build #35 (note 4): a tap also cancels any pending
    // hold-to-pin.
    cancelHoldPin();
    // Build #33 (clean map): a map tap while navigating is
    // an interaction — bring the chrome back if it auto-hid
    // and restart the fade timer either way.
    if (navIndexRef.current !== null) {
      cleanLastTouchRef.current = Date.now();
      cleanHiddenRef.current = false;
      setCleanHiddenState(false);
      setCleanHidden(false);
    }
    setSelected(null);
    setSelectedPoi(null);
    setSearchResult(null);
  }

  // Build #39: the destination label chip — the company name
  // and/or the street number, shown over the search pin and
  // over the winner's flag so the driver can identify the
  // pickup/delivery building at the gate. Content rule: a
  // geocoder-verified facility name and the searched street
  // number; with no verified name the number stands alone,
  // big; with neither, no chip at all — a business name is
  // never invented.
  function destLabelChip(info: {
    facilityName?: string;
    streetNumber?: string;
  }) {
    const name = info.facilityName?.trim();
    const num = info.streetNumber?.trim();
    if (!name && !num) return null;
    return (
      <View style={styles.destLabelChip}>
        {name ? (
          <Text style={styles.destLabelName} numberOfLines={2}>
            {name}
          </Text>
        ) : null}
        {num ? (
          <Text
            style={
              name ? styles.destLabelNumber : styles.destLabelNumberBig
            }
            numberOfLines={1}>
            {num}
          </Text>
        ) : null}
      </View>
    );
  }

  // Build #40: the NAV destination chip's text — while Austin
  // is driving, the destination's identity rides in screen
  // space under the turn banner, where no marker snapshot or
  // camera move can hide it (his Nov 23, 2026 "Don't see it"
  // road test: the flag flew bare for the whole Lebanon run).
  // Name first; with no verified name, the street number big
  // with the street from the destination string; with neither,
  // the destination string itself. Null when there's nothing
  // honest to show.
  function navDestChipText(): string | null {
    const info = destLabelInfo;
    if (!info) return null;
    const name = info.name?.trim();
    const num = info.streetNumber?.trim();
    const destFirst = info.destName?.split(',')[0]?.trim();
    if (name) {
      return num && !name.includes(num) ? `${name} · ${num}` : name;
    }
    if (num) {
      return destFirst && destFirst !== num
        ? `${num} — ${destFirst.replace(new RegExp(`^${num}\\s*`), '')}`
        : num;
    }
    return destFirst || null;
  }

  // Build #54 (Austin, Dec 10, 2026): the in-nav prompt DOCK —
  // one compact banner for the whole weighAlert family (weigh
  // station, hazard, truck stop, low bridge, rest area). It
  // renders inside the top-left stack (below the turn +
  // destination cards, above the temperature pill) and, in
  // dash view, as the same compact banner floated top-left —
  // never the old free-floating BIG card that hung over the
  // map ("the prompts take up the whole screen"). Same
  // content and faces as the retired card: danger red for low
  // bridges, the chain's brand badge on truck-stop prompts.
  function renderAlertDock() {
    if (!weighAlert) return null;
    const danger = weighAlertCard?.kind === 'bridge';
    return (
      <View style={[styles.alertDock, danger && styles.alertCardDanger]}>
        <Text style={styles.alertDockIcon}>
          {weighAlertCard
            ? weighAlertCard.kind === 'weigh'
              ? '⚖️'
              : weighAlertCard.kind === 'bridge'
                ? '⚠️'
                : weighAlertCard.kind === 'rest'
                  ? '🅿️'
                  : '⛽'
            : '⚠️'}
        </Text>
        <View style={styles.alertCardBody}>
          <Text
            style={[
              styles.alertDockTitle,
              danger && styles.alertCardTitleDanger,
            ]}
            numberOfLines={1}>
            {weighAlertCard ? weighAlertCard.title : weighAlert}
          </Text>
          {weighAlertCard ? (
            <Text
              style={[
                styles.alertDockDetail,
                danger && styles.alertCardDetailDanger,
              ]}
              numberOfLines={1}>
              {weighAlertCard.detail}
            </Text>
          ) : null}
        </View>
        {weighAlertBadge ? (
          <View
            style={[
              styles.brandBadge,
              { backgroundColor: weighAlertBadge.bg },
            ]}>
            <Text
              style={[
                styles.brandBadgeText,
                { color: weighAlertBadge.fg },
              ]}>
              {weighAlertBadge.text}
            </Text>
          </View>
        ) : null}
      </View>
    );
  }

  // Build #39: the search pin with its label — one element for
  // both map displays (the Google searchPinElement prop and
  // the MapLibre marker child). Both displays anchor the
  // column's bottom-center to the coordinate, so the pin tip
  // stays the point and the label rides above it.
  function renderSearchPin(place: SavedPlace) {
    // Build #50 follow-up: with no verified facility name, the chip
    // carries the short street address (number + street, from
    // the place's own name string) instead of the bare street
    // number — the same content rule the winner's flag uses
    // (renderDestFlag), so the search-state pin and the
    // nav-state flag read the same at the same destination.
    const name = place.facilityName?.trim();
    const num = place.streetNumber?.trim();
    const first = place.name?.split(',')[0]?.trim();
    const chip = name
      ? destLabelChip({ facilityName: name, streetNumber: num })
      : num &&
          first &&
          first !== num &&
          first.toLowerCase().startsWith(num.toLowerCase())
        ? destLabelChip({ facilityName: first })
        : destLabelChip({ streetNumber: num });
    return (
      <View style={styles.searchPinWrap}>
        {chip}
        <Ionicons name="location" size={44} color={colors.primary} />
      </View>
    );
  }

  // Build #39: the winner's flag with its label. The stem
  // stays the wrap's LAST, lowest child — the Nov 8 anchor
  // invariant ("the end of flag pole is where truck drivers
  // check in") is untouched; the label rides above the flag
  // and only appears when the routed destination carries a
  // verified facility name or a street number.
  // Build #50: THE BLACK BOX FIX. On the Google display the
  // flag marker is a live child view the native side snapshots
  // once (tracksViewChanges={false}); in both confirmed
  // instances (Sedalia, Nov 25; McDonough GA, Nov 30) the
  // snapshot came out as the label chip's navy background and
  // orange border with EVERY text element missing — the chip
  // text AND the 🏁 emoji — at an inflated size: an empty
  // black box where the destination should be. Two changes
  // here, plus the snapshot-timing fix in GoogleMapDisplay:
  //  1. The flag is no longer a color-emoji Text (the element
  //     class that vanishes from these snapshots) — it is the
  //     flag-checkered ICON-FONT glyph, the same rendering
  //     technology as the stop/weigh badge faces that snapshot
  //     reliably on this display.
  //  2. The label always carries readable content when any
  //     exists: the verified facility name when place data
  //     has one; otherwise the short street address (number +
  //     street, from the destination string — the same
  //     composition navDestChipText uses); otherwise the
  //     street number alone. With none of those, no chip —
  //     the flag glyph and stem still mark the spot.
  function renderDestFlag() {
    const info = destLabelInfo;
    const name = info?.name?.trim();
    const num = info?.streetNumber?.trim();
    const destFirst = info?.destName?.split(',')[0]?.trim();
    const street =
      destFirst && num
        ? destFirst.replace(new RegExp(`^${num}\\s*`), '').trim()
        : destFirst;
    return (
      <View style={styles.destFlagWrap}>
        {info
          ? destLabelChip(
              name
                ? { facilityName: name, streetNumber: num }
                : num && street && street !== num
                  ? { facilityName: `${num} ${street}` }
                  : { streetNumber: num },
            )
          : null}
        <WavingFlag>
          <MaterialCommunityIcons
            name="flag-checkered"
            size={22}
            color="#F5EDD8"
            style={styles.destFlagGlyph}
          />
        </WavingFlag>
        <View style={styles.destFlagStem} />
      </View>
    );
  }

  // Build #36: Google-display badge renderers — the same
  // faces the MapLibre markers carry, as plain Views (the
  // Google Marker owns the press; the MapLibre versions wrap
  // theirs in a Pressable). Press handlers mirror the
  // MapLibre ones exactly.
  function googleStopBadge(stop: (typeof bundledStopMarkers)[number]) {
    const brandBadge =
      stop.chain !== 'Independent' ? CHAIN_BADGES[stop.chain] : undefined;
    return (
      <View
        style={
          brandBadge
            ? styles.poiBadgeClear
            : [
                styles.poiBadge,
                { backgroundColor: poiCategoryMeta('stops').color },
              ]
        }>
        {brandBadge ? (
          renderBrandBadge(brandBadge)
        ) : (
          <MaterialCommunityIcons name="gas-station" size={16} color="#FFFFFF" />
        )}
      </View>
    );
  }
  function googleWeighBadge(ws: (typeof bundledWeighMarkers)[number]) {
    return (
      <View
        style={[
          styles.poiBadge,
          { backgroundColor: poiCategoryMeta('weigh').color },
        ]}>
        <MaterialCommunityIcons name="scale-balance" size={16} color="#FFFFFF" />
      </View>
    );
  }
  function googleOsmBadge(poi: (typeof osmMarkers)[number]) {
    const catBadge = poi.category === 'catscale';
    const parkBadge = poi.category === 'parking' || poi.category === 'tpc';
    const fuelBadge =
      poi.category === 'fuel' ? chainBadgeForName(poi.name) : null;
    const branded = catBadge || parkBadge || fuelBadge !== null;
    return (
      <View
        style={
          branded
            ? styles.poiBadgeClear
            : [
                styles.poiBadge,
                { backgroundColor: poiCategoryMeta(poi.category).color },
              ]
        }>
        {catBadge ? (
          renderCatBadge()
        ) : parkBadge ? (
          renderParkingBadge()
        ) : fuelBadge ? (
          renderBrandBadge(fuelBadge)
        ) : (
          <MaterialCommunityIcons
            name={poiCategoryMeta(poi.category).icon as any}
            size={16}
            color="#FFFFFF"
          />
        )}
      </View>
    );
  }
  // Build #40: the facility name label face — one element for
  // both displays (the Google overlay marker child and the
  // MapLibre marker child). A quiet translucent pill for the
  // neighbors; the destination's own name gets the branded
  // navy/orange face, bigger — his building stands out of the
  // row. pointerEvents none: labels are readouts, never taps.
  function facilityLabelFace(l: FacilityLabel & { isDest?: boolean }) {
    return (
      <View
        pointerEvents="none"
        style={l.isDest ? styles.facilityLabelPillDest : styles.facilityLabelPill}>
        <Text
          style={l.isDest ? styles.facilityLabelTextDest : styles.facilityLabelText}
          numberOfLines={2}>
          {l.name}
        </Text>
      </View>
    );
  }
  function googleShieldBadge(s: { label: string; kind: string }) {
    return s.kind === 'interstate' ? (
      <View style={styles.shieldBadgeInterstate}>
        <View style={styles.shieldBand} />
        <Text style={styles.shieldTextInterstate}>{s.label}</Text>
      </View>
    ) : (
      <View style={styles.shieldBadge}>
        <Text style={styles.shieldText}>{s.label}</Text>
      </View>
    );
  }

  if (Platform.OS === 'web' || !MapLibreMap) {
    return (
      <View style={styles.webFallback}>
        <Ionicons name="map-outline" size={64} color={colors.muted} />
        <Text style={styles.webTitle}>Map needs the mobile app</Text>
        <Text style={styles.webText}>
          The live truck stop map runs on iOS and Android. The Truck Stops tab has
          the same {truckStops.length} locations as a searchable list.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container} ref={mapRootRef}>
      {/* Build #55: the reserved status-bar strip (see topInset
          above) — an opaque band over the map's top edge, in
          the app's surface color, so the phone's time / battery
          / signal always read against a clean background and
          the map is visibly cut short at the top. It never
          takes touches. Hidden in PiP, where the mini window
          has no status bar of its own to protect. */}
      {!inPip ? (
        <View
          pointerEvents="none"
          style={[styles.statusBarStrip, { height: topInset }]}
        />
      ) : null}
      {/* androidView="texture" (build #19): the map renders into
          the activity window's texture instead of an independent
          GLSurfaceView layer, so the picture-in-picture window
          keeps showing (and redrawing) the map after the PiP
          transition — a surface view detaches and freezes there. */}
      {/* Build #36 (Google Maps display): when the driver has
          picked the Google display in Route Settings AND this
          build carries a Maps key, the GoogleMapDisplay renders
          in place of the MapLibre map below — same state, same
          markers, same chrome (everything after the map element
          is renderer-independent). Otherwise the MapLibre map
          renders exactly as it always has. */}
      {googleDisplayActive ? (
        <GoogleMapDisplay
          mapRef={googleMapRef}
          initialRegion={{
            latitude: INITIAL_CENTER.latitude,
            longitude: INITIAL_CENTER.longitude,
            latitudeDelta: 16,
            longitudeDelta: 16,
          }}
          googleMapType={mapType === 'hybrid' ? 'hybrid' : 'standard'}
          night={nightActive}
          showsTraffic={routeSettings?.googleTraffic ?? true}
          onRegionChange={handleGoogleRegionChange}
          onRegionChangeComplete={handleGoogleRegionChangeComplete}
          onPress={handleMapTap}
          onLongPress={(lat, lng) => startHoldPin(lat, lng)}
          routeLineCoords={
            remainingCoords && remainingCoords.length > 1
              ? remainingCoords
              : routeCoords
          }
          routeColor={neonColor(navOptions.routeColor)}
          routeLineStyle={routeSettings?.routeLineStyle ?? 'solid'}
          pelletCoords={
            routePelletData
              ? routePelletData.features.map((f: any) => ({
                  latitude: f.geometry.coordinates[1],
                  longitude: f.geometry.coordinates[0],
                }))
              : []
          }
          pelletColor={
            markerKindFor(navOptions.truckMake) === 'pacman'
              ? '#FFB897'
              : neonColor(navOptions.routeColor)
          }
          pelletRadiusMeters={pelletRadiusMeters}
          trafficSegments={routeTrafficSegments}
          chevronSpacingM={chevronGeom?.spacingM}
          chevronSizeM={chevronGeom?.sizeM}
          chevronsSuppressed={
            // Build #58: inside the final approach the chevrons
            // come OFF — at close zoom their tight cluster
            // buried the route near the destination (Austin's
            // Dec 11 Benton shot).
            bannerDistMi !== null && bannerDistMi < 0.35
          }
          ghostMarkers={ghostPlacements.map((g) => ({
            key: `ghost-${g.name}`,
            coordinate: { latitude: g.latitude, longitude: g.longitude },
            image: GOOGLE_GHOST_IMAGES[g.name],
          }))}
          altRoutes={routeOptions.flatMap((opt, i) =>
            i !== selectedRouteIdx && opt.coords.length > 1
              ? [{ key: `alt-g-${i}`, optionIndex: i, coords: opt.coords }]
              : [],
          )}
          onSelectAlt={(i) => {
            if (navIndexRef.current === null) selectRouteOption(i);
          }}
          navCoordinate={
            navIndex !== null && (displayPos ?? myPos)
              ? {
                  latitude: (displayPos ?? myPos)!.latitude,
                  longitude: (displayPos ?? myPos)!.longitude,
                }
              : null
          }
          // Build #42 (item 2): the marker key carries the picked
          // make, so switching My truck (truck ↔ Mario ↔ Pac-Man)
          // forces a clean native remount of the Google marker.
          // Build #43: what remounts is now a pre-rendered image
          // icon, not the live child view whose snapshot pipeline
          // kept losing the marker on this display.
          navMarkerKey={`nav-truck-${markerEpoch}-${navOptions.truckMake}`}
          // Build #42 (item 1): identity of the ACTIVE route's
          // geometry. A reroute produces a new coordinate set, so
          // the key changes and the Google display remounts its
          // route polylines fresh — an in-place geometry update
          // on the native side is the fragile path after a
          // reroute. Trimming never touches routeCoords, so the
          // key is stable during normal driving.
          // Build #43: the key also carries routeLineEpoch —
          // deliberate remount moments (nav start, self-heal,
          // display activation, map ready) that the geometry
          // identity alone can't express.
          routeLineKey={
            routeCoords.length > 1
              ? `route-${routeCoords.length}-${routeCoords[0].latitude.toFixed(5)},${routeCoords[0].longitude.toFixed(5)}-${routeCoords[routeCoords.length - 1].latitude.toFixed(5)},${routeCoords[routeCoords.length - 1].longitude.toFixed(5)}-e${routeLineEpoch}`
              : 'route-none'
          }
          // Build #43: the Google nav marker is a pre-rendered
          // icon (see constants/navOptions GOOGLE_NAV_MARKER_*):
          // Pac-Man swaps between his two frame icons on the
          // chomp state the effect above maintains; every other
          // pick is its single composed icon.
          // Build #46: character picks (Pac-Man, the karts) no
          // longer rotate — Austin's standing spec (Nov 22) is
          // characters upright, "straight up and down, no
          // tilt", and the 3/4-pose kart art spun by the road's
          // bearing read crooked to him on the #44/#45 road
          // tests. Characters get rotation 0 AND flat=false
          // (billboard), so they sit screen-upright at every
          // heading and map bearing.
          // Build #50: TRUCKS join the billboards, and their
          // rotation becomes the SCREEN-space angle — the exact
          // formula the MapLibre marker has used since Build
          // #24/#26 (truckScreenDeg: bearing − map bearing).
          // Through #49 the truck was the last flat marker,
          // taking the raw route bearing as a native map-space
          // rotation — and it kept landing sideways on Austin's
          // phone: #47 rendered the course as a screen angle
          // beside the line, and the #49 road test (Nov 25,
          // I-70 W, HDG 269°) showed the rear-view art rotated
          // a full 90° across a road running straight up the
          // screen. The screen-space difference cannot drift
          // from the frame the driver is looking at: course-up
          // it sits at ~0 (nose up the road), north-latched it
          // carries the road's own bearing. The bearing VALUE
          // still comes from the #48 ladder (route line first);
          // only the frame it is expressed in changes.
          // Build #50 (smoke): a rolling truck pick also swaps
          // to its smoke icon on the googleSmokeOn state — the
          // chomp pattern, for the stacks.
          navMarkerImage={
            markerKindFor(navOptions.truckMake) === 'pacman'
              ? googlePacTimerClosed
                ? GOOGLE_NAV_MARKER_PACMAN_CLOSED
                : googleNavMarkerImage('pacman')
              : markerKindFor(navOptions.truckMake) === 'truck' &&
                  navIndex !== null &&
                  googleSmokeOn
                ? googleNavMarkerSmokeImage(navOptions.truckMake)
                : googleNavMarkerImage(navOptions.truckMake)
          }
          navMarkerRotation={
            markerKindFor(navOptions.truckMake) === 'truck'
              ? // Build #48: parked/off-route ladder. On-route the
                // #47 line bearing rules (navRouteBearingDeg). That
                // state is never cleared mid-session, so off-route
                // it already holds the LAST valid road bearing.
                // The defect was the next rung: with no road
                // bearing yet this session (e.g. #47 installed and
                // relaunched while parked in a lot — no accepted
                // projection, so no bearing ever produced), the
                // marker fell back to the smoothed GPS course,
                // which froze at his lot-maneuvering heading
                // (~45° in the Pilot lot, Nov 23, 23:11 CST) and
                // sat at that stale diagonal all night. The course
                // now applies ONLY while actually moving
                // (speedMph > 3, the same threshold the course
                // itself updates on); stopped with no road bearing,
                // the truck defaults to upright (0).
                // Build #50: the ladder's bearing is expressed in
                // SCREEN space — minus the map's own heading, the
                // truckScreenDeg formula — because the marker is
                // a billboard now (see the block comment above).
                (((navRouteBearingDeg ??
                  (speedMph !== null && speedMph > 3
                    ? (navCourseDeg ?? 0)
                    : 0)) +
                  // Build #54: front-view art (gold/silver)
                  // carries a 180° forward offset — same fix
                  // as truckScreenDeg on the MapLibre display.
                  truckArtForwardOffsetDeg(navOptions.truckMake) -
                  mapHeading) %
                  360 +
                  360) %
                360
              : 0
          }
          navMarkerFlat={false}
          onMapReady={() => {
            setRouteLineEpoch((e) => e + 1);
            setMarkerEpoch((e) => e + 1);
          }}
          searchCoordinate={
            searchResult && !searchResultIsRouteDest
              ? {
                  latitude: searchResult.latitude,
                  longitude: searchResult.longitude,
                }
              : null
          }
          searchPinElement={
            searchResult ? (
              renderSearchPin(searchResult)
            ) : (
              <Ionicons name="location" size={44} color={colors.primary} />
            )
          }
          searchPinKey={
            searchResult
              ? `search-${searchResult.latitude},${searchResult.longitude},${searchResult.facilityName ?? ''},${searchResult.streetNumber ?? ''}`
              : undefined
          }
          vias={vias.map((v) => {
            const saved = findCheckIn(checkIns, v.latitude, v.longitude, v.name);
            return {
              key: `via-g-${stopKey(v)}`,
              latitude: v.latitude,
              longitude: v.longitude,
              checkIn: saved
                ? { latitude: saved.latitude, longitude: saved.longitude }
                : undefined,
            };
          })}
          viaFlagElement={
            <Ionicons name="flag" size={34} color={colors.info} />
          }
          checkInFlagElement={
            <View style={styles.checkInFlagWrap}>
              <WavingFlag><Text style={styles.checkInFlagGlyph}>⚑</Text></WavingFlag>
              <View style={styles.checkInFlagStem} />
            </View>
          }
          stops={declutteredMarkers.stops}
          renderStopBadge={googleStopBadge}
          onStopPress={(stop) => {
            setSelected(stop);
            setSelectedPoi(null);
            setSearchResult(null);
          }}
          weighStations={declutteredMarkers.weigh}
          renderWeighBadge={googleWeighBadge}
          onWeighPress={(ws) => {
            setSelected(null);
            setSelectedPoi({
              id: `bundled-weigh-${ws.id}`,
              category: 'weigh',
              name: ws.name,
              latitude: ws.latitude,
              longitude: ws.longitude,
              detail: `${ws.interstate} · Mile ${ws.mileMarker} · ${ws.state}`,
            });
          }}
          osmPois={declutteredMarkers.osm}
          renderOsmBadge={googleOsmBadge}
          onPoiPress={(poi) => {
            setSelected(null);
            setSelectedPoi(poi);
          }}
          shields={routeShields}
          renderShield={googleShieldBadge}
          facilityLabels={facilityLabelMarkers}
          renderFacilityLabel={facilityLabelFace}
          destCoordinate={
            routeDest
              ? { latitude: routeDest.latitude, longitude: routeDest.longitude }
              : null
          }
          destFlagElement={renderDestFlag()}
          destFlagKey={
            routeDest
              ? `dest-${routeDest.latitude},${routeDest.longitude},${destLabelInfo?.name ?? ''},${destLabelInfo?.streetNumber ?? ''}`
              : undefined
          }
          checkInCoordinate={
            checkInFlagUi
              ? {
                  latitude: checkInFlagUi.latitude,
                  longitude: checkInFlagUi.longitude,
                }
              : null
          }
          entranceCoordinate={
            entranceUi
              ? {
                  latitude: entranceUi.latitude,
                  longitude: entranceUi.longitude,
                }
              : null
          }
          entranceElement={renderEntranceSuggest()}
          onEntrancePress={() => setEntranceCardOffKey(null)}
          hazards={navOptions.hazards ? hazards : []}
          renderHazard={(hz: (typeof hazards)[number]) => (
            <View style={styles.hazardPin}>
              <Text style={styles.hazardPinText}>{HAZARD_ICONS[hz.kind]}</Text>
            </View>
          )}
          lowBridges={lowBridges}
          renderLowBridge={(b) => (
            <View style={styles.lowBridgeBadge}>
              <Text style={styles.lowBridgeBadgeText}>⚠ {b.label}</Text>
            </View>
          )}
          onLowBridgePress={(b) =>
            showWeighAlert(`⚠️ Low bridge — ${b.label} clearance`)
          }
          radarTileUrl={
            navOptions.radar && radarPath
              ? `https://tilecache.rainviewer.com${radarPath}/256/{z}/{x}/{y}/2/1_1.png`
              : null
          }
        />
      ) : (
      <MapLibreMap
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        mapStyle={activeMapStyle}
        logoEnabled={false}
        touchRotate={true}
        androidView="texture"
        onRegionIsChanging={handleRegionIsChanging}
        onRegionDidChange={handleRegionDidChange}
        onLongPress={(event: any) => {
          // MapLibre RN v11: long-press events arrive as
          // NativeSyntheticEvent<PressEvent> — nativeEvent.lngLat is
          // a [longitude, latitude] pair.
          // Build #36 (was #35's 3-second spec; Austin cut it
          // to ~2 s on the #35 road test): the native
          // long-press only STARTS the hold now; the pin drops
          // (and dropPin routes / moves the destination from
          // there) when the hold completes ~2 s after
          // touch-down. See startHoldPin/holdPinRef.
          const lngLat = event?.nativeEvent?.lngLat;
          if (!lngLat) return;
          startHoldPin(lngLat[1], lngLat[0]);
        }}
        onPress={handleMapTap}>
        <MLCamera
          ref={cameraRef}
          maxZoom={22}
          initialViewState={{
            center: [INITIAL_CENTER.longitude, INITIAL_CENTER.latitude],
            zoom: 3.5,
          }}
        />
        {/* Build #54: MapLibre's native location puck only
            renders while NOT navigating. During navigation the
            truck marker owns the position — the puck sat at
            the same point as a second, competing marker
            (Austin's Dec 10 full-map reports: the gold truck
            "removed", a small dark shape at his position). */}
        {navIndex === null ? <MLUserLocation /> : null}
        {searchResult && !searchResultIsRouteDest ? (
          <MLMarker
            lngLat={[searchResult.longitude, searchResult.latitude]}
            anchor="bottom">
            {renderSearchPin(searchResult)}
          </MLMarker>
        ) : null}
        {navIndex !== null && (displayPos ?? myPos) ? (
          <MLMarker
            key={`nav-truck-${markerEpoch}-${navOptions.truckMake}`}
            lngLat={[
              (displayPos ?? myPos)!.longitude,
              (displayPos ?? myPos)!.latitude,
            ]}
            anchor="center">
            {/* Build #24 (item 4): the cutout heading-locks —
                the spin group rotates by (course − map bearing)
                so the cab leads up-route at any map rotation
                (build #19's never-rotate decision is superseded;
                on satellite at drive-up rotation the un-rotated
                rear view read as a truck lying sideways).
                Build #27: the dark pad and the black silhouette
                halo that sat behind the cutout are GONE, per
                Larry's road test of #26 ("no shadow just truck
                perfectly"), and the marker PNGs are tight-cropped
                to the truck itself — the marker is only the
                truck now, nothing behind or under it. */}
            {/* Build #34 (lag): the marker is the memoized
                NavTruckMarker component (defined with the other
                marker pieces above). The screen hands it bucketed
                props — speed in 5 mph steps, rotation in whole
                degrees — so the constant GPS / motion-tick renders
                skip the marker subtree instead of rebuilding it
                20 times a second. The marker key/epoch above is
                untouched. */}
            <NavTruckMarker
              make={navOptions.truckMake}
              speedMph={
                speedMph === null ? null : Math.round(speedMph / 5) * 5
              }
              screenDeg={Math.round(truckScreenDeg)}
            />
          </MLMarker>
        ) : null}
        {/* Build #58: the Pac-Man theme's ghosts on the route
            ahead (ghostPlacements — Clyde closest … Blinky
            furthest). Plain image markers, screen-upright. */}
        {ghostPlacements.map((g) => (
          <MLMarker
            key={`ghost-${g.name}`}
            lngLat={[g.longitude, g.latitude]}
            anchor="center">
            <Image source={GHOST_IMAGES[g.name]} style={styles.ghostMarker} />
          </MLMarker>
        ))}
        {/* Stops on the way (build #18): every stop keeps the blue
            flag treatment the single via point had. A stop with a
            driver-saved check-in ALSO gets the small amber flag at
            the saved point — check-ins apply per stop the same way
            they apply to a destination. Same anchor discipline as
            the destination's check-in flag: anchor "bottom", the
            stem is the wrap's last, lowest child. */}
        {vias.map((v) => (
          <MLMarker
            key={`via-${stopKey(v)}`}
            lngLat={[v.longitude, v.latitude]}
            anchor="bottom">
            <Ionicons name="flag" size={34} color={colors.info} />
          </MLMarker>
        ))}
        {vias.map((v) => {
          const saved = findCheckIn(checkIns, v.latitude, v.longitude, v.name);
          if (!saved) return null;
          return (
            <MLMarker
              key={`via-checkin-${stopKey(v)}`}
              lngLat={[saved.longitude, saved.latitude]}
              anchor="bottom">
              <View style={styles.checkInFlagWrap}>
                <WavingFlag><Text style={styles.checkInFlagGlyph}>⚑</Text></WavingFlag>
                <View style={styles.checkInFlagStem} />
              </View>
            </MLMarker>
          );
        })}
        {declutteredMarkers.stops.map((stop) => {
          // Build #24 (item 13): a branded chain gets its brand
          // badge (Flying J yellow/red FJ, Pilot red P, ...);
          // Independent stops keep the generic badge. The chain
          // comes from the dataset's verified chain field — never
          // inferred from the name or location here.
          const brandBadge =
            stop.chain !== 'Independent' ? CHAIN_BADGES[stop.chain] : undefined;
          return (
            <MLMarker
              key={`stop-${stop.id}`}
              lngLat={[stop.longitude, stop.latitude]}
              anchor="center">
              <Pressable
                onPress={() => {
                  setSelected(stop);
                  setSelectedPoi(null);
                  setSearchResult(null);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Truck stop: ${stop.name}`}
                style={
                  brandBadge
                    ? styles.poiBadgeClear
                    : [
                        styles.poiBadge,
                        { backgroundColor: poiCategoryMeta('stops').color },
                      ]
                }>
                {brandBadge ? (
                  renderBrandBadge(brandBadge)
                ) : (
                  <MaterialCommunityIcons name="gas-station" size={16} color="#FFFFFF" />
                )}
              </Pressable>
            </MLMarker>
          );
        })}
        {/* Build #40: facility name labels, drawn by the app at
            the buildings (see facilityLabelMarkers). Declared
            BEFORE the POI badge families so the badges draw on
            top of the text, never under it. */}
        {facilityLabelMarkers.map((l) => (
          <MLMarker
            key={l.id}
            lngLat={[l.longitude, l.latitude]}
            anchor="center">
            {facilityLabelFace(l)}
          </MLMarker>
        ))}
        {declutteredMarkers.weigh.map((ws) => (
          <MLMarker
            key={`weigh-${ws.id}`}
            lngLat={[ws.longitude, ws.latitude]}
            anchor="center">
            <Pressable
              onPress={() => {
                setSelected(null);
                setSelectedPoi({
                  id: `bundled-weigh-${ws.id}`,
                  category: 'weigh',
                  name: ws.name,
                  latitude: ws.latitude,
                  longitude: ws.longitude,
                  detail: `${ws.interstate} · Mile ${ws.mileMarker} · ${ws.state}`,
                });
              }}
              accessibilityRole="button"
              accessibilityLabel={`Weigh station: ${ws.name}`}
              style={[
                styles.poiBadge,
                { backgroundColor: poiCategoryMeta('weigh').color },
              ]}>
              <MaterialCommunityIcons name="scale-balance" size={16} color="#FFFFFF" />
            </Pressable>
          </MLMarker>
        ))}
        {declutteredMarkers.osm.map((poi) => {
          // Build #24 (item 13): branded faces for the categories
          // whose data names a brand — CAT Scale locations (the
          // category itself is the brand, matched in OSM by
          // brand/operator), parking (the blue P), and fuel POIs
          // whose own name names a travel-center chain. Every
          // other category keeps the generic badge.
          const catBadge = poi.category === 'catscale';
          const parkBadge =
            poi.category === 'parking' || poi.category === 'tpc';
          const fuelBadge =
            poi.category === 'fuel' ? chainBadgeForName(poi.name) : null;
          const branded = catBadge || parkBadge || fuelBadge !== null;
          return (
            <MLMarker
              key={poi.id}
              lngLat={[poi.longitude, poi.latitude]}
              anchor="center">
              <Pressable
                onPress={() => {
                  setSelected(null);
                  setSelectedPoi(poi);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${poiCategoryMeta(poi.category).label}: ${poi.name}`}
                style={
                  branded
                    ? styles.poiBadgeClear
                    : [
                        styles.poiBadge,
                        {
                          backgroundColor: poiCategoryMeta(poi.category).color,
                        },
                      ]
                }>
                {catBadge ? (
                  renderCatBadge()
                ) : parkBadge ? (
                  renderParkingBadge()
                ) : fuelBadge ? (
                  renderBrandBadge(fuelBadge)
                ) : (
                  <MaterialCommunityIcons
                    name={poiCategoryMeta(poi.category).icon as any}
                    size={16}
                    color="#FFFFFF"
                  />
                )}
              </Pressable>
            </MLMarker>
          );
        })}
        {routeOptions.length > 1
          ? routeOptions.map((opt, i) =>
              i !== selectedRouteIdx && opt.coords.length > 1 ? (
                <MLGeoJSONSource
                  key={`alt-${i}`}
                  id={`altRoute${i}`}
                  data={{
                    type: 'Feature',
                    properties: {},
                    geometry: {
                      type: 'LineString',
                      coordinates: opt.coords.map((c) => [c.longitude, c.latitude]),
                    },
                  }}
                  onPress={(event: any) => {
                    // Tapping an alternate line picks it (planning
                    // only — the chips in the route card are the
                    // always-available path). Stop the tap reaching
                    // the map's own onPress, which would clear the
                    // selection or drop a pin on the same spot.
                    event?.stopPropagation?.();
                    if (navIndexRef.current === null) selectRouteOption(i);
                  }}>
                  <MLLayer
                    id={`altRouteLine${i}`}
                    type="line"
                    paint={{
                      'line-color': '#A9C6EA',
                      'line-width': 5,
                      'line-opacity': 0.8,
                    }}
                    layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                  />
                  {navIndex === null ? (
                    <MLLayer
                      id={`altRouteHit${i}`}
                      type="line"
                      paint={{
                        'line-color': '#000000',
                        'line-width': 22,
                        'line-opacity': 0,
                      }}
                      layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                    />
                  ) : null}
                </MLGeoJSONSource>
              ) : null,
            )
          : null}
        {routeCoords.length > 1 ? (
          <MLGeoJSONSource
            id="route"
            data={{
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'LineString',
                coordinates: (remainingCoords && remainingCoords.length > 1
                  ? remainingCoords
                  : routeCoords
                ).map((c) => [c.longitude, c.latitude]),
              },
            }}>
            {/* Build #27 (item 9): the route line goes NEON —
                Larry: "more neon brighter and a little bit wider,
                a little bit thicker", whichever color he picked.
                A wide translucent glow in the lightened color
                rides under a thicker, full-opacity neon core
                (widths now scale with zoom instead of the old
                flat 5).
                Build #29 (Austin, Nov 16, 2026): the picked color
                is now GREEN by default (see navOptions), and the
                line gets thicker again — core 4.5/7.5/11 →
                6/10/14.5 and a wider glow — so over the new neon
                road network the route is still unmistakably the
                loudest line on the map. */}
            {routeSettings?.routeLineStyle === 'dots' ? (
              // Build #33 'dots' style: the solid neon line is
              // replaced by the pellet trail (routePellets
              // source, drawn right after this one); only a
              // faint thin thread stays so the route beyond the
              // pellet window still reads as a path.
              <MLLayer
                id="routeDotsBase"
                type="line"
                paint={{
                  'line-color': neonColor(navOptions.routeColor),
                  'line-width': 4,
                  'line-opacity': 0.22,
                }}
                layout={{ 'line-cap': 'round', 'line-join': 'round' }}
              />
            ) : (
              <>
                <MLLayer
                  id="routeGlow"
                  type="line"
                  paint={{
                    'line-color': neonColor(navOptions.routeColor),
                    'line-width': [
                      'interpolate',
                      ['linear'],
                      ['zoom'],
                      10, 16,
                      14, 26,
                      17, 38,
                    ],
                    'line-opacity': 0.35,
                  }}
                  layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                />
                <MLLayer
                  id="routeLine"
                  type="line"
                  paint={{
                    'line-color': neonColor(navOptions.routeColor),
                    'line-width': [
                      'interpolate',
                      ['linear'],
                      ['zoom'],
                      10, 6,
                      14, 10,
                      17, 14.5,
                    ],
                    'line-opacity': 1,
                  }}
                  layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                />
              </>
            )}
          </MLGeoJSONSource>
        ) : null}
        {/* Build #55 (item 8): Google's traffic intervals for
            this route, painted over the MapLibre route line —
            the same segments the Google display draws as
            polylines (see routeTrafficSegments). Rendered only
            when intervals exist; the color rides on each
            feature. */}
        {routeTrafficSegments.length > 0 ? (
          <MLGeoJSONSource id="routeTraffic" data={routeTrafficGeoJSON}>
            <MLLayer
              id="routeTrafficLine"
              type="line"
              paint={{
                'line-color': ['get', 'color'],
                'line-width': [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  10, 5,
                  14, 8,
                  17, 12,
                ],
                'line-opacity': 0.9,
              }}
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            />
          </MLGeoJSONSource>
        ) : null}
        {/* Build #33: the pellet trail for the 'dots' route-line
            style — round dots along the remaining route ahead
            (data computed in routePelletData; passed pellets
            vanish with the remaining-route trim, i.e. Pac-Man
            eats them).
            Build #35 (Austin, Nov 22, 2026): with the Pac-Man
            marker picked, the pellets wear the ARCADE color —
            the pale peach-cream of the maze pellets in the game
            (#FFB897) — instead of his route color (his current
            dots were green). Other markers keep the picked
            route color: the cream belongs to the game look. */}
        {routePelletData ? (
          <MLGeoJSONSource id="routePellets" data={routePelletData}>
            <MLLayer
              id="routePelletDots"
              type="circle"
              paint={{
                'circle-color':
                  markerKindFor(navOptions.truckMake) === 'pacman'
                    ? '#FFB897'
                    : neonColor(navOptions.routeColor),
                'circle-radius': [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  10, 4,
                  14, 6.5,
                  17, 9,
                ],
                'circle-stroke-color': 'rgba(0,0,0,0.35)',
                'circle-stroke-width': 1,
                'circle-opacity': 1,
              }}
            />
          </MLGeoJSONSource>
        ) : null}
        {/* Winner's flag on the FINAL destination (Larry, 2026-11-08):
            the checkered flag marks where the driver checks in. It is
            planted at the last coordinate of the full routeCoords —
            the rendered line may trim behind the truck while driving,
            but routeCoords always keeps the destination — so the flag
            tracks every new route and re-aim, shows while browsing
            and while navigating, and clears with the route. Declared
            after the route line and the other markers so it draws on
            top. Via points keep their blue flag.
            ANCHOR INVARIANT (Larry, 2026-11-08 01:34): "The end of
            flag pole is where truck drivers check in" — the BOTTOM
            TIP of the pole is the precise marker point. anchor
            "bottom" pins the child view's bottom-center (x 0.5,
            y 1.0) to routeDest; destFlagWrap centers the stem
            horizontally and the stem is its LAST, lowest child with
            no padding, margin or shadow below it, so the center of
            the pole's bottom tip lands exactly on the destination
            coordinate. Keep it that way: never add anything below
            the stem, never pad the wrap, and keep the flag SMALL
            (Larry reversed the big-flag idea the same night — his
            example was about placement, not size). */}
        {/* Build #27 (item 3): the repeated interstate shields on
            the route ahead of the truck (positions computed in
            the nav loop). Drawn after the route line so they sit
            on top of it; the badge is a plain interstate shield
            face — white, black edge, red crown band. */}
        {routeShields.map((s) => (
          <MLMarker
            key={s.id}
            lngLat={[s.longitude, s.latitude]}
            anchor="center">
            {s.kind === 'interstate' ? (
              // Build #30 (item 20): the interstate badge is the
              // real shield's color scheme — red crown band over
              // a blue body, white number, WHITE outline (Austin's
              // styling call, Nov 17, 2026).
              <View style={styles.shieldBadgeInterstate}>
                <View style={styles.shieldBand} />
                <Text style={styles.shieldTextInterstate}>{s.label}</Text>
              </View>
            ) : (
              // US highways, state routes and county roads
              // (build #31): plain white badge, black numbers.
              <View style={styles.shieldBadge}>
                <Text style={styles.shieldText}>{s.label}</Text>
              </View>
            )}
          </MLMarker>
        ))}
        {routeDest ? (
          <MLMarker
            lngLat={[routeDest.longitude, routeDest.latitude]}
            anchor="bottom">
            {renderDestFlag()}
          </MLMarker>
        ) : null}
        {/* Second flag: the driver's own saved check-in point
            (Larry, Nov 8). SMALLER than the winner's flag, same
            minimal no-chip look, distinguished by its amber flag
            glyph alone — no label. (The automatic map-detected
            "Truck entrance" version was removed Nov 8 at Larry's
            call; Build #40 brought a suggestion back under
            strict gates as a separate dashed marker, below —
            this saved flag always supersedes it.) Same anchor
            invariant as the winner's flag: anchor "bottom", the
            stem is the wrap's last and lowest child with
            nothing below it, so the pole tip lands exactly on
            the check-in point. */}
        {checkInFlagUi ? (
          <MLMarker
            lngLat={[checkInFlagUi.longitude, checkInFlagUi.latitude]}
            anchor="bottom">
            <View style={styles.checkInFlagWrap}>
              <WavingFlag><Text style={styles.checkInFlagGlyph}>⚑</Text></WavingFlag>
              <View style={styles.checkInFlagStem} />
            </View>
          </MLMarker>
        ) : null}
        {/* Build #40: the truck-entrance SUGGESTION marker —
            dashed violet "Truck entrance?" pill (see
            renderEntranceSuggest). A question, not a claim: it
            exists only under the strict gates in the resolver,
            and his saved flag above always supersedes it. */}
        {entranceUi ? (
          <MLMarker
            lngLat={[entranceUi.longitude, entranceUi.latitude]}
            anchor="bottom">
            {renderEntranceSuggest()}
          </MLMarker>
        ) : null}
        {navOptions.hazards
          ? hazards.map((hz) => (
              <MLMarker key={hz.id} lngLat={[hz.longitude, hz.latitude]}>
                <View style={styles.hazardPin}>
                  <Text style={styles.hazardPinText}>
                    {HAZARD_ICONS[hz.kind]}
                  </Text>
                </View>
              </MLMarker>
            ))
          : null}
        {/* Low bridges on the active route (build #17): a small red
            clearance badge where the route passes under. Declared
            last so it draws on top of the route line and pins. */}
        {lowBridges.map((b) => (
          <MLMarker
            key={`lb-${b.id}-${b.alongMi.toFixed(2)}`}
            lngLat={[b.longitude, b.latitude]}
            anchor="center">
            <Pressable
              onPress={() =>
                showWeighAlert(`⚠️ Low bridge — ${b.label} clearance`)
              }
              accessibilityRole="button"
              accessibilityLabel={`Low bridge, clearance ${b.label}`}
              style={styles.lowBridgeBadge}>
              <Text style={styles.lowBridgeBadgeText}>⚠ {b.label}</Text>
            </Pressable>
          </MLMarker>
        ))}
      </MapLibreMap>
      )}
      {/* Build #21 PiP layout: while the picture-in-picture mini
          window is up, this compact turn banner is the ONLY overlay
          — the map fills the window and every other piece of chrome
          below (search bar, cards, rail, nav strip) is withheld,
          and the tab layout hides its bar/header off the same flag.
          Exiting PiP restores the full layout. */}
      {inPip && navIndex !== null ? (
        <View
          style={[
            styles.pipBanner,
            // Build #58: the active theme's banner color.
            { backgroundColor: activeThemeProfile.bannerColor },
          ]}
          pointerEvents="none"
          testID="pip-compact-banner">
          {turnDistText ? (
            <Text
              style={styles.pipBannerDist}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}>
              {turnDistText}
            </Text>
          ) : null}
          <Text
            style={[
              styles.pipBannerText,
              // Build #58: maneuver only (parenthetical split
              // off) at the theme's text scale — fixed size, no
              // shrink-to-fit.
              {
                fontSize: Math.round(
                  16 * activeThemeProfile.textScale,
                ),
                lineHeight: Math.round(
                  20 * activeThemeProfile.textScale,
                ),
              },
            ]}
            numberOfLines={2}>
            {bannerMainOnly ?? 'Navigating'}
          </Text>
        </View>
      ) : null}
      {!inPip && (
        <>
      {/* Build #22 (item 1) diagnostic marker: rendered ONLY in the
          PiP overview state, so an exported bundle can be checked
          for the whole-route overview wiring. Invisible in the app. */}
      {pipOverview ? (
        <View testID="pip-route-overview" style={styles.pipDiag} />
      ) : null}
      <Text style={styles.attribution}>
        {googleDisplayActive
          ? '© Google Maps'
          : mapType === 'standard'
            ? nightActive
              ? '© OpenMapTiles © OpenStreetMap contributors'
              : '© OpenStreetMap contributors'
            : 'Imagery © Esri'}
      </Text>

      {/* Build #22 (item 3): while navigating, the search/address
          bar steps aside entirely — the turn banner owns the top of
          the screen now. It returns the moment navigation ends or
          the steps panel opens. */}
      {!turnBannerUp ? (
      <View style={styles.searchBar}>
        {routeInfo !== null || navIndex !== null ? (
          // Build #19: with a route up, the box shows the
          // destination's FULL address as a read-only label. The
          // single-line TextInput scrolled long addresses so only
          // the tail ("…venue, Sedalia") stayed visible — the
          // street part was cut off while driving. The label wraps
          // to two lines and shrinks to fit, so nothing clips.
          // Before navigation starts, tapping the label (the ✕)
          // clears the route and brings the search box back; while
          // navigating it is display-only.
          navIndex !== null ? (
            <View style={styles.searchDestBox}>
              <Ionicons name="flag" size={18} color={colors.primary} />
              <Text
                style={styles.searchDestText}
                numberOfLines={2}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                allowFontScaling={false}>
                {destContext?.name?.trim() || query || 'Destination'}
              </Text>
            </View>
          ) : (
            <Pressable
              onPress={clearRoute}
              accessibilityRole="button"
              accessibilityLabel={`Destination: ${
                destContext?.name ?? query
              }. Tap to clear the route and search again.`}
              style={({ pressed }) => [
                styles.searchDestBox,
                pressed && styles.pressed,
              ]}>
              <Ionicons name="flag" size={18} color={colors.primary} />
              <Text
                style={styles.searchDestText}
                numberOfLines={2}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                allowFontScaling={false}>
                {destContext?.name?.trim() || query || 'Destination'}
              </Text>
              <Ionicons name="close-circle" size={20} color={colors.muted} />
            </Pressable>
          )
        ) : (
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={handleQueryChange}
            placeholder={listening ? 'Listening… say a place' : 'Type an address or place'}
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            onSubmitEditing={() => void searchAddress()}
            autoCorrect={false}
            multiline
            blurOnSubmit
            textAlignVertical="center"
            allowFontScaling={false}
            maxFontSizeMultiplier={1}
          />
        )}
        <Pressable
          onPress={() => void startVoiceSearch()}
          accessibilityRole="button"
          accessibilityLabel={
            listening
              ? 'Stop listening'
              : 'Search by voice — tap and say a place'
          }
          style={({ pressed }) => [
            styles.micButton,
            listening && styles.micButtonOn,
            pressed && styles.pressed,
          ]}>
          <Ionicons
            name={listening ? 'mic' : 'mic-outline'}
            size={24}
            color={listening ? '#FFFFFF' : colors.text}
          />
        </Pressable>
        <Pressable
          onPress={() => void searchAddress()}
          accessibilityRole="button"
          accessibilityLabel="Search for the address"
          style={({ pressed }) => [styles.searchButton, pressed && styles.pressed]}>
          {searching ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Ionicons name="search" size={24} color="#FFFFFF" />
          )}
        </Pressable>
      </View>
      ) : null}

      {/* Build #22 (item 5a): while typing, the suggestion list drops
          below the (possibly two-line) search box instead of sitting
          at its old fixed offset and covering the wrapped text. */}
      {suggestions.length > 0 ? (
        <View
          style={[
            styles.suggestBox,
            query.length > 34 && styles.suggestBoxTall,
          ]}>
          {suggestions.map((place) => (
            <Pressable
              key={place.id}
              onPress={() => applySuggestion(place)}
              accessibilityRole="button"
              accessibilityLabel={`Use address ${place.name}`}
              style={({ pressed }) => [
                styles.suggestRow,
                pressed && styles.pressed,
              ]}>
              <Ionicons name="location-outline" size={20} color={colors.muted} />
              <Text style={styles.suggestText} numberOfLines={2}>
                {place.name}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Build #54: the address picker. Resolution found more
          than one defensible match (or only matches outside
          the typed state) — the driver picks the right one
          BEFORE any pin or route is set. Each row is the full
          resolved address its source reported: street, city,
          STATE and ZIP, so two same-named towns can never be
          confused. Street-grade rows say so. */}
      {destPicker ? (
        <View style={styles.pickerBox}>
          <View style={styles.recentsHeader}>
            <Text style={styles.pickerTitle}>
              Which address do you mean?
            </Text>
            <Pressable
              onPress={() => setDestPicker(null)}
              accessibilityRole="button"
              accessibilityLabel="Close address choices"
              hitSlop={10}
              style={styles.closeButton}>
              <Ionicons name="close" size={20} color={colors.muted} />
            </Pressable>
          </View>
          {destPicker.candidates.map((c, i) => (
            <Pressable
              key={`${c.latitude},${c.longitude},${i}`}
              onPress={() => void pickDestCandidate(c)}
              accessibilityRole="button"
              accessibilityLabel={`Use address ${c.resolvedAddress ?? destPicker.query}`}
              style={({ pressed }) => [
                styles.suggestRow,
                pressed && styles.pressed,
              ]}>
              <Ionicons name="location-outline" size={20} color={colors.muted} />
              <View style={styles.pickerTextWrap}>
                <Text style={styles.suggestText} numberOfLines={2}>
                  {c.resolvedAddress ?? destPicker.query}
                </Text>
                {c.approx === 'street' ? (
                  <Text style={styles.pickerSub}>
                    Street match — exact number not confirmed
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Build #33: previous addresses — shown under the search
          box while it's empty (before he types, and again when he
          clears it). One tap re-picks the destination from its
          stored coordinates; the trash button removes just that
          entry, and Clear all wipes the list. The list itself is
          capped at the last 10 (constants/recentAddresses.ts)
          and persists across the app fully closing — enter an
          address once, come back tomorrow, it's still here. */}
      {!recentsDismissed &&
      suggestions.length === 0 &&
      query.trim().length === 0 &&
      searchResult === null &&
      navIndex === null &&
      recentAddresses.length > 0 ? (
        <View style={styles.suggestBox}>
          <View style={styles.recentsHeader}>
            <Text style={styles.recentsTitle}>Previous addresses</Text>
            <Pressable
              onPress={clearRecents}
              accessibilityRole="button"
              accessibilityLabel="Clear all previous addresses"
              hitSlop={10}
              style={styles.recentsClear}>
              <Text style={styles.recentsClearText}>Clear all</Text>
            </Pressable>
            <Pressable
              onPress={() => setRecentsDismissed(true)}
              accessibilityRole="button"
              accessibilityLabel="Hide previous addresses"
              hitSlop={10}
              style={styles.closeButton}>
              <Ionicons name="close" size={20} color={colors.muted} />
            </Pressable>
          </View>
          {recentAddresses.slice(0, 10).map((place) => (
            <View key={place.id} style={styles.suggestRow}>
              <Pressable
                onPress={() => applyRecent(place)}
                accessibilityRole="button"
                accessibilityLabel={`Go to ${place.name}`}
                style={({ pressed }) => [
                  styles.recentsMain,
                  pressed && styles.pressed,
                ]}>
                <Ionicons name="time-outline" size={20} color={colors.muted} />
                <Text style={styles.suggestText} numberOfLines={2}>
                  {place.name}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => deleteRecent(place.id)}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${place.name} from previous addresses`}
                hitSlop={10}
                style={styles.closeButton}>
                <Ionicons name="trash-outline" size={19} color={colors.danger} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {/* Build #19: the always-visible turn banner across the top
          of the map while navigating — next maneuver in big text
          (Valhalla's wording carries the exit numbers), the
          distance to that turn beside it, and the following
          maneuver as a small "Then" line. It replaces nothing: the
          rail card and the steps panel still work as before.
          Build #24: the banner is now a Pressable — tapping it
          speaks the current instruction + the Then maneuver
          (item 9). The main column leads with the current-road
          readout (item 3), the Then line became a compact
          "Then:" + arrow chip (item 10), and a lane strip rides
          under the banner when the next maneuver carries lane
          data (item 1). */}
      {turnBannerUp && turnNextStep && !dashMode ? (
        <Pressable
          style={[
            styles.turnBanner,
            {
              top: bannerTop,
              // Build #58: the active theme's banner color.
              backgroundColor: activeThemeProfile.bannerColor,
            },
          ]}
          onLayout={(e) => {
            const h = Math.round(e.nativeEvent.layout.height);
            setBannerHeight((prev) => (Math.abs(prev - h) >= 1 ? h : prev));
          }}
          onPress={speakTurnBanner}
          accessibilityRole="button"
          accessibilityLabel="Turn instruction. Tap to hear it spoken out loud.">
          <View style={styles.turnBannerRow}>
            {turnDistText ? (
              <View style={styles.turnBannerDist}>
                <Text
                  style={styles.turnBannerDistText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.55}>
                  {turnDistText}
                </Text>
                {/* Build #34: the label matches the banner's
                    meaning — a straight run says STRAIGHT, not
                    TO TURN (the #33 label said TO TURN even at
                    180 mi of straight interstate). */}
                <Text style={styles.turnBannerDistLabel}>
                  {bannerContinuesStraight ? 'STRAIGHT' : 'TO TURN'}
                </Text>
                {/* Build #55 (Austin, Dec 10, 2026, 4:59 PM ET —
                    I-75 at exit 238A): "in the top banner, right
                    by the distance number, add an arrow — like a
                    veer off to the right arrow — showing which
                    side the turn/exit is on." The side comes from
                    the maneuver itself (maneuverDir — the same
                    text/type classification the Then chip and the
                    turn ding use; Google steps also carry their
                    maneuver enum now). Right exits veer right,
                    left exits veer left, a straight run points
                    up. */}
                <Ionicons
                  name={
                    (maneuverDir(turnNextStep) === 'right'
                      ? 'return-up-forward'
                      : maneuverDir(turnNextStep) === 'left'
                        ? 'return-up-back'
                        : 'arrow-up') as any
                  }
                  size={26}
                  color="#FFFFFF"
                  style={styles.turnBannerVeer}
                />
              </View>
            ) : null}
            <View style={styles.turnBannerMain}>
              {currentRoad ? (
                <Text
                  style={styles.turnBannerRoad}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}>
                  On {currentRoad}
                </Text>
              ) : null}
              <Text
                style={[
                  styles.turnBannerText,
                  // Build #58: the maneuver at a FIXED large
                  // size (the theme's text scale) — the old
                  // shrink-to-fit is gone; long text is
                  // shortened by the parenthetical split
                  // instead of shrunk.
                  {
                    fontSize: Math.round(
                      18 * activeThemeProfile.textScale,
                    ),
                    lineHeight: Math.round(
                      22 * activeThemeProfile.textScale,
                    ),
                  },
                ]}
                numberOfLines={2}>
                {bannerMainOnly}
              </Text>
              {bannerSubText ? (
                <Text
                  style={styles.turnBannerSub}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}>
                  ({bannerSubText})
                </Text>
              ) : null}
              {turnThenStep ? (
                <View style={styles.thenChip}>
                  <Text style={styles.thenChipLabel}>Then:</Text>
                  <Ionicons
                    name={thenArrowName(turnThenStep) as any}
                    size={13}
                    color="#FFFFFF"
                  />
                </View>
              ) : null}
            </View>
            {/* Build #57 (item 9): the tap-to-speak affordance,
                made visible — the banner has spoken on tap since
                #24, but nothing on it said so, and in the field
                it read as a plain readout. The speaker glyph at
                the row's right edge is the hint; the whole banner
                remains the tap target. */}
            <Ionicons
              name="volume-high"
              size={18}
              color="rgba(255,255,255,0.75)"
              style={{ alignSelf: 'center', marginLeft: 6 }}
            />
          </View>
          {laneStripOn ? (
            <View style={styles.laneStrip}>
              {turnLanes.map((lane, i) => {
                const routeMask = laneRouteMask(lane);
                const lit = (lane.directions & routeMask) !== 0;
                const bit = lit
                  ? laneDirBit(lane.directions & routeMask)
                  : laneDirBit(lane.directions);
                return (
                  <Ionicons
                    key={i}
                    name={laneGlyphName(bit) as any}
                    size={21}
                    // Build #57 (item 9): a synthesized STAGE lane
                    // (the lane to start moving into, beside the
                    // maneuver lane) renders in paler orange —
                    // full orange stays the lane to END UP in.
                    color={
                      lit
                        ? lane.stage
                          ? 'rgba(232,118,45,0.55)'
                          : '#E8762D'
                        : 'rgba(255,255,255,0.35)'
                    }
                  />
                );
              })}
            </View>
          ) : null}
        </Pressable>
      ) : null}

      {/* Build #40: the destination chip — while navigation is
          live, WHO the route ends at stays on screen under the
          turn banner: the verified facility name, or the street
          number big with its street. Screen space, so it cannot
          be lost to a bare flag again (Austin, Nov 23, 2026:
          "Don't see it"). */}
      {navIndex !== null && routeDest && navDestChipText() && !dashMode ? (
        <View
          pointerEvents="none"
          style={[
            styles.navDestChip,
            { top: bannerTop + (bannerHeight || 150) + 6 },
          ]}>
          <Text style={styles.navDestChipText} numberOfLines={1}>
            🏁 {navDestChipText()}
          </Text>
        </View>
      ) : null}

      {!railOpen && !cleanHidden && !dashMode ? (
        <Pressable
          style={[
            styles.compass,
            // Build #27 (item 4): below the banner's measured
            // bottom edge and below the 60dp locate button.
            // Build #35 (note 5 — BUTTON BEHIND THE COMPASS):
            // this offset was +76 — the SAME +76 the locate
            // button uses in banner mode, at the same right
            // edge, so the 44dp compass rendered inside/behind
            // the 60dp locate button and the night button at
            // +128 overlapped the locate button's bottom. The
            // column now steps properly: Report pill +8,
            // locate +76 (60 tall, ends +136), compass +144,
            // night +196, PiP +280 — every button its own slot.
            turnBannerUp && { top: bannerTop + (bannerHeight || 150) + 144 },
            // Build #27 (item 12): the latched state shows — a
            // lit ring while north-up is locked on.
            northLock && styles.compassLocked,
          ]}
          onPress={toggleNorthLock}
          accessibilityRole="button"
          accessibilityLabel={
            northLock
              ? 'North up is locked on. Tap to return the map to the direction it had before.'
              : 'Tap to lock the map north up. Tap again to go back to the previous direction.'
          }>
          <Text
            style={[
              styles.compassNeedle,
              { transform: [{ rotate: `${-mapHeading}deg` }] },
            ]}>
            ▲
          </Text>
          <Text style={styles.compassLabel}>N</Text>
        </Pressable>
      ) : null}

      {/* Build #30 (item 10): the night-mode button, under the
          compass. One tap forces the dark night base; the next
          tap returns to automatic (sun-based). The filled state
          means night is FORCED on; in auto the icon simply
          reflects whether the night base is currently showing. */}
      {!railOpen && !cleanHidden && !dashMode ? (
        <Pressable
          style={[
            styles.compass,
            styles.nightButton,
            // Build #35 (note 5): +128 → +196 in banner mode —
            // +128 overlapped the locate button (ends +136)
            // and crowded the compass's old slot; the night
            // button now sits one clean slot below the
            // compass's new +144 home (ends +188).
            turnBannerUp && { top: bannerTop + (bannerHeight || 150) + 196 },
            navOptions.nightMode === 'night' && styles.compassLocked,
          ]}
          onPress={cycleNightMode}
          accessibilityRole="button"
          accessibilityLabel={
            navOptions.nightMode === 'night'
              ? 'Night mode is forced on. Tap to go back to automatic day and night.'
              : 'Tap to force night mode on. The map normally follows the sun automatically.'
          }>
          <Ionicons
            name={nightActive ? 'moon' : 'moon-outline'}
            size={20}
            color={colors.text}
          />
        </Pressable>
      ) : null}

      {/* Build #30 (item 11): the TOP-LEFT STACK — elevation in
          the very top-left corner, just below the turn banner.
          Build #33 (Austin, Nov 21, ~5:41 PM CT): the hazard
          Report button MOVED OUT of this stack to the top-right
          corner by the locate/compass buttons (see reportCorner
          below) — "out of the map view, still one tap away."
          The stack now carries only the Elev + SAT readouts.
          When the banner is down the stack hangs below its
          measured bottom edge; otherwise it sits below the
          search bar.
          Build #36 (Austin's #35 road test, Nov 22, 2026 ~5:34
          PM CT): the stack NO LONGER fades in the clean-map
          state — "let's just leave elevation." Elev (and the
          SAT count under it, same readout cluster) stays on
          screen while the other controls melt away.
          Build #49 (Austin's #48 road test, Nov 23, 2026,
          23:59 CST): two moves in this corner. (1) The stack
          drops BELOW the destination chip: the #40 chip hangs
          at bannerBottom + 6 with a ~28 dp pill, and the stack's
          old +8 top put the Elev line inside the chip's band —
          "Elev" peeked out at the left, the number buried under
          the chip, SAT squeezed out. When the chip is rendered
          the stack now starts at bannerBottom + 42 (chip 6 +
          height 28 + an 8 dp gap) so the address and the
          elevation both read clean. (2) The temperature pill
          moves INTO this stack under the SAT line — out of the
          bottom dock, where it sat in the anchored marker's
          row and Pac-Man's left edge ran into it (23:56 shot).
          His words: "move the elevation down a little bit so
          we can see the address, and let's put the temperature
          right below the elevation." Stack order: chip, Elev,
          SAT, temperature. */}
      {!dashMode &&
      ((elevationFt !== null &&
        !(routeInfo && navIndex === null && !chipHidden)) ||
        satUsed !== null ||
        weighAlert ||
        weighReportPrompt !== null ||
        voiceProblem !== null ||
        (navOptions.weather && turnBannerUp)) ? (
        <View
          style={[
            styles.topLeftStack,
            {
              top: turnBannerUp
                ? bannerTop +
                  (bannerHeight || 150) +
                  (routeDest && navDestChipText() ? 42 : 8)
                : topInset + 96,
            },
          ]}>
          {/* Build #31: while the route-options card is open it
              owns the top-left — the elevation chip hides instead
              of printing over the card's "Truck route:" header
              (road-test screenshot, Nov 19). It comes back the
              moment the card closes or navigation starts. */}
          {elevationFt !== null &&
          !(routeInfo && navIndex === null && !chipHidden) ? (
            <Text style={styles.elevationText}>
              Elev {elevationFt.toLocaleString('en-US')} ft
            </Text>
          ) : null}
          {/* Build #57: the visible voice-trouble chip — the
              sound audit's core complaint was silent failure.
              Tapping it clears the note (the next failed speak
              re-raises it if the engine is still dead). */}
          {voiceProblem ? (
            <Pressable
              onPress={() => noteVoiceProblem(null)}
              accessibilityRole="button"
              accessibilityLabel="Voice guidance problem. Tap to dismiss.">
              <Text style={styles.voiceProblemText}>🔇 {voiceProblem}</Text>
            </Pressable>
          ) : null}
          {/* Build #33: satellites in use (hammerlane-gnss).
              Renders only when the module has reported a real
              count — hidden, never faked, when unavailable. */}
          {satUsed !== null ? (
            <Text style={styles.satText}>SAT {satUsed}</Text>
          ) : null}
          {/* Build #54: the in-nav prompt dock lives HERE —
              under the SAT line, above the temperature pill
              (see renderAlertDock). */}
          {renderAlertDock()}
          {/* Build #55 (item 9): the post-pass weigh-station
              report prompt — big glove-friendly OPEN / CLOSED
              buttons; one tap posts the driver's own sighting
              to Firestore for every other driver. Dismiss (the
              ✕, or 45 s untouched) posts nothing. */}
          {weighReportPrompt ? (
            <View style={styles.weighPromptCard}>
              <Text style={styles.weighPromptTitle} numberOfLines={2}>
                {weighReportPrompt.name}
              </Text>
              <Text style={styles.weighPromptSub}>
                You just passed it — was it open or closed?
              </Text>
              <View style={styles.weighPromptRow}>
                <Pressable
                  style={({ pressed }) => [
                    styles.weighPromptOpen,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => {
                    postWeighReport(weighReportPrompt.id, 'open');
                    dismissWeighReportPrompt();
                  }}>
                  <Text style={styles.weighPromptBtnText}>OPEN</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [
                    styles.weighPromptClosed,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => {
                    postWeighReport(weighReportPrompt.id, 'closed');
                    dismissWeighReportPrompt();
                  }}>
                  <Text style={styles.weighPromptBtnText}>CLOSED</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [
                    styles.weighPromptDismiss,
                    pressed && styles.pressed,
                  ]}
                  onPress={dismissWeighReportPrompt}>
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>
            </View>
          ) : null}
          {/* Build #57 (item 4): the trip-resume card — the last
              trip was cut off (app closed / killed / crashed)
              before it finished. RESUME reinstalls the stored
              route and picks guidance back up; the ✕ drops the
              stored session for good. If the app died with a JS
              error on record, its first line rides along so the
              shutdown is explained, not mysterious. */}
          {resumeOffer && navIndex === null ? (
            <View style={styles.weighPromptCard}>
              <Text style={styles.weighPromptTitle} numberOfLines={2}>
                Trip didn&apos;t finish
              </Text>
              <Text style={styles.weighPromptSub}>
                Resume to {resumeOffer.destName || 'your destination'}?
                {lastCrashNote
                  ? `\nLast error: ${lastCrashNote.message}`
                  : ''}
              </Text>
              <View style={styles.weighPromptRow}>
                <Pressable
                  style={({ pressed }) => [
                    styles.weighPromptOpen,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => resumeTrip(resumeOffer)}>
                  <Text style={styles.weighPromptBtnText}>RESUME</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [
                    styles.weighPromptDismiss,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => {
                    setResumeOffer(null);
                    setLastCrashNote(null);
                    void clearNavSession();
                  }}>
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>
            </View>
          ) : null}
          {/* Build #39 put the weather readout here as a third
              small line when the strip's far right went to the
              trip numbers. Build #40 (Austin, Nov 23, 2026)
              superseded that placement: the temperature went back
              in the bottom strip as one of the big selectable
              readouts on the one tab — "bring back the
              temperature" — so the stack was Elev + SAT only.
              Build #42 moved the temperature again, to a
              standalone pill in the bottom dock above the strip's
              compass end. Build #49 (Austin, Nov 23, 2026,
              23:59 CST) supersedes THAT: the pill lives HERE
              now, under the SAT line — the same pill face,
              content and weather feed, gated exactly as its dock
              life was (Weather option on + the dock's own render
              condition, turnBannerUp) so it appears at the same
              moments as before, only in this home, where the
              low-riding nav marker can never reach it. */}
          {navOptions.weather && turnBannerUp ? (
            <View
              style={styles.tempGauge}
              accessibilityLabel={
                weatherNow
                  ? `Temperature ${weatherNow.tempF} degrees, ${weatherNow.label}`
                  : 'Temperature not available yet'
              }>
              <Text style={styles.tempGaugeValue} numberOfLines={1}>
                {weatherNow ? `${weatherNow.tempF}°` : '—'}
              </Text>
              <Text style={styles.tempGaugeLabel} numberOfLines={1}>
                {weatherNow
                  ? `TEMP · ${weatherNow.label.toUpperCase()}`
                  : 'TEMP'}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Build #36 (Austin, Nov 22, 2026 ~5:35 PM CT): the
          Report pill's top-right corner home (Build #33) is
          GONE. Build #37 (item 1): it does NOT live under the
          LIMIT badge anymore either (that was #36, rejected) —
          it sits OUTSIDE the bottom strip box, far bottom-right
          in the strip's dock (see the strip below), in the
          normal view and in the faded clean-map view alike.
          Nothing renders here anymore. */}

      {!railOpen && !cleanHidden && !dashMode ? (
        <Pressable
          onPress={locateMe}
          accessibilityRole="button"
          accessibilityLabel="Center map on my location"
          style={({ pressed }) => [
            styles.locateButton,
            // Build #27 (item 4): hang below the banner's
            // MEASURED bottom edge (150 = pre-layout estimate),
            // never under it.
            // Build #33: +8 → +76 in banner mode — the Report
            // pill now tops this column (reportCorner) and takes
            // the +8 slot; the whole column shifts together.
            turnBannerUp && { top: bannerTop + (bannerHeight || 150) + 76 },
            pressed && styles.pressed,
          ]}>
          {locating ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <Ionicons name="locate-outline" size={28} color={colors.text} />
          )}
        </Pressable>
      ) : null}

      {/* Build #33: the ONLY way into picture-in-picture now —
          an explicit button, shown while navigating. Auto-entry
          on pause/background is gone (see the note at the old
          AppState fallback): the app must never shrink itself
          on an ordinary touch. */}
      {navIndex !== null && !railOpen && !cleanHidden && !dashMode ? (
        <Pressable
          onPress={() => {
            // Build #57 (item 1): swap to the map-only layout
            // OPTIMISTICALLY, in this same tap — the window
            // shrink transition then frames the map from its
            // first frame instead of carrying the full layout
            // (tab bar and all) into the mini window while the
            // event/poll catches up, which is the slice Austin
            // kept getting. If the native entry refuses, the
            // full layout comes straight back.
            setInPip(true);
            setSharedInPip(true);
            if (!enterPip()) {
              setInPip(false);
              setSharedInPip(false);
            }
          }}
          accessibilityRole="button"
          accessibilityLabel="Shrink to floating picture-in-picture window"
          style={({ pressed }) => [
            styles.pipButton,
            // Build #33: +76 → +144 in banner mode, shifting with
            // the rest of the right column (Report pill on top).
            // Build #34: +144 → +280, matching the button's new
            // lower home (see pipButton style).
            // Build #54 REGRESSION FIX (Austin, Dec 10, 2026,
            // 12:29 PM satellite screenshot: target, N, moon and
            // the dot-grid all visible, NO PiP button): Build
            // #52 moved the rail toggle into this column at
            // bannerBottom + 248 (52 tall, later sibling, zIndex
            // 5) — directly on top of this button's +280 slot —
            // and the Report dock pill covers the slot's lower
            // half, so the button rendered sandwiched behind
            // both, visible only as dark slivers. PiP behavior
            // is untouched (it was confirmed perfect in #51);
            // only the button's home moves, to the vacated
            // banner + 8 slot at the top of the column (the
            // Report pill's old #33 home, empty since #36),
            // above the locate button. The destination chip's
            // empty right tip passes under it — the chip is
            // pointerEvents-none and its text is centered, so
            // nothing readable is covered.
            // Build #55 (Austin, Dec 10, 2026, 2:36 PM ET —
            // I-75 N near Arabi, GA): SWAP PiP and the dot-grid
            // — "PiP moves DOWN to the bottom spot where the
            // orange dot-grid is; the dot-grid moves UP to where
            // PiP is." PiP takes the rail toggle's old slots
            // (bannerBottom + 248 here; spacing.md + 244 in the
            // base style) and the rail toggle takes PiP's
            // (bannerBottom + 8; spacing.md + 304 parked). The
            // +248 slot is safe now precisely because the rail
            // vacated it — nothing else renders there (the
            // night button ends at +240). PiP BEHAVIOR is
            // untouched, as locked since #51 — only the button's
            // home moved.
            turnBannerUp && { top: bannerTop + (bannerHeight || 150) + 248 },
            pressed && styles.pressed,
          ]}>
          <Text style={styles.pipButtonText}>PiP</Text>
        </Pressable>
      ) : null}

      {routeInfo && navIndex === null && !chipHidden ? (
        <View style={styles.routeChip}>
          <View style={styles.cardTitleWrap}>
            <Text style={styles.routeChipText}>
              Truck route: {routeInfo.miles.toFixed(1)} mi · ~
              {Math.floor(routeInfo.minutes / 60)} h {routeInfo.minutes % 60} min
            </Text>
            <Text style={styles.routeChipSub}>
              Planned for a {truck.heightFt}&apos;{truck.heightIn}&quot; ·{' '}
              {parseInt(truck.weightLbs || '0', 10).toLocaleString()} lb truck. Always
              obey posted signs.
            </Text>
            {routeOptions[selectedRouteIdx]?.hasToll ? (
              <Text style={styles.routeChipSub}>
                ⚠ This route uses toll roads.
              </Text>
            ) : null}
            {lowBridgeNote ? (
              <Text style={styles.lowBridgeNote}>{lowBridgeNote}</Text>
            ) : null}
            {navIndex === null && navSteps.length > 0 ? (
              <Pressable
                onPress={startNav}
                accessibilityRole="button"
                accessibilityLabel="Start turn by turn navigation"
                style={({ pressed }) => [styles.startButton, pressed && styles.pressed]}>
                <Ionicons name="navigate" size={20} color="#FFFFFF" />
                <Text style={styles.startButtonText}>Start route</Text>
              </Pressable>
            ) : null}
            {navIndex === null && routeOptions.length > 1 ? (
              <View style={styles.routeChoices}>
                {routeOptions.map((opt, i) => (
                  <Pressable
                    key={i}
                    onPress={() => selectRouteOption(i)}
                    accessibilityRole="button"
                    accessibilityLabel={`Route option ${i + 1}: ${opt.miles.toFixed(0)} miles, ${opt.minutes} minutes`}
                    style={[
                      styles.routeChoice,
                      i === selectedRouteIdx && styles.routeChoiceOn,
                    ]}>
                    <Text
                      style={[
                        styles.routeChoiceText,
                        i === selectedRouteIdx && styles.routeChoiceTextOn,
                      ]}>
                      {i === 0 ? 'Best' : 'Alt'} ·{' '}
                      {Math.floor(opt.minutes / 60)}h {opt.minutes % 60}m ·{' '}
                      {opt.miles.toFixed(0)} mi
                      {opt.hasToll ? ' · tolls' : ''}
                      {opt.label ? ` · ${opt.label}` : ''}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {/* Build #54 (Austin, Dec 8, 2026): when the
                backend found exactly one truck-safe route,
                the card says so plainly — no padded second
                option, no car route pretending to fit the
                truck. */}
            {navIndex === null && routeOptions.length === 1 ? (
              <Text style={styles.routeChipSub}>
                Only one truck route available for this trip.
              </Text>
            ) : null}
            {/* Stops on this route (build #18): list, ETAs, reorder,
                remove, add another — edits replan in place. */}
            {stopsPanel()}
          </View>
          <Pressable
            onPress={() => setChipHidden(true)}
            accessibilityRole="button"
            accessibilityLabel="Hide the route card — the route stays on the map"
            hitSlop={10}
            style={styles.closeButton}>
            <Ionicons name="close" size={22} color={colors.text} />
          </Pressable>
        </View>
      ) : null}

      {/* Build #22 (item 2): with the route card hidden, this slim
          pill is the way back — tap it to reopen the card. Its own
          small X is the one deliberate full clear of the route. */}
      {routeInfo && navIndex === null && chipHidden ? (
        <View style={styles.routePill}>
          <Pressable
            onPress={() => setChipHidden(false)}
            accessibilityRole="button"
            accessibilityLabel="Show the route card again"
            style={({ pressed }) => [
              styles.routePillMain,
              pressed && styles.pressed,
            ]}>
            <Ionicons name="navigate" size={16} color={colors.primary} />
            <Text style={styles.routePillText} numberOfLines={1}>
              Route · {routeInfo.miles.toFixed(1)} mi
            </Text>
          </Pressable>
          <Pressable
            onPress={clearRoute}
            accessibilityRole="button"
            accessibilityLabel="Clear the truck route"
            hitSlop={8}
            style={styles.routePillClose}>
            <Ionicons name="close" size={16} color={colors.muted} />
          </Pressable>
        </View>
      ) : null}

      {truckOpen ? (
        <View style={[styles.savedPanel, bottomPanelLift]}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardName}>My Truck</Text>
            <Pressable
              onPress={() => setTruckOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close truck profile"
              hitSlop={12}
              style={styles.closeButton}>
              <Ionicons name="close" size={24} color={colors.muted} />
            </Pressable>
          </View>
          <Text style={styles.truckHint}>
            Truck routes avoid roads your rig can&apos;t legally or safely use — low
            bridges, weight limits, truck bans — based on your numbers here.
          </Text>
          <View style={styles.truckRow}>
            <Text style={styles.truckLabel}>Height</Text>
            <TextInput
              style={styles.truckInput}
              value={truck.heightFt}
              onChangeText={(v) => persistTruck({ ...truck, heightFt: v })}
              keyboardType="number-pad"
              accessibilityLabel="Truck height, feet"
            />
            <Text style={styles.truckUnit}>ft</Text>
            <TextInput
              style={styles.truckInput}
              value={truck.heightIn}
              onChangeText={(v) => persistTruck({ ...truck, heightIn: v })}
              keyboardType="number-pad"
              accessibilityLabel="Truck height, inches"
            />
            <Text style={styles.truckUnit}>in</Text>
          </View>
          <View style={styles.truckRow}>
            <Text style={styles.truckLabel}>Weight</Text>
            <TextInput
              style={[styles.truckInput, styles.truckInputWide]}
              value={truck.weightLbs}
              onChangeText={(v) => persistTruck({ ...truck, weightLbs: v })}
              keyboardType="number-pad"
              accessibilityLabel="Truck weight in pounds"
            />
            <Text style={styles.truckUnit}>lbs</Text>
          </View>
          <View style={styles.truckRow}>
            <Text style={styles.truckLabel}>Length</Text>
            <TextInput
              style={styles.truckInput}
              value={truck.lengthFt}
              onChangeText={(v) => persistTruck({ ...truck, lengthFt: v })}
              keyboardType="number-pad"
              accessibilityLabel="Truck overall length, feet"
            />
            <Text style={styles.truckUnit}>ft</Text>
            <TextInput
              style={styles.truckInput}
              value={truck.lengthIn}
              onChangeText={(v) => persistTruck({ ...truck, lengthIn: v })}
              keyboardType="number-pad"
              accessibilityLabel="Truck overall length, inches"
            />
            <Text style={styles.truckUnit}>in</Text>
          </View>
          <View style={styles.truckRow}>
            <Text style={styles.truckLabel}>Width</Text>
            <TextInput
              style={styles.truckInput}
              value={truck.widthFt}
              onChangeText={(v) => persistTruck({ ...truck, widthFt: v })}
              keyboardType="number-pad"
              accessibilityLabel="Truck width, feet"
            />
            <Text style={styles.truckUnit}>ft</Text>
            <TextInput
              style={styles.truckInput}
              value={truck.widthIn}
              onChangeText={(v) => persistTruck({ ...truck, widthIn: v })}
              keyboardType="number-pad"
              accessibilityLabel="Truck width, inches"
            />
            <Text style={styles.truckUnit}>in</Text>
          </View>
          <View style={styles.truckRow}>
            <Text style={styles.truckLabel}>Hazmat</Text>
            <Pressable
              onPress={() => persistTruck({ ...truck, hazmat: !truck.hazmat })}
              accessibilityRole="button"
              accessibilityLabel="Toggle hazmat load"
              style={[styles.hazmatToggle, truck.hazmat && styles.hazmatToggleOn]}>
              <Text style={styles.hazmatText}>{truck.hazmat ? 'YES' : 'NO'}</Text>
            </Pressable>
          </View>
          <Text style={styles.truckHint}>
            Saved on this phone. Routing data comes from OpenStreetMap — a planning
            aid, never a replacement for posted signs or your motor carrier atlas.
          </Text>
        </View>
      ) : null}

      {routeOpen && routeSettings ? (
        <View style={[styles.savedPanel, bottomPanelLift]}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardName}>Route settings</Text>
            <Pressable
              onPress={() => setRouteOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close route settings"
              hitSlop={12}
              style={styles.closeButton}>
              <Ionicons name="close" size={24} color={colors.muted} />
            </Pressable>
          </View>
          <Text style={styles.truckHint}>
            These apply to the next truck route you plan.
          </Text>
          <View style={styles.truckRow}>
            <Text style={styles.truckLabel}>Route type</Text>
            <View style={styles.segRow}>
              {(['fastest', 'shortest'] as const).map((t) => (
                <Pressable
                  key={t}
                  onPress={() => persistRouteSettings({ ...routeSettings, routeType: t })}
                  accessibilityRole="button"
                  accessibilityLabel={`Route type: ${t}`}
                  style={[
                    styles.segButton,
                    routeSettings.routeType === t && styles.segButtonOn,
                  ]}>
                  <Text
                    style={[
                      styles.segText,
                      routeSettings.routeType === t && styles.segTextOn,
                    ]}>
                    {t === 'fastest' ? 'Fastest' : 'Shortest'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={styles.truckRow}>
            <Text style={styles.truckLabel}>Routing engine</Text>
            <View style={styles.segRow}>
              {(['google', 'valhalla', 'here'] as const).map((e) => (
                <Pressable
                  key={e}
                  onPress={() =>
                    persistRouteSettings({ ...routeSettings, routingEngine: e })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Routing engine: ${
                    e === 'google' ? 'Google' : e === 'here' ? 'HERE' : 'Valhalla'
                  }`}
                  style={[
                    styles.segButton,
                    routeSettings.routingEngine === e && styles.segButtonOn,
                  ]}>
                  <Text
                    style={[
                      styles.segText,
                      routeSettings.routingEngine === e && styles.segTextOn,
                    ]}>
                    {e === 'google' ? 'Google' : e === 'here' ? 'HERE' : 'Valhalla'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          {routeSettings.routingEngine === 'google' ? (
            <Text style={styles.truckHint}>
              Google is the main engine — truck routing with live traffic
              timing. If it can&apos;t route yet (access still being set up),
              Valhalla takes over for that trip and tells you.
            </Text>
          ) : routeSettings.routingEngine === 'here' ? (
            <Text style={styles.truckHint}>
              HERE is the trial engine — if it can&apos;t route, Valhalla
              takes over for that trip and tells you.
            </Text>
          ) : null}
          <View style={styles.truckRow}>
            <Text style={styles.truckLabel}>Map display</Text>
            <View style={styles.segRow}>
              {(['current', 'google'] as const).map((d) => (
                <Pressable
                  key={d}
                  onPress={() =>
                    persistRouteSettings({ ...routeSettings, mapDisplay: d })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Map display: ${
                    d === 'google' ? 'Google Maps' : 'Current map'
                  }`}
                  style={[
                    styles.segButton,
                    routeSettings.mapDisplay === d && styles.segButtonOn,
                  ]}>
                  <Text
                    style={[
                      styles.segText,
                      routeSettings.mapDisplay === d && styles.segTextOn,
                    ]}>
                    {d === 'google' ? 'Google' : 'Current'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          {routeSettings.mapDisplay === 'google' && !googleMapsKeyPresent ? (
            <Text style={styles.truckHint}>
              Google Maps display needs its key set up before it can draw —
              the current map stays on screen until then.
            </Text>
          ) : routeSettings.mapDisplay === 'google' ? (
            <>
              <Text style={styles.truckHint}>
                The Google Maps picture, with live traffic. Your route,
                markers, and speed limits ride on top the same way.
              </Text>
              <View style={styles.truckRow}>
                <Text style={styles.truckLabel}>Live traffic</Text>
                <Pressable
                  onPress={() =>
                    persistRouteSettings({
                      ...routeSettings,
                      googleTraffic: !routeSettings.googleTraffic,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Toggle live traffic on the Google map"
                  style={[
                    styles.hazmatToggle,
                    routeSettings.googleTraffic && styles.hazmatToggleOn,
                  ]}>
                  <Text style={styles.hazmatText}>
                    {routeSettings.googleTraffic ? 'ON' : 'OFF'}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}
          <View style={styles.truckRow}>
            <Text style={styles.truckLabel}>Route line</Text>
            <View style={styles.segRow}>
              {(['solid', 'dots'] as const).map((s) => (
                <Pressable
                  key={s}
                  onPress={() =>
                    persistRouteSettings({ ...routeSettings, routeLineStyle: s })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Route line: ${s === 'dots' ? 'Dots' : 'Solid'}`}
                  style={[
                    styles.segButton,
                    routeSettings.routeLineStyle === s && styles.segButtonOn,
                  ]}>
                  <Text
                    style={[
                      styles.segText,
                      routeSettings.routeLineStyle === s && styles.segTextOn,
                    ]}>
                    {s === 'dots' ? 'Dots' : 'Solid'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <Text style={styles.truckHint}>
            Dots draws the route ahead as pellets — with the Pac-Man
            marker he chomps them as he goes. Picking Pac-Man in the
            marker picker turns Dots on; picking another marker
            turns Solid back on.
          </Text>
          {(
            [
              ['avoidTolls', 'Avoid tolls'],
              ['avoidHighways', 'Avoid highways'],
              ['avoidFerries', 'Avoid ferries'],
            ] as const
          ).map(([key, label]) => (
            <View key={key} style={styles.truckRow}>
              <Text style={styles.truckLabel}>{label}</Text>
              <Pressable
                onPress={() =>
                  persistRouteSettings({ ...routeSettings, [key]: !routeSettings[key] })
                }
                accessibilityRole="button"
                accessibilityLabel={`Toggle ${label.toLowerCase()}`}
                style={[
                  styles.hazmatToggle,
                  routeSettings[key] && styles.hazmatToggleOn,
                ]}>
                <Text style={styles.hazmatText}>{routeSettings[key] ? 'ON' : 'OFF'}</Text>
              </Pressable>
            </View>
          ))}
          <View style={styles.truckRow}>
            <Text style={styles.truckLabel}>Clean map</Text>
            <Pressable
              onPress={() =>
                persistRouteSettings({
                  ...routeSettings,
                  cleanMap: !routeSettings.cleanMap,
                })
              }
              accessibilityRole="button"
              accessibilityLabel="Toggle clean map while driving"
              style={[
                styles.hazmatToggle,
                routeSettings.cleanMap && styles.hazmatToggleOn,
              ]}>
              <Text style={styles.hazmatText}>
                {routeSettings.cleanMap ? 'ON' : 'OFF'}
              </Text>
            </Pressable>
          </View>
          <Text style={styles.truckHint}>
            Clean map: while you&apos;re driving, after about 10 seconds the
            bottom buttons and the tab bar hide so the map fills the screen.
            The speed-limit bar, the next turn, your elevation, and the
            Report button stay up. Tap the map to bring everything back.
          </Text>
          <Text style={styles.truckHint}>
            Avoiding highways or ferries can add a lot of miles — the router does
            its best, and posted signs still win.
          </Text>
        </View>
      ) : null}

      {poiOpen && poiLayers ? (
        <View style={[styles.savedPanel, bottomPanelLift]}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardName}>Places on the map</Text>
            <Pressable
              onPress={() => setPoiOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close places panel"
              hitSlop={12}
              style={styles.closeButton}>
              <Ionicons name="close" size={24} color={colors.muted} />
            </Pressable>
          </View>
          <Text style={styles.truckHint}>
            Map data categories load for the region on screen — pan
            anywhere in the USA — and along your planned route.
            Truck Parking Club shows only their sites that appear in
            OpenStreetMap — not their full list.
          </Text>
          <ScrollView style={styles.poiList}>
            {POI_CATEGORIES.map((meta) => (
              <View key={meta.key}>
                <View style={styles.truckRow}>
                  <View style={[styles.poiDot, { backgroundColor: meta.color }]} />
                  <Text style={styles.poiLabel}>
                    {meta.label}
                    {poiLoading === meta.key
                      ? ' — loading…'
                      : poiError[meta.key]
                        ? " — couldn't load"
                        : meta.source === 'osm' && osmPois[meta.key]
                          ? ` — ${osmPois[meta.key]?.length ?? 0} found`
                          : ''}
                  </Text>
                  <Pressable
                    onPress={() => togglePoiCategory(meta.key)}
                    accessibilityRole="button"
                    accessibilityLabel={`Toggle ${meta.label} on the map`}
                    style={[
                      styles.hazmatToggle,
                      poiLayers[meta.key] && styles.hazmatToggleOn,
                    ]}>
                    <Text style={styles.hazmatText}>
                      {poiLayers[meta.key] ? 'ON' : 'OFF'}
                    </Text>
                  </Pressable>
                </View>
                {/* Build #24 (item 8): a failed layer says so in a
                    full readable line under its row — the actual
                    reason, wrapped, never a truncated fragment. */}
                {poiError[meta.key] ? (
                  <Text style={styles.poiErrorText}>
                    {meta.label} didn’t load — {poiError[meta.key]}. Turn
                    the layer off and on to try again.
                  </Text>
                ) : null}
              </View>
            ))}
            <View style={styles.truckRow}>
              <Text style={styles.poiLabel}>Along my route only</Text>
              <Pressable
                onPress={() => setPoiAlongRoute(!poiAlongRoute)}
                accessibilityRole="button"
                accessibilityLabel="Only show places along the planned route"
                style={[
                  styles.hazmatToggle,
                  poiAlongRoute && styles.hazmatToggleOn,
                ]}>
                <Text style={styles.hazmatText}>{poiAlongRoute ? 'ON' : 'OFF'}</Text>
              </Pressable>
            </View>
          </ScrollView>
          <Pressable
            onPress={refreshOsmLayers}
            accessibilityRole="button"
            accessibilityLabel="Reload map places around my current position"
            style={({ pressed }) => [styles.saveButton, pressed && styles.pressed]}>
            <Ionicons name="refresh" size={20} color={colors.text} />
            <Text style={styles.saveButtonText}>Reload around me</Text>
          </Pressable>
        </View>
      ) : null}

      {poiPickerOpen && poiLayers ? (
        <View style={[styles.savedPanel, styles.poiPickerPanel, bottomPanelLift]}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardName}>Points of interest</Text>
            <Pressable
              onPress={() => setPoiPickerOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close points of interest"
              hitSlop={12}
              style={styles.closeButton}>
              <Ionicons name="close" size={24} color={colors.muted} />
            </Pressable>
          </View>
          <View style={styles.poiGrid}>
            {POI_PICKER.map((entry) => {
              const meta = poiCategoryMeta(entry.category);
              // Build #24 (item 8): a tile is "active" when its
              // layer is ON in the shared prefs — several can be
              // active at once.
              const active = !!poiLayers[entry.category];
              const status =
                poiLoading === entry.category
                  ? 'loading…'
                  : poiError[entry.category]
                    ? "couldn't load — tap tile to retry"
                    : meta.source === 'osm' && osmPois[entry.category]
                      ? `${osmPois[entry.category]?.length ?? 0} found`
                      : '';
              return (
                <Pressable
                  key={entry.category}
                  onPress={() => {
                    // An ON category whose load failed: the tile
                    // retries the load instead of toggling off —
                    // the tile text says exactly that.
                    if (active && poiError[entry.category]) {
                      retryPoiLoad(entry.category);
                    } else {
                      pickPoiCategory(entry.category);
                    }
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${active ? 'Hide' : 'Show'} ${entry.label} on the map`}
                  style={({ pressed }) => [
                    styles.poiTile,
                    active && styles.poiTileActive,
                    pressed && styles.pressed,
                  ]}>
                  <View
                    style={[
                      styles.poiTileIcon,
                      { backgroundColor: meta.color },
                    ]}>
                    <MaterialCommunityIcons
                      name={meta.icon as any}
                      size={26}
                      color="#FFFFFF"
                    />
                  </View>
                  <Text style={styles.poiTileLabel} numberOfLines={2}>
                    {entry.label}
                  </Text>
                  {/* Build #24 (item 8): status gets TWO lines and
                      the failure text is a complete phrase — in
                      #23 it was clipped to a red "couldn't …"
                      fragment under the tile icon. */}
                  <Text
                    style={[
                      styles.poiTileStatus,
                      poiError[entry.category]
                        ? styles.poiTileStatusError
                        : null,
                    ]}
                    numberOfLines={2}>
                    {status}
                  </Text>
                  {active ? (
                    <View style={styles.poiTileCheck}>
                      <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          {POI_CATEGORIES.some((meta) => poiLayers[meta.key]) ? (
            <Pressable
              onPress={() => {
                clearAllPoiCategories();
                setPoiPickerOpen(false);
              }}
              accessibilityRole="button"
              accessibilityLabel="Clear all points of interest from the map"
              style={({ pressed }) => [
                styles.saveButton,
                pressed && styles.pressed,
              ]}>
              <Ionicons name="close-circle-outline" size={20} color={colors.text} />
              <Text style={styles.saveButtonText}>Clear all from map</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {locationError ? (
        <View style={styles.errorToast}>
          <Text style={styles.errorText} allowFontScaling={false}>
            {locationError}
          </Text>
        </View>
      ) : null}

      {holdHint ? (
        <View style={styles.holdHintChip} pointerEvents="none">
          <Text style={styles.holdHintText} allowFontScaling={false}>
            Keep holding to set the destination here…
          </Text>
        </View>
      ) : null}

      {/* Build #54: in dash view the prompt dock floats as
          the same compact banner at the windshield's top-left;
          in the map views it lives inside the top-left stack
          (renderAlertDock). The BIG free-floating alert card
          that used to render here is retired — prompts no
          longer cover the map. */}
      {dashMode && weighAlert ? (
        <View style={[styles.alertDockFloat, { top: topInset + 84 }]}>
          {renderAlertDock()}
        </View>
      ) : null}

      {searchResult ? (
        <View style={[styles.card, bottomPanelLift]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleWrap}>
              {/* Build #39: a verified facility name leads the
                  card, with the full searched address under it —
                  "Koch Foods" over "825 Maddox-Simpson Parkway,
                  Lebanon, TN" — so the driver reads WHICH place
                  the pin is on before he ever routes. Without a
                  verified name the card is exactly as before:
                  the address itself, no invented business name. */}
              {/* Build #55 (Austin, Dec 8, 2026): the
                  RESOLVED place leads when there's no
                  facility name — "Lake City, FL" spelled as
                  the geocoder spells it, with what he typed
                  under it — so a wrong-city match is visible
                  at a glance (his "Lake city fl" search
                  pinned Tampa under a bare "Address found").
                  And an approximate pin says so: a numbered
                  address that only matched its street or its
                  city center is labeled as such, never
                  dressed up as a found address. */}
              <Text style={styles.cardName}>
                {searchResult.facilityName ??
                  searchResult.resolvedLabel ??
                  searchResult.name}
              </Text>
              <Text style={styles.cardRoute}>
                {searchResult.id.startsWith('pin-')
                  ? `Dropped pin · ${searchResult.latitude.toFixed(5)}, ${searchResult.longitude.toFixed(5)}`
                  : searchResult.facilityName
                    ? // Build #52: under a verified facility name
                      // the card shows the full resolved street
                      // address it verified against.
                      (searchResult.resolvedAddress ?? searchResult.name)
                    : searchResult.approx
                      ? // Build #52 (Austin, Dec 9, 2026): an
                        // approximate pin names its closest match
                        // outright — never a silent substitution.
                        `Couldn't pin the exact address — closest match: ${searchResult.resolvedAddress ?? searchResult.name}`
                      : searchResult.resolvedAddress
                        ? // Build #52: an exact hit shows the
                          // full resolved address (street, city,
                          // state, ZIP) as the geocoder spells it.
                          searchResult.resolvedAddress
                        : searchResult.resolvedLabel
                          ? searchResult.name
                          : 'Address found'}
              </Text>
            </View>
            <Pressable
              onPress={() =>
                setDestCardExpandedId(
                  destCardExpanded ? null : searchResult.id,
                )
              }
              accessibilityRole="button"
              accessibilityLabel={
                destCardExpanded
                  ? 'Make the destination card smaller'
                  : 'Show all destination options'
              }
              hitSlop={12}
              style={styles.closeButton}>
              <Ionicons
                name={destCardExpanded ? 'chevron-down' : 'chevron-up'}
                size={24}
                color={colors.muted}
              />
            </Pressable>
            <Pressable
              onPress={() => setSearchResult(null)}
              accessibilityRole="button"
              accessibilityLabel="Close address details"
              hitSlop={12}
              style={styles.closeButton}>
              <Ionicons name="close" size={24} color={colors.muted} />
            </Pressable>
          </View>
          {/* Build #24 (item 12): the primary actions are always
              visible in the compact card — Truck route and Start
              route side by side. Everything else (Ground view,
              Save, Add stop, Set as home, check-in, the stops
              panel) lives in the expanded state behind the
              header chevron, so the map stays visible by default. */}
          <View style={styles.destPrimaryRow}>
            <Pressable
              onPress={() =>
                truckRouteTo(
                  searchResult.latitude,
                  searchResult.longitude,
                  searchResult.name,
                  false,
                  {
                    name: searchResult.facilityName,
                    streetNumber: searchResult.streetNumber,
                  },
                )
              }
              accessibilityRole="button"
              accessibilityLabel={`Plan a truck-safe route to ${searchResult.name}`}
              style={({ pressed }) => [
                styles.directions,
                styles.destPrimaryBtn,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.directionsText}>
                {routing ? 'Routing…' : 'Truck route'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() =>
                truckRouteTo(
                  searchResult.latitude,
                  searchResult.longitude,
                  searchResult.name,
                  true,
                  {
                    name: searchResult.facilityName,
                    streetNumber: searchResult.streetNumber,
                  },
                )
              }
              accessibilityRole="button"
              accessibilityLabel={`Start navigation now to ${searchResult.name}`}
              style={({ pressed }) => [
                styles.startNowButton,
                styles.destPrimaryStart,
                pressed && styles.pressed,
              ]}>
              <Ionicons name="navigate" size={20} color="#FFFFFF" />
              <Text style={styles.startButtonText}>
                {routing ? 'Starting…' : 'Start route'}
              </Text>
            </Pressable>
          </View>
          {/* Build #40 (item 3b): when this card IS the working
              destination and Austin is standing at the yard with
              no check-in saved yet, the save action sits in the
              card's primary area — not buried in the expanded
              section, and not behind a pin drop (which would
              clear his route). One tap plants his mark at his
              GPS spot. */}
          {canSaveCheckInHere &&
          destContext &&
          distMi(
            searchResult.latitude,
            searchResult.longitude,
            destContext.latitude,
            destContext.longitude,
          ) <= 0.05 ? (
            <Pressable
              onPress={saveCheckInHere}
              accessibilityRole="button"
              accessibilityLabel={`Save my current spot as the check-in point for ${destContext.name ?? 'this destination'}`}
              style={({ pressed }) => [
                styles.checkInRow,
                styles.checkInPrimaryRow,
                pressed && styles.pressed,
              ]}>
              <Ionicons name="flag-outline" size={20} color={colors.primary} />
              <View style={styles.checkInRowTextWrap}>
                <Text style={styles.checkInRowTitle}>Set check-in here</Text>
                <Text style={styles.checkInRowSub} numberOfLines={1}>
                  You’re at {destContext.name ?? 'the destination'} — save
                  this spot as its check-in
                </Text>
              </View>
            </Pressable>
          ) : null}
          {destCardExpanded ? (
            <>
          <GroundViewLink
            latitude={searchResult.latitude}
            longitude={searchResult.longitude}
          />
          <View style={styles.cardFooter}>
            <Pressable
              onPress={() => savePlace(searchResult)}
              disabled={isSaved(searchResult)}
              accessibilityRole="button"
              accessibilityLabel={`Save ${searchResult.name}`}
              style={({ pressed }) => [
                styles.saveButton,
                isSaved(searchResult) && styles.saveButtonDisabled,
                pressed && styles.pressed,
              ]}>
              <Ionicons
                name={isSaved(searchResult) ? 'bookmark' : 'bookmark-outline'}
                size={20}
                color={colors.text}
              />
              <Text style={styles.saveButtonText}>
                {isSaved(searchResult) ? 'Saved' : 'Save'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                // Adding the place the route already ends at as a
                // stop on the way makes no sense — say so instead.
                if (
                  routeDestRef.current &&
                  distMi(
                    searchResult.latitude,
                    searchResult.longitude,
                    routeDestRef.current.latitude,
                    routeDestRef.current.longitude,
                  ) < 0.05
                ) {
                  setStopsMsg("That's your destination already.");
                  return;
                }
                addStop({
                  name: searchResult.name,
                  latitude: searchResult.latitude,
                  longitude: searchResult.longitude,
                });
              }}
              accessibilityRole="button"
              accessibilityLabel={`Add ${searchResult.name} as a stop on the way`}
              style={({ pressed }) => [styles.saveButton, pressed && styles.pressed]}>
              <Ionicons name="flag-outline" size={20} color={colors.text} />
              <Text style={styles.saveButtonText}>Add stop</Text>
            </Pressable>
          </View>
          {/* Set home (build #21): saves this place as Larry's home
              for the "Route home" launcher shortcut — on-device
              only, never sent anywhere. If this place IS the saved
              home, the row offers to clear it instead. */}
          {(() => {
            const isHome = isSameHome(
              homePlace,
              searchResult.latitude,
              searchResult.longitude,
            );
            return (
              <Pressable
                onPress={() =>
                  isHome ? clearHomePlace() : setHomeFromPlace(searchResult)
                }
                accessibilityRole="button"
                accessibilityLabel={
                  isHome
                    ? 'This place is your saved home. Tap to clear it.'
                    : 'Set this place as home for the Route home button'
                }
                style={({ pressed }) => [
                  styles.checkInRow,
                  pressed && styles.pressed,
                ]}>
                <Ionicons
                  name={isHome ? 'home' : 'home-outline'}
                  size={20}
                  color={isHome ? colors.danger : colors.primary}
                />
                <View style={styles.checkInRowTextWrap}>
                  <Text style={styles.checkInRowTitle}>
                    {isHome ? 'Home — saved here' : 'Set as home'}
                  </Text>
                  <Text style={styles.checkInRowSub} numberOfLines={1}>
                    {isHome
                      ? 'This place is your saved home — tap to clear it'
                      : homePlace
                        ? 'Move your saved home to this place'
                        : 'For the Route home button — stays on your phone'}
                  </Text>
                </View>
              </Pressable>
            );
          })()}
          {/* Check-in marking (Larry, Nov 8): with a destination in
              play, a dropped pin can be saved as that destination's
              check-in point — where drivers actually check in, as
              opposed to the address point. The main way in is the
              long-press: dropping the pin cleared the route, and
              this card is where the spot gets claimed for the
              destination it belongs to. */}
          {searchResult.id.startsWith('pin-') && destContext ? (
            <Pressable
              onPress={() =>
                pinIsSavedCheckIn
                  ? clearCheckInForDest()
                  : setCheckInFromPin(searchResult)
              }
              accessibilityRole="button"
              accessibilityLabel={
                pinIsSavedCheckIn
                  ? `Clear the saved check-in point for ${destContext.name ?? 'this destination'}`
                  : `Set this spot as the check-in point for ${destContext.name ?? 'this destination'}`
              }
              style={({ pressed }) => [
                styles.checkInRow,
                pressed && styles.pressed,
              ]}>
              <Ionicons
                name={pinIsSavedCheckIn ? 'flag' : 'flag-outline'}
                size={20}
                color={pinIsSavedCheckIn ? colors.danger : colors.primary}
              />
              <View style={styles.checkInRowTextWrap}>
                <Text style={styles.checkInRowTitle}>
                  {pinIsSavedCheckIn
                    ? 'Clear check-in point'
                    : savedCheckInForDest
                      ? 'Move check-in point here'
                      : 'Set check-in here'}
                </Text>
                <Text style={styles.checkInRowSub} numberOfLines={1}>
                  {pinIsSavedCheckIn
                    ? `This spot is the check-in for ${destContext.name ?? 'this destination'}`
                    : savedCheckInForDest
                      ? `Check-in for ${destContext.name ?? 'this destination'} is saved — tap to move it`
                      : `Mark where drivers check in for ${destContext.name ?? 'this destination'}`}
                </Text>
              </View>
            </Pressable>
          ) : null}
          {/* Multi-stop panel (build #18): the stops list, ETAs,
              reorder/remove, and the add-a-stop search. Build #24
              (item 12): inside the expanded state with the rest of
              the secondary options. */}
          {stopsPanel()}
            </>
          ) : null}
        </View>
      ) : null}

      {savedOpen ? (
        <View style={[styles.savedPanel, bottomPanelLift]}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardName}>Saved places</Text>
            <Pressable
              onPress={() => setSavedOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close saved places"
              hitSlop={12}
              style={styles.closeButton}>
              <Ionicons name="close" size={24} color={colors.muted} />
            </Pressable>
          </View>
          {savedPlaces.length === 0 ? (
            <Text style={styles.savedEmpty}>
              No saved places yet. Search an address above and tap Save.
            </Text>
          ) : (
            <ScrollView style={styles.savedList}>
              {savedPlaces.map((place) => (
                <View key={place.id} style={styles.savedRow}>
                  <Pressable
                    onPress={() => openSaved(place)}
                    accessibilityRole="button"
                    accessibilityLabel={`Go to ${place.name}`}
                    style={styles.savedRowMain}>
                    <Ionicons name="bookmark" size={18} color={colors.primary} />
                    <Text style={styles.savedRowText} numberOfLines={2}>
                      {place.name}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => deletePlace(place.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${place.name}`}
                    hitSlop={10}
                    style={styles.closeButton}>
                    <Ionicons name="trash-outline" size={20} color={colors.danger} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      ) : null}

      {/* While navigating, the bottom of the map is just a slim stats
          strip. The turn instruction itself rides in the persistent
          banner at the TOP of the map (build #19); the Steps / End
          buttons live in the amber tools button's pop-up (see the
          rail below), whose card still mirrors the current step.
          Build #37 (items 1+4, Austin, Nov 22, 2026): the strip
          now rides in a bottom DOCK so the hazard Report pill can
          sit OUTSIDE the strip box — far bottom-right, just
          above the box, over the temperature readout's spot inside
          the box's right end — in the normal view AND in the
          clean-map faded view (the dock stays up in both; only
          its bottom offset changes). Inside the box: heading /
          speed on the left, the LIMIT badge back in the MIDDLE
          (the stripCenter slot, as in build #32; build #36's
          under-LIMIT Report column is gone — Austin rejected
          it minutes after installing #36), then miles-to-go +
          time remaining + estimated arrival ALL visible at once
          (build #34's tap-to-cycle single figure is retired),
          and the temperature separate at the far right end.
          Build #39 (Austin, Nov 23, 2026): that last clause is
          REVERSED — the far right now belongs to the trip
          numbers as ONE push-button cluster (tap = spoken
          summary), and the temperature moved OUT of the strip
          to the top-left Elev/SAT stack. LIMIT stays middle. */}
      {navIndex !== null && navSteps[navIndex] && !stepsOpen ? (
        <View
          style={[
            styles.stripDock,
            // Build #33 (clean map): in the clean-map state the
            // tab bar is gone (display:none in the tab layout),
            // the screen grows into its space, and this dock —
            // the readout that STAYS — docks flush at the very
            // bottom instead of floating where it sat above the
            // bar. No empty gap.
            // Build #35 (note 3): flush-at-bottom put the strip's
            // lower labels inside the Android gesture/nav-bar
            // zone, which washed them out on his phone. The
            // clean-state dock rides the device bottom inset
            // plus a small margin — still docked, just lifted
            // clear of the system bar. The non-clean state is
            // untouched (it floats above the visible tab bar).
            cleanHidden && { bottom: insets.bottom + spacing.sm },
          ]}
          pointerEvents="box-none">
          {/* Build #40 (item 3b): the arrival check-in prompt —
              in the last half mile, with no check-in saved for
              this destination yet, one tap plants his own mark
              at the spot he's standing (the gate, the shack,
              the dock office) for every future run here. It
              replaces the pin-drop flow at the one moment that
              flow can't happen — he just drove 400 miles and
              the route is still live. Dismissal is per
              destination; saving retires it via
              savedCheckInForDest. */}
          {/* Build #40 (item 3c): the truck-entrance suggestion
              card — the action half of the dashed-violet map
              marker. It asks, once, near the destination (last
              3 miles of a drive, or whenever the route is up
              but nav hasn't started): save the suggested gate
              as his check-in, or "Not here" — which suppresses
              suggestions at this destination PERMANENTLY. The
              X-style dismissal is the arrival prompt's "Not
              now" (session only, re-openable from the marker). */}
          {entranceUi &&
          entranceCardOffKey !== entranceUi.key &&
          (navIndex === null ||
            (navRemain !== null && navRemain.miles <= 3)) ? (
            <View style={styles.checkInPrompt}>
              <Text style={styles.checkInPromptText} numberOfLines={2}>
                🚚 The map suggests a truck entrance for{' '}
                {destContext?.name ?? 'this destination'} — the dashed
                marker. Is that where trucks check in?
              </Text>
              <View style={styles.checkInPromptButtons}>
                <Pressable
                  onPress={saveEntranceSuggestion}
                  accessibilityRole="button"
                  accessibilityLabel="Save the suggested truck entrance as my check-in point"
                  style={({ pressed }) => [
                    styles.checkInPromptSave,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.checkInPromptSaveText}>
                    Save as check-in
                  </Text>
                </Pressable>
                <Pressable
                  onPress={dismissEntranceSuggestion}
                  accessibilityRole="button"
                  accessibilityLabel="Not here — never suggest an entrance for this destination again"
                  style={({ pressed }) => [
                    styles.checkInPromptDismiss,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.checkInPromptDismissText}>Not here</Text>
                </Pressable>
                <Pressable
                  onPress={() => setEntranceCardOffKey(entranceUi.key)}
                  accessibilityRole="button"
                  accessibilityLabel="Hide this suggestion card for now"
                  style={({ pressed }) => [
                    styles.checkInPromptDismiss,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.checkInPromptDismissText}>Later</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
          {canSaveCheckInHere &&
          navRemain &&
          navRemain.miles <= 0.5 &&
          checkInPromptOffKey !== destContextKey ? (
            <View style={styles.checkInPrompt}>
              <Text style={styles.checkInPromptText} numberOfLines={2}>
                ⚑ At the check-in spot for{' '}
                {destContext?.name ?? 'this destination'}? Save this spot —
                the flag will be here next time.
              </Text>
              <View style={styles.checkInPromptButtons}>
                <Pressable
                  onPress={saveCheckInHere}
                  accessibilityRole="button"
                  accessibilityLabel="Save my current spot as the check-in point for this destination"
                  style={({ pressed }) => [
                    styles.checkInPromptSave,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.checkInPromptSaveText}>Save here</Text>
                </Pressable>
                <Pressable
                  onPress={() => setCheckInPromptOffKey(destContextKey)}
                  accessibilityRole="button"
                  accessibilityLabel="Dismiss the check-in prompt for this destination"
                  style={({ pressed }) => [
                    styles.checkInPromptDismiss,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.checkInPromptDismissText}>Not now</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
          {navOptions.hazards && !railOpen ? (
            <View style={styles.reportDockCol} pointerEvents="box-none">
              {reportOpen ? (
                <View style={styles.reportKindStackDock}>
                  {HAZARD_KINDS.map((kind) => (
                    <Pressable
                      key={kind}
                      onPress={() => reportHazard(kind, Date.now())}
                      accessibilityRole="button"
                      accessibilityLabel={`Report: ${HAZARD_LABELS[kind]}`}
                      style={({ pressed }) => [
                        styles.reportKind,
                        pressed && styles.pressed,
                      ]}>
                      <Text style={styles.reportKindIcon}>
                        {HAZARD_ICONS[kind]}
                      </Text>
                      <Text style={styles.reportKindText}>
                        {kind === 'police'
                          ? 'Police'
                          : kind === 'object'
                            ? 'Object'
                            : kind === 'accident'
                              ? 'Accident'
                              : kind === 'vehicle'
                                ? 'Vehicle'
                                : kind === 'construction'
                                  ? 'Construction'
                                  : 'Hazard'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              <Pressable
                onPress={() => setReportOpen((o) => !o)}
                accessibilityRole="button"
                accessibilityLabel="Report a road hazard"
                style={({ pressed }) => [
                  styles.reportOutside,
                  pressed && styles.pressed,
                ]}>
                <Text style={styles.reportKindIcon}>⚠️</Text>
                <Text style={styles.reportOutsideText}>Report</Text>
              </Pressable>
            </View>
          ) : null}
          {/* Build #42 (item 4, Austin, Nov 23, 2026) put the
              TEMPERATURE GAUGE here — a standalone pill on the
              LEFT of the dock, directly above the compass/HDG
              readout at the strip's left end. Build #49
              (Austin's #48 road test, Nov 23, 2026, 23:56 CST)
              MOVED it out: at the #48 low anchor the centered
              nav marker rides in this row's band and Pac-Man's
              left edge ran into the pill — "I just can't see it
              all because of that temperature gauge." The pill
              now lives in the top-left stack, under the SAT
              line (see topLeftStack); nothing renders here. */}
          <View
            style={styles.navStrip}
            ref={navStripRef}
            onLayout={measureStripAnchor}>
            <View style={styles.stripStats}>
{/* Build #19, final placement per Larry (2:10 PM, from
                his SmartTruckRoute photo): the direction-of-travel
                readout sits at the LEFT end of this bottom nav bar —
                compass icon + cardinal letter + degrees — exactly
                where the reference app's bottom bar shows its "W".
                Always visible while navigating; driven by the same
                smoothed GPS course that turns the camera. Before
                the first rolling fix it honestly shows no course. */}
            <View
              style={[styles.driveStat, styles.stripStat]}
              accessibilityLabel={
                headingCardinal && navCourseDeg !== null
                  ? `Traveling ${headingCardinal}, ${navCourseDeg} degrees`
                  : 'Direction of travel not available yet'
              }>
              <View style={styles.headingStatTop}>
                <Ionicons name="compass" size={20} color={colors.primary} />
                <Text style={styles.navStripValue} numberOfLines={1}>
                  {headingCardinal ?? '—'}
                </Text>
              </View>
              <Text style={styles.navStripLabel} numberOfLines={1}>
                {navCourseDeg !== null ? `${navCourseDeg}° HDG` : 'HDG'}
              </Text>
            </View>
            <View style={[styles.driveStat, styles.stripStat]}>
              <Text
                style={styles.navStripValue}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}>
                {speedMph !== null ? speedMph : '–'}
              </Text>
              <Text style={styles.navStripLabel} numberOfLines={1}>
                MPH
              </Text>
            </View>
              {/* Build #37 (item 1): the LIMIT badge is back in
                  the strip's center section — build #32's
                  spot, genuinely in the MIDDLE of the whole
                  bottom bar. Build #27's rule stands: the badge
                  NEVER leaves the strip; an unknown limit holds
                  its place showing LIMIT / — instead of
                  silently vanishing. */}
              <View style={styles.stripCenter}>
                <View
                  style={styles.speedLimitBadgeSlim}
                  accessibilityLabel={
                    speedLimitMph !== null
                      ? `Posted speed limit ${speedLimitMph} miles per hour`
                      : 'Speed limit unknown for this road'
                  }>
                  {/* Build #39: numberOfLines={1} + the wider,
                      shrink-proof badge below — through #38 the
                      label wrapped as "LIMI / T" when the center
                      section squeezed the badge. */}
                  <Text style={styles.speedLimitLabelSlim} numberOfLines={1}>
                    LIMIT
                  </Text>
                  <Text style={styles.speedLimitValueSlim}>
                    {speedLimitMph !== null ? speedLimitMph : '—'}
                  </Text>
                </View>
              </View>
              {/* Build #40 (Austin, Nov 23, 2026 — supersedes
                  the #37 three-cells and #39 push-button cluster
                  designs): the far right is ONE TAB. He circled
                  the #39 cluster in a screenshot: "put all in
                  one tab so I can select which one to look at.
                  Its to small and bring back the temperature."
                  So: a single readout at full size — miles left,
                  time left, arrival, or TEMPERATURE — tap cycles
                  to the next, the pick persists in routeSettings
                  (stripReadout), long-press speaks the summary.
                  The dots under the value show where he is in
                  the cycle. When the picked readout has no data
                  (no route yet / no weather yet), the tab falls
                  back to one that does rather than showing a
                  dead figure.
                  Build #42 (Austin, Nov 23, 2026, ~5:32 PM CT):
                  the temperature LEAVES the cycle at his ask —
                  "take the temperature out of there" — and rides
                  as its own small gauge above the compass (see
                  the temp gauge in this dock, just above the
                  strip). The tab now cycles miles → drive time
                  → arrival, three dots. The long-press SPOKEN
                  summary still includes the temperature: that's
                  the summary, not the tab. */}
              {(() => {
                const cycle: StripReadout[] = ['miles', 'time', 'arrive'];
                const picked: StripReadout =
                  routeSettings?.stripReadout ?? 'miles';
                const hasData = (_r: StripReadout) => navRemain !== null;
                const shown: StripReadout = hasData(picked)
                  ? picked
                  : navRemain
                    ? 'miles'
                    : picked;
                let value = '–';
                let label: string = 'MI LEFT';
                if (shown === 'miles') {
                  value = !navRemain
                    ? '–'
                    : navRemain.miles < 0.1
                      ? `${Math.max(0, Math.round(navRemain.miles * 5280))}`
                      : `${navRemain.miles.toFixed(1)}`;
                  label =
                    navRemain && navRemain.miles < 0.1 ? 'FT LEFT' : 'MI LEFT';
                } else if (shown === 'time') {
                  value = !navRemain
                    ? '–'
                    : navRemain.minutes >= 60
                      ? `${Math.floor(navRemain.minutes / 60)}h ${navRemain.minutes % 60}m`
                      : `${navRemain.minutes} min`;
                  label = 'TIME LEFT';
                } else {
                  value = navRemain ? navRemain.arriveShort : '–';
                  label =
                    navRemain && navRemain.arriveZone
                      ? `ARRIVE ${navRemain.arriveZone}`
                      : 'ARRIVE';
                }
                const shownIdx = Math.max(0, cycle.indexOf(shown));
                const spokenSummary = navRemain
                  ? `${navRemain.miles.toFixed(1)} miles left. About ${fmtDur(navRemain.minutes)} of driving left. Arrival ${navRemain.arriveLabel}.${weatherNow ? ` Temperature ${weatherNow.tempF} degrees, ${weatherNow.label}.` : ''}`
                  : weatherNow
                    ? `Temperature ${weatherNow.tempF} degrees, ${weatherNow.label}.`
                    : null;
                return (
                  <Pressable
                    style={({ pressed }) => [
                      styles.tripBox,
                      styles.tripBoxButton,
                      styles.stripTab,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      const next = cycle[(shownIdx + 1) % cycle.length];
                      if (routeSettings) {
                        persistRouteSettings({
                          ...routeSettings,
                          stripReadout: next,
                        });
                      }
                    }}
                    onLongPress={() => {
                      if (spokenSummary) {
                        speak(spokenSummary, { stopFirst: false });
                      }
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Showing ${label}: ${value}. Tap to switch readout. Long press to hear the trip summary.`}>
                    <Text
                      style={styles.stripTabValue}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.7}>
                      {value}
                    </Text>
                    <Text style={styles.navStripLabel} numberOfLines={1}>
                      {label}
                    </Text>
                    <View style={styles.stripTabDots}>
                      {cycle.map((r) => (
                        <View
                          key={r}
                          style={[
                            styles.stripTabDot,
                            r === shown && styles.stripTabDotActive,
                          ]}
                        />
                      ))}
                    </View>
                  </Pressable>
                );
              })()}
            </View>
          </View>
        </View>
      ) : null}

      {navIndex !== null && !navFollow && !cleanHidden ? (
        <Pressable
          onPress={() => {
            setFollow(true);
            // Build #41: clear the follow driver's memory too, so
            // the tick re-asserts the street-level follow shot at
            // once instead of trusting its skip gates.
            lastCamRef.current = null;
            if (myPos) flyTo(myPos.latitude, myPos.longitude, 0.005);
          }}
          accessibilityRole="button"
          accessibilityLabel="Re-center the map on my truck and follow it"
          style={({ pressed }) => [
            styles.followButton,
            // Build #27 (item 4): same measured clearance as the
            // circular buttons.
            turnBannerUp && { top: bannerTop + (bannerHeight || 150) + 8 },
            pressed && styles.pressed,
          ]}>
          <Ionicons name="locate" size={20} color={colors.primary} />
          <Text style={styles.followButtonText}>Follow</Text>
        </Pressable>
      ) : null}

      {navIndex !== null && navSteps[navIndex] && stepsOpen ? (
        <View style={styles.navPanel}>
          <Text style={styles.navStepCount} numberOfLines={1} adjustsFontSizeToFit>
            Step {navIndex + 1} of {navSteps.length}
            {navDistMi !== null && navIndex < navSteps.length - 1
              ? ` · turn in ${
                  navDistMi < 0.1
                    ? `${Math.max(10, Math.round((navDistMi * 5280) / 10) * 10)} ft`
                    : `${navDistMi.toFixed(1)} mi`
                }`
              : ''}
          </Text>
          <Text style={styles.navInstruction}>{instructionForDisplay(navSteps[navIndex].instruction)}</Text>
          {renderDriveStats()}
          <View style={styles.navButtons}>
            <Pressable
              onPress={() => setNavIndex(Math.max(0, navIndex - 1))}
              disabled={navIndex === 0}
              accessibilityRole="button"
              accessibilityLabel="Previous step"
              style={({ pressed }) => [
                styles.navButton,
                navIndex === 0 && styles.saveButtonDisabled,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.saveButtonText}>← Back</Text>
            </Pressable>
            <Pressable
              onPress={() => setStepsOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Back to the map navigation view"
              style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}>
              <Text style={styles.saveButtonText}>Map</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                navIndex >= navSteps.length - 1 ? stopNav() : setNavIndex(navIndex + 1)
              }
              accessibilityRole="button"
              accessibilityLabel={
                navIndex >= navSteps.length - 1 ? 'End navigation' : 'Next step'
              }
              style={({ pressed }) => [
                styles.directions,
                styles.navNextButton,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.directionsText}>
                {navIndex >= navSteps.length - 1 ? 'End' : 'Next →'}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {selectedPoi ? (
        <View style={[styles.card, bottomPanelLift]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleWrap}>
              <Text style={styles.cardName}>{selectedPoi.name}</Text>
              <Text style={styles.cardRoute}>
                {poiCategoryMeta(selectedPoi.category).label}
                {selectedPoi.detail ? ` · ${selectedPoi.detail}` : ''}
                {myPos
                  ? ` · ${distMi(myPos.latitude, myPos.longitude, selectedPoi.latitude, selectedPoi.longitude).toFixed(1)} mi away`
                  : ''}
              </Text>
            </View>
            <Pressable
              onPress={() => setSelectedPoi(null)}
              accessibilityRole="button"
              accessibilityLabel="Close place details"
              hitSlop={12}
              style={styles.closeButton}>
              <Ionicons name="close" size={24} color={colors.muted} />
            </Pressable>
          </View>
          <GroundViewLink
            latitude={selectedPoi.latitude}
            longitude={selectedPoi.longitude}
          />
          <View style={styles.cardFooter}>
            <Pressable
              onPress={() => {
                setSelectedPoi(null);
                truckRouteTo(selectedPoi.latitude, selectedPoi.longitude, selectedPoi.name);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Plan a truck-safe route to ${selectedPoi.name}`}
              style={({ pressed }) => [styles.directions, pressed && styles.pressed]}>
              <Text style={styles.directionsText}>
                {routing ? 'Routing…' : 'Truck route'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                addStop({
                  name: selectedPoi.name,
                  latitude: selectedPoi.latitude,
                  longitude: selectedPoi.longitude,
                });
                setSelectedPoi(null);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Add ${selectedPoi.name} as a stop on the way`}
              style={({ pressed }) => [styles.saveButton, pressed && styles.pressed]}>
              <Ionicons name="flag-outline" size={20} color={colors.text} />
              <Text style={styles.saveButtonText}>Add stop</Text>
            </Pressable>
          </View>
          <Pressable
            onPress={() => {
              const target = selectedPoi;
              setSelectedPoi(null);
              truckRouteTo(target.latitude, target.longitude, target.name, true);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Start navigation now to ${selectedPoi.name}`}
            style={({ pressed }) => [styles.startNowButton, pressed && styles.pressed]}>
            <Ionicons name="navigate" size={20} color="#FFFFFF" />
            <Text style={styles.startButtonText}>
              {routing ? 'Starting…' : 'Start route'}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {selected ? (
        <View style={[styles.card, bottomPanelLift]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleWrap}>
              <Text style={styles.cardName}>{selected.name}</Text>
              <Text style={styles.cardRoute}>
                {selected.chain} · {selected.interstate} {selected.exit} ·{' '}
                {selected.city}, {selected.state}
              </Text>
              {selectedSize ? (
                <View style={styles.cardSizeRow}>
                  <View style={styles.sizeBadge}>
                    <Text style={styles.sizeBadgeText}>
                      {selectedSize.letter} · {selected.spots} spots
                    </Text>
                  </View>
                  <Text style={styles.cardSizeLabel}>parking size (OSM)</Text>
                </View>
              ) : null}
            </View>
            <Pressable
              onPress={() => setSelected(null)}
              accessibilityRole="button"
              accessibilityLabel="Close stop details"
              hitSlop={12}
              style={styles.closeButton}>
              <Ionicons name="close" size={24} color={colors.muted} />
            </Pressable>
          </View>
          <GroundViewLink
            latitude={selected.latitude}
            longitude={selected.longitude}
          />
          <AmenityChips amenities={selected.amenities} />
          <Text style={styles.phone}>{selected.phone}</Text>
          <View style={styles.cardFooter}>
            <Pressable
              onPress={() =>
                truckRouteTo(selected.latitude, selected.longitude, selected.name)
              }
              accessibilityRole="button"
              accessibilityLabel={`Plan a truck-safe route to ${selected.name}`}
              style={({ pressed }) => [styles.directions, pressed && styles.pressed]}>
              <Text style={styles.directionsText}>
                {routing ? 'Routing…' : 'Truck route'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                addStop({
                  name: selected.name,
                  latitude: selected.latitude,
                  longitude: selected.longitude,
                });
                setSelected(null);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Add ${selected.name} as a stop on the way`}
              style={({ pressed }) => [styles.saveButton, pressed && styles.pressed]}>
              <Ionicons name="flag-outline" size={20} color={colors.text} />
              <Text style={styles.saveButtonText}>Add stop</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
      {/* Build #24 (item 8): the old single-pick POI chip is gone
          with the single-pick model itself — with several
          categories on at once, one pill naming one category
          would lie about the map state. Category status lives in
          the picker tiles and the Places panel rows. */}
      {/* Tool rail: one floating button, bottom-right. Collapsed by
          default so the old right-side pill stack never covers the map;
          tapping it stacks the same actions up as small pills, and
          tapping any action (or the button again) collapses it. While
          navigating it floats above the slim nav strip / steps panel,
          and the pop-up leads with the current turn instruction plus
          the Steps and End actions (they used to live on the map).
          Build #52 moved the rail into the right-side button
          column under the moon button (see the railWrap style
          below): it is TOP-anchored now and the pills stack
          downward, so the scroll viewport is clamped against
          the bottom dock instead of the top chrome; the
          compass/locate/moon buttons hide while the rail is
          open, as before. */}

      <View
        style={[
          styles.railWrap,
          {
            // Build #52 (Austin, Dec 9, 2026): the rail button
            // MOVED — it lived at the bottom, where its 52dp
            // circle overlapped the Report pill in the strip's
            // dock (his screenshot). It now sits in the
            // right-side button column, just under the moon
            // (night-mode) button: the moon's slot ends at
            // bannerBottom + 240 in banner mode and at
            // spacing.md + 236 parked, so the rail's top edge
            // hangs 8 dp under it in both layouts. The pop-up
            // pills now stack DOWNWARD from the button (the
            // column buttons hide while the rail is open, so
            // the pills own the column as they grow).
            // Build #55 (Austin, Dec 10, 2026, 2:36 PM ET): the
            // PiP/dot-grid SWAP — the rail toggle takes PiP's
            // old slots: the TOP of the column in banner mode
            // (bannerBottom + 8, the slot #54 freed for PiP;
            // the Follow button that also uses +8 is
            // LEFT-anchored, so nothing collides) and
            // spacing.md + 304 parked. PiP takes this button's
            // old +248 / md + 244 homes (see the PiP render).
            top: turnBannerUp
              ? bannerTop + (bannerHeight || 150) + 8
              : spacing.md + 304,
          },
          // Build #33 (clean map): the rail is bottom chrome — it
          // hides with the rest while the auto-hide is engaged.
          cleanHidden && { display: 'none' as const },
        ]}>
        <RailFab
          open={railOpen}
          navigating={navIndex !== null}
          onToggle={toggleRail}
        />
        {railOpen ? (
          <ScrollView
            style={[
              styles.railScroll,
              {
                // Clamp: windowHeight minus the rail's top,
                // minus ~60 for this toggle + gap, minus the
                // bottom reserve (the nav strip / steps panel
                // dock while navigating, a plain margin parked),
                // so the open rail's last pill never reaches
                // the bottom dock.
                maxHeight: Math.max(
                  220,
                  windowHeight -
                    (turnBannerUp
                      ? bannerTop + (bannerHeight || 150) + 8
                      : spacing.md + 304) -
                    60 -
                    (navIndex !== null ? (stepsOpen ? 300 : 170) : 90),
                ),
              },
            ]}
            contentContainerStyle={styles.railScrollContent}
            showsVerticalScrollIndicator={false}>
            {navIndex !== null && navSteps[navIndex] && !stepsOpen ? (
              <>
                <View style={styles.railNavCard}>
                  <Text style={styles.railNavInstruction} numberOfLines={2}>
                    {instructionForDisplay(navSteps[navIndex].instruction)}
                  </Text>
                  <Text style={styles.navBannerSub} numberOfLines={1}>
                    Step {navIndex + 1} of {navSteps.length}
                    {navDistMi !== null && navIndex < navSteps.length - 1
                      ? ` · turn in ${
                          navDistMi < 0.1
                            ? `${Math.max(10, Math.round((navDistMi * 5280) / 10) * 10)} ft`
                            : `${navDistMi.toFixed(1)} mi`
                        }`
                      : ''}
                  </Text>
                </View>

                <Pressable
                  onPress={() => {
                    setRailOpen(false);
                    setDashMode(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Open the cockpit dash"
                  style={({ pressed }) => [styles.railPill, pressed && styles.pressed]}>
                  <Ionicons name="speedometer-outline" size={18} color={colors.text} />
                  <Text style={styles.railPillText}>Dash</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setRailOpen(false);
                    setStepsOpen(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Show the full list of direction steps"
                  style={({ pressed }) => [styles.railPill, pressed && styles.pressed]}>
                  <Ionicons name="list-outline" size={18} color={colors.text} />
                  <Text style={styles.railPillText}>Steps</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setRailOpen(false);
                    stopNav();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="End navigation"
                  style={({ pressed }) => [styles.railPill, pressed && styles.pressed]}>
                  <Ionicons
                    name="close-circle-outline"
                    size={18}
                    color={colors.danger}
                  />
                  <Text style={[styles.railPillText, { color: colors.danger }]}>
                    End
                  </Text>
                </Pressable>
              </>
            ) : null}

            <Pressable
              onPress={() => {
                setRailOpen(false);
                setMapType(mapType === 'standard' ? 'hybrid' : 'standard');
              }}
              accessibilityRole="button"
              accessibilityLabel={
                mapType === 'standard'
                  ? 'Switch to satellite view'
                  : 'Switch to map view'
              }
              style={({ pressed }) => [styles.railPill, pressed && styles.pressed]}>
              <Ionicons
                name={mapType === 'standard' ? 'earth-outline' : 'map-outline'}
                size={18}
                color={colors.text}
              />
              <Text style={styles.railPillText}>
                {mapType === 'standard' ? 'Satellite' : 'Map'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setRailOpen(false);
                setSavedOpen(!savedOpen);
                setSelected(null);
                setSearchResult(null);
              }}
              accessibilityRole="button"
              accessibilityLabel="Show my saved places"
              style={({ pressed }) => [styles.railPill, pressed && styles.pressed]}>
              <Ionicons name="bookmark-outline" size={18} color={colors.text} />
              <Text style={styles.railPillText}>Saved ({savedPlaces.length})</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setRailOpen(false);
                setTruckOpen(!truckOpen);
                setSavedOpen(false);
              }}
              accessibilityRole="button"
              accessibilityLabel="Set up my truck profile for truck routing"
              style={({ pressed }) => [styles.railPill, pressed && styles.pressed]}>
              <Ionicons name="bus-outline" size={18} color={colors.text} />
              <Text style={styles.railPillText}>My Truck</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setRailOpen(false);
                toggleTrip();
              }}
              accessibilityRole="button"
              accessibilityLabel={
                trip
                  ? `End IFTA trip, currently ${trip.totalMiles.toFixed(1)} miles`
                  : 'Start IFTA trip logging'
              }
              style={({ pressed }) => [
                styles.railPill,
                trip && styles.tripButtonOn,
                pressed && styles.pressed,
              ]}>
              <Ionicons
                name={trip ? 'stop-circle-outline' : 'play-circle-outline'}
                size={18}
                color={trip ? '#FFFFFF' : colors.text}
              />
              <Text style={[styles.railPillText, trip && styles.tripButtonTextOn]}>
                {trip ? `Trip ${trip.totalMiles.toFixed(1)} mi` : 'Start trip'}
              </Text>
            </Pressable>

            <View style={styles.railPill}>
              <Ionicons name="speedometer-outline" size={18} color={colors.text} />
              <Text style={styles.railPillText}>
                Odometer {odoMi.toFixed(1)} mi
              </Text>
            </View>

            <Pressable
              onPress={() => {
                setRailOpen(false);
                resetOdometerPressed();
              }}
              accessibilityRole="button"
              accessibilityLabel="Reset the miles-driven odometer back to zero"
              style={({ pressed }) => [styles.railPill, pressed && styles.pressed]}>
              <Ionicons name="refresh-outline" size={18} color={colors.text} />
              <Text style={styles.railPillText}>Reset odometer</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setRailOpen(false);
                setRouteOpen(!routeOpen);
                setTruckOpen(false);
                setSavedOpen(false);
                setPoiOpen(false);
                setPoiPickerOpen(false);
              }}
              accessibilityRole="button"
              accessibilityLabel="Route settings: fastest or shortest, tolls, highways, ferries"
              style={({ pressed }) => [styles.railPill, pressed && styles.pressed]}>
              <Ionicons name="options-outline" size={18} color={colors.text} />
              <Text style={styles.railPillText}>Route</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setRailOpen(false);
                const opening = !poiOpen;
                setPoiOpen(opening);
                setTruckOpen(false);
                setSavedOpen(false);
                setRouteOpen(false);
                // Layers left on from a previous session fetch fresh data the
                // first time the panel opens.
                if (opening && poiLayers) {
                  void (async () => {
                    const focus = await resolvePoiFocus();
                    for (const meta of POI_CATEGORIES) {
                      if (
                        meta.source === 'osm' &&
                        poiLayers[meta.key] &&
                        osmNeedsLoad(meta.key, focus)
                      ) {
                        await loadOsmCategory(meta.key, { focus });
                      }
                    }
                  })();
                }
              }}
              accessibilityRole="button"
              accessibilityLabel="Choose which places show on the map"
              style={({ pressed }) => [styles.railPill, pressed && styles.pressed]}>
              <Ionicons name="location-outline" size={18} color={colors.text} />
              <Text style={styles.railPillText}>Places</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setRailOpen(false);
                setPoiPickerOpen(true);
                setPoiOpen(false);
                setTruckOpen(false);
                setSavedOpen(false);
                setRouteOpen(false);
                setSelected(null);
                setSearchResult(null);
                // Warm up a GPS fix so category picks load around the
                // driver, not around a stale fallback point.
                void resolvePoiFocus();
              }}
              accessibilityRole="button"
              accessibilityLabel="Pick a point of interest category to show on the map"
              style={({ pressed }) => [styles.railPill, pressed && styles.pressed]}>
              <Ionicons name="pin-outline" size={18} color={colors.text} />
              <Text style={styles.railPillText}>POI</Text>
            </Pressable>
          </ScrollView>
        ) : null}
      </View>
        </>
      )}
      {/* Build #51: the cockpit dash overlay — covers the whole
          screen while up; navigation, voice prompts and
          reroutes keep running underneath. */}
      {dashMode && navIndex !== null ? (
        <CockpitDash
          speedMph={speedMph}
          speedLimitMph={speedLimitMph}
          tempF={weatherNow?.tempF ?? null}
          weatherLabel={weatherNow?.label ?? null}
          turnText={bannerMainOnly}
          turnDistText={turnDistText}
          turnDir={
            bannerContinuesStraight
              ? 'straight'
              : turnNextStep
                ? maneuverDir(turnNextStep)
                : null
          }
          distToTurnMi={bannerDistMi}
          remainMiles={navRemain?.miles ?? null}
          remainMinutes={navRemain?.minutes ?? null}
          etaText={navRemain?.arriveShort ?? null}
          headingText={headingCardinal}
          roadText={currentRoad}
          onExit={() => setDashMode(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  searchBar: {
    flexDirection: 'row',
    gap: spacing.sm,
    left: spacing.md,
    position: 'absolute',
    right: spacing.md,
    top: spacing.md + 12,
    zIndex: 30,
  },
  suggestBox: {
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    left: spacing.md,
    overflow: 'hidden',
    position: 'absolute',
    right: spacing.md,
    top: spacing.md + 76,
    zIndex: 20,
  },
  // Build #22 (item 5a): when the search text is long enough to
  // have wrapped to a second line, the suggestion list drops by
  // one line's height so it never covers the address being typed.
  suggestBoxTall: {
    top: spacing.md + 104,
  },
  suggestRow: {
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  suggestText: {
    color: colors.text,
    flex: 1,
    fontSize: 16,
  },
  // Build #54: the address picker card — centered vertically
  // so it is unmissable from either search context (main
  // search or a via stop), above the map and the search box.
  pickerBox: {
    backgroundColor: colors.surface2,
    borderColor: colors.primary,
    borderRadius: 12,
    borderWidth: 1,
    left: spacing.md,
    overflow: 'hidden',
    position: 'absolute',
    right: spacing.md,
    top: '26%',
    zIndex: 40,
  },
  pickerTitle: {
    color: colors.text,
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  pickerTextWrap: {
    flex: 1,
  },
  pickerSub: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 2,
  },
  // Build #33: previous-addresses dropdown (rides the suggestBox
  // shell above).
  recentsHeader: {
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  recentsTitle: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  // Build #33: the Clear-all control in the recents header.
  recentsClear: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  recentsClearText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  recentsMain: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  // Build #30 (item 11): the top-left stack's anchor — elevation
  // on top, Report directly below, kind picker expanding down.
  // (Placement history: bottom-left in #23, bottom-right in #29;
  // the `top` is set inline from the banner's measured height.)
  topLeftStack: {
    alignItems: 'flex-start',
    gap: spacing.sm,
    left: spacing.md,
    position: 'absolute',
    zIndex: 16,
  },
  reportKindStack: {
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  // Build #33: the Report pill's top-right corner container
  // (Austin, Nov 21) — absolute, right edge, dynamic top set
  // inline (banner-aware like the locate button). The kind
  // picker right-aligns under the pill.
  reportCorner: {
    alignItems: 'flex-end',
    gap: spacing.sm,
    position: 'absolute',
    right: spacing.md,
    zIndex: 5,
  },
  reportKindStackRight: {
    alignItems: 'flex-end',
  },
  reportButton: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  headerReportText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  reportKind: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  reportKindIcon: {
    fontSize: 17,
  },
  reportKindText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  // Build #37 (item 1): the Report pill's dock column — sits
  // OUTSIDE the bottom strip box at its far right end, the kind
  // picker stacked above the pill in flow (the dock is
  // bottom-anchored, so the picker opening pushes the column
  // UP over the map and the strip box never moves).
  reportDockCol: {
    alignItems: 'flex-end',
    gap: spacing.sm,
    marginBottom: 6,
  },
  reportKindStackDock: {
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  // The Report pill outside the strip box: the old under-LIMIT
  // pill's face, a touch bigger and shadowed so it reads
  // against the map behind it.
  reportOutside: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    elevation: 3,
    flexDirection: 'row',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: spacing.md,
    paddingVertical: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.35,
    shadowRadius: 3,
  },
  reportOutsideText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  hazardPin: {
    alignItems: 'center',
    backgroundColor: 'rgba(20,16,10,0.85)',
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  // Winner's flag (final destination): just a small flag — no chip,
  // no background, no border (Larry, Nov 8 road test of the chipped
  // version: "make smaller, no black around it, not outline in
  // yellow — just a small flag"). An 18px 🏁 glyph on a slim light
  // pole, ~29dp tall overall. The wrap has no padding/margin and
  // the stem is its lowest child (anchor invariant — see the JSX).
  destFlagWrap: {
    alignItems: 'center',
  },
  destFlagEmoji: {
    fontSize: 18,
    lineHeight: 21,
  },
  // Build #50: the winner's flag as an icon-font glyph (was
  // the 🏁 emoji Text — see renderDestFlag). A soft dark
  // shadow keeps the cream flag readable over bright
  // satellite imagery.
  destFlagGlyph: {
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  destFlagStem: {
    backgroundColor: '#EDEFF2',
    height: 8,
    width: 2,
  },
  // Build #39: the destination label chip — rides ABOVE the
  // search pin and above the winner's flag (the stem stays the
  // lowest child; the anchor invariant is untouched). Austin's
  // Nov 23, 2026 ask supersedes the Nov 8 no-chip look FOR THIS
  // LABEL ONLY: at a pickup/delivery he needs the company name
  // and the street number readable at the building. The chip
  // renders only when a geocoder-verified facility name or a
  // searched street number exists — never a guessed label.
  destLabelChip: {
    alignItems: 'center',
    backgroundColor: colors.brandNavy,
    borderColor: colors.brandOrange,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 2,
    maxWidth: 200,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  destLabelName: {
    color: colors.brandCream,
    fontSize: 12.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  destLabelNumber: {
    color: colors.brandOrangeLight,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  destLabelNumberBig: {
    color: colors.brandCream,
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
  },
  // Search pin column: label chip over the pin, pin tip at the
  // bottom (both map displays anchor the column's bottom-center
  // to the coordinate).
  searchPinWrap: {
    alignItems: 'center',
  },
  // Build #40: facility name labels on the buildings. The
  // neighbor face is quiet — translucent navy, small cream
  // text — so a whole industrial row can carry names without
  // shouting; the destination's own name gets the solid
  // branded face (same navy/orange as the #39 dest chip),
  // bigger, so his building stands out of the row.
  facilityLabelPill: {
    backgroundColor: 'rgba(10, 21, 38, 0.68)',
    borderRadius: 6,
    maxWidth: 170,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  facilityLabelText: {
    color: '#F5EDD8',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  facilityLabelPillDest: {
    backgroundColor: colors.brandNavy,
    borderColor: colors.brandOrange,
    borderRadius: 8,
    borderWidth: 1.5,
    maxWidth: 215,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  facilityLabelTextDest: {
    color: colors.brandCream,
    fontSize: 13.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  // Build #40: the nav destination chip — screen space, centered
  // under the turn banner. Branded face, one line, never wraps.
  navDestChip: {
    alignItems: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
  },
  navDestChipText: {
    backgroundColor: colors.brandNavy,
    borderColor: colors.brandOrange,
    borderRadius: 999,
    borderWidth: 1,
    color: colors.brandCream,
    fontSize: 13,
    fontWeight: '800',
    maxWidth: '78%',
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 4,
    textAlign: 'center',
  },
  // Build #40: the arrival check-in prompt (in the strip dock)
  // and the suggestion card share this face — a branded bar with
  // one clear sentence and two thumb-sized actions.
  checkInPrompt: {
    backgroundColor: colors.brandNavy,
    borderColor: colors.brandOrange,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  checkInPromptText: {
    color: colors.brandCream,
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 18,
  },
  checkInPromptButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  checkInPromptSave: {
    backgroundColor: colors.brandOrange,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  checkInPromptSaveText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  checkInPromptDismiss: {
    borderColor: colors.brandCream,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  checkInPromptDismissText: {
    color: colors.brandCream,
    fontSize: 13.5,
    fontWeight: '700',
  },
  // Build #40: the destination card's primary-area check-in row
  // keeps the checkInRow layout, just separated from the route
  // buttons above it.
  checkInPrimaryRow: {
    marginTop: spacing.sm,
  },
  // Build #40: the truck-entrance SUGGESTION marker — visually
  // unrelated to every confirmed mark on the map (navy dest
  // chip, amber saved flag): a light pill with a DASHED violet
  // border and a question mark in the label. It is a question,
  // and it looks like one.
  entranceSuggestWrap: {
    alignItems: 'center',
  },
  entranceSuggestPill: {
    alignItems: 'center',
    backgroundColor: 'rgba(245, 240, 255, 0.95)',
    borderColor: '#7C3AED',
    borderRadius: 999,
    borderStyle: 'dashed',
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  entranceSuggestText: {
    color: '#5B21B6',
    fontSize: 12,
    fontWeight: '800',
  },
  entranceSuggestStem: {
    backgroundColor: '#7C3AED',
    height: 7,
    width: 2,
  },
  // Check-in flag (second flag): same minimal no-chip look, smaller
  // than the winner's flag (~26dp overall) — an amber flag glyph on
  // an amber slim pole. Amber alone says "your saved check-in"; no
  // label chip.
  checkInFlagWrap: {
    alignItems: 'center',
  },
  checkInFlagGlyph: {
    color: colors.primary,
    fontSize: 16,
    lineHeight: 18,
  },
  checkInFlagStem: {
    backgroundColor: colors.primary,
    height: 8,
    width: 2,
  },
  hazardPinText: {
    fontSize: 17,
  },
  compass: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    position: 'absolute',
    right: spacing.md,
    top: spacing.md + 140,
    width: 44,
    zIndex: 10,
  },
  compassNeedle: {
    color: '#F87171',
    fontSize: 12,
    lineHeight: 13,
  },
  compassLabel: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 12,
  },
  // Build #30 (item 10): the night button rides 52dp under the
  // compass (44 tall + 8 gap); its banner-up top is set inline.
  nightButton: {
    top: spacing.md + 192,
  },
  // Build #27 (item 12): the latched north-up state — primary
  // ring + filled background so a glance says the lock is on.
  compassLocked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    borderWidth: 2,
  },
  // Build #27 (item 3): the repeated shield badge. Build #30
  // (item 20): two faces — US highways keep the plain white badge
  // with black numbers; interstates get the real shield colors
  // (blue body, red crown band, white number, white outline).
  shieldBadge: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#141414',
    borderRadius: 7,
    borderWidth: 2,
    minWidth: 40,
    overflow: 'hidden',
  },
  shieldBadgeInterstate: {
    alignItems: 'center',
    backgroundColor: '#003F87',
    borderColor: '#FFFFFF',
    borderRadius: 7,
    borderWidth: 2,
    minWidth: 40,
    overflow: 'hidden',
  },
  shieldBand: {
    alignSelf: 'stretch',
    backgroundColor: '#C8102E',
    height: 5,
  },
  shieldText: {
    color: '#141414',
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  shieldTextInterstate: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  // Build #30 (item 11): elevation now lives inside the
  // top-left stack (styles.topLeftStack) — no absolute offsets of
  // its own anymore.
  elevationText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  // Build #57: the voice-trouble chip — same shadowed readout
  // family as the elevation line, in warning amber so it reads
  // as a problem, not a readout.
  voiceProblemText: {
    color: '#FFC46B',
    fontSize: 12,
    fontWeight: '800',
    maxWidth: 240,
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  // Build #33: satellites-in-use line under the elevation readout.
  satText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  // Build #23 (item 1): SMALL type, capped growth. Build #22 made
  // this input multiline so the whole address stayed visible — but
  // on Larry's phone the system font size is cranked up, and the
  // input (which obeyed it) ballooned: a long address rendered at
  // headline size, wrapped 5 lines and buried the mic/search
  // buttons under a card that ate the map. Now the input ignores
  // the system font scale (allowFontScaling={false} in the JSX),
  // sits at 15px, and its height is capped at two lines — the full
  // address stays readable in the box and the card stays compact.
  searchInput: {
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.text,
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    maxHeight: 64,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  // Build #19: the read-only destination label that replaces the
  // search input while a route is up — same box, full address.
  // Build #23 (item 1): capped at two compact lines like the input
  // — the label text no longer scales with the system font size
  // (allowFontScaling={false} in the JSX), so a long destination
  // name can't balloon the box over the buttons again.
  searchDestBox: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    maxHeight: 64,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  searchDestText: {
    color: colors.text,
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 18,
  },
  searchButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 56,
    width: 56,
  },
  locateButton: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    height: 60,
    justifyContent: 'center',
    position: 'absolute',
    right: spacing.md,
    top: spacing.md + 68,
    width: 60,
  },
  // Build #33: manual PiP button — same round chrome as the
  // locate button, stacked one slot below it.
  // Build #34 (Austin, Nov 21): moved DOWN two more slots — in
  // #33 it sat high in the right column overlapping the map's
  // main view on I-30. It now rides well below the
  // compass/night/locate stack, out of the road picture.
  // Build #54: the banner-mode top is set inline (+8, see the
  // render block — the #52 rail move buried the +280 slot).
  // This base top is the no-banner fallback: below the rail
  // toggle's parked slot (md + 244, 52 tall), clear of it by
  // 8 dp instead of underneath it.
  // Build #55: the PiP/dot-grid swap — this base top is now
  // the rail toggle's OLD parked slot (md + 244), and the
  // rail toggle takes md + 304 (see the railWrap render).
  pipButton: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    height: 60,
    justifyContent: 'center',
    position: 'absolute',
    right: spacing.md,
    top: spacing.md + 244,
    width: 60,
  },
  pipButtonText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.75,
  },
  // Build #23 (item 6b): the message banner hangs BELOW the
  // search bar and paints ABOVE it. Build #22's version sat at
  // top md+68 with no zIndex while the search bar carries zIndex
  // 30 — so the (possibly two-line) search box painted over the
  // banner and trapped it unreadable behind the card, exactly as
  // Larry's screenshot showed. top md+76 clears the now-capped
  // 64dp search box; zIndex 31 keeps it on top regardless.
  errorToast: {
    alignSelf: 'center',
    backgroundColor: colors.danger,
    borderRadius: 10,
    left: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    position: 'absolute',
    right: spacing.md,
    top: spacing.md + 76,
    zIndex: 31,
  },
  errorText: {
    color: '#140A0A',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  // Build #35 (note 4): the hold-to-pin progress chip — bottom
  // center, above the nav strip, shown only while a hold is
  // pending so the driver knows to keep his finger down.
  holdHintChip: {
    alignSelf: 'center',
    backgroundColor: colors.primary,
    borderRadius: 999,
    bottom: 150,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    position: 'absolute',
    zIndex: 32,
  },
  holdHintText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    bottom: spacing.md,
    left: spacing.md,
    padding: spacing.md,
    position: 'absolute',
    right: spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  cardTitleWrap: {
    flex: 1,
  },
  cardName: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '800',
  },
  cardRoute: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 2,
  },
  // Parking size badge (build #19) — only rendered when the stop
  // carries a verified spot count.
  cardSizeRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  sizeBadge: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  sizeBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  cardSizeLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  closeButton: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardFooter: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  // Build #24 (item 12): the compact destination card's primary
  // action row — Truck route + Start route side by side, always
  // visible; both buttons share the row evenly.
  destPrimaryRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  destPrimaryBtn: {
    alignItems: 'center',
    flex: 1,
  },
  destPrimaryStart: {
    flex: 1,
    marginTop: 0,
  },
  phone: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    marginTop: spacing.sm,
  },
  // Build #31: the route-options card shrinks to about HALF its
  // old footprint (Austin's road-test ask) — roughly half the
  // screen width instead of nearly all of it, tighter padding,
  // and the slimmer rows below — so most of the map stays visible
  // while he is choosing a route.
  routeChip: {
    alignItems: 'flex-start',
    backgroundColor: 'rgba(11,14,20,0.88)',
    borderColor: colors.primary,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    left: spacing.md,
    padding: 6,
    position: 'absolute',
    top: spacing.md + 68,
    width: '47%',
  },
  routeChipText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  routeChipSub: {
    color: colors.text,
    fontSize: 11,
    marginTop: 2,
  },
  lowBridgeNote: {
    color: '#F87171',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  lowBridgeBadge: {
    alignItems: 'center',
    backgroundColor: '#DC2626',
    borderColor: '#7F1D1D',
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  lowBridgeBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  truckHint: {
    color: colors.muted,
    fontSize: 13,
    marginTop: spacing.sm,
  },
  truckRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  truckLabel: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    width: 64,
  },
  truckInput: {
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
    minHeight: 48,
    textAlign: 'center',
    width: 64,
  },
  truckInputWide: {
    width: 110,
  },
  truckUnit: {
    color: colors.muted,
    fontSize: 15,
    fontWeight: '600',
  },
  hazmatToggle: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    width: 84,
  },
  hazmatToggleOn: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
  },
  hazmatText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.lg,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  directions: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.lg,
  },
  directionsText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  savedPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    bottom: spacing.md,
    left: spacing.md,
    maxHeight: '55%',
    padding: spacing.md,
    position: 'absolute',
    right: spacing.md,
  },
  savedList: {
    marginTop: spacing.sm,
  },
  savedRow: {
    alignItems: 'center',
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
  },
  savedRowMain: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 52,
  },
  savedRowText: {
    color: colors.text,
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
  },
  savedEmpty: {
    color: colors.muted,
    fontSize: 15,
    marginTop: spacing.sm,
  },
  webFallback: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  webTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    marginTop: spacing.md,
  },
  webText: {
    color: colors.muted,
    fontSize: 16,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  railWrap: {
    alignItems: 'flex-end',
    flexDirection: 'column',
    gap: spacing.sm,
    position: 'absolute',
    right: spacing.md,
    zIndex: 5,
  },
  railScroll: {
    flexGrow: 0,
  },
  railScrollContent: {
    alignItems: 'flex-end',
    gap: spacing.sm,
    // Extra room after the last pill so it scrolls fully clear
    // of the bottom edge instead of sitting half-cut at it.
    // (Build #52: the rail toggle sits ABOVE the pills now.)
    paddingBottom: spacing.xl,
  },
  railPill: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  railPillText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  railFab: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderColor: colors.primaryDim,
    borderRadius: 999,
    borderWidth: 1,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  startButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    borderRadius: 10,
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
    minHeight: 38,
    paddingHorizontal: spacing.sm,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  navPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.primary,
    borderRadius: 16,
    borderWidth: 2,
    bottom: spacing.md,
    left: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    position: 'absolute',
    right: spacing.md,
  },
  navStepCount: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '800',
  },
  navInstruction: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    marginTop: spacing.xs,
  },
  navButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  navNextButton: {
    minHeight: 44,
  },
  navOptionsBlock: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
  },
  navOptionsRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  navOptionLabel: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  pill: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  pillOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pillText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  pillTextOn: {
    color: '#FFFFFF',
  },
  // Truck marker (build #19): a fixed-size stage so the marker's
  // center is always the truck's exact position. (Build #23,
  // item 2: the rotating amber wedge layer that used to ride this
  // stage is removed. Build #27: the stage's own drop shadow /
  // elevation is removed too — no shadow anywhere on the marker,
  // just the truck.)
  // Build #32 (item 4): the stage grew to 92×116 so the bigger
  // kart frame (68×110) fits inside it; content stays centered,
  // so the trucks' on-map position is unchanged and rotation is
  // still about the marker's exact center.
  // Build #33: the stage grows again (92×116 → 106×138) for the
  // ~20% bigger kart frame (82×132, Austin Nov 21). Content
  // stays centered, so positions/rotation centers are unchanged;
  // the smoke-puff offsets shift by the centering deltas (+7
  // sideways, +11 down) to stay over the trucks' stacks.
  // Build #46: the whole marker scales DOWN to ~2/3 (Austin's
  // #45 road test: the icons read too big) — stage 106×138 →
  // 71×92, truck frame 58×94 → 38×62, kart frame 88×143 →
  // 58×94, Pac-Man's offset −7 → −4.7, smoke puffs scaled with
  // the stage. Same factor as the Google display's regenerated
  // PNG sets, so the two displays match. Content stays
  // centered; positions/rotation centers unchanged.
  navTruckWrap: {
    alignItems: 'center',
    // Build #47: stage 71×92 → 80×124 so the taller kart frame
    // (72×116) fits inside the marker view — the native snapshot
    // is the stage's bounds, and an overflowing frame risks
    // being clipped. Content stays centered, so the truck and
    // Pac-Man frames ride at the same anchor as before.
    height: 124,
    justifyContent: 'center',
    width: 80,
  },
  // Build #24 (item 4): the rotating group inside the fixed stage —
  // same box as the wrap so rotation is about the truck's exact
  // position.
  navTruckSpin: {
    alignItems: 'center',
    // Build #47: matches navTruckWrap's growth (see there).
    height: 124,
    justifyContent: 'center',
    width: 80,
  },
    // Build #27: the marker image alone — the dark pad and black
  // silhouette halo styles that used to sit behind it are deleted
  // outright. The frame stays 58×94; the PNGs are tight-cropped
  // to the truck (assets/trucks/nav-*.png), so with contain the
  // truck itself now fills the frame edge-to-edge instead of
  // floating in transparent padding.
  // Build #46: frame 58×94 → 38×62 (the ~2/3 shrink above).
  // Build #50: frame 38×62 → 50×82 — Austin's #49 road test
  // (Nov 25, 2026): the truck reads too small; he asked for it
  // BIGGER. The Google density sets are regenerated at the
  // same 50×82 (gen_markers_nav50.py) so the displays match,
  // and aheadCenter's truck halfExtent grows with the frame
  // (36 → 48, the new rotated half-diagonal).
  navTruckMarker: {
    height: 82,
    width: 50,
  },
  // Build #35 (Austin's Pac-Man spec, Nov 22, 2026): Pac-Man
  // rides a few px LEFT of the route line's center, inside the
  // spin group — local -x is the left side of the direction of
  // travel at any heading, so he stays left of the pellet
  // trail and his mouth meets the dots as he reaches them.
  // Build #46: characters no longer spin (see NavTruckMarker),
  // so the offset is a constant screen-left nudge now, scaled
  // with the marker: −7 → −4.7 — matching the offset baked
  // into his Google-display canvas.
  pacmanOffset: {
    transform: [{ translateX: -4.7 }],
  },
  // Build #58: a Pac-Man theme ghost on the MapLibre display.
  ghostMarker: {
    width: 40,
    height: 48,
  },
  // Build #31: one smoke puff off a truck marker's stack — a
  // small soft sprite (assets/markers/smoke-puff.png) anchored
  // over the top corner of the cab inside the spin group; the
  // SmokePuffs component animates two of them (left/right set
  // inline) rising and fading in a loop.
  smokePuff: {
    // Build #33: 17 → 31 px (see SmokePuffs — the #31/#32 puffs
    // were too small and too faint to see on the road; Austin
    // asked for a little bit more than the tiny bit he saw).
    // Build #46: 31 → 21 px and top 14 → 9, scaled with the
    // marker stage (106×138 → 71×92) so the puffs keep the
    // same spot over the truck's stacks at the smaller size.
    height: 21,
    position: 'absolute',
    // Build #32: +6 down / the inline left/right went 14 → 18,
    // tracking the taller/wider marker stage so the puffs keep
    // the same spot over the truck's stacks.
    // Build #33: +11 more down (3 → 14) for the 106×138 stage.
    // Build #47: the stage grew again (71×92 → 80×124 for the
    // taller kart frame); the truck frame is centered, so its
    // top edge moved 15 → 31 and the puffs track it (9 → 25)
    // to stay over the stacks.
    // Build #50: the truck frame grew (38×62 → 50×82), so its
    // top edge inside the same 80×124 stage moved 31 → 21 and
    // the puffs track it (25 → 15), same overlap over the
    // stacks. Puff size itself is unchanged (21 px) — Austin
    // has not ruled bigger vs small.
    top: 15,
    width: 21,
  },
  attribution: {
    bottom: 4,
    color: 'rgba(242,244,248,0.75)',
    fontSize: 10,
    position: 'absolute',
    right: 8,
  },
  colorDot: {
    borderColor: 'transparent',
    borderRadius: 999,
    borderWidth: 3,
    height: 40,
    width: 40,
  },
  colorDotOn: {
    borderColor: '#FFFFFF',
  },
  navButton: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.lg,
  },
  routeChoices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  routeChoice: {
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 32,
    paddingHorizontal: spacing.sm,
  },
  routeChoiceOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  routeChoiceText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '800',
  },
  routeChoiceTextOn: {
    color: '#FFFFFF',
  },
  poiBadge: {
    alignItems: 'center',
    borderColor: '#0B0E14',
    borderRadius: 999,
    borderWidth: 1.5,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  // Build #24 (item 13): branded badges — the marker Pressable
  // goes bare and the badge view carries the face.
  poiBadgeClear: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBadge: {
    alignItems: 'center',
    borderColor: 'rgba(255,255,255,0.92)',
    borderRadius: 8,
    borderWidth: 1.5,
    height: 30,
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.45,
    shadowRadius: 2,
    width: 30,
  },
  brandBadgeText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  // CAT Scale badge: black face, yellow CAT over SCALE — drawn
  // in the spirit of the scale's own badge, no logo file.
  catBadge: {
    backgroundColor: '#0A0A0A',
    borderColor: '#FFD200',
  },
  catBadgeText: {
    color: '#FFD200',
    fontSize: 11,
    fontWeight: '900',
    lineHeight: 12,
  },
  catBadgeSub: {
    color: '#FFD200',
    fontSize: 5.5,
    fontWeight: '800',
    letterSpacing: 1.6,
    lineHeight: 7,
  },
  // Parking badge: the highway-style blue square with a white P,
  // like the reference screenshot.
  parkingBadge: {
    backgroundColor: '#1B5FC1',
  },
  parkingBadgeText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 19,
  },
  segRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  segButton: {
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  segButtonOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  segText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  segTextOn: {
    color: '#FFFFFF',
  },
  poiList: {
    maxHeight: 320,
  },
  // POI picker sheet: all nine categories at once as a grid of big
  // tiles — no scrolling to see any of them (Larry's ask). Taller than
  // the shared savedPanel so the 3×3 grid fits with room to spare.
  poiPickerPanel: {
    maxHeight: '88%',
  },
  poiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  poiTile: {
    alignItems: 'center',
    aspectRatio: 1.05,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
    width: '31.5%',
  },
  poiTileActive: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  poiTileIcon: {
    alignItems: 'center',
    borderRadius: 12,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  poiTileLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  poiTileStatus: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 2,
    minHeight: 14,
    textAlign: 'center',
  },
  poiTileStatusError: {
    color: colors.danger,
  },
  poiTileCheck: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 999,
    height: 18,
    justifyContent: 'center',
    position: 'absolute',
    right: 6,
    top: 6,
    width: 18,
  },
  poiDot: {
    borderRadius: 999,
    height: 14,
    width: 14,
  },
  poiLabel: {
    color: colors.text,
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  // Build #24 (item 8): the full, readable load-failure line
  // under a Places panel row.
  poiErrorText: {
    color: '#F87171',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    marginBottom: 6,
    marginLeft: 26,
    marginTop: 2,
  },
  tripButtonOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tripButtonTextOn: {
    color: '#FFFFFF',
  },
  // Build #32 (item 9): the prompt is now a SMALL compact card
  // hugging the FAR LEFT, not a bar stretched across the screen
  // (Austin, Nov 20: "make it like a square, on the far left, a
  // little bit higher"). Width is capped and the text wraps
  // inside it; the top offset (set inline) still drops it below
  // the turn banner while navigating, and its resting spot sits
  // a little above the bottom strip's line on the left edge.
  weighBanner: {
    alignItems: 'center',
    // Build #38: same Hammer Lane face as the big alert card
    // (navy fill, orange border, cream text) — was info blue.
    backgroundColor: colors.brandNavy,
    borderColor: colors.brandOrange,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    left: spacing.md,
    maxWidth: 218,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    position: 'absolute',
    top: spacing.md + 128,
  },
  weighBannerText: {
    color: colors.brandCream,
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'left',
  },
  // Build #37 (item 2): the BIG alert card (weigh stations,
  // fuel / truck stops, low bridges, rest areas). Same left-edge
  // anchor and banner-clearance top offset as weighBanner, but
  // wide and tall enough to read at a glance: 34 px kind icon,
  // 18 px title, bold 15 px distance/detail line.
  alertCard: {
    alignItems: 'center',
    // Build #38: Hammer Lane face — deep navy card, burnt-
    // orange border, cream title, light-orange detail (was a
    // solid info-blue card with dark text). The low-bridge
    // danger face keeps its red fill (safety reads first);
    // its text flips back to dark via the *Danger styles.
    backgroundColor: colors.brandNavy,
    borderColor: colors.brandOrange,
    borderRadius: 14,
    borderWidth: 2,
    flexDirection: 'row',
    gap: spacing.md,
    left: spacing.md,
    maxWidth: 330,
    minWidth: 250,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    position: 'absolute',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    top: spacing.md + 128,
  },
  alertCardDanger: {
    backgroundColor: colors.danger,
    borderColor: '#7F1D1D',
  },
  alertCardIcon: {
    fontSize: 34,
  },
  alertCardBody: {
    flexShrink: 1,
  },
  alertCardTitle: {
    color: colors.brandCream,
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'left',
  },
  alertCardTitleDanger: {
    color: '#0A101A',
  },
  alertCardDetail: {
    color: colors.brandOrangeLight,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
    textAlign: 'left',
  },
  alertCardDetailDanger: {
    color: '#0A101A',
  },
  // Build #54: the compact prompt dock (see renderAlertDock) —
  // same Hammer Lane face as the retired big card, one row.
  alertDock: {
    alignItems: 'center',
    backgroundColor: colors.brandNavy,
    borderColor: colors.brandOrange,
    borderRadius: 10,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: spacing.sm,
    maxWidth: 300,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  alertDockFloat: {
    left: spacing.md,
    position: 'absolute',
    zIndex: 30,
  },
  alertDockIcon: {
    fontSize: 20,
  },
  alertDockTitle: {
    color: colors.brandCream,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'left',
  },
  alertDockDetail: {
    color: colors.brandOrangeLight,
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 1,
    textAlign: 'left',
  },
  viaRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  viaText: {
    color: colors.text,
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  // Multi-stop panel (build #18).
  stopsHeader: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginTop: spacing.md,
    textTransform: 'uppercase',
  },
  stopNum: {
    alignItems: 'center',
    backgroundColor: colors.info,
    borderRadius: 999,
    height: 24,
    justifyContent: 'center',
    width: 24,
  },
  stopNumText: {
    color: '#0A101A',
    fontSize: 13,
    fontWeight: '800',
  },
  stopTextWrap: {
    flex: 1,
  },
  stopEta: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 1,
  },
  stopCapText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
    marginTop: spacing.sm,
  },
  stopBtnOff: {
    opacity: 0.4,
  },
  // Dropped-pin card's check-in action row (below Start route).
  checkInRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  checkInRowTextWrap: {
    flex: 1,
  },
  checkInRowTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  checkInRowSub: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 1,
  },
  viaAddButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  viaAddText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  viaSearchRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  // Build #22 (item 5a): same wrap treatment as the main search
  // box — a long stop address stays fully visible while typing.
  viaInput: {
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    color: colors.text,
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
    maxHeight: 60,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  // Build #21 (item 3): the add-a-stop row keeps a right inset the
  // width of the orange tools FAB (52 + margins) that floats at the
  // bottom-right over the card, so the row's + button always sits
  // fully inside the card, clear of the FAB and tappable. (Larry's
  // Nov 9 6:26 AM screenshot: the + was clipped at the card edge
  // AND covered by the FAB.)
  // Build #22 (item 4): STRENGTHENED 64 → 76. Geometry check: the
  // FAB column spans 68dp from the screen's right edge (52 wide +
  // 16 margin) and the card's content edge sits 32dp in, so the
  // old 64 inset already cleared the FAB by ~28dp on paper — but
  // Larry's Nov 9 screenshot still showed the overlap (build
  // unconfirmed), so the inset grows to 76 (≈40dp clear) rather
  // than trusting the paper math.
  viaSearchRowClear: {
    marginRight: 76,
  },
  // Build #22 (item 2): the slim pill that stands in for the hidden
  // route card — tap to reopen the card; its X clears the route.
  routePill: {
    alignItems: 'center',
    backgroundColor: 'rgba(11,14,20,0.88)',
    borderColor: colors.primary,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    left: spacing.md,
    paddingLeft: spacing.sm,
    paddingRight: spacing.xs,
    position: 'absolute',
    top: spacing.md + 68,
    zIndex: 21,
  },
  routePillMain: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    minHeight: 40,
    paddingRight: spacing.xs,
  },
  routePillText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  routePillClose: {
    alignItems: 'center',
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  // Build #22 (item 1): zero-size invisible marker rendered only in
  // the PiP overview state (bundle-level verification hook).
  pipDiag: {
    height: 0,
    opacity: 0,
    width: 0,
  },
  // Build #21 PiP: the compact turn banner that is the mini
  // window's only overlay — distance + next instruction, filling
  // the top of the small window.
  pipBanner: {
    alignItems: 'center',
    backgroundColor: 'rgba(11, 14, 20, 0.88)',
    flexDirection: 'row',
    gap: spacing.sm,
    left: 0,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 40,
  },
  pipBannerDist: {
    color: colors.primary,
    fontSize: 20,
    fontWeight: '800',
  },
  pipBannerText: {
    // Build #57 (item 10): match the main banner — bright
    // white on near-black.
    color: '#FFFFFF',
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
  },
  viaSearchButton: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    width: 48,
  },
  driveStats: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
  },
  driveStat: {
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: 2,
  },
  // Top row of the heading stat in the nav bar (build #19):
  // compass icon beside the big cardinal letter.
  headingStatTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 3,
  },
  driveStatValue: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  driveStatLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  micButton: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 56,
    width: 56,
  },
  micButtonOn: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
  },
  railNavCard: {
    backgroundColor: 'rgba(11,14,20,0.95)',
    borderColor: colors.primary,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    width: 300,
  },
  railNavInstruction: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
  },
  navBannerSub: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  // The persistent top turn banner. Build #19 sat it under the
  // search/address bar; Build #20 shrunk the type and tightened it.
  // Build #22 (item 3): it now owns the VERY TOP of the screen —
  // the tab header ("Hammerlaneco") hides while it is up and the
  // search bar steps aside, so the banner is flush to the top with
  // only its small top margin; the *Nav variants below shift down
  // only by the banner's own height (~76 less than build #21).
  turnBanner: {
    // Build #38: deep-navy glass instead of neutral black —
    // the banner wears the Hammer Lane brand like the rest
    // of the chrome.
    // Build #57 (item 10, Austin-approved Dec 11): CHARCOAL
    // BLACK, brighter white text — the orange border and the
    // orange distance number stay as the accent.
    backgroundColor: 'rgba(10,10,12,0.95)',
    borderColor: colors.primary,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'column',
    left: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    position: 'absolute',
    right: spacing.md,
    top: spacing.sm,
    zIndex: 24,
  },
  // Build #24: the original banner row (distance box + main
  // column) inside the now-column banner, so the lane strip can
  // ride underneath.
  turnBannerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  turnBannerDist: {
    alignItems: 'center',
    minWidth: 72,
  },
  turnBannerDistText: {
    color: colors.primary,
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 29,
  },
  turnBannerDistLabel: {
    // Build #57 (item 10): brighter than the theme muted —
    // the label must read at a glance on the charcoal banner.
    color: 'rgba(255,255,255,0.8)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginTop: 1,
  },
  // Build #55: the exit-side veer arrow under the banner's
  // distance label (see the banner render).
  turnBannerVeer: {
    marginTop: 3,
  },
  // Build #55: the reserved status-bar strip (see the root
  // render) — paints over the map's top edge so the system
  // status bar always reads clean. Height is set inline from
  // topInset.
  statusBarStrip: {
    backgroundColor: colors.surface,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 80,
  },
  // Build #55 (item 9): the post-pass weigh report prompt card
  // (rendered in the top-left stack).
  weighPromptCard: {
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: spacing.sm,
    maxWidth: 300,
    padding: spacing.sm + 2,
  },
  weighPromptTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  weighPromptSub: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 2,
  },
  weighPromptRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  weighPromptOpen: {
    alignItems: 'center',
    backgroundColor: '#2E7D32',
    borderRadius: 10,
    flex: 1,
    paddingVertical: 12,
  },
  weighPromptClosed: {
    alignItems: 'center',
    backgroundColor: '#C62828',
    borderRadius: 10,
    flex: 1,
    paddingVertical: 12,
  },
  weighPromptBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  weighPromptDismiss: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  turnBannerMain: {
    flex: 1,
  },
  // Build #24 (item 3): the current-road readout leading the
  // banner's main column — small, blue, single line.
  turnBannerRoad: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginBottom: 1,
  },
  // Build #23 (item 4): turn instruction a touch bigger than
  // build #22's 16 (Larry: "just a little bit tiny bigger on the
  // direction step by step").
  turnBannerText: {
    // Build #57 (item 10): pure bright white on charcoal
    // (was the theme's cream).
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 22,
  },
  // Build #58: the banner's sub-line — the "(signs for …)"
  // parenthetical split off the main instruction, small and
  // muted under the full-size maneuver text.
  turnBannerSub: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 15,
    marginTop: 1,
  },
  // Build #24 (item 10): the "Then:" chip — replaces the old
  // full-text Then line. Small, bottom-left of the banner's main
  // column: the word "Then:" plus one arrow for the maneuver
  // after next (left / right / straight). The full text is one
  // tap away — tapping the banner speaks it (item 9).
  thenChip: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    // Build #38: brand-orange tint (was azure rgba(46,155,255,…)).
    backgroundColor: 'rgba(232,118,45,0.22)',
    borderColor: 'rgba(232,118,45,0.55)',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  thenChipLabel: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  // Build #24 (item 1): the lane strip under the banner row —
  // one arrow per lane, route lanes lit brand orange (#E8762D
  // since build #38; azure before), the rest dimmed.
  laneStrip: {
    alignItems: 'center',
    borderTopColor: 'rgba(255,255,255,0.14)',
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    marginTop: 6,
    paddingTop: 5,
  },
  // Build #37 (item 1): the bottom DOCK — the positioned
  // wrapper that holds the outside-the-box Report column above
  // the strip box. pointerEvents box-none in the JSX lets map
  // touches pass everywhere except on the pill / picker.
  stripDock: {
    bottom: spacing.md,
    left: spacing.md,
    position: 'absolute',
    right: spacing.md,
  },
  // Build #42 (item 4): the standalone temperature gauge's
  // pill face. Build #49: the pill itself now renders in the
  // top-left stack under the SAT line (see topLeftStack) — the
  // dock row that used to carry it is gone.
  tempGauge: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  tempGaugeValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  tempGaugeLabel: {
    color: colors.muted,
    fontSize: 8,
    fontWeight: '700',
  },
  navStrip: {
    backgroundColor: colors.surface,
    borderColor: colors.primary,
    borderRadius: 12,
    borderWidth: 1,
    paddingBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
  },
  stripStats: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  navStripValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  // Build #27 (item 5): the arrival clock's big readout — visibly
  // larger than the slim strip values, like the old full-size
  // drive stats Larry remembers. Build #31: inside its flexed
  // trip-box cell it may now shrink to 60% (minimumFontScale in
  // the JSX) rather than overflow the screen edge.
  navStripArrivalValue: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '800',
  },
  navStripLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '700',
    marginTop: 1,
  },
  // Build #32 (item 5): the strip's center section — flexes
  // between the fixed left-hand stats and the trip box so the
  // LIMIT badge it centers sits in the MIDDLE of the whole
  // bottom bar, not the middle of the right-hand box.
  // Build #33: flex trimmed 1 → 0.55 — the badge is only ~40 px
  // wide; the center section was eating width the trip box
  // needed (see the tripBox note below).
  stripCenter: {
    alignItems: 'center',
    // Build #33: 0.55 → 0.45. Build #37 (item 1): the section
    // holds the LIMIT badge again (build #32's arrangement) —
    // the temperature moved to the strip's far right end.
    flex: 0.45,
    justifyContent: 'center',
  },
  // Build #33: the strip's left-hand stats (heading / speed /
  // weather) ride on driveStat's flex: 1 in the steps panel,
  // but in the strip that made each single-value stat as wide
  // as the whole trip box — Austin's Nov 20 screenshot showed
  // miles/time/arrival crushed to ~8 px type with dot leaders
  // ("140. / 1h / 6:19"). In the strip they take only the room
  // their value needs.
  stripStat: {
    flex: 0,
    minWidth: 46,
  },
  // Build #33: trip-box values get their own bigger readout
  // (16 px vs the strip's 13 px) — miles/time/arrival are the
  // numbers he glances at most. Austin, Nov 21 ~5:37 PM CT, on
  // the #32 strip: the right section still rendered tiny and
  // squished — "blow that up, make it bigger." Now 19 px, the
  // same weight as the arrival readout, with more flex room
  // (tripBox below) and a higher shrink floor in the JSX, so
  // the three numbers read at a glance like the other stats.
  tripBoxValue: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '800',
  },
  // Build #34's single cycling trip figure (24 px) is retired
  // in build #37 (item 4) — the three cells share tripBoxValue.
  // Build #30 (item 12): the combined trip-stats box — a single
  // bordered group at the strip's right end holding miles left,
  // time left, and arrival side by side.
  // Build #31: the box flexes into whatever width the fixed
  // left-hand stats leave, and its text cells share that width
  // equally — nothing in the box can push past the strip's right
  // edge anymore (the arrival time used to clip off-screen).
  // Build #32: the box now shares the strip with the centered
  // LIMIT section, so it gives up a little flex (0.9) to keep
  // the badge visually centered.
  // Build #33: flex 0.9 → 1.6 and tighter gaps — with the left
  // stats no longer flexing (stripStat) and the center section
  // trimmed, the box finally gets the width its three values
  // need to render at full size.
  tripBox: {
    alignItems: 'center',
    borderColor: colors.border,
    borderLeftWidth: 1,
    // Build #33: flex 1.6 → 2 (see tripBoxValue) — more of the
    // strip belongs to the numbers he reads most.
    flex: 2,
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'space-between',
    paddingLeft: spacing.sm,
  },
  tripBoxCell: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    minHeight: 30,
  },
  // Build #39: the trip cluster's push-button face — filled,
  // bordered, rounded — at the strip's far right end. The
  // three numbers ride inside it at full size; tapping the
  // button speaks the trip summary.
  // Build #40: the face now carries ONE readout tab (below);
  // the button treatment is unchanged.
  tripBoxButton: {
    backgroundColor: colors.surface2,
    borderColor: colors.primary,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  // Build #40: the one-tab readout — a single value, bigger
  // than any of the old three-across cells ever got (24 px),
  // centered in the tab with its label and the cycle dots.
  stripTab: {
    alignItems: 'center',
    flexDirection: 'column',
    justifyContent: 'center',
  },
  stripTabValue: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 27,
  },
  stripTabDots: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 2,
  },
  stripTabDot: {
    backgroundColor: colors.border,
    borderRadius: 2.5,
    height: 5,
    width: 5,
  },
  stripTabDotActive: {
    backgroundColor: colors.primary,
  },
  speedLimitBadgeSlim: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#141414',
    borderRadius: 5,
    borderWidth: 2,
    // Build #39: wider (36 → 46) and flexShrink 0 — the badge
    // can never be squeezed below the width "LIMIT" needs on
    // one line (the "LIMI / T" wrap in Austin's #38 shot).
    flexShrink: 0,
    minWidth: 46,
    paddingHorizontal: 3,
    paddingVertical: 1,
  },
  speedLimitLabelSlim: {
    color: '#141414',
    fontSize: 7.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  speedLimitValueSlim: {
    color: '#141414',
    fontSize: 13,
    fontWeight: '900',
    lineHeight: 15,
  },
  speedLimitBadge: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#141414',
    borderRadius: 6,
    borderWidth: 2,
    minWidth: 48,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  speedLimitLabel: {
    color: '#141414',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  speedLimitValue: {
    color: '#141414',
    fontSize: 19,
    fontWeight: '900',
    lineHeight: 22,
  },
  startNowButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 10,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginTop: spacing.sm,
    minHeight: 52,
  },
  followButton: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.primary,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    left: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    position: 'absolute',
    top: spacing.md + 76,
  },
  followButtonText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '800',
  },
});
