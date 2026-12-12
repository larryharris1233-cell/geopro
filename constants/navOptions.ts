import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ImageSourcePropType } from 'react-native';

export type NightMode = 'auto' | 'day' | 'night';

export interface NavOptions {
  voice: boolean;
  voiceId: string | null;
  // Day/night map mode (build #30, item 10): 'auto' follows the
  // sun at the truck's position (dark CARTO base after sunset,
  // standard OSM base in daylight); 'night' forces the dark base
  // and 'day' forces the light one. The Map's moon button cycles
  // auto <-> night; all three states live in the More tab.
  nightMode: NightMode;
  // Spoken-prompt volume, 0.1–1.0 (build #27, item 10b): the
  // in-app slider on the More tab. 1.0 = full utterance volume;
  // prompts also take transient ducking audio focus while they
  // speak (see modules/hammerlane-voice), so this scales the
  // voice itself, not the phone's media volume.
  voiceVolume: number;
  reroute: boolean;
  zoom: boolean;
  routeColor: string;
  // Weather: current-conditions chip in the drive strip + spoken
  // NWS severe-weather alerts while navigating.
  weather: boolean;
  // Weather radar overlay on the map (RainViewer frames).
  radar: boolean;
  // Road hazard reports (police / object in road / accident…):
  // report buttons, map pins, and spoken "reported ahead" calls.
  // This is also the app's live-traffic layer until a paid traffic
  // feed exists — there is no free live-flow traffic source.
  hazards: boolean;
  // Overspeed prompt: spoken alert when driving 5+ mph over the
  // posted limit (limit itself shows in the drive strip).
  speedAlert: boolean;
  // Legacy field: the pre-make-picker generic icon name (Semi / Box
  // truck / Express). Kept so old stored settings still parse; the UI
  // no longer reads it — truckMake below is the live selection.
  truckIcon: string;
  truckMake: TruckMake;
}

export const NAV_OPTIONS_KEY = 'geopro.navOptions.v1';

export const DEFAULT_NAV_OPTIONS: NavOptions = {
  voice: true,
  voiceId: null,
  nightMode: 'auto',
  voiceVolume: 1.0,
  reroute: true,
  zoom: true,
  weather: true,
  radar: false,
  hazards: true,
  speedAlert: true,
  // Build #29 (Austin, Nov 16, 2026): the route line is GREEN —
  // his word on the I-70 road test ("make that green follow that
  // route green"). Blue was the shipped default through build #28.
  // Build #42 (Austin, Nov 23, 2026): the green is now the NEON
  // green below — the whole palette went neon at his ask.
  routeColor: '#39FF14',
  truckIcon: 'truck-cargo-container',
  truckMake: 'red',
};

// Build #42 (Austin, Nov 23, 2026, ~5:32 PM CT): the route
// colors GO NEON — his words: "let's use brighter neon like
// brighter neon blue brighter neon green brighter neon pink
// brighter neon purple and brighter neon orange make them
// very bright." The five picks are now pure neon hexes, and
// the drawn line uses them at FULL opacity with no lightening
// pass (see neonColor in map.tsx — the old white-mix would
// wash these toward pastel). The pre-#42 picks map onto their
// nearest neon equivalent in loadNavOptions (LEGACY_ROUTE_COLOR_MAP),
// so a stored pick survives the swap: blue→neon blue,
// green→neon green, red→neon pink, purple→neon purple,
// Hammer Orange→neon orange.
export const ROUTE_COLORS: { hex: string; label: string }[] = [
  { hex: '#04D9FF', label: 'Neon Blue' },
  { hex: '#39FF14', label: 'Neon Green' },
  { hex: '#FF2E88', label: 'Neon Pink' },
  { hex: '#BF00FF', label: 'Neon Purple' },
  { hex: '#FF6700', label: 'Neon Orange' },
  // Build #58: arcade yellow — the Pac-Man theme's default route
  // color. It joins ROUTE_COLORS (and therefore NEON_ROUTE_HEXES)
  // so a stored pick survives loadNavOptions' neon migration
  // untouched, and it is pickable as a plain route color too.
  { hex: '#FFEA00', label: 'Arcade Yellow' },
];

// The neon hexes as a set — neonColor (map.tsx) returns these
// unchanged instead of lightening them.
export const NEON_ROUTE_HEXES: string[] = ROUTE_COLORS.map((c) => c.hex);

// Pre-#42 stored pick → its neon equivalent (Build #42 migration).
export const LEGACY_ROUTE_COLOR_MAP: Record<string, string> = {
  '#2E9BFF': '#04D9FF',
  '#4ADE80': '#39FF14',
  '#F87171': '#FF2E88',
  '#C084FC': '#BF00FF',
  '#F97316': '#FF6700',
};

export function neonRouteHexFor(hex: string): string {
  return LEGACY_ROUTE_COLOR_MAP[hex.toUpperCase()] ?? hex;
}

// "My truck" picker (More tab): Larry's three trucks — the same
// rear-view tractor in white, blue, red and black, cut out with no
// background (transparent PNGs in assets/trucks/). The picked truck
// IS the navigation marker on the map: just the truck, no circle
// badge around it. The pick is a look, not a vehicle class — truck
// size/weight for routing lives in the Truck Profile and is
// semi-sized regardless of pick. (The TruckMake name is historical:
// the picker used to choose between stock make photos.)
export type TruckMake =
  | 'white'
  | 'blue'
  | 'red'
  | 'black'
  | 'gold'
  | 'silver'
  | 'pacman';

export const TRUCK_MAKES: {
  key: TruckMake;
  label: string;
  image: ImageSourcePropType;
}[] = [
  {
    key: 'white',
    label: 'White',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/nav-white.png'),
  },
  {
    key: 'blue',
    label: 'Blue',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/nav-blue.png'),
  },
  {
    key: 'red',
    label: 'Red',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/nav-red.png'),
  },
  {
    key: 'black',
    label: 'Black',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/nav-black.png'),
  },
  // Build #51 (Dec 9, 2026): the professional picks — Austin
  // retired the seven Mario karts ("let's make this more
  // professional") and approved two concept semis in their
  // place: the futuristic GOLD semi (front view, his 👍 pick)
  // and the classic-front SILVER semi (long nose, chrome
  // grille, stacks, blue LED). Both are original generated
  // art, cut out of their black grounds in
  // hidden_files/gen_assets_build51.py (masters in
  // assets/trucks/, Google density sets in assets/markers-nav/).
  // They are 'truck'-kind picks: heading spin + stack smoke,
  // same as the color trucks. Pac-Man below STAYS — Austin
  // kept him explicitly when the karts went.
  {
    key: 'gold',
    label: 'Gold Semi',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/nav-gold.png'),
  },
  // Pac-Man (Austin, Nov 19, 2026; kept Dec 8, 2026): swaps
  // open/closed mouth frames (the chomp, Build #31). NOTE:
  // he is a Bandai Namco character — fine in Austin's own
  // test builds, but he must NOT ship in the store release
  // (IP takedown risk); swap in an original character there.
  {
    key: 'pacman',
    label: 'Pac-Man',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/markers/pacman.png'),
  },
];

export const DEFAULT_TRUCK_MAKE: TruckMake = 'red';

export function isTruckMake(value: unknown): value is TruckMake {
  return (
    value === 'white' ||
    value === 'blue' ||
    value === 'red' ||
    value === 'black' ||
    value === 'gold' ||
    value === 'silver' ||
    value === 'pacman'
  );
}

export function truckMakeImage(make: TruckMake): ImageSourcePropType {
  return TRUCK_MAKES.find((t) => t.key === make)?.image ?? TRUCK_MAKES[2].image;
}

// Build #31 (marker animations): which animation family a pick
// belongs to. Trucks puff a little stack smoke and Pac-Man
// chomps. (Build #51: the 'kart' kind — steering wiggle, drift
// slide, skid marks — is retired with the karts themselves.)
export type MarkerKind = 'truck' | 'pacman';

export function markerKindFor(make: TruckMake): MarkerKind {
  if (make === 'pacman') return 'pacman';
  return 'truck';
}

// Build #31: Pac-Man's closed-mouth frame (the full circle, cut
// from his back view onto the same 58x94 bottom-anchored canvas
// as the open frame) — the chomp swaps between this and the
// regular pacman pick image every ~280 ms while navigating.
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const PACMAN_CLOSED_IMAGE: ImageSourcePropType = require('../assets/markers/pacman-closed.png');

// Build #31: the soft smoke-puff sprite the truck markers puff
// from their stacks while navigating (drawn in code — a radial
// gray blob cluster, blurred; no photo asset).
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const SMOKE_PUFF_IMAGE: ImageSourcePropType = require('../assets/markers/smoke-puff.png');

// Build #43: pre-rendered nav-marker icons for the GOOGLE
// display. On that display the nav marker used to be the same
// live custom view the MapLibre display carries (NavTruckMarker
// as a Marker child) — and its native snapshot pipeline is the
// fragile link: it rendered in the #40 parked whole-route shot
// but vanished in the #41 follow shots and again in #42, where
// showsUserLocation=false left Austin with NO position marker
// at all (Nov 23, 2026 Lebanon run). These PNGs are the same
// art composed at 3x onto canvases that reproduce the live
// view's geometry exactly — trucks/Pac-Man at their 58x94 dp
// frame, karts at their 88x143 dp frame, Pac-Man's disc shifted
// -7 dp left of the anchor (his styles.pacmanOffset, baked in)
// — so the Google Marker can carry the pick as a plain `image`
// icon with NO child view: there is no snapshot to lose. The
// kart wiggle stays MapLibre-only; Pac-Man's chomp swaps
// between the two frame icons below. (Build #50: the truck
// smoke comes to Google as an icon swap too — see the SMOKE
// sets below — and every pick, trucks included, now renders
// as a billboard whose rotation map.tsx computes in screen
// space.)
// Build #44: each icon ships as a DENSITY SET — name.png (1x),
// name@2x.png, name@3x.png, all generated from the 3x masters by
// hidden_files/gen_markers_nav_scales.py. This is load-bearing,
// not decoration: #43 shipped the 3x pixels as single scale-1
// files, Metro bundled them into Android's drawable-mdpi bucket,
// and react-native-maps' drawable decode path
// (BitmapFactory.decodeResource) upscaled them by the device
// density ratio — the giant half-screen Pac-Man of Austin's
// 2026-11-23 19:27 screenshot. With the set, Metro emits
// mdpi/xhdpi/xxhdpi buckets under one resource name and the
// marker renders at its true logical size on any phone: trucks
// and Pac-Man's stage 58x94 dp (Pac-Man's canvas 72x94 dp with
// the -7 dp offset inside it), karts 88x143 dp — the same size
// as the MapLibre live-view marker. Never ship a markers-nav
// icon as a lone high-res file again.
// Build #46: the sets are regenerated at ~2/3 size by
// hidden_files/gen_markers_nav46.py (Austin's #45 road test:
// the character icons read too big) — trucks 38x62 dp,
// Pac-Man's canvas 48x62 dp (the proportional resize scales
// his baked-in offset to ~-4.7 dp), karts 58x94 dp. The
// MapLibre live-view styles scale by the same factor, so the
// two displays still match. Characters also stop rotating on
// the Google display (see map.tsx's navMarkerRotation /
// navMarkerFlat) — Austin's standing spec is characters
// upright, trucks pointing down the road.
// Build #47: the KART sets are regenerated again by
// hidden_files/gen_markers_nav47.py — 72x116 dp (partway back
// up from #46's 58x94; #44 was 88x143). #47 also rotated the
// kart art 90° CW on a misreading of the sprites (see the
// marker-options comment above); Build #48 regenerates the
// kart sets at the same 72x116 dp from the art AS DRAWN
// (upright drivers, rear view) via
// hidden_files/gen_markers_nav48.py. Truck and Pac-Man sets
// are untouched #46 files.
/* eslint-disable @typescript-eslint/no-require-imports */
export const GOOGLE_NAV_MARKER_IMAGES: Record<TruckMake, number> = {
  white: require('../assets/markers-nav/white.png'),
  blue: require('../assets/markers-nav/blue.png'),
  red: require('../assets/markers-nav/red.png'),
  black: require('../assets/markers-nav/black.png'),
  // Build #51: gold / silver sets, composed at the same 50x82
  // dp as the #50 trucks by gen_assets_build51.py. The seven
  // kart sets that lived here are retired with the karts.
  gold: require('../assets/markers-nav/gold.png'),
  silver: require('../assets/markers-nav/silver.png'),
  pacman: require('../assets/markers-nav/pacman.png'),
};
export const GOOGLE_NAV_MARKER_PACMAN_CLOSED: number = require('../assets/markers-nav/pacman-closed.png');

// Build #58: the Pac-Man theme's four ghosts. They ride the
// route line AHEAD of the Pac-Man marker while the Pac-Man
// theme is active (test builds only, like every character
// asset). Order is Austin's, closest first: Clyde (orange),
// Inky (blue), Pinky (pink), Blinky (red, furthest out). Art
// is generated by hidden_files/gen_ghosts58.py — drawn in
// code like the smoke puff, no external image assets.
/* eslint-disable @typescript-eslint/no-require-imports */
export type GhostName = 'clyde' | 'inky' | 'pinky' | 'blinky';
export const GHOST_ORDER: GhostName[] = ['clyde', 'inky', 'pinky', 'blinky'];
export const GHOST_IMAGES: Record<GhostName, ImageSourcePropType> = {
  clyde: require('../assets/markers/ghost-clyde.png'),
  inky: require('../assets/markers/ghost-inky.png'),
  pinky: require('../assets/markers/ghost-pinky.png'),
  blinky: require('../assets/markers/ghost-blinky.png'),
};
export const GOOGLE_GHOST_IMAGES: Record<GhostName, number> = {
  clyde: require('../assets/markers-nav/ghost-clyde.png'),
  inky: require('../assets/markers-nav/ghost-inky.png'),
  pinky: require('../assets/markers-nav/ghost-pinky.png'),
  blinky: require('../assets/markers-nav/ghost-blinky.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */
// Build #50: the truck sets are regenerated at 50x82 dp by
// hidden_files/gen_markers_nav50.py (Austin's #49 road test:
// the truck read too small at #46's 38x62), and each truck set
// gains a SMOKE twin — the same composition with two soft puffs
// baked over the stack tips. The Google marker is a static
// icon, so the MapLibre SmokePuffs animation cannot run here;
// map.tsx swaps plain <-> smoke on a timer while a truck pick
// is navigating (the Pac-Man chomp icon-swap pattern), so the
// stacks visibly puff on this display too. Kart and Pac-Man
// sets are untouched #47/#46 files.
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES: Record<string, number> = {
  white: require('../assets/markers-nav/white-smoke.png'),
  blue: require('../assets/markers-nav/blue-smoke.png'),
  red: require('../assets/markers-nav/red-smoke.png'),
  black: require('../assets/markers-nav/black-smoke.png'),
  // Build #51: the gold / silver smoke twins (same generator).
  // Load-bearing: googleNavMarkerSmokeImage falls back to
  // RED's smoke for a missing make, which would have drawn a
  // red truck over a gold/silver pick mid-swap.
  gold: require('../assets/markers-nav/gold-smoke.png'),
  silver: require('../assets/markers-nav/silver-smoke.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

export function googleNavMarkerImage(make: TruckMake): number {
  return GOOGLE_NAV_MARKER_IMAGES[make] ?? GOOGLE_NAV_MARKER_IMAGES.red;
}

// Build #54 (Dec 10, 2026): the marker art does NOT all face
// the same way. The white / blue / red / black sets (and
// Pac-Man's frame) are REAR views — the back of the cab is
// the top of the image, so at rotation 0 in a course-up view
// the truck reads as driving UP the road, away from the
// viewer. Every rotation formula in the app was calibrated
// to that convention from Build #19 through #53. The gold
// and silver sets added in Build #51 are FRONT views —
// windshield and grille toward the viewer — so the SAME
// rotation renders them nose-down: Austin's Dec 10, 12:14 PM
// screenshot shows the gold truck facing him, ~180° off the
// direction of travel, while the route runs up-screen. The
// fix is a per-make forward offset added into BOTH displays'
// rotation math: front-view art gets +180°, rear-view art 0°.
// (Silver is front-view in BOTH asset families — the classic
// chrome grille — so it takes the offset too.)
// Build #57 (item 12): the GOLD set is redrawn as a true
// TOP-DOWN semi (cab at the top of the image, trailer below —
// see hidden_files/gen_gold_topdown57.py). Top-down art faces
// image-up like the rear-view sets, so gold's offset retires
// to 0 and the marker now points along the direction of
// travel at any heading instead of riding upside down
// (Austin's Dec 11 I-24 shot). Silver keeps its 180° — its
// art is still the front view.
export function truckArtForwardOffsetDeg(make: TruckMake): number {
  return make === 'silver' ? 180 : 0;
}

export function googleNavMarkerSmokeImage(make: TruckMake): number {
  return (
    GOOGLE_NAV_MARKER_SMOKE_IMAGES[make] ??
    GOOGLE_NAV_MARKER_SMOKE_IMAGES.red
  );
}

export async function loadNavOptions(): Promise<NavOptions> {
  try {
    const raw = await AsyncStorage.getItem(NAV_OPTIONS_KEY);
    if (raw) {
      const stored = JSON.parse(raw) as Partial<NavOptions>;
      const merged: NavOptions = { ...DEFAULT_NAV_OPTIONS, ...stored };
      if (stored.routeColor === '#2E9BFF') {
        // Build #29 migration: '#2E9BFF' (blue) was the SHIPPED
        // DEFAULT through build #28, so a stored blue almost always
        // means "never picked a color" — and Austin directed green
        // on Nov 16, 2026. Migrate the old default to green; the
        // other explicit picks (red / purple) are left untouched,
        // and blue stays in the More picker for anyone who wants it.
        merged.routeColor = '#4ADE80';
      }
      // Build #42: a pre-neon stored pick becomes its neon
      // equivalent (Austin's lavender #C084FC → neon purple
      // #BF00FF, the old green → neon green, etc.). Runs after
      // the #29 migration so a migrated green lands on neon
      // green too.
      merged.routeColor = neonRouteHexFor(merged.routeColor);
      if (
        stored.nightMode !== 'auto' &&
        stored.nightMode !== 'day' &&
        stored.nightMode !== 'night'
      ) {
        merged.nightMode = 'auto';
      }
      // Build #51 (Dec 9, 2026): a phone still holding one of
      // the retired Mario kart picks lands on the GOLD semi —
      // the professional successor Austin approved — instead
      // of falling through to the red default below.
      const RETIRED_KART_MAKES: string[] = [
        // Build #56: Silver Semi is retired from the picker at
        // Austin's direction; a saved Silver pick lands on Gold,
        // like the retired karts below.
        'silver',
        'mario',
        'luigi',
        'peach',
        'donkeykong',
        'koopa',
        'toad',
        'bowser',
      ];
      if (
        typeof stored.truckMake === 'string' &&
        RETIRED_KART_MAKES.includes(stored.truckMake)
      ) {
        merged.truckMake = 'gold';
      } else if (!isTruckMake(stored.truckMake)) {
        // Migration: installs saved before the color picker stored a
        // stock make name (freightliner / kenworth / volvo) or only a
        // generic icon. None of those parse as a color pick, so every
        // prior selection lands on the red default.
        merged.truckMake = DEFAULT_TRUCK_MAKE;
      }
      return merged;
    }
  } catch {}
  return DEFAULT_NAV_OPTIONS;
}

export async function saveNavOptions(opts: NavOptions): Promise<void> {
  try {
    await AsyncStorage.setItem(NAV_OPTIONS_KEY, JSON.stringify(opts));
  } catch {}
}
