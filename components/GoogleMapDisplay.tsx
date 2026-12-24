import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { StyleSheet } from 'react-native';
import MapView, {
  Circle,
  Marker as GoogleMarker,
  Polyline,
  PROVIDER_GOOGLE,
  UrlTile,
} from 'react-native-maps';
import { ConstructionBarrel } from '@/components/ConstructionBarrel';

// Build #36 (Austin-approved Nov 22, 2026): the Google Maps
// DISPLAY — the alternative map picture next to the MapLibre
// display that app/(tabs)/map.tsx has always run. This
// component is a pure renderer: map.tsx keeps owning every
// piece of state, every route computation, and every badge /
// marker view (they arrive as data + render callbacks), so
// both displays show the same app, only the basemap differs.
//
// What carries over here: Google basemap with LIVE TRAFFIC
// (showsTraffic, driver-toggled), standard / hybrid map
// types (the app's satellite pick maps to Google hybrid), a
// Hammer Lane custom JSON style on the standard map type
// (Build #38 — navy/cream/orange by day, deep navy with
// burnt-orange highways by night; the MapLibre build's
// per-class neon road colors still do NOT exist on this
// display, and satellite/hybrid keeps Google's own picture
// because imagery can't be JSON-styled), the route line
// in solid + dotted-pellet modes (Pac-Man's arcade-cream
// pellets included), alternate routes, and every marker
// family: nav marker (truck / kart / Pac-Man — rendered by
// map.tsx and passed in as an element), search pin, via
// flags, stops / weigh stations / POIs, repeating route
// shields, destination + check-in flags, hazards, low
// bridges, and the weather radar as a tile overlay. (Build
// #43: the nav marker is the one exception to the "passed in
// as an element" pattern — it arrives as a pre-rendered icon
// image, because the live-view marker's native snapshot kept
// getting lost on this display.)
//
// What does NOT carry (kept honest, not faked): MapLibre's
// texture view for the PiP mini window is MapLibre-specific —
// the PiP chrome still works, but the in-PiP map picture is
// only guaranteed on the current display. Camera moves,
// region events, taps, and the hold-to-route gesture are
// translated by map.tsx's shims/adapters, not here.

export interface GoogleLatLng {
  latitude: number;
  longitude: number;
}

export interface GoogleViaPin {
  key: string;
  latitude: number;
  longitude: number;
  checkIn?: GoogleLatLng;
}

export interface GoogleShieldPin {
  id: string;
  latitude: number;
  longitude: number;
  label: string;
  kind: string;
}

// Google's documented dark basemap style, trimmed to the
// feature classes that matter at driving zoom. Used only for
// the standard map type at night; hybrid keeps Google's own
// satellite picture.
export const GOOGLE_DARK_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#242f3e' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#746855' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#242f3e' }] },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#d59563' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#d59563' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#263c3f' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#6b9a76' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#38414e' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#212a37' }],
  },
  {
    featureType: 'road',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#9ca5b3' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#746855' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#1f2835' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#f3d19c' }],
  },
  {
    // Build #63 (item 11): hide the basemap's OWN highway shield
    // icons — Austin's Dec 14 shot showed THREE I-44 shields
    // because Google's own shield sat between the app's two
    // matched SVG shields. The app's shields are the only ones
    // that should draw. (Standard map only — satellite/hybrid
    // imagery takes no JSON style; see the build report.)
    featureType: 'road.highway',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'transit',
    elementType: 'geometry',
    stylers: [{ color: '#2f3948' }],
  },
  {
    featureType: 'transit.station',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#d59563' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#17263c' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#515c6d' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#17263c' }],
  },
];

// Build #38 (Austin, Nov 23, 2026): Hammer Lane brand styles
// for the Google display. Austin road-tested #37 on the
// Google picture and said it "looks too much like Google."
// react-native-maps applies a JSON style array through the
// customMapStyle prop with NO console/cloud config and no
// special key — the same mechanism GOOGLE_DARK_STYLE above
// already used at night — so the standard map type now wears
// the brand day and night. Satellite/hybrid is imagery and
// cannot be styled; it keeps Google's picture, as before.
export const HAMMER_LANE_GOOGLE_STYLE_DAY = [
  { elementType: 'geometry', stylers: [{ color: '#EFE7D3' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#1D3350' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#F7F1E0' }] },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#173A5E' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#5A6B52' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#D8DFC0' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#FFFFFF' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#C9BFA4' }],
  },
  {
    featureType: 'road',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#33506E' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#F2A65E' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#D98A3D' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#7A4416' }],
  },
  {
    // Build #63 (item 11): no basemap highway shield icons (see
    // the first style array's note).
    featureType: 'road.highway',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'transit',
    elementType: 'geometry',
    stylers: [{ color: '#DAD0B8' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#173A5E' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#B9CCE2' }],
  },
];

export const HAMMER_LANE_GOOGLE_STYLE_NIGHT = [
  { elementType: 'geometry', stylers: [{ color: '#0D1B2E' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#CBBFA3' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0D1B2E' }] },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#E3D3AC' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#8FA5B8' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#122A24' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#274A73' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#12283F' }],
  },
  {
    featureType: 'road',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#9FB4CC' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#A35A1B' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#5E3410' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#F0C48F' }],
  },
  {
    // Build #63 (item 11): no basemap highway shield icons (see
    // the first style array's note).
    featureType: 'road.highway',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'transit',
    elementType: 'geometry',
    stylers: [{ color: '#1B3049' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#06101E' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#5E7CA3' }],
  },
];

// Build #53: withAlpha() used to live here — it built the
// translucent glow/thread route strokes that washed out at
// driving zoom. The route line is full-opacity now (see the
// route render below), so the helper went with them.

// Build #52: shift a coordinate by `meters` along `angleDeg`,
// in the same convention the kart slide has always used —
// the angle is measured from north, its cosine moves the
// latitude, its sine the longitude (so bearing + 90 is the
// lateral axis, bearing + 180 straight behind). One helper
// for the slide, its base-change re-application, and the
// skid-trail sampling, so all three compute the same points.
function offsetByBearing(
  base: GoogleLatLng,
  angleDeg: number,
  meters: number,
): GoogleLatLng {
  const rad = (angleDeg * Math.PI) / 180;
  const latRad = (base.latitude * Math.PI) / 180;
  return {
    latitude: base.latitude + (meters * Math.cos(rad)) / 111320,
    longitude:
      base.longitude + (meters * Math.sin(rad)) / (111320 * Math.cos(latRad)),
  };
}

// Build #53 (Austin, Dec 8, 2026): direction chevrons for the
// route line — "I need a solid line showing direction." Each
// chevron is a three-point arrowhead (wing, tip, wing) laid
// FLAT on the road as a pair of Polylines, never a marker:
// this display's child-view markers lose their native
// snapshots (Builds #41–#43, #50), but a polyline cannot fall
// off the map, and a ground-flat arrowhead points along the
// road at every map rotation for free. Spacing and size ride
// the live viewport span (see the component), so a sensible
// handful of arrows is on screen at street zoom and at
// state zoom alike. Build #57: capped at 5, windowed to the
// route ahead of the truck, and de-duplicated where the route
// folds back on itself (see buildRouteChevrons).
interface RouteChevron {
  key: string;
  coords: GoogleLatLng[]; // [wing, tip, wing]
}

function buildRouteChevrons(
  coords: GoogleLatLng[],
  spacingM: number,
  sizeM: number,
): RouteChevron[] {
  const out: RouteChevron[] = [];
  if (coords.length < 2 || spacingM <= 0 || sizeM <= 0) return out;
  const segM = (a: GoogleLatLng, b: GoogleLatLng) =>
    Math.hypot(
      (b.latitude - a.latitude) * 111320,
      (b.longitude - a.longitude) *
        111320 *
        Math.cos((a.latitude * Math.PI) / 180),
    );
  // Build #57 (item 6, Austin's Dec 11 field shot — 10+
  // chevrons on the solid line, several doubled up): the run
  // is capped at FIVE chevrons and confined to a window of
  // ~5 spacings from the route's start. During navigation the
  // coords handed here are the REMAINING route (they start at
  // the truck), so the cap is a cap on what's on screen: 3–4
  // in view at the #57 spacing, never more than 5. The
  // minimum-separation test drops a candidate that lands
  // within 0.55 spacings of the previous chevron — where the
  // route folds back on itself (interchange loops, parallel
  // carriageways) two along-route positions can sit on the
  // same screen spot, and those read as one doubled chevron.
  //
  // Build #58 (Austin, Dec 11 PM field — the #57 cap of 5
  // FAILED: ~10 chevrons visible at cruise, 3–4 stacked in a
  // bunch at the top of the route and 3 more stacked right
  // above the truck): three changes. (1) The cap is now a
  // HARD four, and the window is derived from the cap
  // (4 spacings) instead of a separate literal. (2) The
  // separation test now checks the candidate against EVERY
  // chevron already placed — not just the previous one — at
  // a full spacing of distance: a route that folds back near
  // chevron #1 after placing #2/#3 elsewhere used to pass the
  // old test and stack on #1. (3) Each chevron's key now
  // carries its tip position quantized to ~0.001° (~111 m):
  // as the nav watcher trims the remaining route, the whole
  // set slides along the road, and once it has slid past a
  // quantization bucket the keys change and React REPLACES
  // the native polylines outright. The #57 keys were purely
  // positional (chev-0…chev-4 under a trim-stable
  // routeLineKey), so every update rode the in-place native
  // geometry-update path this codebase already distrusts for
  // the route line itself — a dropped update left the old set
  // on the map next to the new one: 5 + 5 ≈ the 10 Austin
  // counted, near-duplicates stacked where the road had
  // barely moved between trims.
  // Build #59 (Austin, Dec 12, 2026): cap is now THREE, at
  // his word ("only three of those white arrows at all times").
  // The cap change alone would NOT have fixed the field
  // failure — see the render site: #58's sets were provably
  // capped at 4 in this function and in the render slice, yet
  // his I-40 shot showed 15+ arrowheads carpeting the route,
  // including road he had already driven. The leak was the
  // RENDER path, not this count: every position slide (~111 m
  // quantization bucket, ~6 s at highway speed, plus every
  // zoom-glide spacing change) minted fresh keys and React
  // unmounted/remounted the whole set, and on this
  // react-native-maps Android build a keyed Polyline removal
  // under that churn intermittently never reaches the native
  // map — the orphaned polylines stay on the road forever,
  // one stale set stacked on the next. #59 renders the
  // chevrons in three PERMANENT slots whose keys never change
  // (see the render below): the components never unmount
  // during navigation, only their coordinates update in
  // place — the same update pattern the route line itself
  // uses every GPS tick and the one that demonstrably works
  // on his phone. Duplication is impossible by construction:
  // the tree can never hold more than 3 chevrons.
  const MAX_CHEVRONS = 3;
  const windowM = spacingM * MAX_CHEVRONS;
  const minSepM = spacingM * 1.0;
  const placed: GoogleLatLng[] = [];
  let nextAt = spacingM * 0.75;
  let acc = 0;
  for (let i = 1; i < coords.length && out.length < MAX_CHEVRONS; i++) {
    const a = coords[i - 1];
    const b = coords[i];
    const seg = segM(a, b);
    if (seg <= 0) continue;
    while (
      acc + seg >= nextAt &&
      nextAt <= windowM &&
      out.length < MAX_CHEVRONS
    ) {
      const f = (nextAt - acc) / seg;
      const p: GoogleLatLng = {
        latitude: a.latitude + (b.latitude - a.latitude) * f,
        longitude: a.longitude + (b.longitude - a.longitude) * f,
      };
      if (placed.some((q) => segM(q, p) < minSepM)) {
        nextAt += spacingM;
        continue;
      }
      placed.push(p);
      const bearing =
        (Math.atan2(
          (b.longitude - a.longitude) *
            Math.cos((p.latitude * Math.PI) / 180),
          b.latitude - a.latitude,
        ) *
          180) /
        Math.PI;
      const tip = offsetByBearing(p, bearing, sizeM * 0.55);
      const wingL = offsetByBearing(tip, bearing + 180 - 42, sizeM * 0.72);
      const wingR = offsetByBearing(tip, bearing + 180 + 42, sizeM * 0.72);
      out.push({
        key: `chev-${out.length}-${Math.round(tip.latitude * 1000)}-${Math.round(tip.longitude * 1000)}`,
        coords: [wingL, tip, wingR],
      });
      nextAt += spacingM;
    }
    acc += seg;
  }
  return out;
}

export interface GoogleMapDisplayProps {
  mapRef: RefObject<any>;
  initialRegion: {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  };
  googleMapType: 'standard' | 'satellite' | 'hybrid' | 'terrain';
  night: boolean;
  showsTraffic: boolean;
  onRegionChange: (region: any, details?: any) => void;
  onRegionChangeComplete: (region: any, details?: any) => void;
  onPress: () => void;
  onLongPress: (latitude: number, longitude: number) => void;
  // Route line + pellets.
  routeLineCoords: GoogleLatLng[];
  routeColor: string;
  // Build #111 (item 9): PATTERN route segments — when a
  // pattern color is picked (rainbow row / two-color pairs),
  // map.tsx splits the route into ~0.4 mi segments with a
  // color each; the core polyline below is drawn per segment
  // instead of in the single routeColor. Absent = solid line,
  // exactly as before.
  routePatternSegments111?: { coords: GoogleLatLng[]; color: string }[];
  routeLineStyle: 'solid' | 'dots';
  // Build #108 (item 6): the DRIVEN TRAIL — the grey
  // road-like line of the path the driver actually
  // drove, sampled by map.tsx off the badge pushes and
  // drawn right behind the trailer, under the route
  // line. Optional; absent/empty = nothing drawn (the
  // MapLibre display draws its twin from the same data).
  drivenTrailCoords108?: GoogleLatLng[];
  pelletCoords: GoogleLatLng[];
  pelletColor: string;
  // Build #44: pellet radius in METERS, computed by map.tsx from
  // the live zoom so the dots render at the same on-screen size
  // as the MapLibre display's pixel-radius circles (4px @ z10 →
  // 6.5 @ z14 → 9 @ z17). A native Circle's radius is ground
  // meters, NOT pixels — the flat 24 this used to hardcode is
  // ~1 screen pixel at cruise zoom, which is why the 'dots'
  // route line was invisible on this display (Austin's
  // 2026-11-23 19:27 shot: Pac-Man picked, no line but Google's
  // traffic layer). Optional only so older callers can't crash;
  // map.tsx always passes it.
  pelletRadiusMeters?: number;
  // Build #55 (item 8): Google's traffic speed-reading
  // intervals for the selected route, already mapped onto the
  // drawn line by map.tsx — SLOW amber / TRAFFIC_JAM red
  // stretches painted over the route line so live traffic
  // shows on the road ahead (the basemap traffic layer only
  // colors surrounding roads, and the opaque route line hid
  // it on his own road). Empty = no intervals = plain line.
  trafficSegments?: { coords: GoogleLatLng[]; color: string }[];
  // Build #97: live traffic FLOW on the roads AROUND the
  // driver (HERE Traffic API via constants/hereTraffic.ts) —
  // colored lines painted on the surrounding roads, under
  // the alt routes and his own route line, per the approved
  // option-3 design. Empty/absent = no lines: while the
  // build carries no HERE traffic key, map.tsx never fetches
  // and this stays empty — nothing is ever faked.
  areaTrafficSegments?: { coords: GoogleLatLng[]; color: string }[];
  // Build #95 (item 8b): the construction checker — the same
  // alternating red/white segments map.tsx computes for the
  // MapLibre display (constructionCheckers95), drawn over the
  // route core inside work zones.
  constructionCheckers?: { coords: GoogleLatLng[]; color: string }[];
  // Build #55 (item 3): chevron spacing/size in ground meters,
  // computed by map.tsx from the LIVE follow zoom (the same
  // source as pelletRadiusMeters) so the chevrons hold one
  // fixed size with even, distance-based spacing everywhere.
  // The component's own viewSpanM estimate (region-change
  // memory) went stale during follow and produced the Perry
  // carpet / I-675 giant fanning arrows. Absent = the
  // component falls back to its viewSpanM estimate.
  chevronSpacingM?: number;
  chevronSizeM?: number;
  // Build #58: final-approach chevron suppression — map.tsx
  // sets this when the next real maneuver is close (the
  // tangled chevron cluster that buried the route near the
  // destination in Austin's Dec 11 Benton shot). The chevron
  // memo returns [] while it is set.
  chevronsSuppressed?: boolean;
  // Build #58: the Pac-Man theme's ghosts, positioned by
  // map.tsx along the remaining route ahead of the truck
  // (Clyde closest … Blinky furthest). Rendered as plain
  // image markers; empty/absent in every other theme.
  ghostMarkers?: { key: string; coordinate: GoogleLatLng; image: number }[];
  // Alternate routes (planning only). optionIndex is the
  // index into map.tsx's routeOptions — the array here is
  // already filtered to the non-selected options.
  altRoutes: { key: string; optionIndex: number; coords: GoogleLatLng[] }[];
  onSelectAlt: (optionIndex: number) => void;
  // Nav marker. Build #43: a pre-rendered PNG icon (owned by
  // map.tsx via constants/navOptions) — NOT a live child view.
  // The child-view Marker's native snapshot pipeline is what
  // kept losing Austin's marker on this display (#41 hybrid
  // follow shots, #42 standard night shot — and #42 turned the
  // native blue dot off, so the loss left no marker at all).
  // An `image` icon has no snapshot to lose.
  // Build #46: character picks (Pac-Man, karts) no longer
  // rotate at all — map.tsx passes rotation 0 and
  // navMarkerFlat=false, so the character marker billboards
  // and stays screen-upright at every heading and map bearing
  // (Austin's standing spec: characters straight up and down,
  // no tilt).
  // Build #50: trucks billboard too (navMarkerFlat=false for
  // every pick) and map.tsx passes the rotation in SCREEN
  // space — route bearing minus the map's own heading, the
  // MapLibre marker's truckScreenDeg formula. The flat
  // map-space rotation through #49 kept landing the truck
  // sideways on Austin's phone (see map.tsx's navMarkerRotation
  // comment); the screen-space difference is expressed in the
  // frame the driver is looking at, so the nose follows the
  // road in course-up and north-up alike.
  navCoordinate: GoogleLatLng | null;
  navMarkerKey: string;
  navMarkerImage: number;
  navMarkerRotation: number;
  navMarkerFlat: boolean;
  // Build #87 (audit): the realism LIGHT overlay for the nav
  // rig — an element built by map.tsx (NavTruckMarker with
  // overlayOnly) carrying only the light/shadow/glow layer
  // (turn signals, brake lights, hazards, side markers,
  // headlight glow, ground shadow). The rig itself stays the
  // baked bitmap markers above (#43's lesson stands: the
  // RIG as a live child view vanished on this display in
  // Build #91 (item 1): the #87 realism light overlay
  // props (navLightsElement / navLightsKey) are removed
  // with the drawn lights themselves — this display
  // renders the baked rig bitmaps alone now.
  // Build #77 (item 5): fifth-wheel articulation. When set
  // (an articulating truck pick, navigating), the single
  // nav marker is replaced by TWO markers on the fifth-
  // wheel coordinate: the trailer piece (anchor top-center
  // = the fifth wheel, its own trailing rotation, zIndex 9)
  // under the cab piece (anchor bottom-center = the fifth
  // wheel, the usual navMarkerRotation, zIndex 10). The cab
  // image map.tsx passes already carries the smoke swap.
  // Null for the RV / Pac-Man and whenever the pick doesn't
  // articulate — the single marker below then renders as
  // always.
  // Build #106 (item 7): the soft ground-shadow bitmaps for
  // the rig — full-rig / trailer / cab, pre-sized by map.tsx
  // to the bitmap family the rig is drawing. Rendered as
  // plain bitmap markers under the rig pieces with the same
  // anchors and rotations, so the shadow registers exactly
  // and bends with the rig. Null for non-truck picks. The
  // MapLibre display has carried its own shadow since #86;
  // this closes the Google side, held from #105.
  navShadow106?: {
    full: number;
    trailer: number;
    cab: number;
  } | null;
  // Build #110 (item 2, Austin, Dec 23, 2026): the night
  // headlight BEAM bitmap (assets/markers-nav/
  // beam110-google.png, passed by map.tsx only while the
  // beams are on — night + his Dash switch; null otherwise).
  // Rendered as a plain bitmap marker rooted at the rig's
  // own coordinate with anchor bottom-center, UNDER the rig
  // pieces: the sprite's root hides beneath the cab art and
  // its cones throw ahead of the nose. Bitmap-only, like
  // every nav marker here since #43.
  navBeam110?: number | null;
  navArticulated: {
    cabImage: number;
    trailerImage: number;
    trailerRotation: number;
    coordinate: GoogleLatLng;
    // Build #82 (item 6): DOUBLES only — the second trailer
    // on its own marker at the dolly coordinate (anchor
    // top-center = the dolly, its own trailing rotation,
    // zIndex 8, under both other pieces).
    trailer2Image?: number;
    trailer2Rotation?: number;
    trailer2Coordinate?: GoogleLatLng;
  } | null;
  // Build #96 (item 1): the green turn arrow as its OWN
  // marker — a standalone bitmap (turn-arrow96-l/r, nothing
  // but the arrow on a 72 dp transparent canvas) at a
  // coordinate map.tsx computes BESIDE the cab, fully
  // clear of the truck art. This replaces the #95 overlay
  // props (navMarkerArrowImage / navArticulatedArrow):
  // their in-canvas bake tucked the arrow against the cab
  // art and it rendered cut off on the road (Austin,
  // Dec 21, 2026, 5:22 AM ET). Through #104 map.tsx passed
  // the prop only on the blink's ON beat; Build #105 passes
  // it for the whole signal window and this display owns
  // the phase (arrowPhase105). Bitmap-only, like every nav
  // marker here since #43 — no child views, no snapshot
  // pipeline.
  navTurnArrow96?: {
    coordinate: GoogleLatLng;
    image: number;
    rotation: number;
    flat: boolean;
  } | null;
  // Build #105 (items 8/9 addition, Austin, Dec 22, 2026,
  // 8:46 PM CT): the TURN-BLINK icon variants — while the
  // turn signal is live, this display's own blink phase
  // (arrowPhase105, the same phase that gates the arrow
  // marker above) swaps each tail-carrying slot's icon:
  // phase ON, the signal side's tail is the HOT twin
  // (slot.on); phase OFF under braking, the opposite twin
  // (slot.off) keeps the non-signal side hot while the
  // signal side rests at running brightness; otherwise the
  // base icon map.tsx passed stands. Null slots keep their
  // base icons (cab piece, wrecker, Pac-Man).
  navBlink105?: {
    side: 'left' | 'right';
    brake: boolean;
    marker: { on: number; off: number } | null;
    trailer: { on: number; off: number } | null;
    trailer2: { on: number; off: number } | null;
  } | null;
  // Build #51 (Dec 9, 2026): the kart drift props that lived
  // here (#47 slide, #52 skid marks) are GONE with the karts
  // themselves — Austin retired the Mario picks for a
  // professional lineup (gold / silver semis; Pac-Man stays).
  // Build #43: fired when the native map is ready — map.tsx
  // remounts its route polylines + nav marker once in answer,
  // so children committed in the same pass as a (re)mounted
  // MapView can never be stranded on the native side.
  onMapReady?: () => void;
  // Build #42 (item 1): identity of the active route's geometry
  // (owned by map.tsx). The route polylines are keyed with it, so
  // a reroute — a genuinely new coordinate set — remounts them
  // fresh instead of relying on an in-place native geometry
  // update. Stable while the route is unchanged (trimming does
  // not touch it).
  routeLineKey: string;
  // Search pin (element rendered by map.tsx).
  searchCoordinate: GoogleLatLng | null;
  searchPinElement: ReactNode;
  // Build #39: remount key for the search marker — its child
  // now carries a destination label (facility name / street
  // number), and a tracksViewChanges={false} marker snapshots
  // its child once, so a new destination must remount it to
  // pick up the new label.
  searchPinKey?: string;
  // Via flags + optional check-in flags (shared elements).
  vias: GoogleViaPin[];
  viaFlagElement: ReactNode;
  checkInFlagElement: ReactNode;
  // Build #63 (item 10): the driver's saved pins (long-press
  // "Pin this spot") — small 📌 markers that persist on the map.
  pins?: { key: string; latitude: number; longitude: number }[];
  pinElement?: ReactNode;
  // Data-driven badge families (renderers owned by map.tsx).
  stops: any[];
  // Build #95 (item 10): road-furniture markers (stop signs
  // + traffic lights on the route ahead), rendered with the
  // caller's badge renderer like the other data families.
  roadFurniture?: any[];
  renderRoadFurniture?: (f: any) => ReactNode;
  renderStopBadge: (stop: any) => ReactNode;
  onStopPress: (stop: any) => void;
  weighStations: any[];
  renderWeighBadge: (ws: any) => ReactNode;
  onWeighPress: (ws: any) => void;
  osmPois: any[];
  renderOsmBadge: (poi: any) => ReactNode;
  onPoiPress: (poi: any) => void;
  // Build #93 (item 3a): the construction barrel row through
  // work zones — plain coordinates; the display draws the
  // shared ConstructionBarrel face itself.
  constructionBarrels?: {
    key: string;
    latitude: number;
    longitude: number;
  }[];
  shields: GoogleShieldPin[];
  renderShield: (shield: GoogleShieldPin) => ReactNode;
  // Build #40: facility name labels drawn by the app at the
  // buildings (overlay markers — Google's own hybrid labels
  // proved too thin at arrival zoom). Renderer owned by map.tsx.
  facilityLabels: any[];
  renderFacilityLabel: (label: any) => ReactNode;
  destCoordinate: GoogleLatLng | null;
  destFlagElement: ReactNode;
  // Build #39: same remount-key reasoning as searchPinKey —
  // the flag's label chip changes with the destination.
  destFlagKey?: string;
  checkInCoordinate: GoogleLatLng | null;
  // Build #40: the truck-entrance SUGGESTION marker (dashed
  // violet "Truck entrance?" pill — a question, never a claim).
  // Renderer owned by map.tsx; press re-opens its action card.
  entranceCoordinate: GoogleLatLng | null;
  entranceElement: ReactNode;
  onEntrancePress: () => void;
  hazards: any[];
  renderHazard: (hz: any) => ReactNode;
  lowBridges: any[];
  renderLowBridge: (b: any) => ReactNode;
  onLowBridgePress: (b: any) => void;
  // Weather radar tile template (RainViewer), or null.
  radarTileUrl: string | null;
}

// Build #50 follow-up: forced re-snapshots for the destination-family
// markers (search pin, destination flag, entrance suggestion,
// check-in flag). react-native-maps generates a marker's icon
// by drawing its child view into a bitmap (native
// createDrawable -> view.draw(canvas)); with
// tracksViewChanges={false} that capture happens in a short
// burst around mount/prop updates and then NEVER again (the
// native ViewChangesTracker drops the marker once its update
// counter drains). The destination label chip kept losing
// that race: the capture that stuck held the chip's navy
// background and orange border while its Text — and every
// sibling glyph (pin, flag, stem) — had not painted yet, so
// the destination rendered as an EMPTY navy box on every
// search (Austin, Nov 25 Sedalia through Nov 30, Builds
// #49/#50; #50's layout-gated freeze kept the same early
// capture, and the search pin never got even that). The cure
// here: these few markers track view changes permanently
// (any later prop/size update re-arms a capture burst), and
// each mount / content change schedules explicit native
// redraw() calls — a direct updateMarkerIcon re-capture —
// across the following seconds, so the final capture is
// always taken long after the child has fully laid out and
// painted. Cost is bounded: at most four small markers.
type MarkerRef = RefObject<InstanceType<typeof GoogleMarker> | null>;

function useMarkerRedraws(ref: MarkerRef, key: string | null | undefined) {
  useEffect(() => {
    if (key == null) return;
    const timers = [250, 750, 1500, 3000].map((ms) =>
      setTimeout(() => {
        ref.current?.redraw();
      }, ms),
    );
    return () => {
      for (const t of timers) clearTimeout(t);
    };
  }, [ref, key]);
}

export const GoogleMapDisplay = memo(function GoogleMapDisplay(
  props: GoogleMapDisplayProps,
) {
  const {
    mapRef,
    initialRegion,
    googleMapType,
    night,
    showsTraffic,
    onRegionChange,
    onRegionChangeComplete,
    onPress,
    onLongPress,
    routeLineCoords,
    routeColor,
    routePatternSegments111,
    routeLineStyle,
    drivenTrailCoords108,
    pelletCoords,
    pelletColor,
    pelletRadiusMeters,
    trafficSegments,
    areaTrafficSegments,
    constructionCheckers,
    chevronSpacingM: chevronSpacingPropM,
    chevronSizeM: chevronSizePropM,
    chevronsSuppressed,
    ghostMarkers,
    altRoutes,
    onSelectAlt,
    navCoordinate,
    navMarkerKey,
    navMarkerImage,
    navMarkerRotation,
    navMarkerFlat,
    navArticulated,
    navShadow106,
    navBeam110,
    navTurnArrow96,
    navBlink105,
    onMapReady,
    routeLineKey,
    searchCoordinate,
    searchPinElement,
    searchPinKey,
    vias,
    viaFlagElement,
    pins,
    pinElement,
    checkInFlagElement,
    stops,
    roadFurniture,
    renderRoadFurniture,
    renderStopBadge,
    onStopPress,
    weighStations,
    renderWeighBadge,
    onWeighPress,
    osmPois,
    renderOsmBadge,
    onPoiPress,
    constructionBarrels,
    shields,
    renderShield,
    facilityLabels,
    renderFacilityLabel,
    destCoordinate,
    destFlagElement,
    destFlagKey,
    checkInCoordinate,
    entranceCoordinate,
    entranceElement,
    onEntrancePress,
    hazards,
    renderHazard,
    lowBridges,
    renderLowBridge,
    onLowBridgePress,
    radarTileUrl,
  } = props;

  // Build #51 (Dec 9, 2026): the kart drift machinery that
  // lived here (the #47 geographic slide, the #52 offset
  // re-apply + skid-trail sampling) is removed with the
  // karts. The nav marker is a static icon on its true
  // coordinate — nothing on this display slides any more.
  const navMarkerRef = useRef<InstanceType<typeof GoogleMarker> | null>(null);
  // Build #90 (item 2): the articulated pair's TRAILER refs.
  // Through #89 the trailer and second-trailer markers were
  // the only nav markers on this display with NO redraw
  // coverage (see the useMarkerRedraws calls below) — the
  // Dec 19, 5:28 PM shot shows what that costs: the cab
  // piece rendered, the trailer piece never came up, and
  // the lights overlay kept drawing the missing trailer's
  // lights/shadow over bare map ("not even there").
  const navTrailerRef = useRef<InstanceType<typeof GoogleMarker> | null>(null);
  const navTrailer2Ref = useRef<InstanceType<typeof GoogleMarker> | null>(
    null,
  );

  // Build #53: viewport span (ground meters across the
  // screen), refreshed ONLY when a camera move settles
  // (onRegionChangeComplete below) — never per frame, so the
  // chevron layout below re-runs on gesture ends, not on
  // renders. Seeded from the initial region so the first
  // frame is already sensibly spaced.
  const [viewSpanM, setViewSpanM] = useState(() =>
    Math.max(200, (initialRegion.latitudeDelta || 0.05) * 111320),
  );
  // Build #80 (item 2): whether the camera is zoomed out far
  // enough for the RainViewer radar tiles to be REAL data.
  // ROOT CAUSE of the "Zoom Level Not Supported" words Austin
  // kept seeing tiled across BOTH maps on #78/#79: they were
  // never Google tiles and never a camera-ceiling problem —
  // RainViewer's public radar tiles stop at zoom 7, and past
  // it the service answers every tile request with a badge
  // image that literally reads "Zoom Level / Not Supported"
  // (verified Dec 17, 2026 by fetching the app's exact tile
  // URL at z8–z17: the same 1,370-byte badge PNG for every
  // scheme; z7 returns real radar). The old UrlTile
  // maximumZ={12} did not stop the badges at driving zooms.
  // The radar layer below now mounts only at zoom ≲7.5 (this
  // gate, refreshed on region-change-complete from the
  // settled latitudeDelta) and maximumZ is 7 as a second
  // guard. The camera ceiling stays 18 — no zoom change was
  // needed once the real cause was found.
  const [radarZoomOk, setRadarZoomOk] = useState(false);
  // Build #105 (lag round 2 — audit finding 7): the turn
  // arrow's blink phase lives in THIS display now. Through
  // #104 map.tsx flipped a screen-level state every 450 ms
  // and passed the arrow prop only on the ON beat — every
  // flip re-rendered the whole map screen. The prop now
  // rides for the whole signal window, and this local phase
  // (450 ms, starting ON) gates the marker's render: the
  // same present-on-the-beat read, at subtree cost only.
  const [arrowPhase105, setArrowPhase105] = useState(true);
  const arrowLive105 = navTurnArrow96 != null;
  useEffect(() => {
    if (!arrowLive105) return;
    const t = setInterval(() => setArrowPhase105((v) => !v), 450);
    return () => clearInterval(t);
  }, [arrowLive105]);
  // Build #105 (items 8/9 addition): the effective marker
  // icons after the turn-blink swap (see the navBlink105
  // prop). The swap rides arrowPhase105 — the same phase
  // that gates the arrow marker — so the rig's tail blink
  // and the green arrow beat together on this display.
  const blinkSwap105 = (
    base: number,
    v: { on: number; off: number } | null | undefined,
  ): number =>
    navBlink105 && v
      ? arrowPhase105
        ? navBlink105.brake
          ? base
          : v.on
        : navBlink105.brake
          ? v.off
          : base
      : base;
  const navMarkerImageEff105 = blinkSwap105(
    navMarkerImage,
    navBlink105?.marker,
  );
  const trailerImageEff105 = navArticulated
    ? blinkSwap105(navArticulated.trailerImage, navBlink105?.trailer)
    : null;
  const trailer2ImageEff105 = navArticulated?.trailer2Image
    ? blinkSwap105(navArticulated.trailer2Image, navBlink105?.trailer2)
    : null;
  // Roughly four to five chevrons across the screen at any
  // zoom: spacing rides the span (clamped so street zoom
  // still spaces them out and a whole-country view doesn't
  // ask for thousands), and the arrowhead scales with the
  // spacing so it stays the same on-screen size.
  // Build #55: map.tsx now passes spacing/size computed from
  // the LIVE follow zoom (see the props) — the viewSpanM
  // estimate below only settles on region-change-complete,
  // which does not fire while the follow camera glides, so
  // during nav it froze at whatever span the last gesture
  // left: stale-small drew the Perry GA carpet, stale-huge
  // drew the giant fanning arrows at I-75 exit 227 / I-675.
  // The prop wins whenever map.tsx can price a zoom; the
  // viewSpanM math stays as the parked-browsing fallback.
  // Build #57 (item 6): the parked-browsing fallback uses the
  // same widened factors as map.tsx's live chevronGeom
  // (0.34 spacing / 0.13 size — was 0.22 / 0.16).
  const chevronSpacingM =
    chevronSpacingPropM ??
    Math.min(120000, Math.max(300, viewSpanM * 0.34));
  const chevronSizeM =
    chevronSizePropM ??
    Math.min(12000, Math.max(40, chevronSpacingM * 0.13));
  const routeChevrons = useMemo(
    () =>
      chevronsSuppressed
        ? []
        : buildRouteChevrons(routeLineCoords, chevronSpacingM, chevronSizeM),
    [routeLineCoords, chevronSpacingM, chevronSizeM, chevronsSuppressed],
  );

  // Build #50 follow-up: destination-family marker refs + forced
  // re-snapshots (see useMarkerRedraws above). This REPLACES
  // Build #50's layout-gated snapshot freeze, which kept the
  // same too-early capture it was meant to outwait — and the
  // search pin, the marker Austin actually sees on every
  // "Address found", never had any protection at all.
  const searchMarkerRef = useRef<InstanceType<typeof GoogleMarker> | null>(null);
  const destMarkerRef = useRef<InstanceType<typeof GoogleMarker> | null>(null);
  const entranceMarkerRef = useRef<InstanceType<typeof GoogleMarker> | null>(null);
  const checkInMarkerRef = useRef<InstanceType<typeof GoogleMarker> | null>(null);
  const entranceKey = entranceCoordinate
    ? `${entranceCoordinate.latitude},${entranceCoordinate.longitude}`
    : null;
  const checkInKey = checkInCoordinate
    ? `${checkInCoordinate.latitude},${checkInCoordinate.longitude}`
    : null;
  useMarkerRedraws(searchMarkerRef, searchPinKey ?? null);
  useMarkerRedraws(destMarkerRef, destFlagKey ?? null);
  useMarkerRedraws(entranceMarkerRef, entranceKey);
  useMarkerRedraws(checkInMarkerRef, checkInKey);
  // Build #61: the two route-shield markers join the redraw
  // family. In #59/#60 they were the last text-bearing markers
  // still riding a single static snapshot
  // (tracksViewChanges={false}, no redraws) — and the two
  // slots' captures froze different paint moments, so the two
  // current-interstate shields rendered differently on
  // Austin's phone (one a rectangular badge, the other a
  // smaller shield-shaped sign). The shields are capped at
  // two slots (#59), so two fixed refs cover every case; the
  // redraw key rides each slot's identity + label, so a new
  // interstate re-arms the capture burst. The face itself is
  // now a single SVG element (components/InterstateShield).
  const shieldMarkerRef0 = useRef<InstanceType<typeof GoogleMarker> | null>(
    null,
  );
  const shieldMarkerRef1 = useRef<InstanceType<typeof GoogleMarker> | null>(
    null,
  );
  const shieldKey0 = shields[0]
    ? `${shields[0].id}-${shields[0].label}-${shields[0].kind}`
    : null;
  const shieldKey1 = shields[1]
    ? `${shields[1].id}-${shields[1].label}-${shields[1].kind}`
    : null;
  useMarkerRedraws(shieldMarkerRef0, shieldKey0);
  useMarkerRedraws(shieldMarkerRef1, shieldKey1);
  // Build #54: the NAV marker joins the redraw family. It was
  // the one marker on this display with no forced redraws,
  // while its icon swaps plain <-> smoke every ~800 ms during
  // navigation (and swaps identity on every make change) —
  // on a display whose icon pipeline has dropped markers
  // before (Build #43), an unrefreshed swap is how the truck
  // ends up stale or effectively missing in the full-map nav
  // view (Austin, Dec 10, 12:22 PM: a small dark shape at his
  // position instead of the gold truck). The redraw key rides
  // the icon's own identity, so every swap re-applies it.
  useMarkerRedraws(navMarkerRef, `${navMarkerKey}:${navMarkerImageEff105}`);
  // Build #90 (item 2): the trailer markers join the redraw
  // family. Their icons are the largest bitmaps on the
  // display (the #88 1.5x-baked trailer canvases) and through
  // #89 nothing ever re-applied them after mount — an icon
  // that missed its first native render stayed missing for
  // the whole session (Dec 19, 5:28 PM: cab rendered,
  // trailer absent, its overlay lights floating over the
  // map). The redraw keys ride each piece's own image
  // identity, so a mount AND any later image change re-arm
  // the capture burst, exactly like the cab's.
  useMarkerRedraws(
    navTrailerRef,
    navArticulated
      ? `${navMarkerKey}-trailer:${trailerImageEff105}`
      : null,
  );
  useMarkerRedraws(
    navTrailer2Ref,
    navArticulated?.trailer2Image
      ? `${navMarkerKey}-trailer2:${trailer2ImageEff105}`
      : null,
  );


  // Build #99 (item 1, Austin, Dec 21, 2026 — the lag fix):
  // the heavy mapped sections below are memoized on their
  // DATA props. Through #98 every re-render of this display
  // (GPS position pushes up to 10/sec, the 450 ms signal
  // blink, the chomp/smoke timers) rebuilt every element —
  // up to ~900 HERE traffic polylines, the route traffic
  // segments, and every badge marker — and react-native-maps
  // re-diffed the whole tree each time; taps (Resume above
  // all) queued behind that work. Now a position-only render
  // reuses the cached elements and only the nav marker and
  // route line re-diff. Press/render callbacks arrive from
  // map.tsx as fresh closures each render, so they ride a
  // latest-ref: the memos key on data alone and the handlers
  // always call the newest closure.
  const cbRef99 = useRef({
    onStopPress,
    onWeighPress,
    onPoiPress,
    onSelectAlt,
  });
  useEffect(() => {
    cbRef99.current = {
      onStopPress,
      onWeighPress,
      onPoiPress,
      onSelectAlt,
                };
  });
  const ghostMarkerEls99 = useMemo(
    () =>
      (ghostMarkers ?? []).map((g) => (
              <GoogleMarker
                key={g.key}
                coordinate={g.coordinate}
                anchor={{ x: 0.5, y: 0.5 }}
                image={g.image}
                tracksViewChanges={false}
                zIndex={9}
              />
            )),
    [ghostMarkers],
  );
  const stopMarkerEls99 = useMemo(
    () =>
      stops.map((stop: any) => (
              <GoogleMarker
                key={`bundled-stop-${stop.id}`}
                coordinate={{ latitude: stop.latitude, longitude: stop.longitude }}
                anchor={{ x: 0.5, y: 0.5 }}
                tracksViewChanges={false}
                onPress={() => cbRef99.current.onStopPress(stop)}>
                {renderStopBadge(stop)}
              </GoogleMarker>
            )),
    [stops, renderStopBadge],
  );
  const weighMarkerEls99 = useMemo(
    () =>
      weighStations.map((ws: any) => (
              <GoogleMarker
                key={`bundled-weigh-${ws.id}`}
                coordinate={{ latitude: ws.latitude, longitude: ws.longitude }}
                anchor={{ x: 0.5, y: 0.5 }}
                tracksViewChanges={false}
                onPress={() => cbRef99.current.onWeighPress(ws)}>
                {renderWeighBadge(ws)}
              </GoogleMarker>
            )),
    [weighStations, renderWeighBadge],
  );
  const osmMarkerEls99 = useMemo(
    () =>
      osmPois.map((poi: any) => (
              <GoogleMarker
                key={`osm-${poi.category}-${poi.id}`}
                coordinate={{ latitude: poi.latitude, longitude: poi.longitude }}
                anchor={{ x: 0.5, y: 0.5 }}
                // Build #93 (item 5): camera markers TRACK view
                // changes — the one family allowed to — so the
                // camera face's red light can blink on this display
                // too (a false snapshot would freeze it mid-phase).
                // Cameras are a driver-enabled layer, off by
                // default, and declutter caps how many can show.
                tracksViewChanges={poi.category === 'cameras'}
                onPress={() => cbRef99.current.onPoiPress(poi)}>
                {renderOsmBadge(poi)}
              </GoogleMarker>
            )),
    [osmPois, renderOsmBadge],
  );
  const furnitureEls99 = useMemo(
    () =>
      (roadFurniture ?? []).map((f: any) => (
              <GoogleMarker
                // Build #101 (item 7): the prominence flag is
                // part of the key — these markers snapshot
                // (tracksViewChanges=false), so a point
                // entering the ~0.3 mi window must REMOUNT to
                // pick up its ~2x badge; the key flip does it.
                key={`furniture95-${f.id}-${f.prominent101 ? 'big' : 'std'}`}
                coordinate={{ latitude: f.latitude, longitude: f.longitude }}
                anchor={{ x: 0.5, y: 0.5 }}
                tracksViewChanges={false}>
                {renderRoadFurniture ? renderRoadFurniture(f) : null}
              </GoogleMarker>
            )),
    [roadFurniture, renderRoadFurniture],
  );
  const barrelEls99 = useMemo(
    () =>
      (constructionBarrels ?? []).map((b) => (
              <GoogleMarker
                key={`barrel-${b.key}`}
                coordinate={{ latitude: b.latitude, longitude: b.longitude }}
                anchor={{ x: 0.5, y: 0.5 }}
                tracksViewChanges={false}
                zIndex={4}>
                <ConstructionBarrel width={19} height={24} />
              </GoogleMarker>
            )),
    [constructionBarrels],
  );
  const areaTrafficEls99 = useMemo(
    () =>
      (areaTrafficSegments ?? []).map((seg, i) =>
              seg.coords.length > 1 ? (
                <Polyline
                  key={`area-traffic97-${i}`}
                  coordinates={seg.coords}
                  strokeColor={seg.color}
                  strokeWidth={5}
                  lineCap="round"
                  lineJoin="round"
                  zIndex={1}
                />
              ) : null,
            ),
    [areaTrafficSegments],
  );
  const altRouteEls99 = useMemo(
    () =>
      altRoutes.map((alt) => (
              <Polyline
                key={alt.key}
                coordinates={alt.coords}
                strokeColor="#A9C6EA"
                strokeWidth={5}
                tappable
                zIndex={2}
                onPress={() => cbRef99.current.onSelectAlt(alt.optionIndex)}
              />
            )),
    [altRoutes],
  );
  const routeTrafficEls99 = useMemo(
    () =>
      (trafficSegments ?? []).map((seg, i) =>
                  seg.coords.length > 1 ? (
                    <Polyline
                      key={`${routeLineKey}-traffic-${i}`}
                      coordinates={seg.coords}
                      strokeColor={seg.color}
                      strokeWidth={6}
                      lineCap="round"
                      lineJoin="round"
                      zIndex={5}
                    />
                  ) : null,
                ),
    [routeLineKey, trafficSegments],
  );
  const checkerEls99 = useMemo(
    () =>
      (constructionCheckers ?? []).map((seg, i) =>
                  seg.coords.length > 1 ? (
                    <Polyline
                      key={`${routeLineKey}-checker95-${i}`}
                      coordinates={seg.coords}
                      strokeColor={seg.color}
                      strokeWidth={9}
                      lineCap="butt"
                      lineJoin="round"
                      zIndex={5}
                    />
                  ) : null,
                ),
    [routeLineKey, constructionCheckers],
  );
  const pelletEls99 = useMemo(
    () =>
      routeLineStyle === 'dots'
                  ? pelletCoords.map((p, i) => (
                      <Circle
                        key={`pellet-${i}`}
                        center={p}
                        radius={pelletRadiusMeters ?? 200}
                        fillColor={pelletColor}
                        strokeColor="rgba(0,0,0,0.35)"
                        strokeWidth={1}
                        zIndex={5}
                      />
                    ))
                  : null,
    [routeLineStyle, pelletCoords, pelletColor, pelletRadiusMeters],
  );
  const shieldEls99 = useMemo(
    () =>
      shields.map((s, i) => (
              <GoogleMarker
                key={`${s.id}-${s.label}`}
                ref={i === 0 ? shieldMarkerRef0 : shieldMarkerRef1}
                coordinate={{ latitude: s.latitude, longitude: s.longitude }}
                anchor={{ x: 0.5, y: 0.5 }}
                tracksViewChanges={true}
                zIndex={5}>
                {renderShield(s)}
              </GoogleMarker>
            )),
    [shields, renderShield],
  );
  const facilityEls99 = useMemo(
    () =>
      facilityLabels.map((l) => (
              <GoogleMarker
                key={`${l.id}-${l.name}-${l.isDest ? 'd' : 'n'}`}
                coordinate={{ latitude: l.latitude, longitude: l.longitude }}
                anchor={{ x: 0.5, y: 0.5 }}
                tracksViewChanges={false}
                zIndex={3}>
                {renderFacilityLabel(l)}
              </GoogleMarker>
            )),
    [facilityLabels, renderFacilityLabel],
  );

  return (
    <MapView
      ref={mapRef}
      provider={PROVIDER_GOOGLE}
      style={StyleSheet.absoluteFill}
      initialRegion={initialRegion}
      mapType={googleMapType}
      customMapStyle={
        // Build #38: the Hammer Lane brand style rides the
        // standard map type day AND night (cream/navy by day,
        // deep navy + burnt-orange highways by night).
        // GOOGLE_DARK_STYLE is superseded here but kept above
        // for reference. Hybrid/satellite stays unstyled —
        // imagery takes no JSON style.
        googleMapType === 'standard'
          ? night
            ? HAMMER_LANE_GOOGLE_STYLE_NIGHT
            : HAMMER_LANE_GOOGLE_STYLE_DAY
          : undefined
      }
      onMapReady={onMapReady}
      // Build #79 (item 1, Austin, Dec 17, 2026): the native
      // zoom ceiling, kept at 18 — full US tile coverage at
      // that level. Build #80 (item 2) correction: the "Zoom
      // Level Not Supported" words Austin saw were NOT this
      // SDK's tiles — they were RainViewer radar-overlay
      // badge tiles (public radar data stops at zoom 7; see
      // radarZoomOk above), fixed at the radar layers. This
      // ceiling stays as the general guard his "No words on
      // map" ruling asked for; the app-side clampZoom
      // ceiling matches, so neither a pinch nor a camera
      // command can pass it.
      maxZoomLevel={18}
      showsTraffic={showsTraffic}
      // Build #42 (item 2): Google's native blue dot is OFF. The
      // app's own marker (Austin's picked truck / Mario / Pac-Man)
      // is the position indicator on this display, same as on
      // MapLibre — the native dot sat at the same spot, peeked out
      // from behind the custom marker when it rendered, and was
      // the ONLY thing he could see when the custom marker's
      // native snapshot didn't land (his Nov 23, 2026 report:
      // "it's just showing me the plain blue dot").
      showsUserLocation={false}
      showsMyLocationButton={false}
      showsCompass={false}
      toolbarEnabled={false}
      moveOnMarkerPress={false}
      pitchEnabled={false}
      rotateEnabled
      onRegionChange={onRegionChange}
      onRegionChangeComplete={(region: any, details?: any) => {
        // Build #53: keep the chevron span current (see
        // viewSpanM above). The 15% hysteresis keeps a tiny
        // camera settle from re-laying the arrows.
        const span = region?.latitudeDelta
          ? region.latitudeDelta * 111320
          : 0;
        if (span > 0) {
          setViewSpanM((prev) =>
            Math.abs(span - prev) / prev > 0.15 ? span : prev,
          );
        }
        // Build #80 (item 2): refresh the radar zoom gate
        // (see radarZoomOk above). latitudeDelta → zoom is
        // the standard log2(360/delta) estimate — plenty
        // precise for a gate at 7.5 against RainViewer's
        // hard tile stop at 7.
        if (region?.latitudeDelta) {
          const estZoom = Math.log2(360 / region.latitudeDelta);
          setRadarZoomOk((prev) => {
            const ok = estZoom <= 7.5;
            return ok === prev ? prev : ok;
          });
        }
        onRegionChangeComplete(region, details);
      }}
      onPress={onPress}
      onLongPress={(e) => {
        const c = e?.nativeEvent?.coordinate;
        if (c) onLongPress(c.latitude, c.longitude);
      }}>
      {radarTileUrl && radarZoomOk ? (
        <UrlTile
          urlTemplate={radarTileUrl}
          maximumZ={7}
          zIndex={1}
          tileSize={256}
          opacity={0.6}
          shouldReplaceMapContent={false}
        />
      ) : null}

      {searchCoordinate ? (
        <GoogleMarker
          ref={searchMarkerRef}
          key={searchPinKey}
          coordinate={searchCoordinate}
          anchor={{ x: 0.5, y: 1 }}
          tracksViewChanges={true}>
          {searchPinElement}
        </GoogleMarker>
      ) : null}

      {navCoordinate && !navArticulated && navBeam110 ? (
        // Build #110 (item 2): the single rig's headlight
        // beam — bottom-center anchored on the rig's own
        // coordinate (the stage center / fifth wheel), so
        // the sprite's root hides under the rig bitmap
        // (zIndex 9 under its 10) and the cones throw ahead
        // of the nose, rotating with the rig.
        <GoogleMarker
          key={`${navMarkerKey}-beam110`}
          coordinate={navCoordinate}
          anchor={{ x: 0.5, y: 1 }}
          image={navBeam110}
          rotation={navMarkerRotation}
          flat={navMarkerFlat}
          tracksViewChanges={false}
          zIndex={9}
        />
      ) : null}

      {navCoordinate && !navArticulated && navShadow106 ? (
        // Build #106 (item 7): the single-rig ground shadow —
        // same coordinate, anchor and rotation as the rig
        // marker below, zIndex under it.
        <GoogleMarker
          key={`${navMarkerKey}-shadow106`}
          coordinate={navCoordinate}
          anchor={{ x: 0.5, y: 0.5 }}
          image={navShadow106.full}
          rotation={navMarkerRotation}
          flat={navMarkerFlat}
          tracksViewChanges={false}
          zIndex={5}
        />
      ) : null}

      {navCoordinate && !navArticulated ? (
        // Build #43: image icon, NO child view — the marker is
        // a plain bitmap on the native side, so the snapshot
        // pipeline that lost the live-view marker in #41/#42
        // is out of the path entirely. `flat` + `rotation`
        // (map space) reproduces the MapLibre marker's heading
        // spin; the composed PNG bakes in the art's size and
        // Pac-Man's left offset, and anchor 0.5/0.5 is the same
        // stage-center anchor the view marker used.
        // Build #45: the rotation value itself is now the
        // ROUTE's bearing at the truck (map.tsx computes it),
        // not the raw GPS course, so the icon stays glued to
        // the road's direction even when the course feed sits
        // off the road (Austin's #44 shot: feed 215°, road
        // ~191°).
        // Build #46: character picks render as billboards with
        // rotation 0, screen-upright at any bearing (a flat
        // character at rotation 0 would still lean on screen
        // whenever the map itself rotates course-up — the
        // crooked read Austin flagged on #44/#45). Camera
        // pitch is forced 0 by the camera shims, so a billboard
        // differs from a flat marker only in this rotation
        // behavior.
        // Build #50: trucks are billboards now too, and the
        // rotation map.tsx passes is already the SCREEN-space
        // angle (route bearing − map heading) — the same
        // formula as the MapLibre marker's spin. The flat
        // map-space form through #49 kept landing the truck
        // sideways on Austin's phone (#47's course-as-screen-
        // angle skew; #49's 90°-across-the-road shot, Nov 25,
        // I-70 W at HDG 269°).
        <GoogleMarker
          key={navMarkerKey}
          ref={navMarkerRef}
          coordinate={navCoordinate}
          anchor={{ x: 0.5, y: 0.5 }}
          image={navMarkerImageEff105}
          rotation={navMarkerRotation}
          flat={navMarkerFlat}
          tracksViewChanges={false}
          zIndex={10}
        />
      ) : null}

      {navCoordinate && navArticulated ? (
        // Build #77 (item 5): the articulated pair — see the
        // navArticulated prop. Both markers sit on the
        // fifth-wheel coordinate map.tsx computed; their
        // anchors put the fifth wheel of each piece exactly
        // there, so the two rotations bend the rig at that
        // point and nowhere else. The trailer rides under
        // the cab (zIndex 9 under 10).
        // Build #90 (item 2): both trailer markers now carry
        // refs in the redraw family (see navTrailerRef /
        // navTrailer2Ref above) — through #89 they were the
        // only nav markers whose icon was never re-applied
        // after mount, and a missed first render left the
        // rig's rear half missing for the whole session
        // (Dec 19, 5:28 PM: cab alone, trailer "not even
        // there", its overlay lights floating over bare map).
        <>
          {navBeam110 ? (
            // Build #110 (item 2): the articulated rig's
            // headlight beam — bottom-center anchored on the
            // fifth-wheel coordinate with the CAB's rotation,
            // so the beam steers with the cab; its root hides
            // under the cab bitmap (zIndex 9, below the cab's
            // 10) and the cones throw ahead of the nose.
            <GoogleMarker
              key={`${navMarkerKey}-beam110`}
              coordinate={navArticulated.coordinate}
              anchor={{ x: 0.5, y: 1 }}
              image={navBeam110}
              rotation={navMarkerRotation}
              flat={navMarkerFlat}
              tracksViewChanges={false}
              zIndex={9}
            />
          ) : null}
          {navShadow106 ? (
            // Build #106 (item 7): the articulated rig's
            // shadows — one per piece, each with its piece's
            // own coordinate, anchor and rotation, all under
            // the pieces (zIndex 5–7, below trailer2's 8).
            <>
              {navArticulated.trailer2Coordinate ? (
                <GoogleMarker
                  key={`${navMarkerKey}-trailer2-shadow106`}
                  coordinate={navArticulated.trailer2Coordinate}
                  anchor={{ x: 0.5, y: 0 }}
                  image={navShadow106.trailer}
                  rotation={navArticulated.trailer2Rotation ?? 0}
                  flat={false}
                  tracksViewChanges={false}
                  zIndex={5}
                />
              ) : null}
              <GoogleMarker
                key={`${navMarkerKey}-trailer-shadow106`}
                coordinate={navArticulated.coordinate}
                anchor={{ x: 0.5, y: 0 }}
                image={navShadow106.trailer}
                rotation={navArticulated.trailerRotation}
                flat={false}
                tracksViewChanges={false}
                zIndex={6}
              />
              <GoogleMarker
                key={`${navMarkerKey}-cab-shadow106`}
                coordinate={navArticulated.coordinate}
                anchor={{ x: 0.5, y: 1 }}
                image={navShadow106.cab}
                rotation={navMarkerRotation}
                flat={navMarkerFlat}
                tracksViewChanges={false}
                zIndex={7}
              />
            </>
          ) : null}
          {navArticulated.trailer2Image &&
          navArticulated.trailer2Coordinate ? (
            <GoogleMarker
              key={`${navMarkerKey}-trailer2`}
              ref={navTrailer2Ref}
              coordinate={navArticulated.trailer2Coordinate}
              anchor={{ x: 0.5, y: 0 }}
              image={trailer2ImageEff105 ?? navArticulated.trailer2Image}
              rotation={navArticulated.trailer2Rotation ?? 0}
              flat={false}
              tracksViewChanges={false}
              zIndex={8}
            />
          ) : null}
          <GoogleMarker
            key={`${navMarkerKey}-trailer`}
            ref={navTrailerRef}
            coordinate={navArticulated.coordinate}
            anchor={{ x: 0.5, y: 0 }}
            image={trailerImageEff105 ?? navArticulated.trailerImage}
            rotation={navArticulated.trailerRotation}
            flat={false}
            tracksViewChanges={false}
            zIndex={9}
          />
          <GoogleMarker
            key={`${navMarkerKey}-cab`}
            ref={navMarkerRef}
            coordinate={navArticulated.coordinate}
            anchor={{ x: 0.5, y: 1 }}
            image={navArticulated.cabImage}
            rotation={navMarkerRotation}
            flat={navMarkerFlat}
            tracksViewChanges={false}
            zIndex={10}
          />
        </>
      ) : null}

      {navCoordinate && navTurnArrow96 && arrowPhase105 ? (
        // Build #96 (item 1): the standalone turn-arrow
        // marker — its own coordinate beside the cab (see
        // the prop), center-anchored, the truck's screen
        // rotation, zIndex above the whole rig. One marker
        // serves every rig shape; the trailers carry none.
        // Build #105: gated on this display's own blink
        // phase (arrowPhase105 above).
        <GoogleMarker
          key={`${navMarkerKey}-arrow96:${navTurnArrow96.image}`}
          coordinate={navTurnArrow96.coordinate}
          anchor={{ x: 0.5, y: 0.5 }}
          image={navTurnArrow96.image}
          rotation={navTurnArrow96.rotation}
          flat={navTurnArrow96.flat}
          tracksViewChanges={false}
          zIndex={13}
        />
      ) : null}

      {/* Build #58: the Pac-Man theme's ghosts — plain bitmap
          markers like the nav marker (no child views, so the
          snapshot pipeline stays out of the path), billboarded
          upright, riding the route ahead of the truck. */}
      {ghostMarkerEls99}


      {vias.map((v) => (
        <GoogleMarker
          key={v.key}
          coordinate={{ latitude: v.latitude, longitude: v.longitude }}
          anchor={{ x: 0.5, y: 1 }}
          tracksViewChanges={false}>
          {viaFlagElement}
        </GoogleMarker>
      ))}
      {(pins ?? []).map((p) => (
        <GoogleMarker
          key={p.key}
          coordinate={{ latitude: p.latitude, longitude: p.longitude }}
          anchor={{ x: 0.5, y: 1 }}
          tracksViewChanges={false}>
          {pinElement}
        </GoogleMarker>
      ))}
      {vias
        .filter((v) => v.checkIn)
        .map((v) => (
          <GoogleMarker
            key={`${v.key}-checkin`}
            coordinate={v.checkIn as GoogleLatLng}
            anchor={{ x: 0.5, y: 1 }}
            tracksViewChanges={false}>
            {checkInFlagElement}
          </GoogleMarker>
        ))}

      {stopMarkerEls99}
      {weighMarkerEls99}
      {osmMarkerEls99}

      {/* Build #95 (item 10): road-furniture markers on the
          route ahead — no press (road furniture, not places),
          static snapshots. */}
      {furnitureEls99}

      {/* Build #93 (item 3a): the barrel row through work
          zones — road dressing, no press, static snapshots. */}
      {barrelEls99}

      {/* Build #97: live traffic flow on the roads AROUND
          the driver — colored lines on the surrounding
          roads, under the alt routes (zIndex 2) and his own
          route line (casing zIndex 3), so his route stays
          the loudest line on the map, exactly as the
          approved option-3 mockup shows. Segments arrive
          pre-colored from map.tsx; absent/empty = dark. */}
      {areaTrafficEls99}

      {altRouteEls99}

      {/* Build #53 (Austin, Dec 8, 2026): the route line used
          to VANISH on this display when he zoomed in — his
          shots today showed a faint pink line over the whole
          eastern US and NO line at all at a few-states zoom.
          Root cause: in 'dots' mode the only full-length
          element was the thread at alpha '38' (~22% opacity,
          4 px) — at far zoom it still reads against the
          simplified basemap, but at driving zoom the detailed
          tiles (white roads, labels, green parks) swallow a
          22% thread whole, and the pellets only paint the
          next ~12 route-miles, so on a 1,053-mile route the
          line was effectively gone everywhere except right at
          the truck. Solid mode had the same weakness in
          milder form: a bare 7 px core with NO casing, whose
          contrast depended entirely on the picked color
          against the brand style's orange highways.
          The fix: a SOLID line at EVERY zoom in BOTH modes —
          a dark casing (11 px, near-black navy, full opacity)
          under a full-opacity core in the picked color — so
          the route can never wash out. Dots mode keeps its
          pellets (and Pac-Man's dot-synced bite) riding on
          top of the solid line; the invisible thread is gone.
          Direction chevrons (buildRouteChevrons above) ride
          the line in both modes. */}
      {/* Build #108 (item 6): the driven trail, under
          the route line — a grey casing + lighter core
          over the path he actually drove, ending right
          behind the trailer. */}
      {drivenTrailCoords108 && drivenTrailCoords108.length > 1 ? (
        <>
          <Polyline
            key="driven-trail108-casing"
            coordinates={drivenTrailCoords108}
            strokeColor="rgba(91,96,104,0.5)"
            strokeWidth={9}
            lineCap="round"
            lineJoin="round"
            zIndex={1}
          />
          <Polyline
            key="driven-trail108-core"
            coordinates={drivenTrailCoords108}
            strokeColor="rgba(154,161,169,0.55)"
            strokeWidth={6}
            lineCap="round"
            lineJoin="round"
            zIndex={2}
          />
        </>
      ) : null}
      {routeLineCoords.length > 1 ? (
        <>
          <Polyline
            key={`${routeLineKey}-casing`}
            coordinates={routeLineCoords}
            strokeColor="#10151C"
            strokeWidth={11}
            lineCap="round"
            lineJoin="round"
            zIndex={3}
          />
          {routePatternSegments111 && routePatternSegments111.length > 1 ? (
            // Build #111 (item 9): the pattern core — one
            // polyline per segment in the segment's own
            // color, same width/zIndex as the solid core,
            // joints shared so the line never gaps.
            routePatternSegments111.map((seg, i) => (
              <Polyline
                key={`${routeLineKey}-pat111-${i}`}
                coordinates={seg.coords}
                strokeColor={seg.color}
                strokeWidth={6}
                lineCap="round"
                lineJoin="round"
                zIndex={4}
              />
            ))
          ) : (
            <Polyline
              key={`${routeLineKey}-core`}
              coordinates={routeLineCoords}
              strokeColor={routeColor}
              strokeWidth={6}
              lineCap="round"
              lineJoin="round"
              zIndex={4}
            />
          )}
          {/* Build #55 (item 8): Google's traffic intervals for
              THIS route over the core line (under the pellets
              and chevrons) — SLOW amber / TRAFFIC_JAM red, so
              live traffic finally shows on the road ahead.
              The basemap's own traffic layer (showsTraffic)
              stays on for surrounding roads. */}
          {routeTrafficEls99}
          {/* Build #95 (item 8b): the construction checker
              over the route core inside work zones — butt
              caps so the red/white squares meet cleanly. */}
          {checkerEls99}
          {pelletEls99}
        </>
      ) : null}
      {/* Build #59: the chevrons render in THREE PERMANENT
          slots (edge + face polyline each) whose keys never
          change for the life of this MapView. #57/#58 keyed
          each chevron by its (quantized) position, so the set
          unmounted/remounted on every slide and zoom glide —
          and keyed Polyline removals intermittently never
          reach the native map under that churn, leaving
          orphaned sets carpeting the route (15+ arrowheads
          in Austin's Dec 12 I-40 shot, ~7 stacked in one spot
          on I-55). With permanent slots the components never
          unmount while the route is up; only coordinates
          update in place, exactly like the route line — so
          no more than 3 chevrons can exist on screen, by
          construction. A slot with no chevron this pass
          (short remaining route, final-approach suppression)
          collapses to a zero-length triple at the route's
          first point: rendered, but invisible. */}
      {routeLineCoords.length > 1
        ? [0, 1, 2].flatMap((slot) => {
            const chev = routeChevrons[slot];
            const anchor = routeLineCoords[0];
            const coords: GoogleLatLng[] = chev
              ? chev.coords
              : [anchor, anchor, anchor];
            return [
              <Polyline
                key={`hlc-chev-${slot}-edge`}
                coordinates={coords}
                strokeColor="#10151C"
                strokeWidth={8}
                lineCap="round"
                lineJoin="round"
                zIndex={6}
              />,
              <Polyline
                key={`hlc-chev-${slot}-face`}
                coordinates={coords}
                strokeColor="#FFFFFF"
                strokeWidth={4.5}
                lineCap="round"
                lineJoin="round"
                zIndex={6}
              />,
            ];
          })
        : null}

      {shieldEls99}

      {/* Build #40: facility name labels — under the badges and
          flags (zIndex 3), above the route line. The key carries
          the name + dest flag so a tracksViewChanges={false}
          marker re-snapshots when its label changes. */}
      {facilityEls99}

      {destCoordinate ? (
        <GoogleMarker
          ref={destMarkerRef}
          key={destFlagKey}
          coordinate={destCoordinate}
          anchor={{ x: 0.5, y: 1 }}
          tracksViewChanges={true}
          zIndex={6}>
          {destFlagElement}
        </GoogleMarker>
      ) : null}
      {checkInCoordinate ? (
        <GoogleMarker
          ref={checkInMarkerRef}
          coordinate={checkInCoordinate}
          anchor={{ x: 0.5, y: 1 }}
          tracksViewChanges={true}
          zIndex={6}>
          {checkInFlagElement}
        </GoogleMarker>
      ) : null}
      {entranceCoordinate ? (
        <GoogleMarker
          ref={entranceMarkerRef}
          coordinate={entranceCoordinate}
          anchor={{ x: 0.5, y: 1 }}
          tracksViewChanges={true}
          zIndex={7}
          onPress={onEntrancePress}>
          {entranceElement}
        </GoogleMarker>
      ) : null}

      {hazards.map((hz: any) => (
        <GoogleMarker
          key={hz.id}
          coordinate={{ latitude: hz.latitude, longitude: hz.longitude }}
          anchor={{ x: 0.5, y: 0.5 }}
          tracksViewChanges={false}
          zIndex={7}>
          {renderHazard(hz)}
        </GoogleMarker>
      ))}
      {lowBridges.map((b: any, i: number) => (
        <GoogleMarker
          key={`lowbridge-g-${b.id ?? i}`}
          coordinate={{ latitude: b.latitude, longitude: b.longitude }}
          anchor={{ x: 0.5, y: 0.5 }}
          tracksViewChanges={false}
          zIndex={7}
          onPress={() => onLowBridgePress(b)}>
          {renderLowBridge(b)}
        </GoogleMarker>
      ))}
    </MapView>
  );
});
