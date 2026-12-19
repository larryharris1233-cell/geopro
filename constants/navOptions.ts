import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ImageSourcePropType } from 'react-native';
import {
  isSpeechLanguageCode,
  type SpeechLanguageCode,
} from './speechLanguages';

export type NightMode = 'auto' | 'day' | 'night';

export interface NavOptions {
  voice: boolean;
  voiceId: string | null;
  // Build #77 (item 2, Austin, Dec 16, 2026): the spoken
  // language pick — "Address language" in More → Navigation,
  // with a pill by the mic on the search panel. ONE setting
  // drives the mic's recognition language, the spoken
  // turn-by-turn directions, and every other spoken alert.
  // VOICE ONLY: the on-screen text stays English in every
  // language (his ruling, Dec 16, 10:59 PM ET). The named
  // voices (voiceId) are English-only; any other language
  // speaks with the phone's system voice for that language
  // (see speak() in map.tsx and constants/speechLanguages).
  addressLanguage: SpeechLanguageCode;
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
  // Build #82 (item 3, Austin, Dec 18, 2026): BOBTAIL mode —
  // the picker's second button on every truck/trailer card.
  // True = the nav map draws the tractor ALONE (the bobtail
  // art set), no trailer piece, no articulation. The RV has
  // no bobtail (its card carries no buttons) and Pac-Man is
  // Pac-Man; the flag is only ever set by the picker buttons.
  bobtail: boolean;
}

export const NAV_OPTIONS_KEY = 'geopro.navOptions.v1';

export const DEFAULT_NAV_OPTIONS: NavOptions = {
  voice: true,
  voiceId: null,
  addressLanguage: 'en',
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
  // Build #72: the lineup default is the White Cascadia (the
  // pre-#72 'red' default's key no longer exists).
  truckMake: 'cascadia',
  // Build #82: with-trailer is the default; BOBTAIL is picked
  // per truck on the picker card.
  bobtail: false,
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

// "My truck" picker (More tab). Build #72 (Austin, Dec 15,
// 2026): the whole lineup is replaced with the 11 trucks Austin
// had cut out that day — the five built-in picks (White / Blue /
// Red / Black / Gold Semi) are gone. Each pick now carries TWO
// images: the FRONT/side view is the picker thumbnail
// (TRUCK_MAKES.image, assets/trucks/picker-<key>.png) and the
// TOP-DOWN view is the on-map marker (TRUCK_TOP_IMAGES,
// assets/trucks/top-<key>.png) — cab at the top of the art,
// trailer below, so at rotation 0 in a course-up view the truck
// drives UP the road. The pick is a look, not a vehicle class —
// truck size/weight for routing lives in the Truck Profile and
// is semi-sized regardless of pick. (The TruckMake name is
// historical: the picker used to choose between stock make
// photos.) Pac-Man stays in the table for the Pac-Man THEME's
// art resolution; the picker grid filters him out (see
// more.tsx) exactly as before.
export type TruckMake =
  | 'cascadia'
  | 'volvo-red'
  | 'teal-flatbed'
  | 'log-truck'
  | 'green-tanker'
  | 'car-hauler'
  | 'rv'
  | 'purple-bulk'
  | 'blue-doubles'
  | 'volvo-bw'
  | 'ram-hotshot'
  | 'pete-livestock'
  | 'pete-grain'
  | 'volvo-van'
  // Build #83 (items 5/6, Austin, Dec 18, 2026): the lineup
  // grows by three SINGLE-UNIT vehicles — tour bus, dump
  // truck, and the wrecker (2026 Peterbilt 589 rotator).
  // No trailer, no bobtail button. The RV leaves the picker
  // (Austin's ruling); 'rv' stays in the type and tables so
  // old data still parses, and loadNavOptions migrates a
  // stored RV pick to the Cascadia.
  // Build #85 (item 12, Austin, Dec 19, 2026): REVERSED in
  // part — the RV is BACK in the picker (the black Class A
  // with the red/white swoosh, seated next to the tour bus;
  // the #83 successor entry for 'rv' is removed below, so a
  // stored RV pick is a live pick again). The black & white
  // Volvo ('volvo-bw') LEAVES the picker instead — picture
  // and bobtail chip both — and a stored volvo-bw pick
  // migrates to the Cascadia, the same treatment the RV got
  // in #83. 'volvo-bw' stays in the type and every art table
  // so old data still parses and renders.
  | 'tour-bus'
  | 'dump-truck'
  | 'wrecker'
  | 'pacman';

export const TRUCK_MAKES: {
  key: TruckMake;
  label: string;
  image: ImageSourcePropType;
}[] = [
  {
    key: 'cascadia',
    label: 'White Cascadia',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-cascadia.png'),
  },
  {
    key: 'volvo-red',
    label: 'Red Volvo',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-volvo-red.png'),
  },
  {
    key: 'teal-flatbed',
    label: 'Teal Flatbed',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-teal-flatbed.png'),
  },
  {
    key: 'log-truck',
    label: 'Log Truck',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-log-truck.png'),
  },
  {
    key: 'green-tanker',
    label: 'Green Tanker',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-green-tanker.png'),
  },
  {
    key: 'car-hauler',
    label: 'Car Hauler',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-car-hauler.png'),
  },
  {
    key: 'purple-bulk',
    label: 'Purple Bulk',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-purple-bulk.png'),
  },
  {
    key: 'blue-doubles',
    label: 'Blue Doubles',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-blue-doubles.png'),
  },
  {
    key: 'ram-hotshot',
    label: 'Ram Hotshot',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-ram-hotshot.png'),
  },
  // Build #77 (item 3b, Austin, Dec 16, 2026): three pairs
  // Austin added the night of the build — a black Peterbilt
  // livestock hauler, a maroon Peterbilt grain hauler, and a
  // black Volvo VNL with a white dry van. Same pattern as the
  // #72 lineup: picker image = the pair's front view, top
  // image = its top-down view (assets generated by
  // hidden_files/gen_markers_nav77.py from his pair art).
  {
    key: 'pete-livestock',
    label: 'Peterbilt Livestock',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-pete-livestock.png'),
  },
  {
    key: 'pete-grain',
    label: 'Peterbilt Grain',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-pete-grain.png'),
  },
  {
    key: 'volvo-van',
    label: 'Black Volvo Van',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-volvo-van.png'),
  },
  // Build #83 (item 6): the three new single-unit vehicles.
  // Picker art generated in the set's style (AI re-draws,
  // disclosed — see hidden_files/new-vehicles83-manifest.md).
  // Build #85 (item 12): the RV returns at Austin's ruling,
  // seated directly before the tour bus ("add it next to
  // the bus icon") — single-unit, no bobtail chip (it has
  // no BOBTAIL_TOP_IMAGES entry, which is what drives the
  // chip). Lineup stays 16: volvo-bw out, RV in.
  {
    key: 'rv',
    label: 'RV',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-rv.png'),
  },
  {
    key: 'tour-bus',
    label: 'Tour Bus',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-tour-bus.png'),
  },
  {
    key: 'dump-truck',
    label: 'Dump Truck',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-dump-truck.png'),
  },
  {
    key: 'wrecker',
    label: 'Wrecker',
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    image: require('../assets/trucks/picker-wrecker.png'),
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

export const DEFAULT_TRUCK_MAKE: TruckMake = 'cascadia';

export function isTruckMake(value: unknown): value is TruckMake {
  return (
    value === 'cascadia' ||
    value === 'volvo-red' ||
    value === 'teal-flatbed' ||
    value === 'log-truck' ||
    value === 'green-tanker' ||
    value === 'car-hauler' ||
    value === 'rv' ||
    value === 'purple-bulk' ||
    value === 'blue-doubles' ||
    value === 'volvo-bw' ||
    value === 'ram-hotshot' ||
    value === 'pete-livestock' ||
    value === 'pete-grain' ||
    value === 'volvo-van' ||
    value === 'tour-bus' ||
    value === 'dump-truck' ||
    value === 'wrecker' ||
    value === 'pacman'
  );
}

export function truckMakeImage(make: TruckMake): ImageSourcePropType {
  return TRUCK_MAKES.find((t) => t.key === make)?.image ?? TRUCK_MAKES[0].image;
}

// Build #72: the TOP-DOWN art — the on-map marker image for
// each truck pick (the MapLibre live marker renders these;
// the Google display renders the composed density sets in
// GOOGLE_NAV_MARKER_IMAGES below). Pac-Man has no top-down;
// his entry resolves to his regular frame.
/* eslint-disable @typescript-eslint/no-require-imports */
export const TRUCK_TOP_IMAGES: Record<TruckMake, ImageSourcePropType> = {
  cascadia: require('../assets/trucks/top-cascadia.png'),
  'volvo-red': require('../assets/trucks/top-volvo-red.png'),
  'teal-flatbed': require('../assets/trucks/top-teal-flatbed.png'),
  'log-truck': require('../assets/trucks/top-log-truck.png'),
  'green-tanker': require('../assets/trucks/top-green-tanker.png'),
  'car-hauler': require('../assets/trucks/top-car-hauler.png'),
  rv: require('../assets/trucks/top-rv.png'),
  'purple-bulk': require('../assets/trucks/top-purple-bulk.png'),
  'blue-doubles': require('../assets/trucks/top-blue-doubles.png'),
  'volvo-bw': require('../assets/trucks/top-volvo-bw.png'),
  'ram-hotshot': require('../assets/trucks/top-ram-hotshot.png'),
  'pete-livestock': require('../assets/trucks/top-pete-livestock.png'),
  'pete-grain': require('../assets/trucks/top-pete-grain.png'),
  'volvo-van': require('../assets/trucks/top-volvo-van.png'),
  // Build #83 (item 6): the new single-unit vehicles' top art.
  'tour-bus': require('../assets/trucks/top-tour-bus.png'),
  'dump-truck': require('../assets/trucks/top-dump-truck.png'),
  wrecker: require('../assets/trucks/top-wrecker.png'),
  pacman: require('../assets/markers/pacman.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

export function truckMakeTopImage(make: TruckMake): ImageSourcePropType {
  return TRUCK_TOP_IMAGES[make] ?? TRUCK_TOP_IMAGES.cascadia;
}

// Build #72: per-truck SMOKESTACK positions on the top-down
// art, as fractions OF THE ART (tight-cropped master): left /
// right = the two stack tips' x, top = the tips' y, ratio =
// the art's aspect (w/h) so the map can place the art box
// inside the 92x150 marker frame and aim the puffs. Estimated
// per truck from the art (stacks sit just behind the cab, at
// the top/cab end). null = no stacks: the RV and the Ram
// Hotshot never puff, on either display. The Google smoke
// twins are baked from these same fractions
// (hidden_files/gen_markers_nav72.py).
export interface TruckStackSpec {
  left: number;
  right: number;
  top: number;
  ratio: number;
}

export const TRUCK_STACKS: Record<string, TruckStackSpec | null> = {
  cascadia: { left: 0.16, right: 0.84, top: 0.055, ratio: 0.314 },
  // Build #77 (item 3a): volvo-red / blue-doubles / volvo-bw
  // carry RE-MEASURED fractions. Their cabs were enlarged
  // 1.15x for this build, and measuring the enlarged art
  // showed the #72 fractions never matched the visible tips
  // (they sat ~0.10–0.15 of art width too wide); the values
  // below are the tips as measured on the final art
  // (hidden_files/build77-marker-assets.md), and the Google
  // smoke twins were baked from these same numbers, so the
  // two displays agree. The other trucks keep their shipped
  // fractions untouched.
  'volvo-red': { left: 0.27, right: 0.69, top: 0.015, ratio: 0.376 },
  'teal-flatbed': { left: 0.14, right: 0.86, top: 0.05, ratio: 0.603 },
  'log-truck': { left: 0.11, right: 0.89, top: 0.05, ratio: 0.504 },
  'green-tanker': { left: 0.09, right: 0.91, top: 0.05, ratio: 0.479 },
  'car-hauler': { left: 0.07, right: 0.93, top: 0.03, ratio: 0.337 },
  rv: null,
  'purple-bulk': { left: 0.14, right: 0.86, top: 0.035, ratio: 0.458 },
  'blue-doubles': { left: 0.2, right: 0.79, top: 0.02, ratio: 0.302 },
  'volvo-bw': { left: 0.2, right: 0.79, top: 0.015, ratio: 0.321 },
  'ram-hotshot': null,
  // Build #77 (item 3b): the new Peterbilts' stacks are
  // inset (the cab sits well inside the trailer's width in
  // this art) — measured from the tip clusters at the art's
  // top rows. The black Volvo van's top art shows NO stack
  // tips (one solid cab-roof cluster), so it never puffs.
  'pete-livestock': { left: 0.27, right: 0.72, top: 0.015, ratio: 0.38 },
  'pete-grain': { left: 0.26, right: 0.72, top: 0.015, ratio: 0.439 },
  'volvo-van': null,
  // Build #83 (item 6/7): the bus and the dump truck have no
  // stacks. The wrecker's stacks flank its cab — measured on
  // the top art by gen_markers_nav83.py (bright chrome
  // columns, top quarter): tips at the art's top corners.
  'tour-bus': null,
  'dump-truck': null,
  wrecker: { left: 0.129, right: 0.865, top: 0.007, ratio: 0.566 },
};

export function truckHasStacks(make: TruckMake): boolean {
  return TRUCK_STACKS[make] != null;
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
  // Build #72: the 11 new picks' sets, composed from the
  // top-down masters at the new 92x150 dp canvas by
  // gen_markers_nav72.py. The pre-#72 truck sets (white /
  // blue / red / black / gold / silver) are retired with
  // their picks; their files stay on disk unused.
  cascadia: require('../assets/markers-nav/cascadia.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed.png'),
  'log-truck': require('../assets/markers-nav/log-truck.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler.png'),
  rv: require('../assets/markers-nav/rv.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot.png'),
  // Build #77 (item 3b): the three new picks' sets, composed
  // by gen_markers_nav77.py on the same 92x150 dp canvas.
  'pete-livestock': require('../assets/markers-nav/pete-livestock.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van.png'),
  // Build #83 (item 6): the new single-unit vehicles' sets,
  // composed by gen_markers_nav83.py on the same canvas.
  'tour-bus': require('../assets/markers-nav/tour-bus.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck.png'),
  wrecker: require('../assets/markers-nav/wrecker.png'),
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
  // Build #72: smoke twins for the nine stack trucks, baked
  // by gen_markers_nav72.py from the same stack fractions as
  // TRUCK_STACKS. The RV and the Ram Hotshot have no stacks
  // and no twin — map.tsx never asks for one (it gates the
  // swap on truckHasStacks). Load-bearing: the fallback below
  // is the CASCADIA's smoke; a missing key must never draw a
  // different truck over the driver's pick mid-swap.
  cascadia: require('../assets/markers-nav/cascadia-smoke.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke.png'),
  // Build #77 (item 3b): smoke twins for the two new
  // Peterbilts (the black Volvo van's top art shows no
  // stacks, so it has no twin — see TRUCK_STACKS).
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke.png'),
  // Build #83 (item 7): the wrecker's smoke twin (stacks
  // measured on its top art — see TRUCK_STACKS).
  wrecker: require('../assets/markers-nav/wrecker-smoke.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

export function googleNavMarkerImage(
  make: TruckMake,
  small = false,
  tiny = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked; a
  // missing tiny key falls through to the regular logic.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_IMAGES_BIG_TINY[make] ??
      GOOGLE_NAV_MARKER_IMAGES_TINY[make];
    if (t) return t;
  }
  // Build #82 (item 4): a scaled pick draws its BIG set (see
  // TRUCK_MARKER_SCALE); the big records hold only scaled
  // keys, so consulting them first is a no-op for the rest.
  if (small) {
    return (
      GOOGLE_NAV_MARKER_IMAGES_BIG_SMALL[make] ??
      GOOGLE_NAV_MARKER_IMAGES_SMALL[make] ??
      GOOGLE_NAV_MARKER_IMAGES_SMALL.cascadia ??
      GOOGLE_NAV_MARKER_IMAGES_BIG[make] ??
      GOOGLE_NAV_MARKER_IMAGES[make] ??
      GOOGLE_NAV_MARKER_IMAGES.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_IMAGES_BIG[make] ??
    GOOGLE_NAV_MARKER_IMAGES[make] ??
    GOOGLE_NAV_MARKER_IMAGES.cascadia
  );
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
// Build #72: EVERY pick is now top-down art (cab at the top
// of the image = image-up = forward), so the offset is 0 for
// the whole lineup and the silver special case is gone with
// the silver pick.
export function truckArtForwardOffsetDeg(_make: TruckMake): number {
  return 0;
}

export function googleNavMarkerSmokeImage(
  make: TruckMake,
  small = false,
  tiny = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_TINY[make] ??
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_TINY[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    return (
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_SMALL[make] ??
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_SMALL[make] ??
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_SMALL.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG[make] ??
    GOOGLE_NAV_MARKER_SMOKE_IMAGES[make] ??
    GOOGLE_NAV_MARKER_SMOKE_IMAGES.cascadia
  );
}

// Build #77 (item 5, Austin, Dec 16, 2026): FIFTH-WHEEL
// ARTICULATION. The rig no longer rotates as one stiff
// board: the cab leads with the truck's heading and the
// trailer follows with its own trailing angle, bending at
// the fifth wheel (see the trailer model in map.tsx's
// motion tick). The art ships as SPLIT density sets
// (gen_markers_nav77.py): the cab set is the rig's top
// fwFrac of the 92x150 canvas with the fifth wheel at its
// bottom-center; the trailer set is the rest, fifth wheel
// at its top-center — cabH + trailerH = 150 at every
// density. Both displays compose the same two pieces: the
// MapLibre marker rotates each piece about the fifth-wheel
// point inside its frame, and the Google display draws two
// markers anchored at the fifth wheel (cab anchor bottom-
// center, trailer anchor top-center) on the fifth-wheel
// ground coordinate. The RV is a rigid single unit and
// Pac-Man is Pac-Man: both keep the one-piece marker
// (null here). The Ram Hotshot articulates at its gooseneck
// hitch (its fwFrac is the hitch point). Blue Doubles bends
// at the first trailer only — the second trailer rides
// rigid with the first in the trailer piece.
export interface TruckArticulation {
  // Fifth-wheel position as a fraction of the 150 dp canvas.
  fwFrac: number;
  // Cab piece height in dp (trailer piece is 150 - cabH).
  cabH: number;
  trailerH: number;
  // Build #82 (item 6): DOUBLES only — the second articulation
  // point. Austin's spec (Dec 18, 2026): "the truck will turn,
  // do its 90 degree, the first trailer will follow, and then
  // the second trailer will move a little bit to follow behind
  // that as well." dollyFrac = the dolly (trailer-1 tail /
  // trailer-2 nose) position as a fraction of the canvas;
  // trailer1H / trailer2H split trailerH at that point. Absent
  // on every single-trailer pick — the trailer then renders as
  // one piece exactly as before.
  dollyFrac?: number;
  trailer1H?: number;
  trailer2H?: number;
}

export const TRUCK_ARTICULATION: Record<TruckMake, TruckArticulation | null> = {
  cascadia: { fwFrac: 0.18, cabH: 27, trailerH: 123 },
  'volvo-red': { fwFrac: 0.1356, cabH: 20, trailerH: 130 },
  'teal-flatbed': { fwFrac: 0.1889, cabH: 28, trailerH: 122 },
  'log-truck': { fwFrac: 0.1444, cabH: 22, trailerH: 128 },
  'green-tanker': { fwFrac: 0.1644, cabH: 25, trailerH: 125 },
  'car-hauler': { fwFrac: 0.14, cabH: 21, trailerH: 129 },
  rv: null,
  'purple-bulk': { fwFrac: 0.1644, cabH: 25, trailerH: 125 },
  // Build #82 (item 6): the dolly split, measured on the
  // composed trailer canvas by hidden_files/
  // gen_markers_nav82.py: the two trailers overlap in the
  // art (no alpha gap), so the split sits at the first
  // trailer's rear light bar / dark dolly band — row 114
  // of the 405 px @3x trailer canvas = 38 dp into the
  // trailer piece, 53 dp down the full canvas.
  'blue-doubles': {
    fwFrac: 0.1,
    cabH: 15,
    trailerH: 135,
    dollyFrac: 0.353,
    trailer1H: 38,
    trailer2H: 97,
  },
  // Build #82 (item 4): the cab piece is regenerated 1.12x
  // about the fifth wheel (Austin, Dec 18, 2026: cab a little
  // BIGGER, trailer good) — cabH 29 → 32 on a 153 dp composed
  // frame; the trailer keeps its exact 121.
  'volvo-bw': { fwFrac: 0.2092, cabH: 32, trailerH: 121 },
  'ram-hotshot': { fwFrac: 0.2622, cabH: 39, trailerH: 111 },
  'pete-livestock': { fwFrac: 0.1111, cabH: 17, trailerH: 133 },
  'pete-grain': { fwFrac: 0.14, cabH: 21, trailerH: 129 },
  'volvo-van': { fwFrac: 0.1111, cabH: 17, trailerH: 133 },
  // Build #83 (item 6): single-unit vehicles never articulate.
  'tour-bus': null,
  'dump-truck': null,
  wrecker: null,
  pacman: null,
};

export function truckArticulation(
  make: TruckMake,
): TruckArticulation | null {
  return TRUCK_ARTICULATION[make] ?? null;
}

// Build #82 (item 4, Austin, Dec 18, 2026): DISPLAY SCALE for
// the picks he called a touch small on the #81 road test —
// "just a little bit bigger": the car hauler, the blue
// doubles, the black Volvo + white van (#14) and the cattle
// hauler (#12) grow as WHOLE RIGS by this factor. The Google
// display carries pre-rendered BIG density sets (composed on
// a 103x168 dp canvas about the fifth wheel by
// hidden_files/gen_markers_nav82.py) because its markers are
// native bitmaps with no runtime scaling; the MapLibre live
// marker applies the same factor as a transform on its spin
// group (the turnScale mechanism), and map.tsx scales the
// fifth-wheel ground offset by it, so the two displays agree
// and the fifth wheel stays on its ground point. The black
// Volvo (black trailer) is NOT here — its bump is cab-only
// and lives in its TRUCK_ARTICULATION entry + big cab sets.
export const TRUCK_MARKER_SCALE: Partial<Record<TruckMake, number>> = {
  'car-hauler': 1.12,
  'blue-doubles': 1.12,
  'volvo-van': 1.12,
  'pete-livestock': 1.12,
};

export function truckMarkerScale(make: TruckMake): number {
  return TRUCK_MARKER_SCALE[make] ?? 1;
}

/* eslint-disable @typescript-eslint/no-require-imports */
export const GOOGLE_NAV_MARKER_CAB_IMAGES: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer.png'),
};
// The cab piece with the smoke puffs baked in — the top
// cabH of the full-rig smoke composition, cut by
// hidden_files/gen_markers_nav77_cabsmoke.py. Only the
// stack trucks have one (the same nine as the full-rig
// smoke set, plus the two new Peterbilts).
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

// Build #78: the near-turn SMALL sets — the same art at
// 0.7 scale (hidden_files/gen_markers_small78.py). The
// Google display's markers are native bitmaps with no
// runtime scaling, so map.tsx swaps to these inside
// 0.3 mi of the next real maneuver (Austin, Dec 17, 2026:
// the full-size rig "takes over the entire road" at a
// turn) and back to the regular sets after. Every anchor
// is center / fifth-wheel based, so the smaller bitmap
// keeps the anchored point exactly where it was.
/* eslint-disable @typescript-eslint/no-require-imports */
export const GOOGLE_NAV_MARKER_IMAGES_SMALL: Partial<Record<TruckMake, number>> = {
  cascadia: require('../assets/markers-nav/cascadia-small.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-small.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-small.png'),
  'log-truck': require('../assets/markers-nav/log-truck-small.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-small.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-small.png'),
  rv: require('../assets/markers-nav/rv-small.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-small.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-small.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-small.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-small.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-small.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-small.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-small.png'),
  // Build #83 (item 6): the new vehicles' small sets.
  'tour-bus': require('../assets/markers-nav/tour-bus-small.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-small.png'),
  wrecker: require('../assets/markers-nav/wrecker-small.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_SMALL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-smoke-small.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-small.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-small.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-small.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-small.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-small.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-small.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-small.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-small.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-small.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-small.png'),
  // Build #83 (item 7): the wrecker's small smoke twin.
  wrecker: require('../assets/markers-nav/wrecker-smoke-small.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-small.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-small.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-small.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-small.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-small.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-small.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-small.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-small.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-small.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-small.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-small.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-small.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-small.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-small.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-small.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-small.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-small.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-small.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-small.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-small.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-small.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-small.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-small.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-small.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-small.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-small.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_SMALL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-small.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-small.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-small.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-small.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-small.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-small.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-small.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-small.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-small.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-small.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-small.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

// Build #82 (item 4): the BIG density sets for the scaled
// picks (see TRUCK_MARKER_SCALE) + the black Volvo's big cab
// pieces, generated by hidden_files/gen_markers_nav82.py. The
// accessors below consult these first; a missing key falls
// back to the regular set, so a pick can never draw a
// different truck. Small variants are the #78 0.7 near-turn
// shrink of the BIG canvas.
/* eslint-disable @typescript-eslint/no-require-imports */
export const GOOGLE_NAV_MARKER_IMAGES_BIG: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_SMALL: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-small.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-small.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-small.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-small.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_SMALL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-small.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-small.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-small.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab.png'),
  // The black Volvo's cab-only bump (see TRUCK_ARTICULATION).
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_SMALL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-small.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-small.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-small.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-small.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-small.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_SMALL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer-small.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer-small.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer-small.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer-small.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_SMALL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-small.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-small.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-small.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-small.png'),
};
// Build #82 (item 6): the doubles' SECOND trailer piece — the
// trailer piece split at the dolly (see TRUCK_ARTICULATION's
// dolly fields). Only blue-doubles has one. The first-trailer
// piece keeps the regular trailer image names above; these
// are the trailer-2 sets, regular + big + smalls.
/* eslint-disable @typescript-eslint/no-require-imports */
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_SMALL: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-small.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_SMALL: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2-small.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

export function googleNavMarkerTrailer2Image(
  make: TruckMake,
  small = false,
  tiny = false,
): number | null {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_TINY[make] ??
      GOOGLE_NAV_MARKER_TRAILER2_IMAGES_TINY[make];
    if (t) return t;
  }
  if (truckMarkerScale(make) !== 1) {
    const big = small
      ? GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_SMALL[make]
      : GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG[make];
    if (big) return big;
  }
  const img = small
    ? GOOGLE_NAV_MARKER_TRAILER2_IMAGES_SMALL[make]
    : GOOGLE_NAV_MARKER_TRAILER2_IMAGES[make];
  return img ?? null;
}

// Build #83 (item 3, Austin, Dec 18, 2026): ZOOM-RELATIVE
// MARKER SIZE. Through #82 the rig's drawn length was a
// fixed screen size at every zoom, so zoomed out it covered
// far more road than the truck really occupies — the other
// half of the interchange stretch (see the #82 addendum).
// The marker now steps with the camera zoom in three tiers:
// regular at follow zoom and above, the #78 0.7 small sets
// below that, and new 0.5 TINY sets (gen_markers_nav83.py —
// the #78 mechanism at 0.5) further out. map.tsx computes
// the tier from the live camera zoom (regular >= 14.75,
// small >= 13.25, tiny below) and both displays agree: the
// Google display swaps bitmap sets, the MapLibre live
// marker scales its spin group by the same factor. Every
// anchor stays center / fifth-wheel based, so the smaller
// read keeps his position exact.
export type MarkerTier = 'regular' | 'small' | 'tiny';

/* eslint-disable @typescript-eslint/no-require-imports */
export const GOOGLE_NAV_MARKER_IMAGES_TINY: Partial<Record<TruckMake, number>> = {
  cascadia: require('../assets/markers-nav/cascadia-tiny.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-tiny.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-tiny.png'),
  'log-truck': require('../assets/markers-nav/log-truck-tiny.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-tiny.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-tiny.png'),
  rv: require('../assets/markers-nav/rv-tiny.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-tiny.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-tiny.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-tiny.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-tiny.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-tiny.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-tiny.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-tiny.png'),
  'tour-bus': require('../assets/markers-nav/tour-bus-tiny.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-tiny.png'),
  wrecker: require('../assets/markers-nav/wrecker-tiny.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_TINY: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-smoke-tiny.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-tiny.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-tiny.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-tiny.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-tiny.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-tiny.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-tiny.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-tiny.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-tiny.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-tiny.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-tiny.png'),
  wrecker: require('../assets/markers-nav/wrecker-smoke-tiny.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_TINY: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-tiny.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-tiny.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-tiny.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-tiny.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-tiny.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-tiny.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-tiny.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-tiny.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-tiny.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-tiny.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-tiny.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-tiny.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-tiny.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_TINY: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-tiny.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-tiny.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-tiny.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-tiny.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-tiny.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-tiny.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-tiny.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-tiny.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-tiny.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-tiny.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-tiny.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-tiny.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-tiny.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_TINY: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-tiny.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-tiny.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-tiny.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-tiny.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-tiny.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-tiny.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-tiny.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-tiny.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-tiny.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-tiny.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-tiny.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_TINY: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-tiny.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_TINY: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-tiny.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-tiny.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-tiny.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-tiny.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_TINY: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-tiny.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-tiny.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-tiny.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_TINY: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-tiny.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-tiny.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-tiny.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-tiny.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-tiny.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_TINY: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer-tiny.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer-tiny.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer-tiny.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer-tiny.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_TINY: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-tiny.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-tiny.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-tiny.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-tiny.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_TINY: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2-tiny.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

// Build #83 (item 7, Austin, Dec 18, 2026): the WRECKER's
// flashing light bar. The flash sets carry two amber glow
// lights baked at the measured bar positions
// (gen_markers_nav83.py — bar span x 0.195–0.833 of the art,
// y 0.095; anchors at its quarter points). map.tsx cycles
// plain <-> flash on the same ~800 ms timer family as the
// smoke swap while the wrecker is navigating and rolling;
// the smoke state composes with the flash state.
/* eslint-disable @typescript-eslint/no-require-imports */
export const GOOGLE_NAV_MARKER_WRECKER_FLASH_IMAGES: Record<
  MarkerTier,
  { plain: number; smoke: number }
> = {
  regular: {
    plain: require('../assets/markers-nav/wrecker-flash.png'),
    smoke: require('../assets/markers-nav/wrecker-flash-smoke.png'),
  },
  small: {
    plain: require('../assets/markers-nav/wrecker-flash-small.png'),
    smoke: require('../assets/markers-nav/wrecker-flash-smoke-small.png'),
  },
  tiny: {
    plain: require('../assets/markers-nav/wrecker-flash-tiny.png'),
    smoke: require('../assets/markers-nav/wrecker-flash-smoke-tiny.png'),
  },
};
/* eslint-enable @typescript-eslint/no-require-imports */

export function googleNavMarkerWreckerFlashImage(
  tier: MarkerTier,
  smoke: boolean,
): number {
  const set = GOOGLE_NAV_MARKER_WRECKER_FLASH_IMAGES[tier];
  return smoke ? set.smoke : set.plain;
}

// Build #82 (item 3): the BOBTAIL sets — the tractor alone,
// rear view driving away, air lines + lights on the back of
// the cab, running lights in the truck's own color (Austin's
// approved concept, Dec 18, 2026).
// Build #83 (item 4): the sets are REDONE from the new
// straight-REAR masters (hidden_files/bobtail-art83/ — AI
// re-draws, disclosed in its manifest.md) composed on the
// SAME 92x150 dp portrait canvas as the full rigs by
// gen_markers_nav83.py. The #82 sets were landscape rear-3/4
// art on a 92x92 canvas and rendered SIDEWAYS on the road —
// the art's length axis ran across the direction of travel.
// The new masters share the full-rig masters' orientation
// (cab far end up, rear toward the viewer), so the bobtail
// rides the road exactly like the truck-with-trailer marker.
// The stack trucks also gain SMOKE twins (Austin: the
// stack-smoke swap runs in bobtail mode too; the Ram has no
// stacks and no twin), plus tiny + BIG variants following
// the same tier/scale rules as the full-rig sets.
/* eslint-disable @typescript-eslint/no-require-imports */
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_SMALL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-small.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-small.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-small.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-small.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-small.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-small.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-small.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-small.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-small.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-small.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-small.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-small.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-small.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_TINY: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-tiny.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-tiny.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-tiny.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-tiny.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-tiny.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-tiny.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-tiny.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-tiny.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-tiny.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-tiny.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-tiny.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-tiny.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-tiny.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_SMALL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-small.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-small.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-small.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-small.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-small.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-small.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-small.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-small.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-small.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-small.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-small.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-small.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_TINY: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-tiny.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-tiny.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-tiny.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-tiny.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-tiny.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-tiny.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-tiny.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-tiny.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-tiny.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-tiny.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-tiny.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-tiny.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_SMALL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-small.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-small.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-small.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-small.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_TINY: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-tiny.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-tiny.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-tiny.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-tiny.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_SMALL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-small.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-small.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-small.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_TINY: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-tiny.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-tiny.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-tiny.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

// Build #83 (item 4): the bobtail MASTERS for the MapLibre
// live marker (the rigid branch's pattern — the master art
// itself, contain-fit in the 92x150 frame), and the per-
// truck stack fractions measured on those masters by
// gen_markers_nav83.py for its SmokePuffs. volvo-bw and
// volvo-van fell back to the estimator's default fractions
// (their stack clusters merge into the cab silhouette in
// the top band); the Ram has no stacks, like the full-rig
// table.
/* eslint-disable @typescript-eslint/no-require-imports */
export const BOBTAIL_TOP_IMAGES: Record<string, ImageSourcePropType> = {
  cascadia: require('../assets/trucks/bobtail-cascadia.png'),
  'volvo-red': require('../assets/trucks/bobtail-volvo-red.png'),
  'teal-flatbed': require('../assets/trucks/bobtail-teal-flatbed.png'),
  'log-truck': require('../assets/trucks/bobtail-log-truck.png'),
  'green-tanker': require('../assets/trucks/bobtail-green-tanker.png'),
  'car-hauler': require('../assets/trucks/bobtail-car-hauler.png'),
  'purple-bulk': require('../assets/trucks/bobtail-purple-bulk.png'),
  'blue-doubles': require('../assets/trucks/bobtail-blue-doubles.png'),
  'volvo-bw': require('../assets/trucks/bobtail-volvo-bw.png'),
  'ram-hotshot': require('../assets/trucks/bobtail-ram-hotshot.png'),
  'pete-livestock': require('../assets/trucks/bobtail-pete-livestock.png'),
  'pete-grain': require('../assets/trucks/bobtail-pete-grain.png'),
  'volvo-van': require('../assets/trucks/bobtail-volvo-van.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

export const BOBTAIL_STACKS: Record<string, TruckStackSpec | null> = {
  cascadia: { left: 0.153, right: 0.848, top: 0.0, ratio: 0.667 },
  'volvo-red': { left: 0.161, right: 0.838, top: 0.0, ratio: 0.656 },
  'teal-flatbed': { left: 0.141, right: 0.858, top: 0.0, ratio: 0.561 },
  'log-truck': { left: 0.129, right: 0.871, top: 0.0, ratio: 0.61 },
  'green-tanker': { left: 0.127, right: 0.875, top: 0.0, ratio: 0.592 },
  'car-hauler': { left: 0.158, right: 0.845, top: 0.0, ratio: 0.618 },
  'purple-bulk': { left: 0.133, right: 0.863, top: 0.0, ratio: 0.638 },
  'blue-doubles': { left: 0.163, right: 0.834, top: 0.0, ratio: 0.603 },
  'volvo-bw': { left: 0.18, right: 0.82, top: 0.03, ratio: 0.746 },
  'ram-hotshot': null,
  'pete-livestock': { left: 0.105, right: 0.894, top: 0.0, ratio: 0.835 },
  'pete-grain': { left: 0.15, right: 0.853, top: 0.0, ratio: 0.673 },
  'volvo-van': { left: 0.18, right: 0.82, top: 0.03, ratio: 0.821 },
};

export function googleNavMarkerBobtailImage(
  make: TruckMake,
  tier: MarkerTier = 'regular',
  smoke = false,
): number | null {
  const big = truckMarkerScale(make) !== 1;
  const chain: (Record<string, number> | undefined)[] = smoke
    ? [
        big
          ? tier === 'tiny'
            ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_TINY
            : tier === 'small'
              ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_SMALL
              : GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG
          : undefined,
        tier === 'tiny'
          ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_TINY
          : tier === 'small'
            ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_SMALL
            : GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES,
      ]
    : [
        big
          ? tier === 'tiny'
            ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_TINY
            : tier === 'small'
              ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_SMALL
              : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG
          : undefined,
        tier === 'tiny'
          ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_TINY
          : tier === 'small'
            ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_SMALL
            : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES,
      ];
  for (const rec of chain) {
    const img = rec?.[make];
    if (img) return img;
  }
  return null;
}

export function googleNavMarkerCabImage(
  make: TruckMake,
  small = false,
  tiny = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_TINY[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_TINY[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    return (
      GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_SMALL[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_CAB_IMAGES_BIG[make] ??
    GOOGLE_NAV_MARKER_CAB_IMAGES[make] ??
    GOOGLE_NAV_MARKER_CAB_IMAGES.cascadia
  );
}

export function googleNavMarkerTrailerImage(
  make: TruckMake,
  small = false,
  tiny = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_TINY[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_TINY[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    return (
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_SMALL[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG[make] ??
    GOOGLE_NAV_MARKER_TRAILER_IMAGES[make] ??
    GOOGLE_NAV_MARKER_TRAILER_IMAGES.cascadia
  );
}

export function googleNavMarkerCabSmokeImage(
  make: TruckMake,
  small = false,
  tiny = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_TINY[make] ??
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_TINY[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    return (
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_SMALL[make] ??
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_SMALL[make] ??
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_SMALL.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG[make] ??
    GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES[make] ??
    GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES.cascadia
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
      // Build #77 (item 2): a stored language pick that isn't
      // one of the eight falls back to English — pre-#77
      // installs have no field at all and take the default.
      if (!isSpeechLanguageCode(stored.addressLanguage)) {
        merged.addressLanguage = 'en';
      }
      // Build #72 (Dec 15, 2026): the pre-#72 picks are all
      // retired. A stored pick lands on its closest successor
      // in the new lineup — the white truck on the White
      // Cascadia, red on the Red Volvo, black on the Black &
      // White Volvo, blue on the Blue Doubles; the gold /
      // silver concept semis and the long-retired karts land
      // on the Cascadia, the new default.
      const RETIRED_MAKE_SUCCESSORS: Record<string, TruckMake> = {
        white: 'cascadia',
        red: 'volvo-red',
        // Build #85 (item 12): 'black' used to land on
        // volvo-bw; that make left the picker in this build,
        // so the legacy black pick lands on the default like
        // gold/silver do.
        black: 'cascadia',
        blue: 'blue-doubles',
        gold: 'cascadia',
        silver: 'cascadia',
        mario: 'cascadia',
        luigi: 'cascadia',
        peach: 'cascadia',
        donkeykong: 'cascadia',
        koopa: 'cascadia',
        toad: 'cascadia',
        bowser: 'cascadia',
        // Build #85 (item 12, Austin, Dec 19, 2026): the
        // black & white Volvo left the lineup — a stored
        // volvo-bw pick lands on the Cascadia, the lineup
        // default (the treatment the RV got in #83). The
        // #83 'rv' successor entry is GONE: the RV is back
        // in the picker in this build, so a stored RV pick
        // stays an RV pick.
        'volvo-bw': 'cascadia',
      };
      if (
        typeof stored.truckMake === 'string' &&
        stored.truckMake in RETIRED_MAKE_SUCCESSORS
      ) {
        merged.truckMake = RETIRED_MAKE_SUCCESSORS[stored.truckMake];
      } else if (!isTruckMake(stored.truckMake)) {
        // Migration: installs saved before the color picker stored a
        // stock make name (freightliner / kenworth / volvo) or only a
        // generic icon. None of those parse as a current pick, so
        // every prior selection lands on the default.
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
