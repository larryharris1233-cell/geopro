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
  // Build #89 (item 2, Austin, Dec 19, 2026): CB TALK — an
  // announcement STYLE layered over whichever named voice is
  // picked (Patty / Sandy / Hadley / Henry are voices; CB talk
  // is phrasing, not a fifth voice, and the engine path —
  // speak(), the native module, the recovery ladder — is
  // untouched by it). When ON, the six announcements Austin
  // worded get his CB phrasing: the overspeed call ("Warning,
  // you're N miles over the speed limit, good buddy. Ten
  // four."), arrival ("You have arrived at your destination,
  // good buddy, ten four" — the H3 horn still plays), police
  // ("Smokey ahead, good buddy."), hazard reports (a "Breaker
  // breaker —" opener on the existing line), route start
  // ("Hammer down, let's roll."), and trip end ("Keep the
  // shiny side up."). Everything else speaks exactly as
  // before. Default ON — he asked for the phrases; the More
  // tab toggle turns them back off. There is deliberately NO
  // "bear in the air" line: the app has no airborne-police
  // data source and does not fake one.
  cbTalk: boolean;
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
  // Build #97 (Austin, Dec 21, 2026): TRAFFIC LINES — the
  // colored live-flow lines on the roads around the driver
  // (green / yellow / orange / red, the option-3 design from
  // Dec 20), fed by the HERE Traffic API
  // (constants/hereTraffic.ts). A DISPLAY switch: it gates
  // the painted layer only, nothing spoken. Default ON —
  // but the layer also needs the build's HERE traffic key
  // (extra.hereTrafficKey); while no key exists the layer
  // stays dark whatever this switch says, so ON is harmless
  // until Austin's key lands in a build.
  trafficLines: boolean;
  // Build #105 (item 7, Austin, Dec 22, 2026): the on-map
  // COMPASS — a small classic dial below the WEIGH ON chip
  // (his approved spec picture: corner-dial design at about
  // half size, left side under the chip). A DISPLAY switch:
  // ON shows the dial on the map, OFF hides it; the existing
  // tappable compass/north icon is a separate control and is
  // untouched either way. Default ON — he asked for the dial
  // on the map; the switch exists so he can take it off when
  // he wants. The dial tracks heading loosely (no smoothing
  // lag) — see CompassDial105 in map.tsx.
  // Build #113 (item 6): the round dial itself is REMOVED —
  // the heading tape (headingTape113 below) replaces it, and
  // the More-tab seat now carries the tape's switch. This
  // field is retained so stored settings still parse; no
  // renderer reads it any more.
  compass: boolean;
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
  // Build #110 (item 2, Austin, Dec 23, 2026): the night
  // headlight beams' master switch — the DASH push button
  // flips it. Default ON: at night the beams come on by
  // themselves; the button is his extra manual off/on.
  // Daytime never draws beams regardless of this switch.
  headlights110: boolean;
  // Build #110 (item 1 addition, Austin, Dec 23, 2026,
  // 8:07 PM CT): DIAGNOSTIC KILL SWITCHES for the freeze
  // hunt — one per heavy system, so he can turn whole
  // systems off one at a time on the road and convict the
  // culprit by elimination. ON = the system runs (today's
  // behavior, and the default for every one); OFF = the
  // system is fully out of the render/fetch path. They sit
  // in the More tab under "Freeze hunt — diagnostic
  // switches", plainly labeled. They gate ON TOP of each
  // system's own normal switch, never instead of it.
  diagTraffic110: boolean;
  diagRadar110: boolean;
  diagWeather110: boolean;
  diagPoi110: boolean;
  diagTrail110: boolean;
  // Build #113 (items 6 + 8, Austin, Dec 24, 2026 — the
  // state-of-the-art design he approved line by line):
  // headingTape113 — the thin heading tape across the very
  // bottom of the map that REPLACES the round compass dial
  // (the dial is removed in #113; the `compass` field above
  // is kept only so pre-#113 stored settings still parse).
  // A DISPLAY switch in the same More-tab seat the compass
  // switch held: ON shows the tape, OFF takes it off the
  // screen — the driver decides if it earns its place.
  // Default ON — the approved layout has it.
  headingTape113: boolean;
  // Build #113 (item 8): weighChip113 — whether the WEIGH
  // chip shows on the map at all. Austin's ruling (Dec 24,
  // 4:25 AM CT): the chip is "an icon that we could remove
  // or add — let that be up to the driver." ON (default)
  // shows the chip in its new bottom-left home; OFF takes
  // it off the screen entirely. The chip's own tap still
  // toggles the weigh-station layer exactly as before;
  // this switch only owns the chip's presence.
  weighChip113: boolean;
}

export const NAV_OPTIONS_KEY = 'geopro.navOptions.v1';

export const DEFAULT_NAV_OPTIONS: NavOptions = {
  voice: true,
  voiceId: null,
  // Build #89 (item 2): CB talk defaults ON (see the field).
  cbTalk: true,
  addressLanguage: 'en',
  nightMode: 'auto',
  voiceVolume: 1.0,
  reroute: true,
  zoom: true,
  weather: true,
  radar: false,
  hazards: true,
  // Build #97: traffic lines default ON (dark until a HERE
  // traffic key exists in the build — see the field note).
  trafficLines: true,
  // Build #105: the on-map compass dial defaults ON (see the
  // field note) — the More tab switch turns it off.
  compass: true,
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
  // Build #110 (item 2): beams default ON (see the field).
  headlights110: true,
  // Build #110 (item 1 addition): diagnostic kill switches
  // default ON = every system runs, exactly as today.
  diagTraffic110: true,
  diagRadar110: true,
  diagWeather110: true,
  diagPoi110: true,
  diagTrail110: true,
  // Build #113: heading tape + weigh-chip presence default
  // ON — the approved layout ships with both on the screen;
  // either can be taken off in the More tab.
  headingTape113: true,
  weighChip113: true,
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

// Build #111 (item 9, Austin, Dec 23, 2026, 9:28–9:29 PM CT):
// PATTERN route colors. He asked for "a multiple color lane
// like black and yellow. Or blue and black. Orange and black.
// Green and black. Or a rainbow row," approved the rainbow
// mockup on his own car-hauler shot, and said "Yes let's add
// that on next build." A pattern pick is stored in the same
// routeColor string as a SENTINEL (never a hex), so it rides
// the existing persistence untouched — neonRouteHexFor passes
// unknown values through, so a stored sentinel survives
// loadNavOptions exactly as stored. The renderers (map.tsx /
// GoogleMapDisplay) split the route line into short segments
// and cycle the pattern's colors along it; every other
// consumer that needs ONE hex (pellets, chevrons) takes the
// pattern's first color.
export interface RoutePattern111 {
  sentinel: string;
  label: string;
  colors: string[];
}

export const ROUTE_PATTERNS111: RoutePattern111[] = [
  {
    sentinel: 'rainbow111',
    label: 'Rainbow row',
    colors: ['#FF3131', '#FF8A00', '#FFEA00', '#39FF14', '#2E9BFF', '#BF00FF'],
  },
  {
    sentinel: 'pair111-black-yellow',
    label: 'Black & yellow',
    colors: ['#111111', '#FFEA00'],
  },
  {
    sentinel: 'pair111-blue-black',
    label: 'Blue & black',
    colors: ['#2E9BFF', '#111111'],
  },
  {
    sentinel: 'pair111-orange-black',
    label: 'Orange & black',
    colors: ['#FF6700', '#111111'],
  },
  {
    sentinel: 'pair111-green-black',
    label: 'Green & black',
    colors: ['#39FF14', '#111111'],
  },
];

export function routePattern111(
  routeColor: string,
): RoutePattern111 | null {
  return ROUTE_PATTERNS111.find((p) => p.sentinel === routeColor) ?? null;
}

// Build #111 (item 7, Austin, Dec 23, 2026, 8:56 PM CT):
// TRUCK-REAR SWEEP — measured below-anchor extents. His car
// hauler's rear (tail lights AND mud flaps) sat under the
// bottom panel again: "we're going to have to move them up
// higher so we can see the mud flaps, the entire bottom back
// of all the trucks because looks like it trimmed back down
// again." Every vehicle's drawn art was measured against the
// framing budget the camera prices (belowExtent88 in map.tsx)
// — hidden_files/measure111_below_extents.py: the Google BIG
// trailer bitmaps' true heights in dp (@3x px / 3, alpha
// content bottom = the mud-flap row) versus trailerH ×
// truckMarkerScale × MARKER_SCALE_88. The articulated fleet
// prices true within ~1 dp; the numbers below are the
// MEASURED extents (bitmap height, the honest bottom of the
// art), and map.tsx now prices each rig at
// max(formula, measured) + a 10 dp mud-flap margin, so the
// whole rear of EVERY vehicle clears the panel instead of
// only the ones the formula happened to fit. Bobtail entries
// are the cab-only bitmaps' below-center extents (center
// anchor) for the two makes that overran the flat 88 budget.
export const VEHICLE_BELOW_MEASURED111: Partial<Record<TruckMake, number>> = {
  cascadia: 206.7,
  'volvo-red': 218.0,
  'teal-flatbed': 204.7,
  'log-truck': 215.7,
  // Build #112 (item 5, Austin, Dec 24, 2026, 1:05–1:12 AM
  // CT): FOUR RIGS UP A LITTLE — and ONLY those four. His
  // Aldi shots (dry van, livestock, tanker, car hauler) all
  // showed the trailer's bottom edge running behind the
  // address line / bottom bar even after the #111 sweep,
  // and his scope ruling was explicit: "All the other
  // vehicles are good, just the ones I sent you need moved
  // up a little." The four entries below each gain +10 dp
  // of below-anchor budget (the marker rides that much
  // higher; whole rear + mud flaps clear the panel). Every
  // other entry is byte-identical to #111 — do not touch.
  'green-tanker': 220.7,
  'car-hauler': 252.7,
  'purple-bulk': 210.7,
  'blue-doubles': 254.3,
  'volvo-bw': 203.0,
  'ram-hotshot': 186.0,
  'pete-livestock': 261.0,
  'pete-grain': 216.7,
  'volvo-van': 261.0,
};

export const BOBTAIL_BELOW_MEASURED111: Partial<Record<TruckMake, number>> = {
  'car-hauler': 92.3,
  'blue-doubles': 93.7,
};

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

// Build #86 (items 11+12, Austin, Dec 19, 2026): the MapLibre
// marker's night headlight glow and soft ground shadow sprites
// (drawn in code by hidden_files/gen_assets86.py — soft
// gradients, no photo assets). The shadow is a blurred ellipse
// pool, NOT the hard silhouette pad build #27 removed.
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const HEADLIGHT_GLOW_IMAGE: ImageSourcePropType = require('../assets/markers/headlight-glow.png');
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const GROUND_SHADOW_IMAGE: ImageSourcePropType = require('../assets/markers/ground-shadow.png');

// Build #106 (item 7, Austin, Dec 22, 2026): the soft ground
// shadow for the GOOGLE display's bitmap rig. The MapLibre
// marker has carried its per-piece shadow since #86; the
// Google rig — baked bitmap markers only since #43 — never
// got one, so on the Google picture the truck floated. These
// are soft stadium blobs (code-drawn, blurred, ~45% peak
// alpha) on canvases that match the rig pieces they sit
// under, so GoogleMapDisplay can register them with the
// same anchors and rotations as the pieces themselves:
// full-rig (single marker), trailer, and cab, in the two
// drawn size families — the BIG canvas family (172 wide,
// the 'regular' tier) and the SMALL family (72 wide).
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const GOOGLE_SHADOW_FULL106: number = require('../assets/markers-nav/shadow106-full.png');
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const GOOGLE_SHADOW_TRAILER106: number = require('../assets/markers-nav/shadow106-trailer.png');
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const GOOGLE_SHADOW_CAB106: number = require('../assets/markers-nav/shadow106-cab.png');
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const GOOGLE_SHADOW_FULL_SMALL106: number = require('../assets/markers-nav/shadow106-full-small.png');
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const GOOGLE_SHADOW_TRAILER_SMALL106: number = require('../assets/markers-nav/shadow106-trailer-small.png');
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const GOOGLE_SHADOW_CAB_SMALL106: number = require('../assets/markers-nav/shadow106-cab-small.png');

// Build #110 (item 2, Austin, Dec 23, 2026): the night
// headlight BEAM sprite — two soft warm-white cones on a
// 256×640 canvas, bright at the BOTTOM-center origin (the
// cab's nose) and fading to nothing at the far end, drawn
// in code (PIL) for this build. One asset serves both
// displays: a rotated child image inside NavTruckMarker on
// MapLibre, a bitmap Marker on the Google display (the
// #43/#91 rule: Google gets bitmaps only). Night only —
// see headlightOn110 in map.tsx.
// Build #112 (Item 1 amendment, Austin, Dec 24, 2026,
// 3:57 AM CT): the #110 drawing had merged into ONE center
// beam on the road (Screenshot_20261224_035720) — his
// ruling: two headlights, not a center beam. Regenerated
// by hidden_files/gen_beam112.py: two distinct cones, each
// anchored at its own headlight position (x = 0.30 / 0.70
// of the sprite width at the base), same warm color and
// lengthwise falloff, combined with max() so the strip
// between the lamps stays visibly darker than either core.
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const BEAM_IMAGE110: number = require('../assets/markers-nav/beam110.png');
// The Google display's beam bitmap (110×300): same cones,
// drawn longer so the root can sit at the fifth wheel
// UNDER the cab bitmap (zIndex below the rig) and still
// throw ~190 dp of visible beam past the nose — this
// display's markers are ground-anchored bitmaps, so the
// beam can't ride a child view the way MapLibre's does.
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const BEAM_GOOGLE_IMAGE110: number = require('../assets/markers-nav/beam110-google.png');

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
  // Build #105 (item 2): the MID flag — map.tsx passes it
  // only at the cruise (tiny camera) tier, where the rig
  // now draws the 104 dp MID set instead of the 64/72 dp
  // SMALL sets (Austin's #104 verdict: still small at
  // cruise). A make with no MID entry falls through to the
  // small chain exactly as before.
  mid = false,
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
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_IMAGES_MID[make];
      if (mid105) return mid105;
    }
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
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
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
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_SMOKE_IMAGES_MID[make];
      if (mid105) return mid105;
    }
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

// Build #95 (item 3, Austin, Dec 20, 2026): ANCHORS
// RE-MEASURED ON THE LAMPS THEMSELVES. The #94 road test
// failed the headlight glows fleet-wide — they sat on the
// SMOKESTACK TIPS: the #89 detector had latched onto bright
// non-lamp features (all the marker art is REAR views, so the
// "front" lamps the art actually draws are the cab's ROOF
// CLEARANCE-MARKER ROW and the visor row on bobtails). Every
// front pair below now sits on the outermost lamps of that
// row, every rear pair on the taillight clusters / rear light
// bar — read off the art per vehicle (roofline band crops,
// annotated strips, pixel measurement of the lit cores) and
// verified on rendered contact sheets before shipping:
// hidden_files/assemble_anchors95.py + anchors95.json hold
// the reads and the verification renders. Side runs are
// dormant since #91 and were left as-is.
//
// Build #89 (item 5, Austin, Dec 19, 2026): MEASURED LIGHT
// ANCHORS — the marker's light dots (hazards, turn signals,
// brakes, night side markers) sit on each vehicle's REAL light
// positions, measured on the art itself by
// hidden_files/measure_lights89.py (contact sheet:
// hidden_files/light-anchors89-contact.png; raw data +
// provenance: hidden_files/light-anchors89.json). Through #88
// every vehicle shared four hardcoded frame-corner constants
// (the yellow-dots audit, Dec 19, 2026), so the dots floated at
// the picture's corners instead of on the truck. Rear pairs are
// centroids of the art's own red light-bar clusters; front
// pairs are detected front-light clusters where the art carries
// a distinct one, else the vehicle's own silhouette front
// corners (measured per vehicle from its alpha silhouette —
// never the frame's corners). Side markers ride the
// silhouette's actual edge at their row. Pac-Man has no entry
// and no dots, as before.
export interface LightAnchorPair {
  l: [number, number];
  r: [number, number];
}
export interface LightSideRun {
  // y: length fraction of the piece; xl/xr: the silhouette
  // edge positions as canvas fractions.
  y: number;
  xl: number;
  xr: number;
}
export interface ArticulatedLightAnchors {
  // Fractions of the CAB piece canvas (the pivot layer maps
  // the canvas linearly onto 92 x cabH dp).
  cabFront: LightAnchorPair;
  // Fractions of the TRAILER piece canvas (layer: 92 x
  // trailerH dp, image in the layer's lower half).
  trailerRear: LightAnchorPair;
  trailerSideAmber: LightSideRun[];
  trailerSideRed: LightSideRun[];
  // Blue doubles only: the second trailer piece.
  trailer2Rear?: LightAnchorPair;
  trailer2SideAmber?: LightSideRun[];
  trailer2SideRed?: LightSideRun[];
}
export const TRUCK_LIGHT_ANCHORS: Partial<
  Record<TruckMake, ArticulatedLightAnchors>
> = {
  'cascadia': {
    cabFront: { l: [0.405, 0.318], r: [0.585, 0.318] },
    trailerRear: { l: [0.32, 0.852], r: [0.682, 0.852] },
    trailerSideAmber: [{ y: 0.2989, xl: 0.2904, xr: 0.7024 }, { y: 0.6141, xl: 0.2614, xr: 0.7314 }],
    trailerSideRed: [{ y: 0.8913, xl: 0.2614, xr: 0.7314 }],
  },
  'volvo-red': {
    cabFront: { l: [0.412, 0.21], r: [0.556, 0.21] },
    trailerRear: { l: [0.294, 0.896], r: [0.695, 0.896] },
    trailerSideAmber: [{ y: 0.2974, xl: 0.2976, xr: 0.6807 }, { y: 0.6154, xl: 0.2107, xr: 0.7749 }],
    trailerSideRed: [{ y: 0.8923, xl: 0.2324, xr: 0.7531 }],
  },
  'teal-flatbed': {
    cabFront: { l: [0.332, 0.535], r: [0.668, 0.535] },
    trailerRear: { l: [0.178, 0.768], r: [0.827, 0.767] },
    trailerSideAmber: [{ y: 0.2951, xl: 0.2107, xr: 0.7893 }, { y: 0.612, xl: 0.0657, xr: 0.927 }],
    trailerSideRed: [{ y: 0.8907, xl: 0.0585, xr: 0.9343 }],
  },
  'log-truck': {
    cabFront: { l: [0.385, 0.397], r: [0.615, 0.397] },
    trailerRear: { l: [0.199, 0.812], r: [0.8, 0.812] },
    trailerSideAmber: [{ y: 0.2969, xl: 0.2251, xr: 0.7604 }, { y: 0.6146, xl: 0.1309, xr: 0.8618 }],
    trailerSideRed: [{ y: 0.8906, xl: 0.1164, xr: 0.8763 }],
  },
  'green-tanker': {
    cabFront: { l: [0.436, 0.397], r: [0.558, 0.397] },
    trailerRear: { l: [0.215, 0.817], r: [0.79, 0.818] },
    trailerSideAmber: [{ y: 0.2979, xl: 0.2614, xr: 0.7531 }, { y: 0.6117, xl: 0.1817, xr: 0.8183 }],
    trailerSideRed: [{ y: 0.883, xl: 0.1309, xr: 0.8618 }],
  },
  'car-hauler': {
    cabFront: { l: [0.407, 0.181], r: [0.578, 0.181] },
    trailerRear: { l: [0.313, 0.93], r: [0.686, 0.929] },
    trailerSideAmber: [{ y: 0.299, xl: 0.3049, xr: 0.6662 }, { y: 0.6134, xl: 0.2614, xr: 0.7314 }],
    trailerSideRed: [{ y: 0.8918, xl: 0.2396, xr: 0.7531 }],
  },
  'purple-bulk': {
    cabFront: { l: [0.419, 0.189], r: [0.588, 0.189] },
    trailerRear: { l: [0.234, 0.842], r: [0.767, 0.842] },
    trailerSideAmber: [{ y: 0.2979, xl: 0.2469, xr: 0.7459 }, { y: 0.6117, xl: 0.1744, xr: 0.8183 }],
    trailerSideRed: [{ y: 0.8883, xl: 0.1454, xr: 0.8401 }],
  },
  'blue-doubles': {
    cabFront: { l: [0.405, 0.66], r: [0.57, 0.66] },
    trailerRear: { l: [0.36, 0.948], r: [0.605, 0.948] },
    trailerSideAmber: [{ y: 0.2982, xl: 0.3338, xr: 0.6444 }, { y: 0.614, xl: 0.3411, xr: 0.6444 }],
    trailerSideRed: [{ y: 0.8772, xl: 0.3266, xr: 0.6517 }],
    trailer2Rear: { l: [0.317, 0.801], r: [0.68, 0.801] },
    trailer2SideAmber: [{ y: 0.2945, xl: 0.2904, xr: 0.6951 }, { y: 0.6096, xl: 0.2686, xr: 0.7169 }],
    trailer2SideRed: [{ y: 0.8904, xl: 0.2686, xr: 0.7169 }],
  },
  'volvo-bw': {
    cabFront: { l: [0.415, 0.331], r: [0.575, 0.331] },
    trailerRear: { l: [0.322, 0.871], r: [0.679, 0.871] },
    trailerSideAmber: [{ y: 0.2967, xl: 0.2976, xr: 0.6951 }, { y: 0.6154, xl: 0.2614, xr: 0.7314 }],
    trailerSideRed: [{ y: 0.8901, xl: 0.2904, xr: 0.6951 }],
  },
  'ram-hotshot': {
    cabFront: { l: [0.419, 0.068], r: [0.6, 0.068] },
    trailerRear: { l: [0.075, 0.922], r: [0.928, 0.921] },
    trailerSideAmber: [{ y: 0.2952, xl: 0.1672, xr: 0.8256 }, { y: 0.6145, xl: 0.0657, xr: 0.9198 }],
    trailerSideRed: [{ y: 0.8916, xl: 0.044, xr: 0.9415 }],
  },
  'pete-livestock': {
    cabFront: { l: [0.425, 0.445], r: [0.575, 0.445] },
    trailerRear: { l: [0.282, 0.872], r: [0.71, 0.872] },
    trailerSideAmber: [{ y: 0.295, xl: 0.2759, xr: 0.7169 }, { y: 0.615, xl: 0.2107, xr: 0.7749 }],
    trailerSideRed: [{ y: 0.89, xl: 0.2251, xr: 0.7604 }],
  },
  'pete-grain': {
    cabFront: { l: [0.41, 0.428], r: [0.59, 0.428] },
    trailerRear: { l: [0.256, 0.837], r: [0.732, 0.837] },
    trailerSideAmber: [{ y: 0.299, xl: 0.2324, xr: 0.7459 }, { y: 0.6134, xl: 0.1672, xr: 0.8183 }],
    trailerSideRed: [{ y: 0.8918, xl: 0.1672, xr: 0.8111 }],
  },
  'volvo-van': {
    cabFront: { l: [0.435, 0.132], r: [0.586, 0.132] },
    trailerRear: { l: [0.256, 0.851], r: [0.749, 0.851] },
    trailerSideAmber: [{ y: 0.295, xl: 0.2396, xr: 0.7604 }, { y: 0.615, xl: 0.1744, xr: 0.8183 }],
    trailerSideRed: [{ y: 0.89, xl: 0.1889, xr: 0.8111 }],
  },
};

export interface RigidLightAnchors {
  // Final 92x150 FRAME dp points (the master art contain-mapped
  // through the same transform the rigid branch renders).
  front: LightAnchorPair;
  rear: LightAnchorPair;
  sideAmber: { cx: number; cy: number }[];
  sideRed: { cx: number; cy: number }[];
}
export const RIGID_LIGHT_ANCHORS: Partial<
  Record<TruckMake, RigidLightAnchors>
> = {
  'rv': {
    front: { l: [22.57, 4.35], r: [68.4, 4.2] },
    rear: { l: [14.07, 121.8], r: [77.41, 121.8] },
    sideAmber: [{ cx: 14.17, cy: 52.47 }, { cx: 77.62, cy: 52.47 }, { cx: 10.67, cy: 92.89 }, { cx: 80.92, cy: 92.89 }],
    sideRed: [{ cx: 11.39, cy: 131.96 }, { cx: 79.99, cy: 131.96 }],
  },
  'tour-bus': {
    front: { l: [24.53, 5.55], r: [67.71, 5.7] },
    rear: { l: [11.85, 129.0], r: [80.07, 129.0] },
    sideAmber: [{ cx: 14.09, cy: 52.39 }, { cx: 77.78, cy: 52.39 }, { cx: 7.83, cy: 92.79 }, { cx: 84.17, cy: 92.79 }],
    sideRed: [{ cx: 9.13, cy: 131.75 }, { cx: 82.87, cy: 131.75 }],
  },
  'dump-truck': {
    front: { l: [33.46, 6.75], r: [58.4, 6.75] },
    rear: { l: [18.74, 134.4], r: [73.26, 134.4] },
    sideAmber: [{ cx: 20.34, cy: 52.49 }, { cx: 71.47, cy: 52.49 }, { cx: 16.06, cy: 92.98 }, { cx: 75.74, cy: 92.98 }],
    sideRed: [{ cx: 14.98, cy: 131.95 }, { cx: 76.89, cy: 131.95 }],
  },
  'wrecker': {
    front: { l: [25.16, 22.35], r: [65.6, 22.35] },
    rear: { l: [15.53, 136.5], r: [76.31, 136.5] },
    sideAmber: [{ cx: 12.18, cy: 55.39 }, { cx: 79.53, cy: 55.39 }, { cx: 8.68, cy: 94.61 }, { cx: 83.03, cy: 94.61 }],
    sideRed: [{ cx: 6.05, cy: 132.36 }, { cx: 85.65, cy: 132.36 }],
  },
};

export interface BobtailLightAnchors {
  // Fractions of the bobtail master's alpha bbox (the bobtail
  // branch's art box estimates that bbox inside the frame).
  front: LightAnchorPair;
  rear: LightAnchorPair;
}
export const BOBTAIL_LIGHT_ANCHORS: Partial<
  Record<TruckMake, BobtailLightAnchors>
> = {
  'cascadia': { front: { l: [0.237, 0.0789], r: [0.764, 0.0789] }, rear: { l: [0.44, 0.8279], r: [0.56, 0.8279] } },
  'volvo-red': { front: { l: [0.301, 0.1165], r: [0.698, 0.1165] }, rear: { l: [0.4, 0.7926], r: [0.598, 0.7926] } },
  'teal-flatbed': { front: { l: [0.317, 0.15], r: [0.6819, 0.15] }, rear: { l: [0.0839, 0.816], r: [0.9161, 0.816] } },
  'log-truck': { front: { l: [0.238, 0.16], r: [0.762, 0.16] }, rear: { l: [0.119, 0.805], r: [0.881, 0.805] } },
  'green-tanker': { front: { l: [0.222, 0.114], r: [0.702, 0.114] }, rear: { l: [0.067, 0.808], r: [0.931, 0.808] } },
  'car-hauler': { front: { l: [0.236, 0.206], r: [0.766, 0.206] }, rear: { l: [0.078, 0.817], r: [0.918, 0.817] } },
  'purple-bulk': { front: { l: [0.21, 0.2226], r: [0.832, 0.2226] }, rear: { l: [0.065, 0.7671], r: [0.93, 0.7671] } },
  'blue-doubles': { front: { l: [0.262, 0.147], r: [0.736, 0.148] }, rear: { l: [0.067, 0.807], r: [0.933, 0.807] } },
  'volvo-bw': { front: { l: [0.251, 0.0798], r: [0.748, 0.0798] }, rear: { l: [0.173, 0.7905], r: [0.827, 0.7905] } },
  'ram-hotshot': { front: { l: [0.34, 0.0373], r: [0.66, 0.0373] }, rear: { l: [0.1, 0.5255], r: [0.885, 0.5255] } },
  'pete-livestock': { front: { l: [0.234, 0.1879], r: [0.767, 0.1879] }, rear: { l: [0.067, 0.7384], r: [0.934, 0.7384] } },
  'pete-grain': { front: { l: [0.288, 0.2187], r: [0.711, 0.2187] }, rear: { l: [0.078, 0.7939], r: [0.921, 0.7939] } },
  'volvo-van': { front: { l: [0.259, 0.2604], r: [0.734, 0.2591] }, rear: { l: [0.37, 0.8096], r: [0.628, 0.8096] } },
};

// Build #89 (item 5): the Ram hotshot's bobtail art ratio,
// measured for real on its master (hidden_files/
// measure_lights89.py): canvas 1073x1209, art filling it —
// aspect 0.887. Through #88 the Ram's BOBTAIL_STACKS entry was
// null (it has no stacks), so the bobtail branch fell back to
// the generic 0.66 estimate and its art box — and everything
// riding it — floated worst of the lineup (the audit's call).
// The branch now reads this table when a make has no stack
// spec; makes WITH a spec keep their #83-measured ratio.
export const BOBTAIL_MEASURED_RATIO: Partial<Record<TruckMake, number>> = {
  'ram-hotshot': 0.887,
};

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
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number | null {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_TINY[make] ??
      GOOGLE_NAV_MARKER_TRAILER2_IMAGES_TINY[make];
    if (t) return t;
  }
  // Build #105 (item 2): at cruise the MID set wins over the
  // scale branch too — the drawn size is the tier's, and the
  // dolly step-back in map.tsx prices off the same tier.
  if (small && mid) {
    const mid105 = GOOGLE_NAV_MARKER_TRAILER2_IMAGES_MID[make];
    if (mid105) return mid105;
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
/* Build #105 (item 2): MID twins of the Google nav marker
 * records above — the cruise-tier step between SMALL (64 dp)
 * and the base/BIG family (155/172 dp), generated by
 * hidden_files/gen_mid105.py at 104 dp wide from the @3x
 * masters. Consulted by the plain selectors (and their
 * *Lit / *Brake clones) only when map.tsx passes the mid
 * flag (the tiny camera tier — highway cruise). Generated —
 * do not hand-edit; re-run the generator instead. */
/* eslint-disable @typescript-eslint/no-require-imports */

export const GOOGLE_NAV_MARKER_IMAGES_MID: Record<TruckMake, number> = {
  // Build #72: the 11 new picks' sets, composed from the
  // top-down masters at the new 92x150 dp canvas by
  // gen_markers_nav72.py. The pre-#72 truck sets (white /
  // blue / red / black / gold / silver) are retired with
  // their picks; their files stay on disk unused.
  cascadia: require('../assets/markers-nav/cascadia-mid.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-mid.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-mid.png'),
  'log-truck': require('../assets/markers-nav/log-truck-mid.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-mid.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-mid.png'),
  rv: require('../assets/markers-nav/rv-mid.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-mid.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-mid.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-mid.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-mid.png'),
  // Build #77 (item 3b): the three new picks' sets, composed
  // by gen_markers_nav77.py on the same 92x150 dp canvas.
  'pete-livestock': require('../assets/markers-nav/pete-livestock-mid.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-mid.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-mid.png'),
  // Build #83 (item 6): the new single-unit vehicles' sets,
  // composed by gen_markers_nav83.py on the same canvas.
  'tour-bus': require('../assets/markers-nav/tour-bus-mid.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-mid.png'),
  wrecker: require('../assets/markers-nav/wrecker-mid.png'),
  pacman: require('../assets/markers-nav/pacman.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_MID: Record<string, number> = {
  // Build #72: smoke twins for the nine stack trucks, baked
  // by gen_markers_nav72.py from the same stack fractions as
  // TRUCK_STACKS. The RV and the Ram Hotshot have no stacks
  // and no twin — map.tsx never asks for one (it gates the
  // swap on truckHasStacks). Load-bearing: the fallback below
  // is the CASCADIA's smoke; a missing key must never draw a
  // different truck over the driver's pick mid-swap.
  cascadia: require('../assets/markers-nav/cascadia-smoke-mid.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-mid.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-mid.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-mid.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-mid.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-mid.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-mid.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-mid.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-mid.png'),
  // Build #77 (item 3b): smoke twins for the two new
  // Peterbilts (the black Volvo van's top art shows no
  // stacks, so it has no twin — see TRUCK_STACKS).
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-mid.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-mid.png'),
  // Build #83 (item 7): the wrecker's smoke twin (stacks
  // measured on its top art — see TRUCK_STACKS).
  wrecker: require('../assets/markers-nav/wrecker-smoke-mid.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_MID: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-mid.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-mid.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-mid.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-mid.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-mid.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-mid.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-mid.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-mid.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-mid.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-mid.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-mid.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-mid.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-mid.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_MID: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-mid.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-mid.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-mid.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-mid.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-mid.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-mid.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-mid.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-mid.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-mid.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-mid.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-mid.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-mid.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-mid.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_MID: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-mid.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_MID: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-mid.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-mid.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-mid.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-mid.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-mid.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-mid.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-mid.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-mid.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-mid.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-mid.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-mid.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_MID: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-mid.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-mid.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-mid.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-mid.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-mid.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-mid.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-mid.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-mid.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-mid.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-mid.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-mid.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-mid.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-mid.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_MID: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-mid.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-mid.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-mid.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-mid.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-mid.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-mid.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-mid.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-mid.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-mid.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-mid.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-mid.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-mid.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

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
  // Build #105 (item 2): the MID flag — at cruise the
  // bobtail draws its MID set (map.tsx passes tier 'small'
  // alongside it). A make with no MID entry falls through
  // to the tier chain exactly as before.
  mid = false,
): number | null {
  if (mid) {
    const mid105 = (
      smoke
        ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_MID
        : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_MID
    )[make];
    if (mid105) return mid105;
  }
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
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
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
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_CAB_IMAGES_MID[make];
      if (mid105) return mid105;
    }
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
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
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
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_TRAILER_IMAGES_MID[make];
      if (mid105) return mid105;
    }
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
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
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
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_MID[make];
      if (mid105) return mid105;
    }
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

/* Build #94 (items 1+2): LIGHTS twins of the Google nav
 * marker records + selectors above — same keys, same fallback
 * chains, but every icon with measured lamp anchors points at
 * its `-lights` twin (head/taillight glows baked onto the art's
 * own lamp positions by hidden_files/gen_lights105.py; the
 * tail treatment was walked back a step in #105 item 8).
 * Entries without anchors (Pac-Man) keep the plain path.
 * Generated — do not hand-edit; re-run the generator instead. */
/* eslint-disable @typescript-eslint/no-require-imports */

export const GOOGLE_NAV_MARKER_IMAGES_LIGHTS: Record<TruckMake, number> = {
  // Build #72: the 11 new picks' sets, composed from the
  // top-down masters at the new 92x150 dp canvas by
  // gen_markers_nav72.py. The pre-#72 truck sets (white /
  // blue / red / black / gold / silver) are retired with
  // their picks; their files stay on disk unused.
  cascadia: require('../assets/markers-nav/cascadia-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-lights.png'),
  rv: require('../assets/markers-nav/rv-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-lights.png'),
  // Build #77 (item 3b): the three new picks' sets, composed
  // by gen_markers_nav77.py on the same 92x150 dp canvas.
  'pete-livestock': require('../assets/markers-nav/pete-livestock-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-lights.png'),
  // Build #83 (item 6): the new single-unit vehicles' sets,
  // composed by gen_markers_nav83.py on the same canvas.
  'tour-bus': require('../assets/markers-nav/tour-bus-lights.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-lights.png'),
  wrecker: require('../assets/markers-nav/wrecker-lights.png'),
  pacman: require('../assets/markers-nav/pacman.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_LIGHTS: Record<string, number> = {
  // Build #72: smoke twins for the nine stack trucks, baked
  // by gen_markers_nav72.py from the same stack fractions as
  // TRUCK_STACKS. The RV and the Ram Hotshot have no stacks
  // and no twin — map.tsx never asks for one (it gates the
  // swap on truckHasStacks). Load-bearing: the fallback below
  // is the CASCADIA's smoke; a missing key must never draw a
  // different truck over the driver's pick mid-swap.
  cascadia: require('../assets/markers-nav/cascadia-smoke-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-lights.png'),
  // Build #77 (item 3b): smoke twins for the two new
  // Peterbilts (the black Volvo van's top art shows no
  // stacks, so it has no twin — see TRUCK_STACKS).
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-lights.png'),
  // Build #83 (item 7): the wrecker's smoke twin (stacks
  // measured on its top art — see TRUCK_STACKS).
  wrecker: require('../assets/markers-nav/wrecker-smoke-lights.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-lights.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-lights.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-lights.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_SMALL_LIGHTS: Partial<Record<TruckMake, number>> = {
  cascadia: require('../assets/markers-nav/cascadia-small-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-small-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-small-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-small-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-small-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-small-lights.png'),
  rv: require('../assets/markers-nav/rv-small-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-small-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-small-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-small-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-small-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-small-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-small-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-small-lights.png'),
  // Build #83 (item 6): the new vehicles' small sets.
  'tour-bus': require('../assets/markers-nav/tour-bus-small-lights.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-small-lights.png'),
  wrecker: require('../assets/markers-nav/wrecker-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_SMALL_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-smoke-small-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-small-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-small-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-small-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-small-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-small-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-small-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-small-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-small-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-small-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-small-lights.png'),
  // Build #83 (item 7): the wrecker's small smoke twin.
  wrecker: require('../assets/markers-nav/wrecker-smoke-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-small-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-small-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-small-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-small-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-small-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-small-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-small-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-small-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-small-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-small-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-small-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-small-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-small-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-small-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-small-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-small-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-small-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-small-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-small-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-small-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-small-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-small-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-small-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-small-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_SMALL_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-small-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-small-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-small-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-small-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-small-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-small-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-small-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-small-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-small-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-small-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_LIGHTS: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-lights.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_SMALL_LIGHTS: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-small-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-small-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-small-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-lights.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_SMALL_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-small-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-small-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-lights.png'),
  // The black Volvo's cab-only bump (see TRUCK_ARTICULATION).
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-lights.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_SMALL_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-small-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-small-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-small-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-small-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer-lights.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_SMALL_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer-small-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer-small-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer-small-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-lights.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_SMALL_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-small-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-small-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-small-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_LIGHTS: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-lights.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_SMALL_LIGHTS: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_LIGHTS: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2-lights.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_SMALL_LIGHTS: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_TINY_LIGHTS: Partial<Record<TruckMake, number>> = {
  cascadia: require('../assets/markers-nav/cascadia-tiny-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-tiny-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-tiny-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-tiny-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-tiny-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-tiny-lights.png'),
  rv: require('../assets/markers-nav/rv-tiny-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-tiny-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-tiny-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-tiny-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-tiny-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-tiny-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-tiny-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-tiny-lights.png'),
  'tour-bus': require('../assets/markers-nav/tour-bus-tiny-lights.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-tiny-lights.png'),
  wrecker: require('../assets/markers-nav/wrecker-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_TINY_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-smoke-tiny-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-tiny-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-tiny-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-tiny-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-tiny-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-tiny-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-tiny-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-tiny-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-tiny-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-tiny-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-tiny-lights.png'),
  wrecker: require('../assets/markers-nav/wrecker-smoke-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_TINY_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-tiny-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-tiny-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-tiny-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-tiny-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-tiny-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-tiny-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-tiny-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-tiny-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-tiny-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-tiny-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-tiny-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-tiny-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_TINY_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-tiny-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-tiny-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-tiny-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-tiny-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-tiny-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-tiny-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-tiny-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-tiny-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-tiny-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-tiny-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-tiny-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-tiny-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_TINY_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-tiny-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-tiny-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-tiny-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-tiny-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-tiny-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-tiny-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-tiny-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-tiny-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-tiny-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-tiny-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_TINY_LIGHTS: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_TINY_LIGHTS: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-tiny-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-tiny-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-tiny-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_TINY_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-tiny-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-tiny-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_TINY_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-tiny-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-tiny-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-tiny-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-tiny-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_TINY_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer-tiny-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer-tiny-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer-tiny-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_TINY_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-tiny-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-tiny-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-tiny-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_TINY_LIGHTS: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_MID_LIGHTS: Record<TruckMake, number> = {
  // Build #72: the 11 new picks' sets, composed from the
  // top-down masters at the new 92x150 dp canvas by
  // gen_markers_nav72.py. The pre-#72 truck sets (white /
  // blue / red / black / gold / silver) are retired with
  // their picks; their files stay on disk unused.
  cascadia: require('../assets/markers-nav/cascadia-mid-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-mid-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-mid-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-mid-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-mid-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-mid-lights.png'),
  rv: require('../assets/markers-nav/rv-mid-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-mid-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-mid-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-mid-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-mid-lights.png'),
  // Build #77 (item 3b): the three new picks' sets, composed
  // by gen_markers_nav77.py on the same 92x150 dp canvas.
  'pete-livestock': require('../assets/markers-nav/pete-livestock-mid-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-mid-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-mid-lights.png'),
  // Build #83 (item 6): the new single-unit vehicles' sets,
  // composed by gen_markers_nav83.py on the same canvas.
  'tour-bus': require('../assets/markers-nav/tour-bus-mid-lights.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-mid-lights.png'),
  wrecker: require('../assets/markers-nav/wrecker-mid-lights.png'),
  pacman: require('../assets/markers-nav/pacman.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_MID_LIGHTS: Record<string, number> = {
  // Build #72: smoke twins for the nine stack trucks, baked
  // by gen_markers_nav72.py from the same stack fractions as
  // TRUCK_STACKS. The RV and the Ram Hotshot have no stacks
  // and no twin — map.tsx never asks for one (it gates the
  // swap on truckHasStacks). Load-bearing: the fallback below
  // is the CASCADIA's smoke; a missing key must never draw a
  // different truck over the driver's pick mid-swap.
  cascadia: require('../assets/markers-nav/cascadia-smoke-mid-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-mid-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-mid-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-mid-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-mid-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-mid-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-mid-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-mid-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-mid-lights.png'),
  // Build #77 (item 3b): smoke twins for the two new
  // Peterbilts (the black Volvo van's top art shows no
  // stacks, so it has no twin — see TRUCK_STACKS).
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-mid-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-mid-lights.png'),
  // Build #83 (item 7): the wrecker's smoke twin (stacks
  // measured on its top art — see TRUCK_STACKS).
  wrecker: require('../assets/markers-nav/wrecker-smoke-mid-lights.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_MID_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-mid-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-mid-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-mid-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-mid-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-mid-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-mid-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-mid-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-mid-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-mid-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-mid-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-mid-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-mid-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-mid-lights.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_MID_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-mid-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-mid-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-mid-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-mid-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-mid-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-mid-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-mid-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-mid-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-mid-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-mid-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-mid-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-mid-lights.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-mid-lights.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_MID_LIGHTS: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-mid-lights.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_MID_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-mid-lights.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-mid-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-mid-lights.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-mid-lights.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-mid-lights.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-mid-lights.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-mid-lights.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-mid-lights.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-mid-lights.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-mid-lights.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-mid-lights.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_MID_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-mid-lights.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-mid-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-mid-lights.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-mid-lights.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-mid-lights.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-mid-lights.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-mid-lights.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-mid-lights.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-mid-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-mid-lights.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-mid-lights.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-mid-lights.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-mid-lights.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_MID_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-mid-lights.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-mid-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-mid-lights.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-mid-lights.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-mid-lights.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-mid-lights.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-mid-lights.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-mid-lights.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-mid-lights.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-mid-lights.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-mid-lights.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-mid-lights.png'),
};
export const GOOGLE_NAV_MARKER_WRECKER_FLASH_IMAGES_LIGHTS: Record<
  MarkerTier,
  { plain: number; smoke: number }
> = {
  regular: {
    plain: require('../assets/markers-nav/wrecker-flash-lights.png'),
    smoke: require('../assets/markers-nav/wrecker-flash-smoke-lights.png'),
  },
  small: {
    plain: require('../assets/markers-nav/wrecker-flash-small-lights.png'),
    smoke: require('../assets/markers-nav/wrecker-flash-smoke-small-lights.png'),
  },
  tiny: {
    plain: require('../assets/markers-nav/wrecker-flash-tiny-lights.png'),
    smoke: require('../assets/markers-nav/wrecker-flash-smoke-tiny-lights.png'),
  },
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-lights.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-lights.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-lights.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-lights.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-lights.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-lights.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-lights.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-lights.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-lights.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-lights.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-lights.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_SMALL_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-small-lights.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-small-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-small-lights.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-small-lights.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-small-lights.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-small-lights.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-small-lights.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-small-lights.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-small-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-small-lights.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-small-lights.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-small-lights.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_TINY_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-tiny-lights.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-tiny-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-tiny-lights.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-tiny-lights.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-tiny-lights.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-tiny-lights.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-tiny-lights.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-tiny-lights.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-tiny-lights.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-tiny-lights.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-tiny-lights.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-tiny-lights.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-lights.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-lights.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-lights.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-lights.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-lights.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-lights.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-lights.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-lights.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-lights.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-lights.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-lights.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_SMALL_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-small-lights.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-small-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-small-lights.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-small-lights.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-small-lights.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-small-lights.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-small-lights.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-small-lights.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-small-lights.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-small-lights.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-small-lights.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_TINY_LIGHTS: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-tiny-lights.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-tiny-lights.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-tiny-lights.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-tiny-lights.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-tiny-lights.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-tiny-lights.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-tiny-lights.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-tiny-lights.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-tiny-lights.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-tiny-lights.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-tiny-lights.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-lights.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-lights.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-lights.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-lights.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_SMALL_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-small-lights.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-small-lights.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-small-lights.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_TINY_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-tiny-lights.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-tiny-lights.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-tiny-lights.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-tiny-lights.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-lights.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-lights.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-lights.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_SMALL_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-small-lights.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-small-lights.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-small-lights.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_TINY_LIGHTS: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-tiny-lights.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-tiny-lights.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-tiny-lights.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

/* *Lit selectors — identical chains over the LIGHTS records. */
export function googleNavMarkerImageLit(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag — map.tsx passes it
  // only at the cruise (tiny camera) tier, where the rig
  // now draws the 104 dp MID set instead of the 64/72 dp
  // SMALL sets (Austin's #104 verdict: still small at
  // cruise). A make with no MID entry falls through to the
  // small chain exactly as before.
  mid = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked; a
  // missing tiny key falls through to the regular logic.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_IMAGES_BIG_TINY_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_IMAGES_TINY_LIGHTS[make];
    if (t) return t;
  }
  // Build #82 (item 4): a scaled pick draws its BIG set (see
  // TRUCK_MARKER_SCALE); the big records hold only scaled
  // keys, so consulting them first is a no-op for the rest.
  if (small) {
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_IMAGES_MID_LIGHTS[make];
      if (mid105) return mid105;
    }
    return (
      GOOGLE_NAV_MARKER_IMAGES_BIG_SMALL_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_IMAGES_SMALL_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_IMAGES_SMALL_LIGHTS.cascadia ??
      GOOGLE_NAV_MARKER_IMAGES_BIG_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_IMAGES_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_IMAGES_LIGHTS.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_IMAGES_BIG_LIGHTS[make] ??
    GOOGLE_NAV_MARKER_IMAGES_LIGHTS[make] ??
    GOOGLE_NAV_MARKER_IMAGES_LIGHTS.cascadia
  );
}

export function googleNavMarkerSmokeImageLit(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_TINY_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_TINY_LIGHTS[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_SMOKE_IMAGES_MID_LIGHTS[make];
      if (mid105) return mid105;
    }
    return (
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_SMALL_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_SMALL_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_SMALL_LIGHTS.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_LIGHTS[make] ??
    GOOGLE_NAV_MARKER_SMOKE_IMAGES_LIGHTS[make] ??
    GOOGLE_NAV_MARKER_SMOKE_IMAGES_LIGHTS.cascadia
  );
}

export function googleNavMarkerCabImageLit(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_TINY_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_TINY_LIGHTS[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_CAB_IMAGES_MID_LIGHTS[make];
      if (mid105) return mid105;
    }
    return (
      GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_SMALL_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL_LIGHTS.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_LIGHTS[make] ??
    GOOGLE_NAV_MARKER_CAB_IMAGES_LIGHTS[make] ??
    GOOGLE_NAV_MARKER_CAB_IMAGES_LIGHTS.cascadia
  );
}

export function googleNavMarkerCabSmokeImageLit(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_TINY_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_TINY_LIGHTS[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_MID_LIGHTS[make];
      if (mid105) return mid105;
    }
    return (
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_SMALL_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_SMALL_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_SMALL_LIGHTS.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_LIGHTS[make] ??
    GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_LIGHTS[make] ??
    GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_LIGHTS.cascadia
  );
}

export function googleNavMarkerTrailerImageLit(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_TINY_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_TINY_LIGHTS[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_TRAILER_IMAGES_MID_LIGHTS[make];
      if (mid105) return mid105;
    }
    return (
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_SMALL_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL_LIGHTS.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_LIGHTS[make] ??
    GOOGLE_NAV_MARKER_TRAILER_IMAGES_LIGHTS[make] ??
    GOOGLE_NAV_MARKER_TRAILER_IMAGES_LIGHTS.cascadia
  );
}

export function googleNavMarkerTrailer2ImageLit(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number | null {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_TINY_LIGHTS[make] ??
      GOOGLE_NAV_MARKER_TRAILER2_IMAGES_TINY_LIGHTS[make];
    if (t) return t;
  }
  // Build #105 (item 2): at cruise the MID set wins over the
  // scale branch too — the drawn size is the tier's, and the
  // dolly step-back in map.tsx prices off the same tier.
  if (small && mid) {
    const mid105 = GOOGLE_NAV_MARKER_TRAILER2_IMAGES_MID_LIGHTS[make];
    if (mid105) return mid105;
  }
  if (truckMarkerScale(make) !== 1) {
    const big = small
      ? GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_SMALL_LIGHTS[make]
      : GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_LIGHTS[make];
    if (big) return big;
  }
  const img = small
    ? GOOGLE_NAV_MARKER_TRAILER2_IMAGES_SMALL_LIGHTS[make]
    : GOOGLE_NAV_MARKER_TRAILER2_IMAGES_LIGHTS[make];
  return img ?? null;
}

export function googleNavMarkerBobtailImageLit(
  make: TruckMake,
  tier: MarkerTier = 'regular',
  smoke = false,
  // Build #105 (item 2): the MID flag — at cruise the
  // bobtail draws its MID set (map.tsx passes tier 'small'
  // alongside it). A make with no MID entry falls through
  // to the tier chain exactly as before.
  mid = false,
): number | null {
  if (mid) {
    const mid105 = (
      smoke
        ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_MID_LIGHTS
        : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_MID_LIGHTS
    )[make];
    if (mid105) return mid105;
  }
  const big = truckMarkerScale(make) !== 1;
  const chain: (Record<string, number> | undefined)[] = smoke
    ? [
        big
          ? tier === 'tiny'
            ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_TINY_LIGHTS
            : tier === 'small'
              ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_SMALL_LIGHTS
              : GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_LIGHTS
          : undefined,
        tier === 'tiny'
          ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_TINY_LIGHTS
          : tier === 'small'
            ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_SMALL_LIGHTS
            : GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_LIGHTS,
      ]
    : [
        big
          ? tier === 'tiny'
            ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_TINY_LIGHTS
            : tier === 'small'
              ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_SMALL_LIGHTS
              : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_LIGHTS
          : undefined,
        tier === 'tiny'
          ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_TINY_LIGHTS
          : tier === 'small'
            ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_SMALL_LIGHTS
            : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_LIGHTS,
      ];
  for (const rec of chain) {
    const img = rec?.[make];
    if (img) return img;
  }
  return null;
}

export function googleNavMarkerWreckerFlashImageLit(
  tier: MarkerTier,
  smoke: boolean,
): number {
  const set = GOOGLE_NAV_MARKER_WRECKER_FLASH_IMAGES_LIGHTS[tier];
  return smoke ? set.smoke : set.plain;
}

/* Build #105 (item 9): BRAKE twins of the LIGHTS records
 * above — identical chains, but every icon points at its
 * `-brake` twin (same anchors; the tail stamps baked HOT by
 * hidden_files/gen_lights105.py). map.tsx swaps Lit -> Brake
 * while the truck is shedding speed, so the tail lights
 * flare under braking and settle back when it stops.
 * Generated — do not hand-edit; re-run the generator. */
/* eslint-disable @typescript-eslint/no-require-imports */

export const GOOGLE_NAV_MARKER_IMAGES_BRAKE: Record<TruckMake, number> = {
  // Build #72: the 11 new picks' sets, composed from the
  // top-down masters at the new 92x150 dp canvas by
  // gen_markers_nav72.py. The pre-#72 truck sets (white /
  // blue / red / black / gold / silver) are retired with
  // their picks; their files stay on disk unused.
  cascadia: require('../assets/markers-nav/cascadia-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-brake.png'),
  rv: require('../assets/markers-nav/rv-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-brake.png'),
  // Build #77 (item 3b): the three new picks' sets, composed
  // by gen_markers_nav77.py on the same 92x150 dp canvas.
  'pete-livestock': require('../assets/markers-nav/pete-livestock-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-brake.png'),
  // Build #83 (item 6): the new single-unit vehicles' sets,
  // composed by gen_markers_nav83.py on the same canvas.
  'tour-bus': require('../assets/markers-nav/tour-bus-brake.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-brake.png'),
  wrecker: require('../assets/markers-nav/wrecker-brake.png'),
  pacman: require('../assets/markers-nav/pacman.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BRAKE: Record<string, number> = {
  // Build #72: smoke twins for the nine stack trucks, baked
  // by gen_markers_nav72.py from the same stack fractions as
  // TRUCK_STACKS. The RV and the Ram Hotshot have no stacks
  // and no twin — map.tsx never asks for one (it gates the
  // swap on truckHasStacks). Load-bearing: the fallback below
  // is the CASCADIA's smoke; a missing key must never draw a
  // different truck over the driver's pick mid-swap.
  cascadia: require('../assets/markers-nav/cascadia-smoke-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-brake.png'),
  // Build #77 (item 3b): smoke twins for the two new
  // Peterbilts (the black Volvo van's top art shows no
  // stacks, so it has no twin — see TRUCK_STACKS).
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-brake.png'),
  // Build #83 (item 7): the wrecker's smoke twin (stacks
  // measured on its top art — see TRUCK_STACKS).
  wrecker: require('../assets/markers-nav/wrecker-smoke-brake.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-brake.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-brake.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-brake.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_SMALL_BRAKE: Partial<Record<TruckMake, number>> = {
  cascadia: require('../assets/markers-nav/cascadia-small-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-small-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-small-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-small-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-small-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-small-brake.png'),
  rv: require('../assets/markers-nav/rv-small-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-small-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-small-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-small-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-small-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-small-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-small-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-small-brake.png'),
  // Build #83 (item 6): the new vehicles' small sets.
  'tour-bus': require('../assets/markers-nav/tour-bus-small-brake.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-small-brake.png'),
  wrecker: require('../assets/markers-nav/wrecker-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_SMALL_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-smoke-small-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-small-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-small-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-small-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-small-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-small-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-small-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-small-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-small-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-small-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-small-brake.png'),
  // Build #83 (item 7): the wrecker's small smoke twin.
  wrecker: require('../assets/markers-nav/wrecker-smoke-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-small-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-small-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-small-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-small-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-small-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-small-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-small-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-small-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-small-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-small-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-small-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-small-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-small-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-small-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-small-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-small-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-small-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-small-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-small-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-small-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-small-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-small-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-small-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-small-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_SMALL_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-small-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-small-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-small-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-small-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-small-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-small-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-small-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-small-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-small-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-small-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_BRAKE: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-brake.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_SMALL_BRAKE: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-small-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-small-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-small-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-brake.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_SMALL_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-small-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-small-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-brake.png'),
  // The black Volvo's cab-only bump (see TRUCK_ARTICULATION).
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-brake.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_SMALL_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-small-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-small-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-small-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-small-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer-brake.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_SMALL_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer-small-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer-small-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer-small-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-brake.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_SMALL_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-small-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-small-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-small-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BRAKE: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-brake.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_SMALL_BRAKE: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_BRAKE: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2-brake.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_SMALL_BRAKE: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_TINY_BRAKE: Partial<Record<TruckMake, number>> = {
  cascadia: require('../assets/markers-nav/cascadia-tiny-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-tiny-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-tiny-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-tiny-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-tiny-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-tiny-brake.png'),
  rv: require('../assets/markers-nav/rv-tiny-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-tiny-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-tiny-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-tiny-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-tiny-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-tiny-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-tiny-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-tiny-brake.png'),
  'tour-bus': require('../assets/markers-nav/tour-bus-tiny-brake.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-tiny-brake.png'),
  wrecker: require('../assets/markers-nav/wrecker-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_TINY_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-smoke-tiny-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-tiny-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-tiny-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-tiny-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-tiny-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-tiny-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-tiny-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-tiny-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-tiny-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-tiny-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-tiny-brake.png'),
  wrecker: require('../assets/markers-nav/wrecker-smoke-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_TINY_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-tiny-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-tiny-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-tiny-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-tiny-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-tiny-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-tiny-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-tiny-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-tiny-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-tiny-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-tiny-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-tiny-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-tiny-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_TINY_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-tiny-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-tiny-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-tiny-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-tiny-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-tiny-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-tiny-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-tiny-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-tiny-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-tiny-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-tiny-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-tiny-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-tiny-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_TINY_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-tiny-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-tiny-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-tiny-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-tiny-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-tiny-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-tiny-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-tiny-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-tiny-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-tiny-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-tiny-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_TINY_BRAKE: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_TINY_BRAKE: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-tiny-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-tiny-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-tiny-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_TINY_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-tiny-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-tiny-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_TINY_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-tiny-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-tiny-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-tiny-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-tiny-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_TINY_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer-tiny-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer-tiny-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer-tiny-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_TINY_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-tiny-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-tiny-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-tiny-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_TINY_BRAKE: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_MID_BRAKE: Record<TruckMake, number> = {
  // Build #72: the 11 new picks' sets, composed from the
  // top-down masters at the new 92x150 dp canvas by
  // gen_markers_nav72.py. The pre-#72 truck sets (white /
  // blue / red / black / gold / silver) are retired with
  // their picks; their files stay on disk unused.
  cascadia: require('../assets/markers-nav/cascadia-mid-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-mid-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-mid-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-mid-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-mid-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-mid-brake.png'),
  rv: require('../assets/markers-nav/rv-mid-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-mid-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-mid-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-mid-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-mid-brake.png'),
  // Build #77 (item 3b): the three new picks' sets, composed
  // by gen_markers_nav77.py on the same 92x150 dp canvas.
  'pete-livestock': require('../assets/markers-nav/pete-livestock-mid-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-mid-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-mid-brake.png'),
  // Build #83 (item 6): the new single-unit vehicles' sets,
  // composed by gen_markers_nav83.py on the same canvas.
  'tour-bus': require('../assets/markers-nav/tour-bus-mid-brake.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-mid-brake.png'),
  wrecker: require('../assets/markers-nav/wrecker-mid-brake.png'),
  pacman: require('../assets/markers-nav/pacman.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_MID_BRAKE: Record<string, number> = {
  // Build #72: smoke twins for the nine stack trucks, baked
  // by gen_markers_nav72.py from the same stack fractions as
  // TRUCK_STACKS. The RV and the Ram Hotshot have no stacks
  // and no twin — map.tsx never asks for one (it gates the
  // swap on truckHasStacks). Load-bearing: the fallback below
  // is the CASCADIA's smoke; a missing key must never draw a
  // different truck over the driver's pick mid-swap.
  cascadia: require('../assets/markers-nav/cascadia-smoke-mid-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-mid-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-mid-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-mid-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-mid-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-mid-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-mid-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-mid-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-mid-brake.png'),
  // Build #77 (item 3b): smoke twins for the two new
  // Peterbilts (the black Volvo van's top art shows no
  // stacks, so it has no twin — see TRUCK_STACKS).
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-mid-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-mid-brake.png'),
  // Build #83 (item 7): the wrecker's smoke twin (stacks
  // measured on its top art — see TRUCK_STACKS).
  wrecker: require('../assets/markers-nav/wrecker-smoke-mid-brake.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_MID_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-mid-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-mid-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-mid-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-mid-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-mid-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-mid-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-mid-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-mid-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-mid-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-mid-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-mid-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-mid-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-mid-brake.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_MID_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-mid-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-mid-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-mid-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-mid-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-mid-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-mid-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-mid-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-mid-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-mid-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-mid-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-mid-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-mid-brake.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-mid-brake.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_MID_BRAKE: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-mid-brake.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_MID_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-mid-brake.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-mid-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-mid-brake.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-mid-brake.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-mid-brake.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-mid-brake.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-mid-brake.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-mid-brake.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-mid-brake.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-mid-brake.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-mid-brake.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_MID_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-mid-brake.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-mid-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-mid-brake.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-mid-brake.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-mid-brake.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-mid-brake.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-mid-brake.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-mid-brake.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-mid-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-mid-brake.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-mid-brake.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-mid-brake.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-mid-brake.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_MID_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-mid-brake.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-mid-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-mid-brake.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-mid-brake.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-mid-brake.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-mid-brake.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-mid-brake.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-mid-brake.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-mid-brake.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-mid-brake.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-mid-brake.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-mid-brake.png'),
};
export const GOOGLE_NAV_MARKER_WRECKER_FLASH_IMAGES_BRAKE: Record<
  MarkerTier,
  { plain: number; smoke: number }
> = {
  regular: {
    plain: require('../assets/markers-nav/wrecker-flash-brake.png'),
    smoke: require('../assets/markers-nav/wrecker-flash-smoke-brake.png'),
  },
  small: {
    plain: require('../assets/markers-nav/wrecker-flash-small-brake.png'),
    smoke: require('../assets/markers-nav/wrecker-flash-smoke-small-brake.png'),
  },
  tiny: {
    plain: require('../assets/markers-nav/wrecker-flash-tiny-brake.png'),
    smoke: require('../assets/markers-nav/wrecker-flash-smoke-tiny-brake.png'),
  },
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-brake.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-brake.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-brake.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-brake.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-brake.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-brake.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-brake.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-brake.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-brake.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-brake.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-brake.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_SMALL_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-small-brake.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-small-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-small-brake.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-small-brake.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-small-brake.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-small-brake.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-small-brake.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-small-brake.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-small-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-small-brake.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-small-brake.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-small-brake.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_TINY_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-tiny-brake.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-tiny-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-tiny-brake.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-tiny-brake.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-tiny-brake.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-tiny-brake.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-tiny-brake.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-tiny-brake.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-tiny-brake.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-tiny-brake.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-tiny-brake.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-tiny-brake.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-brake.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-brake.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-brake.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-brake.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-brake.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-brake.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-brake.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-brake.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-brake.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-brake.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-brake.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_SMALL_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-small-brake.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-small-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-small-brake.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-small-brake.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-small-brake.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-small-brake.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-small-brake.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-small-brake.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-small-brake.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-small-brake.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-small-brake.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_TINY_BRAKE: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-tiny-brake.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-tiny-brake.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-tiny-brake.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-tiny-brake.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-tiny-brake.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-tiny-brake.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-tiny-brake.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-tiny-brake.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-tiny-brake.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-tiny-brake.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-tiny-brake.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-brake.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-brake.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-brake.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-brake.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_SMALL_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-small-brake.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-small-brake.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-small-brake.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_TINY_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-tiny-brake.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-tiny-brake.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-tiny-brake.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-tiny-brake.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-brake.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-brake.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-brake.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_SMALL_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-small-brake.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-small-brake.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-small-brake.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_TINY_BRAKE: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-tiny-brake.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-tiny-brake.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-tiny-brake.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

/* *Brake selectors — identical chains over the BRAKE records. */
export function googleNavMarkerImageBrake(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag — map.tsx passes it
  // only at the cruise (tiny camera) tier, where the rig
  // now draws the 104 dp MID set instead of the 64/72 dp
  // SMALL sets (Austin's #104 verdict: still small at
  // cruise). A make with no MID entry falls through to the
  // small chain exactly as before.
  mid = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked; a
  // missing tiny key falls through to the regular logic.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_IMAGES_BIG_TINY_BRAKE[make] ??
      GOOGLE_NAV_MARKER_IMAGES_TINY_BRAKE[make];
    if (t) return t;
  }
  // Build #82 (item 4): a scaled pick draws its BIG set (see
  // TRUCK_MARKER_SCALE); the big records hold only scaled
  // keys, so consulting them first is a no-op for the rest.
  if (small) {
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_IMAGES_MID_BRAKE[make];
      if (mid105) return mid105;
    }
    return (
      GOOGLE_NAV_MARKER_IMAGES_BIG_SMALL_BRAKE[make] ??
      GOOGLE_NAV_MARKER_IMAGES_SMALL_BRAKE[make] ??
      GOOGLE_NAV_MARKER_IMAGES_SMALL_BRAKE.cascadia ??
      GOOGLE_NAV_MARKER_IMAGES_BIG_BRAKE[make] ??
      GOOGLE_NAV_MARKER_IMAGES_BRAKE[make] ??
      GOOGLE_NAV_MARKER_IMAGES_BRAKE.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_IMAGES_BIG_BRAKE[make] ??
    GOOGLE_NAV_MARKER_IMAGES_BRAKE[make] ??
    GOOGLE_NAV_MARKER_IMAGES_BRAKE.cascadia
  );
}

export function googleNavMarkerSmokeImageBrake(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_TINY_BRAKE[make] ??
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_TINY_BRAKE[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_SMOKE_IMAGES_MID_BRAKE[make];
      if (mid105) return mid105;
    }
    return (
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_SMALL_BRAKE[make] ??
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_SMALL_BRAKE[make] ??
      GOOGLE_NAV_MARKER_SMOKE_IMAGES_SMALL_BRAKE.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_BRAKE[make] ??
    GOOGLE_NAV_MARKER_SMOKE_IMAGES_BRAKE[make] ??
    GOOGLE_NAV_MARKER_SMOKE_IMAGES_BRAKE.cascadia
  );
}

export function googleNavMarkerCabImageBrake(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_TINY_BRAKE[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_TINY_BRAKE[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_CAB_IMAGES_MID_BRAKE[make];
      if (mid105) return mid105;
    }
    return (
      GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_SMALL_BRAKE[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL_BRAKE[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL_BRAKE.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_BRAKE[make] ??
    GOOGLE_NAV_MARKER_CAB_IMAGES_BRAKE[make] ??
    GOOGLE_NAV_MARKER_CAB_IMAGES_BRAKE.cascadia
  );
}

export function googleNavMarkerCabSmokeImageBrake(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_TINY_BRAKE[make] ??
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_TINY_BRAKE[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_MID_BRAKE[make];
      if (mid105) return mid105;
    }
    return (
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_SMALL_BRAKE[make] ??
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_SMALL_BRAKE[make] ??
      GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_SMALL_BRAKE.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_BRAKE[make] ??
    GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BRAKE[make] ??
    GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BRAKE.cascadia
  );
}

export function googleNavMarkerTrailerImageBrake(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_TINY_BRAKE[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_TINY_BRAKE[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_TRAILER_IMAGES_MID_BRAKE[make];
      if (mid105) return mid105;
    }
    return (
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_SMALL_BRAKE[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL_BRAKE[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL_BRAKE.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_BRAKE[make] ??
    GOOGLE_NAV_MARKER_TRAILER_IMAGES_BRAKE[make] ??
    GOOGLE_NAV_MARKER_TRAILER_IMAGES_BRAKE.cascadia
  );
}

export function googleNavMarkerTrailer2ImageBrake(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number | null {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_TINY_BRAKE[make] ??
      GOOGLE_NAV_MARKER_TRAILER2_IMAGES_TINY_BRAKE[make];
    if (t) return t;
  }
  // Build #105 (item 2): at cruise the MID set wins over the
  // scale branch too — the drawn size is the tier's, and the
  // dolly step-back in map.tsx prices off the same tier.
  if (small && mid) {
    const mid105 = GOOGLE_NAV_MARKER_TRAILER2_IMAGES_MID_BRAKE[make];
    if (mid105) return mid105;
  }
  if (truckMarkerScale(make) !== 1) {
    const big = small
      ? GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_SMALL_BRAKE[make]
      : GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_BRAKE[make];
    if (big) return big;
  }
  const img = small
    ? GOOGLE_NAV_MARKER_TRAILER2_IMAGES_SMALL_BRAKE[make]
    : GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BRAKE[make];
  return img ?? null;
}

export function googleNavMarkerBobtailImageBrake(
  make: TruckMake,
  tier: MarkerTier = 'regular',
  smoke = false,
  // Build #105 (item 2): the MID flag — at cruise the
  // bobtail draws its MID set (map.tsx passes tier 'small'
  // alongside it). A make with no MID entry falls through
  // to the tier chain exactly as before.
  mid = false,
): number | null {
  if (mid) {
    const mid105 = (
      smoke
        ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_MID_BRAKE
        : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_MID_BRAKE
    )[make];
    if (mid105) return mid105;
  }
  const big = truckMarkerScale(make) !== 1;
  const chain: (Record<string, number> | undefined)[] = smoke
    ? [
        big
          ? tier === 'tiny'
            ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_TINY_BRAKE
            : tier === 'small'
              ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_SMALL_BRAKE
              : GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_BRAKE
          : undefined,
        tier === 'tiny'
          ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_TINY_BRAKE
          : tier === 'small'
            ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_SMALL_BRAKE
            : GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BRAKE,
      ]
    : [
        big
          ? tier === 'tiny'
            ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_TINY_BRAKE
            : tier === 'small'
              ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_SMALL_BRAKE
              : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_BRAKE
          : undefined,
        tier === 'tiny'
          ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_TINY_BRAKE
          : tier === 'small'
            ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_SMALL_BRAKE
            : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BRAKE,
      ];
  for (const rec of chain) {
    const img = rec?.[make];
    if (img) return img;
  }
  return null;
}

export function googleNavMarkerWreckerFlashImageBrake(
  tier: MarkerTier,
  smoke: boolean,
): number {
  const set = GOOGLE_NAV_MARKER_WRECKER_FLASH_IMAGES_BRAKE[tier];
  return smoke ? set.smoke : set.plain;
}

/* Build #105 (items 8/9 addition, Austin, Dec 22, 2026,
 * 8:46 PM CT): BLINK twins of the Google nav marker records
 * — `-blinkl` / `-blinkr` icons (one tail HOT at the brake
 * bake, the other at the running bake; gen_blink105.py),
 * so the rig's own tail light blinks on the turning side in
 * time with the turn signal. With the LIGHTS (both running)
 * and BRAKE (both hot) families, the display composes every
 * rear state, including brake+turn (non-signal side stays
 * hot). Generated — do not hand-edit; re-run the generator. */
/* eslint-disable @typescript-eslint/no-require-imports */

export const GOOGLE_NAV_MARKER_IMAGES_BLINKL: Record<TruckMake, number> = {
  // Build #72: the 11 new picks' sets, composed from the
  // top-down masters at the new 92x150 dp canvas by
  // gen_markers_nav72.py. The pre-#72 truck sets (white /
  // blue / red / black / gold / silver) are retired with
  // their picks; their files stay on disk unused.
  cascadia: require('../assets/markers-nav/cascadia-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-blinkl.png'),
  rv: require('../assets/markers-nav/rv-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-blinkl.png'),
  // Build #77 (item 3b): the three new picks' sets, composed
  // by gen_markers_nav77.py on the same 92x150 dp canvas.
  'pete-livestock': require('../assets/markers-nav/pete-livestock-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-blinkl.png'),
  // Build #83 (item 6): the new single-unit vehicles' sets,
  // composed by gen_markers_nav83.py on the same canvas.
  'tour-bus': require('../assets/markers-nav/tour-bus-blinkl.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-blinkl.png'),
  wrecker: require('../assets/markers-nav/wrecker-blinkl.png'),
  pacman: require('../assets/markers-nav/pacman.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BLINKL: Record<string, number> = {
  // Build #72: smoke twins for the nine stack trucks, baked
  // by gen_markers_nav72.py from the same stack fractions as
  // TRUCK_STACKS. The RV and the Ram Hotshot have no stacks
  // and no twin — map.tsx never asks for one (it gates the
  // swap on truckHasStacks). Load-bearing: the fallback below
  // is the CASCADIA's smoke; a missing key must never draw a
  // different truck over the driver's pick mid-swap.
  cascadia: require('../assets/markers-nav/cascadia-smoke-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-blinkl.png'),
  // Build #77 (item 3b): smoke twins for the two new
  // Peterbilts (the black Volvo van's top art shows no
  // stacks, so it has no twin — see TRUCK_STACKS).
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-blinkl.png'),
  // Build #83 (item 7): the wrecker's smoke twin (stacks
  // measured on its top art — see TRUCK_STACKS).
  wrecker: require('../assets/markers-nav/wrecker-smoke-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_SMALL_BLINKL: Partial<Record<TruckMake, number>> = {
  cascadia: require('../assets/markers-nav/cascadia-small-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-small-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-small-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-small-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-small-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-small-blinkl.png'),
  rv: require('../assets/markers-nav/rv-small-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-small-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-small-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-small-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-small-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-small-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-small-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-small-blinkl.png'),
  // Build #83 (item 6): the new vehicles' small sets.
  'tour-bus': require('../assets/markers-nav/tour-bus-small-blinkl.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-small-blinkl.png'),
  wrecker: require('../assets/markers-nav/wrecker-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_SMALL_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-smoke-small-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-small-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-small-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-small-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-small-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-small-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-small-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-small-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-small-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-small-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-small-blinkl.png'),
  // Build #83 (item 7): the wrecker's small smoke twin.
  wrecker: require('../assets/markers-nav/wrecker-smoke-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-small-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-small-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-small-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-small-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-small-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-small-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-small-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-small-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-small-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-small-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-small-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-small-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-small-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-small-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-small-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-small-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-small-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-small-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-small-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-small-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-small-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-small-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-small-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-small-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_SMALL_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-small-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-small-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-small-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-small-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-small-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-small-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-small-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-small-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-small-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-small-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_BLINKL: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_SMALL_BLINKL: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-small-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-small-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-small-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_SMALL_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-small-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-small-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-blinkl.png'),
  // The black Volvo's cab-only bump (see TRUCK_ARTICULATION).
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_SMALL_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-small-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-small-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-small-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-small-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_SMALL_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer-small-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer-small-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer-small-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_SMALL_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-small-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-small-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-small-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BLINKL: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_SMALL_BLINKL: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_BLINKL: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_SMALL_BLINKL: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_TINY_BLINKL: Partial<Record<TruckMake, number>> = {
  cascadia: require('../assets/markers-nav/cascadia-tiny-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-tiny-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-tiny-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-tiny-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-tiny-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-tiny-blinkl.png'),
  rv: require('../assets/markers-nav/rv-tiny-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-tiny-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-tiny-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-tiny-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-tiny-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-tiny-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-tiny-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-tiny-blinkl.png'),
  'tour-bus': require('../assets/markers-nav/tour-bus-tiny-blinkl.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-tiny-blinkl.png'),
  wrecker: require('../assets/markers-nav/wrecker-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_TINY_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-smoke-tiny-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-tiny-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-tiny-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-tiny-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-tiny-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-tiny-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-tiny-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-tiny-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-tiny-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-tiny-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-tiny-blinkl.png'),
  wrecker: require('../assets/markers-nav/wrecker-smoke-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_TINY_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-tiny-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-tiny-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-tiny-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-tiny-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-tiny-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-tiny-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-tiny-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-tiny-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-tiny-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-tiny-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-tiny-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-tiny-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_TINY_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-tiny-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-tiny-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-tiny-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-tiny-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-tiny-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-tiny-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-tiny-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-tiny-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-tiny-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-tiny-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-tiny-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-tiny-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_TINY_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-tiny-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-tiny-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-tiny-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-tiny-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-tiny-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-tiny-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-tiny-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-tiny-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-tiny-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-tiny-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_TINY_BLINKL: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_TINY_BLINKL: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-tiny-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-tiny-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-tiny-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_TINY_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-tiny-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-tiny-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_TINY_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-tiny-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-tiny-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-tiny-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-tiny-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_TINY_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer-tiny-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer-tiny-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer-tiny-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_TINY_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-tiny-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-tiny-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-tiny-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_TINY_BLINKL: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_MID_BLINKL: Record<TruckMake, number> = {
  // Build #72: the 11 new picks' sets, composed from the
  // top-down masters at the new 92x150 dp canvas by
  // gen_markers_nav72.py. The pre-#72 truck sets (white /
  // blue / red / black / gold / silver) are retired with
  // their picks; their files stay on disk unused.
  cascadia: require('../assets/markers-nav/cascadia-mid-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-mid-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-mid-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-mid-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-mid-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-mid-blinkl.png'),
  rv: require('../assets/markers-nav/rv-mid-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-mid-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-mid-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-mid-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-mid-blinkl.png'),
  // Build #77 (item 3b): the three new picks' sets, composed
  // by gen_markers_nav77.py on the same 92x150 dp canvas.
  'pete-livestock': require('../assets/markers-nav/pete-livestock-mid-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-mid-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-mid-blinkl.png'),
  // Build #83 (item 6): the new single-unit vehicles' sets,
  // composed by gen_markers_nav83.py on the same canvas.
  'tour-bus': require('../assets/markers-nav/tour-bus-mid-blinkl.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-mid-blinkl.png'),
  wrecker: require('../assets/markers-nav/wrecker-mid-blinkl.png'),
  pacman: require('../assets/markers-nav/pacman.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_MID_BLINKL: Record<string, number> = {
  // Build #72: smoke twins for the nine stack trucks, baked
  // by gen_markers_nav72.py from the same stack fractions as
  // TRUCK_STACKS. The RV and the Ram Hotshot have no stacks
  // and no twin — map.tsx never asks for one (it gates the
  // swap on truckHasStacks). Load-bearing: the fallback below
  // is the CASCADIA's smoke; a missing key must never draw a
  // different truck over the driver's pick mid-swap.
  cascadia: require('../assets/markers-nav/cascadia-smoke-mid-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-mid-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-mid-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-mid-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-mid-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-mid-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-mid-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-mid-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-mid-blinkl.png'),
  // Build #77 (item 3b): smoke twins for the two new
  // Peterbilts (the black Volvo van's top art shows no
  // stacks, so it has no twin — see TRUCK_STACKS).
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-mid-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-mid-blinkl.png'),
  // Build #83 (item 7): the wrecker's smoke twin (stacks
  // measured on its top art — see TRUCK_STACKS).
  wrecker: require('../assets/markers-nav/wrecker-smoke-mid-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_MID_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-mid-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-mid-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-mid-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-mid-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-mid-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-mid-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-mid-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-mid-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-mid-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-mid-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-mid-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-mid-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-mid-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_MID_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-mid-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-mid-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-mid-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-mid-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-mid-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-mid-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-mid-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-mid-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-mid-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-mid-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-mid-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-mid-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-mid-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_MID_BLINKL: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-mid-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_MID_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-mid-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-mid-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-mid-blinkl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-mid-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-mid-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-mid-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-mid-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-mid-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-mid-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-mid-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-mid-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_MID_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-mid-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-mid-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-mid-blinkl.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-mid-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-mid-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-mid-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-mid-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-mid-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-mid-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-mid-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-mid-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-mid-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-mid-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_MID_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-mid-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-mid-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-mid-blinkl.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-mid-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-mid-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-mid-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-mid-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-mid-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-mid-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-mid-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-mid-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-mid-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-blinkl.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_SMALL_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-small-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-small-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-small-blinkl.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-small-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-small-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-small-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-small-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-small-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-small-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-small-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-small-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-small-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_TINY_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-tiny-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-tiny-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-tiny-blinkl.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-tiny-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-tiny-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-tiny-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-tiny-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-tiny-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-tiny-blinkl.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-tiny-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-tiny-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-tiny-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-blinkl.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_SMALL_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-small-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-small-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-small-blinkl.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-small-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-small-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-small-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-small-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-small-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-small-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-small-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-small-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_TINY_BLINKL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-tiny-blinkl.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-tiny-blinkl.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-tiny-blinkl.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-tiny-blinkl.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-tiny-blinkl.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-tiny-blinkl.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-tiny-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-tiny-blinkl.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-tiny-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-tiny-blinkl.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-tiny-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_SMALL_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-small-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-small-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-small-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_TINY_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-tiny-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-tiny-blinkl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-tiny-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_SMALL_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-small-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-small-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-small-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_TINY_BLINKL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-tiny-blinkl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-tiny-blinkl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-tiny-blinkl.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BLINKR: Record<TruckMake, number> = {
  // Build #72: the 11 new picks' sets, composed from the
  // top-down masters at the new 92x150 dp canvas by
  // gen_markers_nav72.py. The pre-#72 truck sets (white /
  // blue / red / black / gold / silver) are retired with
  // their picks; their files stay on disk unused.
  cascadia: require('../assets/markers-nav/cascadia-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-blinkr.png'),
  rv: require('../assets/markers-nav/rv-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-blinkr.png'),
  // Build #77 (item 3b): the three new picks' sets, composed
  // by gen_markers_nav77.py on the same 92x150 dp canvas.
  'pete-livestock': require('../assets/markers-nav/pete-livestock-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-blinkr.png'),
  // Build #83 (item 6): the new single-unit vehicles' sets,
  // composed by gen_markers_nav83.py on the same canvas.
  'tour-bus': require('../assets/markers-nav/tour-bus-blinkr.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-blinkr.png'),
  wrecker: require('../assets/markers-nav/wrecker-blinkr.png'),
  pacman: require('../assets/markers-nav/pacman.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BLINKR: Record<string, number> = {
  // Build #72: smoke twins for the nine stack trucks, baked
  // by gen_markers_nav72.py from the same stack fractions as
  // TRUCK_STACKS. The RV and the Ram Hotshot have no stacks
  // and no twin — map.tsx never asks for one (it gates the
  // swap on truckHasStacks). Load-bearing: the fallback below
  // is the CASCADIA's smoke; a missing key must never draw a
  // different truck over the driver's pick mid-swap.
  cascadia: require('../assets/markers-nav/cascadia-smoke-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-blinkr.png'),
  // Build #77 (item 3b): smoke twins for the two new
  // Peterbilts (the black Volvo van's top art shows no
  // stacks, so it has no twin — see TRUCK_STACKS).
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-blinkr.png'),
  // Build #83 (item 7): the wrecker's smoke twin (stacks
  // measured on its top art — see TRUCK_STACKS).
  wrecker: require('../assets/markers-nav/wrecker-smoke-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_SMALL_BLINKR: Partial<Record<TruckMake, number>> = {
  cascadia: require('../assets/markers-nav/cascadia-small-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-small-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-small-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-small-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-small-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-small-blinkr.png'),
  rv: require('../assets/markers-nav/rv-small-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-small-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-small-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-small-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-small-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-small-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-small-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-small-blinkr.png'),
  // Build #83 (item 6): the new vehicles' small sets.
  'tour-bus': require('../assets/markers-nav/tour-bus-small-blinkr.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-small-blinkr.png'),
  wrecker: require('../assets/markers-nav/wrecker-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_SMALL_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-smoke-small-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-small-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-small-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-small-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-small-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-small-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-small-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-small-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-small-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-small-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-small-blinkr.png'),
  // Build #83 (item 7): the wrecker's small smoke twin.
  wrecker: require('../assets/markers-nav/wrecker-smoke-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-small-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-small-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-small-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-small-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-small-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-small-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-small-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-small-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-small-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-small-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-small-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-small-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-small-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-small-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-small-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-small-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-small-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-small-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-small-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-small-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-small-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-small-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-small-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-small-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_SMALL_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-small-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-small-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-small-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-small-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-small-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-small-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-small-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-small-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-small-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-small-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_BLINKR: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_SMALL_BLINKR: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-small-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-small-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-small-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_SMALL_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-small-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-small-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-blinkr.png'),
  // The black Volvo's cab-only bump (see TRUCK_ARTICULATION).
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_SMALL_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-small-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-small-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-small-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-small-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_SMALL_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer-small-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer-small-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer-small-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_SMALL_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-small-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-small-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-small-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BLINKR: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_SMALL_BLINKR: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_BLINKR: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_SMALL_BLINKR: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_TINY_BLINKR: Partial<Record<TruckMake, number>> = {
  cascadia: require('../assets/markers-nav/cascadia-tiny-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-tiny-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-tiny-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-tiny-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-tiny-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-tiny-blinkr.png'),
  rv: require('../assets/markers-nav/rv-tiny-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-tiny-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-tiny-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-tiny-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-tiny-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-tiny-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-tiny-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-tiny-blinkr.png'),
  'tour-bus': require('../assets/markers-nav/tour-bus-tiny-blinkr.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-tiny-blinkr.png'),
  wrecker: require('../assets/markers-nav/wrecker-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_TINY_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-smoke-tiny-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-tiny-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-tiny-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-tiny-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-tiny-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-tiny-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-tiny-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-tiny-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-tiny-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-tiny-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-tiny-blinkr.png'),
  wrecker: require('../assets/markers-nav/wrecker-smoke-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_TINY_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-tiny-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-tiny-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-tiny-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-tiny-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-tiny-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-tiny-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-tiny-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-tiny-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-tiny-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-tiny-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-tiny-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-tiny-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_TINY_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-tiny-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-tiny-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-tiny-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-tiny-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-tiny-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-tiny-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-tiny-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-tiny-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-tiny-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-tiny-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-tiny-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-tiny-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_TINY_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-tiny-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-tiny-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-tiny-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-tiny-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-tiny-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-tiny-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-tiny-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-tiny-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-tiny-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-tiny-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_TINY_BLINKR: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_TINY_BLINKR: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-tiny-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-tiny-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-tiny-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_TINY_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-tiny-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-tiny-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_TINY_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-tiny-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-tiny-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-tiny-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-tiny-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_TINY_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-trailer-tiny-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer-tiny-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-trailer-tiny-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-trailer-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_TINY_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-tiny-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-tiny-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-tiny-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_TINY_BLINKR: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-trailer2-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_MID_BLINKR: Record<TruckMake, number> = {
  // Build #72: the 11 new picks' sets, composed from the
  // top-down masters at the new 92x150 dp canvas by
  // gen_markers_nav72.py. The pre-#72 truck sets (white /
  // blue / red / black / gold / silver) are retired with
  // their picks; their files stay on disk unused.
  cascadia: require('../assets/markers-nav/cascadia-mid-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-mid-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-mid-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-mid-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-mid-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-mid-blinkr.png'),
  rv: require('../assets/markers-nav/rv-mid-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-mid-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-mid-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-mid-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-mid-blinkr.png'),
  // Build #77 (item 3b): the three new picks' sets, composed
  // by gen_markers_nav77.py on the same 92x150 dp canvas.
  'pete-livestock': require('../assets/markers-nav/pete-livestock-mid-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-mid-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-mid-blinkr.png'),
  // Build #83 (item 6): the new single-unit vehicles' sets,
  // composed by gen_markers_nav83.py on the same canvas.
  'tour-bus': require('../assets/markers-nav/tour-bus-mid-blinkr.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-mid-blinkr.png'),
  wrecker: require('../assets/markers-nav/wrecker-mid-blinkr.png'),
  pacman: require('../assets/markers-nav/pacman.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_MID_BLINKR: Record<string, number> = {
  // Build #72: smoke twins for the nine stack trucks, baked
  // by gen_markers_nav72.py from the same stack fractions as
  // TRUCK_STACKS. The RV and the Ram Hotshot have no stacks
  // and no twin — map.tsx never asks for one (it gates the
  // swap on truckHasStacks). Load-bearing: the fallback below
  // is the CASCADIA's smoke; a missing key must never draw a
  // different truck over the driver's pick mid-swap.
  cascadia: require('../assets/markers-nav/cascadia-smoke-mid-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-mid-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-mid-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-mid-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-mid-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-mid-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-mid-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-mid-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-mid-blinkr.png'),
  // Build #77 (item 3b): smoke twins for the two new
  // Peterbilts (the black Volvo van's top art shows no
  // stacks, so it has no twin — see TRUCK_STACKS).
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-mid-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-mid-blinkr.png'),
  // Build #83 (item 7): the wrecker's smoke twin (stacks
  // measured on its top art — see TRUCK_STACKS).
  wrecker: require('../assets/markers-nav/wrecker-smoke-mid-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_MID_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-mid-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-mid-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-mid-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-mid-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-mid-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-mid-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-mid-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-mid-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-mid-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-mid-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-mid-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-mid-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-mid-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER_IMAGES_MID_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-trailer-mid-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-trailer-mid-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-trailer-mid-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-trailer-mid-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-trailer-mid-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-trailer-mid-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-trailer-mid-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer-mid-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-trailer-mid-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-trailer-mid-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-trailer-mid-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-trailer-mid-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-trailer-mid-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_TRAILER2_IMAGES_MID_BLINKR: Record<string, number> = {
  'blue-doubles': require('../assets/markers-nav/blue-doubles-trailer2-mid-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_MID_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-mid-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-mid-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-mid-blinkr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-mid-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-mid-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-mid-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-mid-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-mid-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-mid-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-mid-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-mid-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_MID_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-mid-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-mid-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-mid-blinkr.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-mid-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-mid-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-mid-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-mid-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-mid-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-mid-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-mid-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-mid-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-mid-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-mid-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_MID_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-mid-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-mid-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-mid-blinkr.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-mid-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-mid-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-mid-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-mid-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-mid-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-mid-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-mid-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-mid-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-mid-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-blinkr.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_SMALL_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-small-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-small-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-small-blinkr.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-small-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-small-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-small-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-small-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-small-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-small-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-small-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-small-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-small-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_TINY_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-tiny-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-tiny-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-tiny-blinkr.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-tiny-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-tiny-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-tiny-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-tiny-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-tiny-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-tiny-blinkr.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-tiny-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-tiny-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-tiny-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-blinkr.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_SMALL_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-small-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-small-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-small-blinkr.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-small-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-small-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-small-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-small-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-small-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-small-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-small-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-small-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_TINY_BLINKR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-tiny-blinkr.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-tiny-blinkr.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-tiny-blinkr.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-tiny-blinkr.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-tiny-blinkr.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-tiny-blinkr.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-tiny-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-tiny-blinkr.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-tiny-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-tiny-blinkr.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-tiny-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_SMALL_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-small-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-small-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-small-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_TINY_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-tiny-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-tiny-blinkr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-tiny-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-tiny-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_SMALL_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-small-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-small-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-small-blinkr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_TINY_BLINKR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-tiny-blinkr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-tiny-blinkr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-tiny-blinkr.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

/* *BlinkL / *BlinkR selectors — identical chains over the BLINK records. */
export function googleNavMarkerImageBlinkL(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag — map.tsx passes it
  // only at the cruise (tiny camera) tier, where the rig
  // now draws the 104 dp MID set instead of the 64/72 dp
  // SMALL sets (Austin's #104 verdict: still small at
  // cruise). A make with no MID entry falls through to the
  // small chain exactly as before.
  mid = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked; a
  // missing tiny key falls through to the regular logic.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_IMAGES_BIG_TINY_BLINKL[make] ??
      GOOGLE_NAV_MARKER_IMAGES_TINY_BLINKL[make];
    if (t) return t;
  }
  // Build #82 (item 4): a scaled pick draws its BIG set (see
  // TRUCK_MARKER_SCALE); the big records hold only scaled
  // keys, so consulting them first is a no-op for the rest.
  if (small) {
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_IMAGES_MID_BLINKL[make];
      if (mid105) return mid105;
    }
    return (
      GOOGLE_NAV_MARKER_IMAGES_BIG_SMALL_BLINKL[make] ??
      GOOGLE_NAV_MARKER_IMAGES_SMALL_BLINKL[make] ??
      GOOGLE_NAV_MARKER_IMAGES_SMALL_BLINKL.cascadia ??
      GOOGLE_NAV_MARKER_IMAGES_BIG_BLINKL[make] ??
      GOOGLE_NAV_MARKER_IMAGES_BLINKL[make] ??
      GOOGLE_NAV_MARKER_IMAGES_BLINKL.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_IMAGES_BIG_BLINKL[make] ??
    GOOGLE_NAV_MARKER_IMAGES_BLINKL[make] ??
    GOOGLE_NAV_MARKER_IMAGES_BLINKL.cascadia
  );
}

export function googleNavMarkerTrailerImageBlinkL(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_TINY_BLINKL[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_TINY_BLINKL[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_TRAILER_IMAGES_MID_BLINKL[make];
      if (mid105) return mid105;
    }
    return (
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_SMALL_BLINKL[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL_BLINKL[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL_BLINKL.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_BLINKL[make] ??
    GOOGLE_NAV_MARKER_TRAILER_IMAGES_BLINKL[make] ??
    GOOGLE_NAV_MARKER_TRAILER_IMAGES_BLINKL.cascadia
  );
}

export function googleNavMarkerTrailer2ImageBlinkL(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number | null {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_TINY_BLINKL[make] ??
      GOOGLE_NAV_MARKER_TRAILER2_IMAGES_TINY_BLINKL[make];
    if (t) return t;
  }
  // Build #105 (item 2): at cruise the MID set wins over the
  // scale branch too — the drawn size is the tier's, and the
  // dolly step-back in map.tsx prices off the same tier.
  if (small && mid) {
    const mid105 = GOOGLE_NAV_MARKER_TRAILER2_IMAGES_MID_BLINKL[make];
    if (mid105) return mid105;
  }
  if (truckMarkerScale(make) !== 1) {
    const big = small
      ? GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_SMALL_BLINKL[make]
      : GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_BLINKL[make];
    if (big) return big;
  }
  const img = small
    ? GOOGLE_NAV_MARKER_TRAILER2_IMAGES_SMALL_BLINKL[make]
    : GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BLINKL[make];
  return img ?? null;
}

export function googleNavMarkerBobtailImageBlinkL(
  make: TruckMake,
  tier: MarkerTier = 'regular',
  smoke = false,
  // Build #105 (item 2): the MID flag — at cruise the
  // bobtail draws its MID set (map.tsx passes tier 'small'
  // alongside it). A make with no MID entry falls through
  // to the tier chain exactly as before.
  mid = false,
): number | null {
  if (mid) {
    const mid105 = (
      smoke
        ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_MID_BLINKL
        : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_MID_BLINKL
    )[make];
    if (mid105) return mid105;
  }
  const big = truckMarkerScale(make) !== 1;
  const chain: (Record<string, number> | undefined)[] = smoke
    ? [
        big
          ? tier === 'tiny'
            ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_TINY_BLINKL
            : tier === 'small'
              ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_SMALL_BLINKL
              : GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_BLINKL
          : undefined,
        tier === 'tiny'
          ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_TINY_BLINKL
          : tier === 'small'
            ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_SMALL_BLINKL
            : GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BLINKL,
      ]
    : [
        big
          ? tier === 'tiny'
            ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_TINY_BLINKL
            : tier === 'small'
              ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_SMALL_BLINKL
              : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_BLINKL
          : undefined,
        tier === 'tiny'
          ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_TINY_BLINKL
          : tier === 'small'
            ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_SMALL_BLINKL
            : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BLINKL,
      ];
  for (const rec of chain) {
    const img = rec?.[make];
    if (img) return img;
  }
  return null;
}

export function googleNavMarkerImageBlinkR(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag — map.tsx passes it
  // only at the cruise (tiny camera) tier, where the rig
  // now draws the 104 dp MID set instead of the 64/72 dp
  // SMALL sets (Austin's #104 verdict: still small at
  // cruise). A make with no MID entry falls through to the
  // small chain exactly as before.
  mid = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked; a
  // missing tiny key falls through to the regular logic.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_IMAGES_BIG_TINY_BLINKR[make] ??
      GOOGLE_NAV_MARKER_IMAGES_TINY_BLINKR[make];
    if (t) return t;
  }
  // Build #82 (item 4): a scaled pick draws its BIG set (see
  // TRUCK_MARKER_SCALE); the big records hold only scaled
  // keys, so consulting them first is a no-op for the rest.
  if (small) {
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_IMAGES_MID_BLINKR[make];
      if (mid105) return mid105;
    }
    return (
      GOOGLE_NAV_MARKER_IMAGES_BIG_SMALL_BLINKR[make] ??
      GOOGLE_NAV_MARKER_IMAGES_SMALL_BLINKR[make] ??
      GOOGLE_NAV_MARKER_IMAGES_SMALL_BLINKR.cascadia ??
      GOOGLE_NAV_MARKER_IMAGES_BIG_BLINKR[make] ??
      GOOGLE_NAV_MARKER_IMAGES_BLINKR[make] ??
      GOOGLE_NAV_MARKER_IMAGES_BLINKR.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_IMAGES_BIG_BLINKR[make] ??
    GOOGLE_NAV_MARKER_IMAGES_BLINKR[make] ??
    GOOGLE_NAV_MARKER_IMAGES_BLINKR.cascadia
  );
}

export function googleNavMarkerTrailerImageBlinkR(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_TINY_BLINKR[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_TINY_BLINKR[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    if (mid) {
      const mid105 = GOOGLE_NAV_MARKER_TRAILER_IMAGES_MID_BLINKR[make];
      if (mid105) return mid105;
    }
    return (
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_SMALL_BLINKR[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL_BLINKR[make] ??
      GOOGLE_NAV_MARKER_TRAILER_IMAGES_SMALL_BLINKR.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_TRAILER_IMAGES_BIG_BLINKR[make] ??
    GOOGLE_NAV_MARKER_TRAILER_IMAGES_BLINKR[make] ??
    GOOGLE_NAV_MARKER_TRAILER_IMAGES_BLINKR.cascadia
  );
}

export function googleNavMarkerTrailer2ImageBlinkR(
  make: TruckMake,
  small = false,
  tiny = false,
  // Build #105 (item 2): the MID flag (see googleNavMarkerImage).
  mid = false,
): number | null {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_TINY_BLINKR[make] ??
      GOOGLE_NAV_MARKER_TRAILER2_IMAGES_TINY_BLINKR[make];
    if (t) return t;
  }
  // Build #105 (item 2): at cruise the MID set wins over the
  // scale branch too — the drawn size is the tier's, and the
  // dolly step-back in map.tsx prices off the same tier.
  if (small && mid) {
    const mid105 = GOOGLE_NAV_MARKER_TRAILER2_IMAGES_MID_BLINKR[make];
    if (mid105) return mid105;
  }
  if (truckMarkerScale(make) !== 1) {
    const big = small
      ? GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_SMALL_BLINKR[make]
      : GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BIG_BLINKR[make];
    if (big) return big;
  }
  const img = small
    ? GOOGLE_NAV_MARKER_TRAILER2_IMAGES_SMALL_BLINKR[make]
    : GOOGLE_NAV_MARKER_TRAILER2_IMAGES_BLINKR[make];
  return img ?? null;
}

export function googleNavMarkerBobtailImageBlinkR(
  make: TruckMake,
  tier: MarkerTier = 'regular',
  smoke = false,
  // Build #105 (item 2): the MID flag — at cruise the
  // bobtail draws its MID set (map.tsx passes tier 'small'
  // alongside it). A make with no MID entry falls through
  // to the tier chain exactly as before.
  mid = false,
): number | null {
  if (mid) {
    const mid105 = (
      smoke
        ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_MID_BLINKR
        : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_MID_BLINKR
    )[make];
    if (mid105) return mid105;
  }
  const big = truckMarkerScale(make) !== 1;
  const chain: (Record<string, number> | undefined)[] = smoke
    ? [
        big
          ? tier === 'tiny'
            ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_TINY_BLINKR
            : tier === 'small'
              ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_SMALL_BLINKR
              : GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_BLINKR
          : undefined,
        tier === 'tiny'
          ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_TINY_BLINKR
          : tier === 'small'
            ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_SMALL_BLINKR
            : GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BLINKR,
      ]
    : [
        big
          ? tier === 'tiny'
            ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_TINY_BLINKR
            : tier === 'small'
              ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_SMALL_BLINKR
              : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_BLINKR
          : undefined,
        tier === 'tiny'
          ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_TINY_BLINKR
          : tier === 'small'
            ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_SMALL_BLINKR
            : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BLINKR,
      ];
  for (const rec of chain) {
    const img = rec?.[make];
    if (img) return img;
  }
  return null;
}


/* Build #95 (item 2): TURN-ARROW twins of the Google nav
 * marker records + selectors — arrow-only canvases
 * (-arrowl / -arrowr) carrying the green LED turn arrow
 * beside the front lamp on the named side, baked by
 * hidden_files/gen_arrow95.py. The Google display overlays
 * the arrow marker on the base marker while the signal
 * window is live and the blink phase is on. Replaces the
 * #94 Sig glow families (deleted). Generated — do not
 * hand-edit; re-run the generator instead. */
/* eslint-disable @typescript-eslint/no-require-imports */

export const GOOGLE_NAV_MARKER_IMAGES_ARROWL: Record<TruckMake, number> = {
  // Build #72: the 11 new picks' sets, composed from the
  // top-down masters at the new 92x150 dp canvas by
  // gen_markers_nav72.py. The pre-#72 truck sets (white /
  // blue / red / black / gold / silver) are retired with
  // their picks; their files stay on disk unused.
  cascadia: require('../assets/markers-nav/cascadia-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-arrowl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-arrowl.png'),
  rv: require('../assets/markers-nav/rv-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-arrowl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-arrowl.png'),
  // Build #77 (item 3b): the three new picks' sets, composed
  // by gen_markers_nav77.py on the same 92x150 dp canvas.
  'pete-livestock': require('../assets/markers-nav/pete-livestock-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-arrowl.png'),
  // Build #83 (item 6): the new single-unit vehicles' sets,
  // composed by gen_markers_nav83.py on the same canvas.
  'tour-bus': require('../assets/markers-nav/tour-bus-arrowl.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-arrowl.png'),
  wrecker: require('../assets/markers-nav/wrecker-arrowl.png'),
  pacman: require('../assets/markers-nav/pacman.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_ARROWR: Record<TruckMake, number> = {
  // Build #72: the 11 new picks' sets, composed from the
  // top-down masters at the new 92x150 dp canvas by
  // gen_markers_nav72.py. The pre-#72 truck sets (white /
  // blue / red / black / gold / silver) are retired with
  // their picks; their files stay on disk unused.
  cascadia: require('../assets/markers-nav/cascadia-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-arrowr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-arrowr.png'),
  rv: require('../assets/markers-nav/rv-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-arrowr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-arrowr.png'),
  // Build #77 (item 3b): the three new picks' sets, composed
  // by gen_markers_nav77.py on the same 92x150 dp canvas.
  'pete-livestock': require('../assets/markers-nav/pete-livestock-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-arrowr.png'),
  // Build #83 (item 6): the new single-unit vehicles' sets,
  // composed by gen_markers_nav83.py on the same canvas.
  'tour-bus': require('../assets/markers-nav/tour-bus-arrowr.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-arrowr.png'),
  wrecker: require('../assets/markers-nav/wrecker-arrowr.png'),
  pacman: require('../assets/markers-nav/pacman.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_ARROWL: Record<string, number> = {
  // Build #72: smoke twins for the nine stack trucks, baked
  // by gen_markers_nav72.py from the same stack fractions as
  // TRUCK_STACKS. The RV and the Ram Hotshot have no stacks
  // and no twin — map.tsx never asks for one (it gates the
  // swap on truckHasStacks). Load-bearing: the fallback below
  // is the CASCADIA's smoke; a missing key must never draw a
  // different truck over the driver's pick mid-swap.
  cascadia: require('../assets/markers-nav/cascadia-smoke-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-arrowl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-arrowl.png'),
  // Build #77 (item 3b): smoke twins for the two new
  // Peterbilts (the black Volvo van's top art shows no
  // stacks, so it has no twin — see TRUCK_STACKS).
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-arrowl.png'),
  // Build #83 (item 7): the wrecker's smoke twin (stacks
  // measured on its top art — see TRUCK_STACKS).
  wrecker: require('../assets/markers-nav/wrecker-smoke-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_ARROWR: Record<string, number> = {
  // Build #72: smoke twins for the nine stack trucks, baked
  // by gen_markers_nav72.py from the same stack fractions as
  // TRUCK_STACKS. The RV and the Ram Hotshot have no stacks
  // and no twin — map.tsx never asks for one (it gates the
  // swap on truckHasStacks). Load-bearing: the fallback below
  // is the CASCADIA's smoke; a missing key must never draw a
  // different truck over the driver's pick mid-swap.
  cascadia: require('../assets/markers-nav/cascadia-smoke-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-arrowr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-arrowr.png'),
  // Build #77 (item 3b): smoke twins for the two new
  // Peterbilts (the black Volvo van's top art shows no
  // stacks, so it has no twin — see TRUCK_STACKS).
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-arrowr.png'),
  // Build #83 (item 7): the wrecker's smoke twin (stacks
  // measured on its top art — see TRUCK_STACKS).
  wrecker: require('../assets/markers-nav/wrecker-smoke-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_ARROWL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-arrowl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-arrowl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_ARROWR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-arrowr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-arrowr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_ARROWL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-arrowl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_ARROWR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-arrowr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_SMALL_ARROWL: Partial<Record<TruckMake, number>> = {
  cascadia: require('../assets/markers-nav/cascadia-small-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-small-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-small-arrowl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-small-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-small-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-small-arrowl.png'),
  rv: require('../assets/markers-nav/rv-small-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-small-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-small-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-small-arrowl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-small-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-small-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-small-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-small-arrowl.png'),
  // Build #83 (item 6): the new vehicles' small sets.
  'tour-bus': require('../assets/markers-nav/tour-bus-small-arrowl.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-small-arrowl.png'),
  wrecker: require('../assets/markers-nav/wrecker-small-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_SMALL_ARROWR: Partial<Record<TruckMake, number>> = {
  cascadia: require('../assets/markers-nav/cascadia-small-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-small-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-small-arrowr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-small-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-small-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-small-arrowr.png'),
  rv: require('../assets/markers-nav/rv-small-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-small-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-small-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-small-arrowr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-small-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-small-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-small-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-small-arrowr.png'),
  // Build #83 (item 6): the new vehicles' small sets.
  'tour-bus': require('../assets/markers-nav/tour-bus-small-arrowr.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-small-arrowr.png'),
  wrecker: require('../assets/markers-nav/wrecker-small-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_SMALL_ARROWL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-smoke-small-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-small-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-small-arrowl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-small-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-small-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-small-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-small-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-small-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-small-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-small-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-small-arrowl.png'),
  // Build #83 (item 7): the wrecker's small smoke twin.
  wrecker: require('../assets/markers-nav/wrecker-smoke-small-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_SMALL_ARROWR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-smoke-small-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-small-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-small-arrowr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-small-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-small-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-small-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-small-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-small-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-small-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-small-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-small-arrowr.png'),
  // Build #83 (item 7): the wrecker's small smoke twin.
  wrecker: require('../assets/markers-nav/wrecker-smoke-small-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL_ARROWL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-small-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-small-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-small-arrowl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-small-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-small-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-small-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-small-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-small-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-small-arrowl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-small-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-small-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-small-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-small-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL_ARROWR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-small-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-small-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-small-arrowr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-small-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-small-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-small-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-small-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-small-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-small-arrowr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-small-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-small-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-small-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-small-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_SMALL_ARROWL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-small-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-small-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-small-arrowl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-small-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-small-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-small-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-small-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-small-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-small-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-small-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-small-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_SMALL_ARROWR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-small-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-small-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-small-arrowr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-small-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-small-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-small-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-small-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-small-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-small-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-small-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-small-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_ARROWL: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_ARROWR: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_SMALL_ARROWL: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-small-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-small-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-small-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-small-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_SMALL_ARROWR: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-small-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-small-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-small-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-small-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_SMALL_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-small-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-small-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-small-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_SMALL_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-small-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-small-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-small-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-arrowl.png'),
  // The black Volvo's cab-only bump (see TRUCK_ARTICULATION).
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-arrowr.png'),
  // The black Volvo's cab-only bump (see TRUCK_ARTICULATION).
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_SMALL_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-small-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-small-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-small-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-small-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-small-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_SMALL_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-small-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-small-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-small-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-small-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-small-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_SMALL_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-small-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-small-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-small-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-small-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_SMALL_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-small-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-small-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-small-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-small-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_TINY_ARROWL: Partial<Record<TruckMake, number>> = {
  cascadia: require('../assets/markers-nav/cascadia-tiny-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-tiny-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-tiny-arrowl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-tiny-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-tiny-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-tiny-arrowl.png'),
  rv: require('../assets/markers-nav/rv-tiny-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-tiny-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-tiny-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-tiny-arrowl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-tiny-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-tiny-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-tiny-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-tiny-arrowl.png'),
  'tour-bus': require('../assets/markers-nav/tour-bus-tiny-arrowl.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-tiny-arrowl.png'),
  wrecker: require('../assets/markers-nav/wrecker-tiny-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_TINY_ARROWR: Partial<Record<TruckMake, number>> = {
  cascadia: require('../assets/markers-nav/cascadia-tiny-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-tiny-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-tiny-arrowr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-tiny-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-tiny-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-tiny-arrowr.png'),
  rv: require('../assets/markers-nav/rv-tiny-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-tiny-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-tiny-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-tiny-arrowr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-tiny-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-tiny-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-tiny-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-tiny-arrowr.png'),
  'tour-bus': require('../assets/markers-nav/tour-bus-tiny-arrowr.png'),
  'dump-truck': require('../assets/markers-nav/dump-truck-tiny-arrowr.png'),
  wrecker: require('../assets/markers-nav/wrecker-tiny-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_TINY_ARROWL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-smoke-tiny-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-tiny-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-tiny-arrowl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-tiny-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-tiny-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-tiny-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-tiny-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-tiny-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-tiny-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-tiny-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-tiny-arrowl.png'),
  wrecker: require('../assets/markers-nav/wrecker-smoke-tiny-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_TINY_ARROWR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-smoke-tiny-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-smoke-tiny-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-smoke-tiny-arrowr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-smoke-tiny-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-smoke-tiny-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-smoke-tiny-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-smoke-tiny-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-smoke-tiny-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-smoke-tiny-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-smoke-tiny-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-smoke-tiny-arrowr.png'),
  wrecker: require('../assets/markers-nav/wrecker-smoke-tiny-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_TINY_ARROWL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-tiny-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-tiny-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-tiny-arrowl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-tiny-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-tiny-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-tiny-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-tiny-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-tiny-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-tiny-arrowl.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-tiny-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-tiny-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-tiny-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-tiny-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_TINY_ARROWR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-tiny-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-tiny-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-tiny-arrowr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-tiny-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-tiny-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-tiny-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-tiny-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-tiny-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-tiny-arrowr.png'),
  'ram-hotshot': require('../assets/markers-nav/ram-hotshot-cab-tiny-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-tiny-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-tiny-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-cab-tiny-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_TINY_ARROWL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-tiny-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-tiny-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-tiny-arrowl.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-tiny-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-tiny-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-tiny-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-tiny-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-tiny-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-tiny-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-tiny-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-tiny-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_TINY_ARROWR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/cascadia-cab-smoke-tiny-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/volvo-red-cab-smoke-tiny-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/teal-flatbed-cab-smoke-tiny-arrowr.png'),
  'log-truck': require('../assets/markers-nav/log-truck-cab-smoke-tiny-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/green-tanker-cab-smoke-tiny-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/car-hauler-cab-smoke-tiny-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/purple-bulk-cab-smoke-tiny-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-cab-smoke-tiny-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-cab-smoke-tiny-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-cab-smoke-tiny-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/pete-grain-cab-smoke-tiny-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_TINY_ARROWL: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-tiny-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-tiny-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-tiny-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-tiny-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_IMAGES_BIG_TINY_ARROWR: Partial<Record<TruckMake, number>> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-tiny-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-tiny-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-tiny-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-tiny-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_TINY_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-tiny-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-tiny-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-tiny-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_SMOKE_IMAGES_BIG_TINY_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-smoke-tiny-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-smoke-tiny-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-smoke-tiny-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_TINY_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-tiny-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-tiny-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-tiny-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-tiny-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-tiny-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_TINY_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-tiny-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-tiny-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/volvo-van-big-cab-tiny-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-tiny-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-tiny-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_TINY_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-tiny-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-tiny-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-tiny-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-tiny-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES_BIG_TINY_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/car-hauler-big-cab-smoke-tiny-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/blue-doubles-big-cab-smoke-tiny-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/pete-livestock-big-cab-smoke-tiny-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/volvo-bw-big-cab-smoke-tiny-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_ARROWL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-arrowl.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-arrowl.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_ARROWR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-arrowr.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-arrowr.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_SMALL_ARROWL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-small-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-small-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-small-arrowl.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-small-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-small-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-small-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-small-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-small-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-small-arrowl.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-small-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-small-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-small-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-small-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_SMALL_ARROWR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-small-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-small-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-small-arrowr.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-small-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-small-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-small-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-small-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-small-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-small-arrowr.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-small-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-small-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-small-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-small-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_TINY_ARROWL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-tiny-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-tiny-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-tiny-arrowl.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-tiny-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-tiny-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-tiny-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-tiny-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-tiny-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-tiny-arrowl.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-tiny-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-tiny-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-tiny-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-tiny-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_TINY_ARROWR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-tiny-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-tiny-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-tiny-arrowr.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-tiny-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-tiny-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-tiny-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-tiny-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-tiny-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-tiny-arrowr.png'),
  'ram-hotshot': require('../assets/markers-nav/bobtail-ram-hotshot-tiny-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-tiny-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-tiny-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-tiny-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_ARROWL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-arrowl.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_ARROWR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-arrowr.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_SMALL_ARROWL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-small-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-small-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-small-arrowl.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-small-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-small-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-small-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-small-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-small-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-small-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-small-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-small-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-small-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_SMALL_ARROWR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-small-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-small-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-small-arrowr.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-small-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-small-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-small-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-small-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-small-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-small-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-small-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-small-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-small-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_TINY_ARROWL: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-tiny-arrowl.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-tiny-arrowl.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-tiny-arrowl.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-tiny-arrowl.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-tiny-arrowl.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-tiny-arrowl.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-tiny-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-tiny-arrowl.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-tiny-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-tiny-arrowl.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-tiny-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-tiny-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_TINY_ARROWR: Record<string, number> = {
  cascadia: require('../assets/markers-nav/bobtail-cascadia-smoke-tiny-arrowr.png'),
  'volvo-red': require('../assets/markers-nav/bobtail-volvo-red-smoke-tiny-arrowr.png'),
  'teal-flatbed': require('../assets/markers-nav/bobtail-teal-flatbed-smoke-tiny-arrowr.png'),
  'log-truck': require('../assets/markers-nav/bobtail-log-truck-smoke-tiny-arrowr.png'),
  'green-tanker': require('../assets/markers-nav/bobtail-green-tanker-smoke-tiny-arrowr.png'),
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-smoke-tiny-arrowr.png'),
  'purple-bulk': require('../assets/markers-nav/bobtail-purple-bulk-smoke-tiny-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-smoke-tiny-arrowr.png'),
  'volvo-bw': require('../assets/markers-nav/bobtail-volvo-bw-smoke-tiny-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-smoke-tiny-arrowr.png'),
  'pete-grain': require('../assets/markers-nav/bobtail-pete-grain-smoke-tiny-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-smoke-tiny-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_SMALL_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-small-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-small-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-small-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-small-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_SMALL_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-small-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-small-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-small-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-small-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_TINY_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-tiny-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-tiny-arrowl.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-tiny-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-tiny-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_TINY_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-tiny-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-tiny-arrowr.png'),
  'volvo-van': require('../assets/markers-nav/bobtail-volvo-van-big-tiny-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-tiny-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_SMALL_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-small-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-small-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-small-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_SMALL_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-small-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-small-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-small-arrowr.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_TINY_ARROWL: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-tiny-arrowl.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-tiny-arrowl.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-tiny-arrowl.png'),
};
export const GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_TINY_ARROWR: Record<string, number> = {
  'car-hauler': require('../assets/markers-nav/bobtail-car-hauler-big-smoke-tiny-arrowr.png'),
  'blue-doubles': require('../assets/markers-nav/bobtail-blue-doubles-big-smoke-tiny-arrowr.png'),
  'pete-livestock': require('../assets/markers-nav/bobtail-pete-livestock-big-smoke-tiny-arrowr.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

/* Per-side selector copies + side-dispatch wrappers. */
function googleNavMarkerImageArrowL(
  make: TruckMake,
  small = false,
  tiny = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked; a
  // missing tiny key falls through to the regular logic.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_IMAGES_BIG_TINY_ARROWL[make] ??
      GOOGLE_NAV_MARKER_IMAGES_TINY_ARROWL[make];
    if (t) return t;
  }
  // Build #82 (item 4): a scaled pick draws its BIG set (see
  // TRUCK_MARKER_SCALE); the big records hold only scaled
  // keys, so consulting them first is a no-op for the rest.
  if (small) {
    return (
      GOOGLE_NAV_MARKER_IMAGES_BIG_SMALL_ARROWL[make] ??
      GOOGLE_NAV_MARKER_IMAGES_SMALL_ARROWL[make] ??
      GOOGLE_NAV_MARKER_IMAGES_SMALL_ARROWL.cascadia ??
      GOOGLE_NAV_MARKER_IMAGES_BIG_ARROWL[make] ??
      GOOGLE_NAV_MARKER_IMAGES_ARROWL[make] ??
      GOOGLE_NAV_MARKER_IMAGES_ARROWL.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_IMAGES_BIG_ARROWL[make] ??
    GOOGLE_NAV_MARKER_IMAGES_ARROWL[make] ??
    GOOGLE_NAV_MARKER_IMAGES_ARROWL.cascadia
  );
}

function googleNavMarkerImageArrowR(
  make: TruckMake,
  small = false,
  tiny = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked; a
  // missing tiny key falls through to the regular logic.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_IMAGES_BIG_TINY_ARROWR[make] ??
      GOOGLE_NAV_MARKER_IMAGES_TINY_ARROWR[make];
    if (t) return t;
  }
  // Build #82 (item 4): a scaled pick draws its BIG set (see
  // TRUCK_MARKER_SCALE); the big records hold only scaled
  // keys, so consulting them first is a no-op for the rest.
  if (small) {
    return (
      GOOGLE_NAV_MARKER_IMAGES_BIG_SMALL_ARROWR[make] ??
      GOOGLE_NAV_MARKER_IMAGES_SMALL_ARROWR[make] ??
      GOOGLE_NAV_MARKER_IMAGES_SMALL_ARROWR.cascadia ??
      GOOGLE_NAV_MARKER_IMAGES_BIG_ARROWR[make] ??
      GOOGLE_NAV_MARKER_IMAGES_ARROWR[make] ??
      GOOGLE_NAV_MARKER_IMAGES_ARROWR.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_IMAGES_BIG_ARROWR[make] ??
    GOOGLE_NAV_MARKER_IMAGES_ARROWR[make] ??
    GOOGLE_NAV_MARKER_IMAGES_ARROWR.cascadia
  );
}

export function googleNavMarkerImageArrow95(
  make: TruckMake,
  small = false,
  tiny = false,
  side: 'left' | 'right',
): number {
  return side === 'left'
    ? googleNavMarkerImageArrowL(make, small, tiny)
    : googleNavMarkerImageArrowR(make, small, tiny);
}

// Build #96 (item 1): the STANDALONE turn-arrow bitmaps
// (hidden_files/gen_arrow96.py). The arrow is its own
// marker in #96 — the #95 in-canvas bake tucked the arrow
// against the cab art and it rendered cut off on the road;
// a marker of its own sits fully clear of the truck.
// 72 dp square canvas, the arrow glyph ~64 dp, bloom
// margin included. The #95 selectors above stay dormant.
export const GOOGLE_TURN_ARROW96: Record<'left' | 'right', number> = {
  left: require('../assets/markers-nav/turn-arrow96-l.png'),
  right: require('../assets/markers-nav/turn-arrow96-r.png'),
};

function googleNavMarkerCabImageArrowL(
  make: TruckMake,
  small = false,
  tiny = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_TINY_ARROWL[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_TINY_ARROWL[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    return (
      GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_SMALL_ARROWL[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL_ARROWL[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL_ARROWL.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_ARROWL[make] ??
    GOOGLE_NAV_MARKER_CAB_IMAGES_ARROWL[make] ??
    GOOGLE_NAV_MARKER_CAB_IMAGES_ARROWL.cascadia
  );
}

function googleNavMarkerCabImageArrowR(
  make: TruckMake,
  small = false,
  tiny = false,
): number {
  // Build #83 (item 3): the tiny tier wins when asked.
  if (tiny) {
    const t =
      GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_TINY_ARROWR[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_TINY_ARROWR[make];
    if (t) return t;
  }
  // Build #82 (item 4): BIG sets first (see googleNavMarkerImage).
  if (small) {
    return (
      GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_SMALL_ARROWR[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL_ARROWR[make] ??
      GOOGLE_NAV_MARKER_CAB_IMAGES_SMALL_ARROWR.cascadia
    );
  }
  return (
    GOOGLE_NAV_MARKER_CAB_IMAGES_BIG_ARROWR[make] ??
    GOOGLE_NAV_MARKER_CAB_IMAGES_ARROWR[make] ??
    GOOGLE_NAV_MARKER_CAB_IMAGES_ARROWR.cascadia
  );
}

export function googleNavMarkerCabImageArrow95(
  make: TruckMake,
  small = false,
  tiny = false,
  side: 'left' | 'right',
): number {
  return side === 'left'
    ? googleNavMarkerCabImageArrowL(make, small, tiny)
    : googleNavMarkerCabImageArrowR(make, small, tiny);
}

function googleNavMarkerBobtailImageArrowL(
  make: TruckMake,
  tier: MarkerTier = 'regular',
  smoke = false,
): number | null {
  const big = truckMarkerScale(make) !== 1;
  const chain: (Record<string, number> | undefined)[] = smoke
    ? [
        big
          ? tier === 'tiny'
            ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_TINY_ARROWL
            : tier === 'small'
              ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_SMALL_ARROWL
              : GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_ARROWL
          : undefined,
        tier === 'tiny'
          ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_TINY_ARROWL
          : tier === 'small'
            ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_SMALL_ARROWL
            : GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_ARROWL,
      ]
    : [
        big
          ? tier === 'tiny'
            ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_TINY_ARROWL
            : tier === 'small'
              ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_SMALL_ARROWL
              : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_ARROWL
          : undefined,
        tier === 'tiny'
          ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_TINY_ARROWL
          : tier === 'small'
            ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_SMALL_ARROWL
            : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_ARROWL,
      ];
  for (const rec of chain) {
    const img = rec?.[make];
    if (img) return img;
  }
  return null;
}

function googleNavMarkerBobtailImageArrowR(
  make: TruckMake,
  tier: MarkerTier = 'regular',
  smoke = false,
): number | null {
  const big = truckMarkerScale(make) !== 1;
  const chain: (Record<string, number> | undefined)[] = smoke
    ? [
        big
          ? tier === 'tiny'
            ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_TINY_ARROWR
            : tier === 'small'
              ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_SMALL_ARROWR
              : GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_BIG_ARROWR
          : undefined,
        tier === 'tiny'
          ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_TINY_ARROWR
          : tier === 'small'
            ? GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_SMALL_ARROWR
            : GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES_ARROWR,
      ]
    : [
        big
          ? tier === 'tiny'
            ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_TINY_ARROWR
            : tier === 'small'
              ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_SMALL_ARROWR
              : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_BIG_ARROWR
          : undefined,
        tier === 'tiny'
          ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_TINY_ARROWR
          : tier === 'small'
            ? GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_SMALL_ARROWR
            : GOOGLE_NAV_MARKER_BOBTAIL_IMAGES_ARROWR,
      ];
  for (const rec of chain) {
    const img = rec?.[make];
    if (img) return img;
  }
  return null;
}

export function googleNavMarkerBobtailImageArrow95(
  make: TruckMake,
  tier: MarkerTier = 'regular',
  smoke = false,
  side: 'left' | 'right',
): number | null {
  return side === 'left'
    ? googleNavMarkerBobtailImageArrowL(make, tier, smoke)
    : googleNavMarkerBobtailImageArrowR(make, tier, smoke);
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
