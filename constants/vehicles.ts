// Vehicle tables for the FRESH app — carried verbatim from
// the original app's constants/navOptions.ts (Austin approved
// reuse Dec 24, 2026): the 16-rig picker lineup, top-down map
// art, bobtail art, measured below-anchor extents (#111/#112)
// and marker scales. Art files live in assets/trucks/ and
// assets/markers/, copied unchanged.
import type { ImageSourcePropType } from 'react-native';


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
  | 'white-car-hauler'
  | 'pacman';

export const TRUCK_MAKES: {
  key: TruckMake;
  label: string;
  image: ImageSourcePropType;
}[] = [
  {
    key: 'cascadia',
    label: 'White Cascadia',
    image: require('../assets/trucks/picker-cascadia.png'),
  },
  {
    key: 'volvo-red',
    label: 'Red Volvo',
    image: require('../assets/trucks/picker-volvo-red.png'),
  },
  {
    key: 'teal-flatbed',
    label: 'Teal Flatbed',
    image: require('../assets/trucks/picker-teal-flatbed.png'),
  },
  {
    key: 'log-truck',
    label: 'Log Truck',
    image: require('../assets/trucks/picker-log-truck.png'),
  },
  {
    key: 'green-tanker',
    label: 'Green Tanker',
    image: require('../assets/trucks/picker-green-tanker.png'),
  },
  {
    key: 'car-hauler',
    label: 'Car Hauler',
    image: require('../assets/trucks/picker-car-hauler.png'),
  },
  // Showcase step (Dec 25, 2026) added 25 trucks; the
  // REMOVAL + ANGLE step (Dec 26, 2026) took 24 of them
  // back out at Austin's ruling ("I think its to many
  // trucks. Lets remove all the ones we added except this
  // one. It also slowed down the app") — only the White
  // Car Hauler stayed. GOOGLE FLASH + PICKER step (Dec 26,
  // 2026): Austin seated it HERE, beside the original car
  // hauler up by the Green Tanker ("car haulers next to
  // each other"), renamed it to plain 'Car Hauler' ("say
  // car hauler" — he knows the original carries the same
  // label and ruled it anyway), and its picker image is
  // now his approved front three-quarter generation in
  // the other picker trucks' cutout style. The driving
  // art (top/bobtail) is unchanged. Lineup stays 17. A
  // stored pick of a removed truck fails isTruckMake and
  // falls back to the Cascadia (map.tsx), the same
  // migration the RV/volvo-bw swaps used.
  {
    key: 'white-car-hauler',
    label: 'Car Hauler',
    image: require('../assets/trucks/picker-white-car-hauler.png'),
  },
  {
    key: 'purple-bulk',
    label: 'Purple Bulk',
    image: require('../assets/trucks/picker-purple-bulk.png'),
  },
  {
    key: 'blue-doubles',
    label: 'Blue Doubles',
    image: require('../assets/trucks/picker-blue-doubles.png'),
  },
  {
    key: 'ram-hotshot',
    label: 'Ram Hotshot',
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
    image: require('../assets/trucks/picker-pete-livestock.png'),
  },
  {
    key: 'pete-grain',
    label: 'Peterbilt Grain',
    image: require('../assets/trucks/picker-pete-grain.png'),
  },
  {
    key: 'volvo-van',
    label: 'Black Volvo Van',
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
    image: require('../assets/trucks/picker-rv.png'),
  },
  {
    key: 'tour-bus',
    label: 'Tour Bus',
    image: require('../assets/trucks/picker-tour-bus.png'),
  },
  {
    key: 'dump-truck',
    label: 'Dump Truck',
    image: require('../assets/trucks/picker-dump-truck.png'),
  },
  // Pac-Man (Austin, Nov 19, 2026; kept Dec 8, 2026): swaps
  // open/closed mouth frames (the chomp, Build #31). NOTE:
  // he is a Bandai Namco character — fine in Austin's own
  // test builds, but he must NOT ship in the store release
  // (IP takedown risk); swap in an original character there.
  {
    key: 'pacman',
    label: 'Pac-Man',
    image: require('../assets/markers/pacman.png'),
  },
  // GOOGLE FLASH + PICKER step (Dec 26, 2026): the
  // WRECKER goes LAST in the picker (Austin: "I want
  // wrecker last"). The picker (more.tsx) renders this
  // array in order minus Pac-Man, who it filters out —
  // so the wrecker is the final card he sees.
  {
    key: 'wrecker',
    label: 'Wrecker',
    image: require('../assets/trucks/picker-wrecker.png'),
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
    value === 'white-car-hauler' ||
    value === 'pacman'
  );
}

export function truckMakeImage(make: TruckMake): ImageSourcePropType {
  return TRUCK_MAKES.find((t) => t.key === make)?.image ?? TRUCK_MAKES[0].image;
}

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
  'white-car-hauler': require('../assets/trucks/top-white-car-hauler.png'),
  pacman: require('../assets/markers/pacman.png'),
};

export function truckMakeTopImage(make: TruckMake): ImageSourcePropType {
  return TRUCK_TOP_IMAGES[make] ?? TRUCK_TOP_IMAGES.cascadia;
}

/** Top-down art for the map marker, bobtail-aware (fresh app helper). */
export function truckTopImage(make: TruckMake, bobtail: boolean): ImageSourcePropType {
  if (bobtail) {
    return BOBTAIL_TOP_IMAGES[make] ?? TRUCK_TOP_IMAGES[make] ?? TRUCK_TOP_IMAGES.cascadia;
  }
  return TRUCK_TOP_IMAGES[make] ?? TRUCK_TOP_IMAGES.cascadia;
}

export const TRUCK_MARKER_SCALE: Partial<Record<TruckMake, number>> = {
  'car-hauler': 1.12,
  'blue-doubles': 1.12,
  'volvo-van': 1.12,
  'pete-livestock': 1.12,
};

export function truckMarkerScale(make: TruckMake): number {
  return TRUCK_MARKER_SCALE[make] ?? 1;
}

// ---------- Mirror spots (soften step, Dec 25, 2026) ----------
// Austin (Dec 25, 2026, 4:53 PM CT, re-sending his field
// screenshot): the green turn-signal arrows keep their
// look exactly — "Like this but in closer to truck
// mirror." The arrows used to anchor on the art CANVAS
// edge, and the lens glyph sits inset inside its own
// square view, so the visible arrow floated well out from
// the truck. Now each arrow tucks in beside the rig's own
// MIRROR: the spot below is the mirror's place in that
// rig's art — lx / rx = the left / right mirror TIP as a
// fraction of the art canvas width, y = the mirror line as
// a fraction of the art canvas height. Measured off the
// art itself (alpha scan for the mirror row, then read by
// eye against the painted mirrors on every rig — the
// generator/audit script is gen_mirror_spots_soften.py in
// the goal's hidden_files). A make with no entry (Pac-Man)
// keeps the old canvas-edge spot.
// ANGLE step (Dec 26, 2026): the 16 originals' art was
// redrawn at the steeper top-down angle, so their spots
// (tops + bobtails) were re-measured on the new art the
// same way (gen_mirror_spots_angle.py; scan + composite
// read, hand-set where the scan missed — all 12 bobtails
// are rear views and sit lower). White Car Hauler and
// volvo-bw spots are unchanged (their art did not change).

export interface MirrorSpot {
  lx: number;
  rx: number;
  y: number;
}

export const TRUCK_MIRROR_SPOTS: Partial<Record<TruckMake, MirrorSpot>> = {
  cascadia: { lx: 0.005, rx: 0.994, y: 0.074 },
  'volvo-red': { lx: 0.109, rx: 0.885, y: 0.095 },
  'teal-flatbed': { lx: 0.121, rx: 0.878, y: 0.091 },
  'log-truck': { lx: 0.088, rx: 0.921, y: 0.082 },
  'green-tanker': { lx: 0.026, rx: 0.96, y: 0.113 },
  'car-hauler': { lx: 0.105, rx: 0.885, y: 0.088 },
  rv: { lx: 0.024, rx: 0.968, y: 0.109 },
  'purple-bulk': { lx: 0.05, rx: 0.941, y: 0.116 },
  'blue-doubles': { lx: 0.045, rx: 0.955, y: 0.115 },
  'volvo-bw': { lx: 0.045, rx: 0.955, y: 0.055 },
  'ram-hotshot': { lx: 0.03, rx: 0.97, y: 0.105 },
  'pete-livestock': { lx: 0.11, rx: 0.89, y: 0.075 },
  'pete-grain': { lx: 0.082, rx: 0.908, y: 0.086 },
  'volvo-van': { lx: 0.018, rx: 0.986, y: 0.063 },
  'tour-bus': { lx: 0.068, rx: 0.932, y: 0.09 },
  'dump-truck': { lx: 0.047, rx: 0.949, y: 0.118 },
  wrecker: { lx: 0.003, rx: 0.996, y: 0.156 },
  'white-car-hauler': { lx: 0.154, rx: 0.848, y: 0.105 },
};

export const BOBTAIL_MIRROR_SPOTS: Partial<Record<TruckMake, MirrorSpot>> = {
  cascadia: { lx: 0.005, rx: 0.995, y: 0.095 },
  'volvo-red': { lx: 0.01, rx: 0.99, y: 0.135 },
  'teal-flatbed': { lx: 0.015, rx: 0.985, y: 0.165 },
  'log-truck': { lx: 0.048, rx: 0.95, y: 0.129 },
  'green-tanker': { lx: 0.125, rx: 0.875, y: 0.115 },
  'car-hauler': { lx: 0.085, rx: 0.915, y: 0.2 },
  'purple-bulk': { lx: 0.003, rx: 0.996, y: 0.156 },
  'blue-doubles': { lx: 0.007, rx: 0.992, y: 0.159 },
  'volvo-bw': { lx: 0.038, rx: 0.962, y: 0.395 },
  'ram-hotshot': { lx: 0.005, rx: 0.995, y: 0.235 },
  'pete-livestock': { lx: 0.045, rx: 0.955, y: 0.21 },
  'pete-grain': { lx: 0.015, rx: 0.985, y: 0.195 },
  'volvo-van': { lx: 0.045, rx: 0.955, y: 0.22 },
  'white-car-hauler': { lx: 0.03, rx: 0.97, y: 0.3 },
};

/** The mirror spot for the art actually drawn (bobtail-aware). */
export function truckMirrorSpot(make: TruckMake, bobtail: boolean): MirrorSpot | null {
  if (bobtail) {
    return BOBTAIL_MIRROR_SPOTS[make] ?? TRUCK_MIRROR_SPOTS[make] ?? null;
  }
  return TRUCK_MIRROR_SPOTS[make] ?? null;
}

// ---------- stack smoke (SMOKE SPEC step, Dec 30, 2026) ----------
// Austin's smoke decision, closed Dec 30, 2026: he
// rejected the A/B/C samples and the white-grayish one,
// approved TWO realistic samples (dark puffs on his
// black Pete; light pale-grey puffs on the same truck),
// then split the fleet by them — "6 Grey smoke and 7
// the black smoke just like the videos you did onto our
// trucks" — and set the timing: the trucks smoke WHEN
// THEY START DRIVING (pull-away), not parked and not a
// constant stream rolling. His count the same day found
// 13 of the 18 rigs wearing stacks; the five without —
// cascadia, ram-hotshot, rv, tour-bus, volvo-van — get
// NO smoke rather than smoke from nowhere.
//
// BLACK (7): pete-livestock, pete-grain, log-truck,
// blue-doubles, teal-flatbed, purple-bulk, wrecker.
// GREY (6): green-tanker, car-hauler, white-car-hauler,
// dump-truck, volvo-red, volvo-bw.
// This supersedes the Dec 25–28 stack set, which had
// kept both Volvos out ("their exhaust hides under the
// cab") — Austin's own count from the art put stacks
// on both (the black Volvo's run down the BACK of its
// cab), and his split names them grey.

export type SmokeTone = 'black' | 'grey';

export const TRUCK_SMOKE_TONES: Partial<Record<TruckMake, SmokeTone>> = {
  'pete-livestock': 'black',
  'pete-grain': 'black',
  'log-truck': 'black',
  'blue-doubles': 'black',
  'teal-flatbed': 'black',
  'purple-bulk': 'black',
  wrecker: 'black',
  'green-tanker': 'grey',
  'car-hauler': 'grey',
  'white-car-hauler': 'grey',
  'dump-truck': 'grey',
  'volvo-red': 'grey',
  'volvo-bw': 'grey',
};

/** The rig's smoke tone, or null when the rig has no
 *  stacks and must not smoke. */
export function truckSmokeTone(make: TruckMake): SmokeTone | null {
  return TRUCK_SMOKE_TONES[make] ?? null;
}

/**
 * Where a rig's stack tips sit in its art — lx / rx =
 * the left / right stack tip as a fraction of the art
 * canvas width, y = the tip line as a fraction of the
 * art canvas height (the same fraction space as the
 * mirror spots above). Measured off the art itself
 * Dec 30, 2026 (gridded cab crops of every stack rig,
 * read by eye against the painted stack openings — the
 * mirror-spot method). A rig with no entry has no
 * stacks; its smoke tone is null too, and the two
 * tables must stay in step.
 */
export interface StackTips {
  lx: number;
  rx: number;
  y: number;
}

export const TRUCK_STACK_TIPS: Partial<Record<TruckMake, StackTips>> = {
  'pete-livestock': { lx: 0.06, rx: 0.94, y: 0.03 },
  'pete-grain': { lx: 0.17, rx: 0.83, y: 0.025 },
  'log-truck': { lx: 0.13, rx: 0.89, y: 0.03 },
  'blue-doubles': { lx: 0.1, rx: 0.885, y: 0.055 },
  'teal-flatbed': { lx: 0.09, rx: 0.93, y: 0.07 },
  'purple-bulk': { lx: 0.05, rx: 0.955, y: 0.1 },
  wrecker: { lx: 0.06, rx: 0.94, y: 0.14 },
  'green-tanker': { lx: 0.115, rx: 0.885, y: 0.075 },
  'car-hauler': { lx: 0.1, rx: 0.9, y: 0.045 },
  'white-car-hauler': { lx: 0.115, rx: 0.885, y: 0.04 },
  'dump-truck': { lx: 0.065, rx: 0.935, y: 0.055 },
  'volvo-red': { lx: 0.115, rx: 0.885, y: 0.05 },
  'volvo-bw': { lx: 0.13, rx: 0.87, y: 0.135 },
};

export const BOBTAIL_STACK_TIPS: Partial<Record<TruckMake, StackTips>> = {
  'pete-livestock': { lx: 0.1, rx: 0.915, y: 0.04 },
  'pete-grain': { lx: 0.115, rx: 0.885, y: 0.045 },
  'log-truck': { lx: 0.16, rx: 0.87, y: 0.03 },
  'blue-doubles': { lx: 0.085, rx: 0.915, y: 0.075 },
  'teal-flatbed': { lx: 0.1, rx: 0.9, y: 0.15 },
  'purple-bulk': { lx: 0.075, rx: 0.93, y: 0.09 },
  'green-tanker': { lx: 0.135, rx: 0.865, y: 0.115 },
  'car-hauler': { lx: 0.12, rx: 0.88, y: 0.055 },
  'white-car-hauler': { lx: 0.145, rx: 0.855, y: 0.06 },
  'volvo-red': { lx: 0.15, rx: 0.85, y: 0.07 },
  'volvo-bw': { lx: 0.225, rx: 0.775, y: 0.27 },
};

/** The stack tips for the art actually drawn
 *  (bobtail-aware, same fallback as the mirror spots;
 *  the wrecker and dump truck have no bobtail art and
 *  keep their full-rig tips). */
export function truckStackTips(make: TruckMake, bobtail: boolean): StackTips | null {
  if (bobtail) {
    return BOBTAIL_STACK_TIPS[make] ?? TRUCK_STACK_TIPS[make] ?? null;
  }
  return TRUCK_STACK_TIPS[make] ?? null;
}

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
  'white-car-hauler': require('../assets/trucks/bobtail-white-car-hauler.png'),
};

// ---------- Fifth-wheel kingpin spots + trailer split
// lines (fifth wheel step, Dec 26, 2026; seam fix step,
// Dec 26, 2026) ----------
// Austin's directive (Dec 26, 2026, 1:18 PM CT): "put a
// fifth wheel on that truck and trailer so the truck
// turns and the trailer follows." The trailer articulates
// on the pin (constants/geo's trailer model) and the
// marker renders the rig as two units hinged at the pin.
//
// TWO lines per rig, measured separately, because they
// are two different facts:
//   - TRUCK_TRAILER_FRONT_FRAC — where the TRAILER BODY
//     starts in the art (its front edge, load included).
//     This is the SPLIT line: above it rides with the
//     cab, below it with the trailer, art and every lamp
//     layer alike.
//   - TRUCK_KINGPIN_FRAC — where the pin itself sits:
//     the trailer's front edge PLUS the kingpin setback
//     (KINGPIN_SETBACK_FRAC). A real kingpin is not at
//     the trailer's nose — it sits behind it (about
//     36–48 in on a real van), and that setback is the
//     room the cab's rear needs to swing a full 90°
//     without touching the trailer (Austin, Dec 26,
//     2026, 3:22 PM CT; the clearance math lives in
//     constants/geo as fullLockClearanceM).
//
// The Fifth Wheel build split the art AT the pin line it
// had measured as the cab/trailer boundary — and on rigs
// whose trailer body starts ahead of that line, a front
// piece of the trailer rode with the CAB unit and turned
// with the truck (Austin, Dec 26, 2026, 2:56–3:20 PM CT:
// "a piece of the trailer turns with the truck and not
// the trailer... The Black car gets cut in half... Its
// like this on all the vehicles with trailers"). The
// hauler's head rack + black car were the worst case;
// the flatbed's deck, the log load, the doubles' van nose
// and the grain tarp all started ahead of the old line
// too. Both tables were read off the art on ruled
// close-ups (hidden_files/seamfix_work/sheet-*.png), the
// same measure-by-eye discipline as the mirror spots
// above. A make with no entry is a single unit (RV, tour
// bus, dump truck, wrecker) or Pac-Man — it renders
// rigid, exactly as before. Bobtail is a cab alone:
// nothing to articulate.

/**
 * Kingpin setback: how far behind the trailer's front
 * edge the pin sits, as a fraction of the rig's length
 * (≈ 1.43 m / 56 in at the default 72 ft profile — a
 * real-world setback, and the swing room the full-lock
 * clearance check in tests/trailer.test.ts proves).
 */
export const KINGPIN_SETBACK_FRAC = 0.065;

/** Where the trailer body starts in the art — the split line. */
export const TRUCK_TRAILER_FRONT_FRAC: Partial<Record<TruckMake, number>> = {
  cascadia: 0.19,
  'volvo-red': 0.165,
  'teal-flatbed': 0.145,
  'log-truck': 0.13,
  'green-tanker': 0.235,
  'car-hauler': 0.12,
  'purple-bulk': 0.18,
  'blue-doubles': 0.135,
  'volvo-bw': 0.21,
  'ram-hotshot': 0.2,
  'pete-livestock': 0.145,
  'pete-grain': 0.145,
  'volvo-van': 0.135,
  'white-car-hauler': 0.13,
};

export const TRUCK_KINGPIN_FRAC: Partial<Record<TruckMake, number>> = {
  cascadia: 0.255,
  'volvo-red': 0.23,
  'teal-flatbed': 0.21,
  'log-truck': 0.195,
  'green-tanker': 0.3,
  'car-hauler': 0.185,
  'purple-bulk': 0.245,
  'blue-doubles': 0.2,
  'volvo-bw': 0.275,
  'ram-hotshot': 0.265,
  'pete-livestock': 0.21,
  'pete-grain': 0.21,
  'volvo-van': 0.2,
  'white-car-hauler': 0.195,
};

/** Where the trailer's rear tandem center sits, as a fraction of the rig. */
export const TRAILER_AXLE_FRAC = 0.84;

/**
 * The kingpin fraction for the rig actually drawn — the
 * pin's place ON THE CAB at its NATURAL position
 * (TRUCK_KINGPIN_FRAC, the base table) — or null when
 * the rig does not articulate (bobtail, single-unit
 * vehicles, Pac-Man). The marker hinges both units on
 * this point and the follow model derives the kingpin's
 * road position from it: one pin, shared by drawing and
 * tracking.
 *
 * NATURAL step (Dec 27, 2026): the fifth wheel slide is
 * REMOVED — this function returns the base value again.
 * Austin field-tested every space-based fix (separation
 * gap, narrowed trailers, slide + frame fill, slide
 * sized to clear a dead 90) and rejected them all on
 * the look; natural is what reads realistic, exactly as
 * rendered in natural_work/ and approved with his
 * "Start" (Dec 27, 4:00 PM CT). See TRUCK_SLIDE_FRAC
 * below — every value is zero again.
 */
export function truckKingpinFrac(make: TruckMake, bobtail: boolean): number | null {
  if (bobtail) return null;
  return TRUCK_KINGPIN_FRAC[make] ?? null;
}

/**
 * The split-line fraction (where the trailer body
 * starts) for the rig actually drawn, or null on the
 * same terms as truckKingpinFrac. The marker clips the
 * art and lamp layers at THIS line; the units still
 * hinge at the kingpin fraction above.
 */
export function truckTrailerSplitFrac(make: TruckMake, bobtail: boolean): number | null {
  if (bobtail) return null;
  return TRUCK_TRAILER_FRONT_FRAC[make] ?? null;
}

// ---------- PRECISE split layers + separation gap
// (precise step, Dec 26, 2026) ----------
// Austin's field verdict on the seam fix build (Dec 26,
// 2026, 5:26–5:29 PM CT, white car hauler shot): "I see 2
// back windows as trailer is turned... Do you see how
// the truck gets cut in half to make the turn?" The
// straight-row split sliced THROUGH the cab on rigs whose
// tractor reaches below the trailer's front line at the
// sides (the hauler's drive tires and stacks) — a piece
// of the cab, back window and all, rode with the trailer.
// His standard: "We need to be precise. Dont touch
// trailer dont touch truck during turns" — and, if
// needed, "extend cab from trailer... truck and trailer
// must be clean no touching truck then trailer."
//
// The split is now baked into LAYER ASSETS by
// hidden_files/gen_split_precise.py: for every
// articulated rig, a cab layer and a trailer layer whose
// union is the original art EXACTLY and whose
// intersection is EMPTY (per-pixel census in the build
// record). The boundary is SHAPED — it runs along the
// real tractor/trailer edge, dropping down at the sides
// to keep the tractor's stacks, tanks and drive tires
// with the cab, and stepping around the trailer's own
// front furniture so every load (every car on the
// haulers) stays whole with the trailer. The hazard lamp
// layer is split by the same boundary. The marker draws
// the two layers unclipped, one per unit; the runtime
// clip windows and truckTrailerSplitFrac above are the
// previous build's record and no longer drive the split.
//
// The SEPARATION GAP (TRUCK_GAP_FRAC): each trailer unit
// is drawn this much farther behind the cab. The hinge
// stays at the kingpin; the trailer's own pin landmark
// in its layer sits the gap ahead of its drawn pin
// (truckTrailerPinFrac), so the follow model's axle
// distance grows by the same gap.
//
// START OVER step (Dec 27, 2026): Austin field-tested
// the Precise build and the Narrow build and scrapped
// BOTH gap mechanisms — his Dec 27 screenshots (Green
// Tanker, both car haulers) show the separation reading
// as CLEAR GROUND between cab and trailer: "Its clear
// in the middle" — the rig looks unhitched. His ruling:
// get rid of the last build and start over. Every value
// below is now ZERO — trailers sit at their natural
// hitch distance (the pre-Precise art positions at the
// kingpin), and the no-touch problem is worked out at
// that real distance. The Precise values (0.051–0.100)
// are the previous build's record only, in
// precise_work/extension.json. NO value may be put back
// here silently: any distance change beyond natural
// comes back to Austin as a measured option first.
// (That option arrived the same day as Austin's own
// idea — the fifth wheel SLIDE, TRUCK_SLIDE_FRAC below:
// a different mechanism, measured and approved Dec 27,
// 2026. It shipped twice and was field-rejected twice;
// the NATURAL step later the same day retired it too —
// see the slide block below. This gap table stays
// zero.)

export const TRUCK_TOP_SPLIT_IMAGES: Partial<
  Record<TruckMake, { cab: ImageSourcePropType; trailer: ImageSourcePropType }>
> = {
  cascadia: { cab: require('../assets/trucks/split/top-cascadia-cab.png'), trailer: require('../assets/trucks/split/top-cascadia-trailer.png') },
  'volvo-red': { cab: require('../assets/trucks/split/top-volvo-red-cab.png'), trailer: require('../assets/trucks/split/top-volvo-red-trailer.png') },
  'teal-flatbed': { cab: require('../assets/trucks/split/top-teal-flatbed-cab.png'), trailer: require('../assets/trucks/split/top-teal-flatbed-trailer.png') },
  'log-truck': { cab: require('../assets/trucks/split/top-log-truck-cab.png'), trailer: require('../assets/trucks/split/top-log-truck-trailer.png') },
  'green-tanker': { cab: require('../assets/trucks/split/top-green-tanker-cab.png'), trailer: require('../assets/trucks/split/top-green-tanker-trailer.png') },
  'car-hauler': { cab: require('../assets/trucks/split/top-car-hauler-cab.png'), trailer: require('../assets/trucks/split/top-car-hauler-trailer.png') },
  'purple-bulk': { cab: require('../assets/trucks/split/top-purple-bulk-cab.png'), trailer: require('../assets/trucks/split/top-purple-bulk-trailer.png') },
  'blue-doubles': { cab: require('../assets/trucks/split/top-blue-doubles-cab.png'), trailer: require('../assets/trucks/split/top-blue-doubles-trailer.png') },
  'volvo-bw': { cab: require('../assets/trucks/split/top-volvo-bw-cab.png'), trailer: require('../assets/trucks/split/top-volvo-bw-trailer.png') },
  'ram-hotshot': { cab: require('../assets/trucks/split/top-ram-hotshot-cab.png'), trailer: require('../assets/trucks/split/top-ram-hotshot-trailer.png') },
  'pete-livestock': { cab: require('../assets/trucks/split/top-pete-livestock-cab.png'), trailer: require('../assets/trucks/split/top-pete-livestock-trailer.png') },
  'pete-grain': { cab: require('../assets/trucks/split/top-pete-grain-cab.png'), trailer: require('../assets/trucks/split/top-pete-grain-trailer.png') },
  'volvo-van': { cab: require('../assets/trucks/split/top-volvo-van-cab.png'), trailer: require('../assets/trucks/split/top-volvo-van-trailer.png') },
  'white-car-hauler': { cab: require('../assets/trucks/split/top-white-car-hauler-cab.png'), trailer: require('../assets/trucks/split/top-white-car-hauler-trailer.png') },
};

export const TRUCK_LAMP_SPLIT_IMAGES: Partial<
  Record<TruckMake, { cab: ImageSourcePropType; trailer: ImageSourcePropType }>
> = {
  cascadia: { cab: require('../assets/trucks/lamps/split/lamp-top-cascadia-cab.png'), trailer: require('../assets/trucks/lamps/split/lamp-top-cascadia-trailer.png') },
  'volvo-red': { cab: require('../assets/trucks/lamps/split/lamp-top-volvo-red-cab.png'), trailer: require('../assets/trucks/lamps/split/lamp-top-volvo-red-trailer.png') },
  'teal-flatbed': { cab: require('../assets/trucks/lamps/split/lamp-top-teal-flatbed-cab.png'), trailer: require('../assets/trucks/lamps/split/lamp-top-teal-flatbed-trailer.png') },
  'log-truck': { cab: require('../assets/trucks/lamps/split/lamp-top-log-truck-cab.png'), trailer: require('../assets/trucks/lamps/split/lamp-top-log-truck-trailer.png') },
  'green-tanker': { cab: require('../assets/trucks/lamps/split/lamp-top-green-tanker-cab.png'), trailer: require('../assets/trucks/lamps/split/lamp-top-green-tanker-trailer.png') },
  'car-hauler': { cab: require('../assets/trucks/lamps/split/lamp-top-car-hauler-cab.png'), trailer: require('../assets/trucks/lamps/split/lamp-top-car-hauler-trailer.png') },
  'purple-bulk': { cab: require('../assets/trucks/lamps/split/lamp-top-purple-bulk-cab.png'), trailer: require('../assets/trucks/lamps/split/lamp-top-purple-bulk-trailer.png') },
  'blue-doubles': { cab: require('../assets/trucks/lamps/split/lamp-top-blue-doubles-cab.png'), trailer: require('../assets/trucks/lamps/split/lamp-top-blue-doubles-trailer.png') },
  'volvo-bw': { cab: require('../assets/trucks/lamps/split/lamp-top-volvo-bw-cab.png'), trailer: require('../assets/trucks/lamps/split/lamp-top-volvo-bw-trailer.png') },
  'ram-hotshot': { cab: require('../assets/trucks/lamps/split/lamp-top-ram-hotshot-cab.png'), trailer: require('../assets/trucks/lamps/split/lamp-top-ram-hotshot-trailer.png') },
  'pete-livestock': { cab: require('../assets/trucks/lamps/split/lamp-top-pete-livestock-cab.png'), trailer: require('../assets/trucks/lamps/split/lamp-top-pete-livestock-trailer.png') },
  'pete-grain': { cab: require('../assets/trucks/lamps/split/lamp-top-pete-grain-cab.png'), trailer: require('../assets/trucks/lamps/split/lamp-top-pete-grain-trailer.png') },
  'volvo-van': { cab: require('../assets/trucks/lamps/split/lamp-top-volvo-van-cab.png'), trailer: require('../assets/trucks/lamps/split/lamp-top-volvo-van-trailer.png') },
  'white-car-hauler': { cab: require('../assets/trucks/lamps/split/lamp-top-white-car-hauler-cab.png'), trailer: require('../assets/trucks/lamps/split/lamp-top-white-car-hauler-trailer.png') },
};

/** The pre-split art layers for an articulated rig, or null on the same terms as truckKingpinFrac. */
export function truckTopSplitImages(
  make: TruckMake,
  bobtail: boolean,
): { cab: ImageSourcePropType; trailer: ImageSourcePropType } | null {
  if (bobtail) return null;
  return TRUCK_TOP_SPLIT_IMAGES[make] ?? null;
}

/** The pre-split hazard lamp layers for an articulated rig, or null on the same terms. */
export function truckLampSplitImages(
  make: TruckMake,
  bobtail: boolean,
): { cab: ImageSourcePropType; trailer: ImageSourcePropType } | null {
  if (bobtail) return null;
  return TRUCK_LAMP_SPLIT_IMAGES[make] ?? null;
}

// ---------- JUNCTION / FRAME LAYER — REMOVED
// (NATURAL step, Dec 27, 2026) ----------
// The Space-to-90 build drew the junction as its own
// frame layer under the trailer (TRUCK_FRAME_SPLIT_
// IMAGES, gen_frame_space90.py). That layer existed
// only to fill the space the slide opened. With the
// slide removed (Natural step), the rigs sit at their
// natural hitch distance and the tractor's own rear
// art — already part of the cab layer — fills the
// junction, the way it reads in Austin's reference
// photos. The 14 frame assets and every reference to
// them are deleted in this step; the record of the
// layer lives in fresh-space90-report.md.

// START OVER step (Dec 27, 2026): every value is ZERO —
// natural hitch distance, no separation. See the block
// comment above; the Precise build's values are recorded
// in precise_work/extension.json.
export const TRUCK_GAP_FRAC: Partial<Record<TruckMake, number>> = {
  'cascadia': 0,
  'volvo-red': 0,
  'teal-flatbed': 0,
  'log-truck': 0,
  'green-tanker': 0,
  'car-hauler': 0,
  'purple-bulk': 0,
  'blue-doubles': 0,
  'volvo-bw': 0,
  'ram-hotshot': 0,
  'pete-livestock': 0,
  'pete-grain': 0,
  'volvo-van': 0,
  'white-car-hauler': 0,
};

/**
 * The trailer layer's own pin landmark: the kingpin
 * fraction in the TRAILER's own art — where the pin
 * sits in the trailer picture. The trailer box is
 * offset so THIS point lands on the cab's pin point.
 * At the natural hitch (Natural step) the landmark and
 * the cab's pin are the same base fraction, so the
 * follow model's kingpin-to-axle length is the
 * original one. Null on the same terms as
 * truckKingpinFrac.
 */
export function truckTrailerPinFrac(make: TruckMake, bobtail: boolean): number | null {
  if (bobtail) return null;
  return TRUCK_KINGPIN_FRAC[make] ?? null;
}

// ---------- FIFTH WHEEL SLIDE — REMOVED (NATURAL
// step, Dec 27, 2026) ----------
// History, for the record: Austin's idea (Dec 27,
// 2026, 11:05 AM CT) — slide the pin rearward so the
// trailer clears on turns. Two builds shipped it: the
// Slide + Frame Fill build (least slide zeroing the
// driving range, frame fill drawn into the cab layers)
// and the Space-to-90 build (least slide zeroing the
// FULL range to a dead 90 — 104–360 px per rig — with
// the junction as its own frame layer under the
// trailer; values in fresh-space90-report.md).
//
// Austin field-tested BOTH and rejected the look both
// times: the fill covered half the first hauled car
// and read as a solid slab; the 90-sized space read as
// a rig in three pieces — cab, long empty ladder,
// trailer. "Still no good." His references (the 3D
// turn video, the blue-truck junction photos) show a
// SMALL NATURAL gap with the trailer's corner swinging
// close BEHIND the cab. Boss's call, approved by
// Austin's "Start" (Dec 27, 4:00 PM CT): natural is
// what reads realistic — every space bought a worse
// lie. So the slide is OUT: truckKingpinFrac returns
// the base pin again, the frame layer is deleted, and
// the trailer layer draws UNDER the cab layer, so in a
// swing the trailer's front corner passes BEHIND the
// cab exactly as rendered in natural_work/ (added
// separation 0 px; the overlap is the corner passing
// behind, recorded per angle in
// fresh-naturalbuild-report.md). The 90° articulation
// stop stays: at the stop the corner rests behind the
// cab — the accepted trade. NO value may be put back
// here silently: any distance change beyond natural
// comes back to Austin as a measured option first.

/** Fifth wheel slide per rig — ALL ZERO (Natural
 *  step). Kept as the record that the mechanism is
 *  retired; truckKingpinFrac no longer reads it. */
export const TRUCK_SLIDE_FRAC: Partial<Record<TruckMake, number>> = {
  cascadia: 0,
  'volvo-red': 0,
  'teal-flatbed': 0,
  'log-truck': 0,
  'green-tanker': 0,
  'car-hauler': 0,
  'purple-bulk': 0,
  'blue-doubles': 0,
  'volvo-bw': 0,
  'ram-hotshot': 0,
  'pete-livestock': 0,
  'pete-grain': 0,
  'volvo-van': 0,
  'white-car-hauler': 0,
};

// ---------- 4-WAYS lamp layers (routefix step) ----------
// Austin rejected the drawn-blob 4-ways (Dec 25, 2026,
// 1:07 PM CT) and approved a preview made by masking the
// truck's ACTUAL painted rear-lens pixels and brightening
// them in place ("Yes yes yes", 1:35 PM; "All trucks get
// their lights like this one. Same size same place, right
// on the lights matching perfectly", 1:36 PM). These
// layers are exactly that, per rig: each is a same-canvas
// transparent PNG whose only content is that rig's own
// rear lens pixels (side tail clusters + rear markers —
// detected from its art, QA'd rig by rig; reflective tape
// and paint graphics excluded), brightened to a hot lit
// color over a soft halo grown from the same mask.
// Generated by hidden_files/gen_lamps_routefix.py and
// REGENERATED by hidden_files/gen_lamps_facingseq.py
// (Dec 25, 2026): the middle rear cluster no longer
// flashes (Austin's no-middle ruling, 2:06 PM CT), and
// several rigs got hand-fit fixes from his field catches
// (blue doubles mudflap logos, car hauler deck cars,
// livestock full-length coverage, RV swoosh paint,
// wrecker machinery — see the facingseq step record).
// The marker draws the layer over the art, in the
// identical box, on the ON half of the hazard blink — the
// flash IS the rig's own lights. Pac-Man has no painted
// rear lamps in his art, so he has no layer (null) — his
// 4-ways are the green arrows only, stated in the report.
export const TRUCK_LAMP_IMAGES: Partial<Record<TruckMake, ImageSourcePropType>> = {
  cascadia: require('../assets/trucks/lamps/lamp-top-cascadia.png'),
  'volvo-red': require('../assets/trucks/lamps/lamp-top-volvo-red.png'),
  'teal-flatbed': require('../assets/trucks/lamps/lamp-top-teal-flatbed.png'),
  'log-truck': require('../assets/trucks/lamps/lamp-top-log-truck.png'),
  'green-tanker': require('../assets/trucks/lamps/lamp-top-green-tanker.png'),
  'car-hauler': require('../assets/trucks/lamps/lamp-top-car-hauler.png'),
  rv: require('../assets/trucks/lamps/lamp-top-rv.png'),
  'purple-bulk': require('../assets/trucks/lamps/lamp-top-purple-bulk.png'),
  'blue-doubles': require('../assets/trucks/lamps/lamp-top-blue-doubles.png'),
  'volvo-bw': require('../assets/trucks/lamps/lamp-top-volvo-bw.png'),
  'ram-hotshot': require('../assets/trucks/lamps/lamp-top-ram-hotshot.png'),
  'pete-livestock': require('../assets/trucks/lamps/lamp-top-pete-livestock.png'),
  'pete-grain': require('../assets/trucks/lamps/lamp-top-pete-grain.png'),
  'volvo-van': require('../assets/trucks/lamps/lamp-top-volvo-van.png'),
  'tour-bus': require('../assets/trucks/lamps/lamp-top-tour-bus.png'),
  'dump-truck': require('../assets/trucks/lamps/lamp-top-dump-truck.png'),
  wrecker: require('../assets/trucks/lamps/lamp-top-wrecker.png'),
  'white-car-hauler': require('../assets/trucks/lamps/lamp-top-white-car-hauler.png'),
};

export const BOBTAIL_LAMP_IMAGES: Record<string, ImageSourcePropType> = {
  cascadia: require('../assets/trucks/lamps/lamp-bobtail-cascadia.png'),
  'volvo-red': require('../assets/trucks/lamps/lamp-bobtail-volvo-red.png'),
  'teal-flatbed': require('../assets/trucks/lamps/lamp-bobtail-teal-flatbed.png'),
  'log-truck': require('../assets/trucks/lamps/lamp-bobtail-log-truck.png'),
  'green-tanker': require('../assets/trucks/lamps/lamp-bobtail-green-tanker.png'),
  'car-hauler': require('../assets/trucks/lamps/lamp-bobtail-car-hauler.png'),
  'purple-bulk': require('../assets/trucks/lamps/lamp-bobtail-purple-bulk.png'),
  'blue-doubles': require('../assets/trucks/lamps/lamp-bobtail-blue-doubles.png'),
  'volvo-bw': require('../assets/trucks/lamps/lamp-bobtail-volvo-bw.png'),
  'ram-hotshot': require('../assets/trucks/lamps/lamp-bobtail-ram-hotshot.png'),
  'pete-livestock': require('../assets/trucks/lamps/lamp-bobtail-pete-livestock.png'),
  'pete-grain': require('../assets/trucks/lamps/lamp-bobtail-pete-grain.png'),
  'volvo-van': require('../assets/trucks/lamps/lamp-bobtail-volvo-van.png'),
  'white-car-hauler': require('../assets/trucks/lamps/lamp-bobtail-white-car-hauler.png'),
};

/** The rig's own rear-lamps layer for the 4-ways flash, bobtail-aware. */
export function truckLampImage(
  make: TruckMake,
  bobtail: boolean,
): ImageSourcePropType | null {
  if (bobtail) {
    return BOBTAIL_LAMP_IMAGES[make] ?? TRUCK_LAMP_IMAGES[make] ?? null;
  }
  return TRUCK_LAMP_IMAGES[make] ?? null;
}

// ---------- Sequential turn-signal lamp layers (facingseq step) ----------
// Austin approved the chase preview (Dec 25, 2026, 2:05 PM CT):
// on the turning side, the rig's three rear lamps light 1-2-3
// sweeping OUTWARD (innermost first, all three lit at the sweep's
// end, then off, repeat). Middle rear lights never join. Each
// entry is [lamp1, lamp2, lamp3] per side, split from the same
// hand-fitted per-rig masks as the hazard layers (generator:
// hidden_files/gen_lamps_facingseq.py) — same lamps, same place,
// tighter halo. TURN SIGNALS ONLY; hazards use the lamp layer
// above. Pac-Man has no painted rear lamps -> null (arrows only).
export const TRUCK_SEQ_LAMPS: Partial<Record<TruckMake, { l: ImageSourcePropType[]; r: ImageSourcePropType[] }>> = {
  'cascadia': {
    l: [require('../assets/trucks/lamps/seq-top-cascadia-l1.png'), require('../assets/trucks/lamps/seq-top-cascadia-l2.png'), require('../assets/trucks/lamps/seq-top-cascadia-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-cascadia-r1.png'), require('../assets/trucks/lamps/seq-top-cascadia-r2.png'), require('../assets/trucks/lamps/seq-top-cascadia-r3.png')],
  },
  'volvo-red': {
    l: [require('../assets/trucks/lamps/seq-top-volvo-red-l1.png'), require('../assets/trucks/lamps/seq-top-volvo-red-l2.png'), require('../assets/trucks/lamps/seq-top-volvo-red-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-volvo-red-r1.png'), require('../assets/trucks/lamps/seq-top-volvo-red-r2.png'), require('../assets/trucks/lamps/seq-top-volvo-red-r3.png')],
  },
  'teal-flatbed': {
    l: [require('../assets/trucks/lamps/seq-top-teal-flatbed-l1.png'), require('../assets/trucks/lamps/seq-top-teal-flatbed-l2.png'), require('../assets/trucks/lamps/seq-top-teal-flatbed-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-teal-flatbed-r1.png'), require('../assets/trucks/lamps/seq-top-teal-flatbed-r2.png'), require('../assets/trucks/lamps/seq-top-teal-flatbed-r3.png')],
  },
  'log-truck': {
    l: [require('../assets/trucks/lamps/seq-top-log-truck-l1.png'), require('../assets/trucks/lamps/seq-top-log-truck-l2.png'), require('../assets/trucks/lamps/seq-top-log-truck-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-log-truck-r1.png'), require('../assets/trucks/lamps/seq-top-log-truck-r2.png'), require('../assets/trucks/lamps/seq-top-log-truck-r3.png')],
  },
  'green-tanker': {
    l: [require('../assets/trucks/lamps/seq-top-green-tanker-l1.png'), require('../assets/trucks/lamps/seq-top-green-tanker-l2.png'), require('../assets/trucks/lamps/seq-top-green-tanker-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-green-tanker-r1.png'), require('../assets/trucks/lamps/seq-top-green-tanker-r2.png'), require('../assets/trucks/lamps/seq-top-green-tanker-r3.png')],
  },
  'car-hauler': {
    l: [require('../assets/trucks/lamps/seq-top-car-hauler-l1.png'), require('../assets/trucks/lamps/seq-top-car-hauler-l2.png'), require('../assets/trucks/lamps/seq-top-car-hauler-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-car-hauler-r1.png'), require('../assets/trucks/lamps/seq-top-car-hauler-r2.png'), require('../assets/trucks/lamps/seq-top-car-hauler-r3.png')],
  },
  'rv': {
    l: [require('../assets/trucks/lamps/seq-top-rv-l1.png'), require('../assets/trucks/lamps/seq-top-rv-l2.png'), require('../assets/trucks/lamps/seq-top-rv-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-rv-r1.png'), require('../assets/trucks/lamps/seq-top-rv-r2.png'), require('../assets/trucks/lamps/seq-top-rv-r3.png')],
  },
  'purple-bulk': {
    l: [require('../assets/trucks/lamps/seq-top-purple-bulk-l1.png'), require('../assets/trucks/lamps/seq-top-purple-bulk-l2.png'), require('../assets/trucks/lamps/seq-top-purple-bulk-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-purple-bulk-r1.png'), require('../assets/trucks/lamps/seq-top-purple-bulk-r2.png'), require('../assets/trucks/lamps/seq-top-purple-bulk-r3.png')],
  },
  'blue-doubles': {
    l: [require('../assets/trucks/lamps/seq-top-blue-doubles-l1.png'), require('../assets/trucks/lamps/seq-top-blue-doubles-l2.png'), require('../assets/trucks/lamps/seq-top-blue-doubles-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-blue-doubles-r1.png'), require('../assets/trucks/lamps/seq-top-blue-doubles-r2.png'), require('../assets/trucks/lamps/seq-top-blue-doubles-r3.png')],
  },
  'volvo-bw': {
    l: [require('../assets/trucks/lamps/seq-top-volvo-bw-l1.png'), require('../assets/trucks/lamps/seq-top-volvo-bw-l2.png'), require('../assets/trucks/lamps/seq-top-volvo-bw-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-volvo-bw-r1.png'), require('../assets/trucks/lamps/seq-top-volvo-bw-r2.png'), require('../assets/trucks/lamps/seq-top-volvo-bw-r3.png')],
  },
  'ram-hotshot': {
    l: [require('../assets/trucks/lamps/seq-top-ram-hotshot-l1.png'), require('../assets/trucks/lamps/seq-top-ram-hotshot-l2.png'), require('../assets/trucks/lamps/seq-top-ram-hotshot-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-ram-hotshot-r1.png'), require('../assets/trucks/lamps/seq-top-ram-hotshot-r2.png'), require('../assets/trucks/lamps/seq-top-ram-hotshot-r3.png')],
  },
  'pete-livestock': {
    l: [require('../assets/trucks/lamps/seq-top-pete-livestock-l1.png'), require('../assets/trucks/lamps/seq-top-pete-livestock-l2.png'), require('../assets/trucks/lamps/seq-top-pete-livestock-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-pete-livestock-r1.png'), require('../assets/trucks/lamps/seq-top-pete-livestock-r2.png'), require('../assets/trucks/lamps/seq-top-pete-livestock-r3.png')],
  },
  'pete-grain': {
    l: [require('../assets/trucks/lamps/seq-top-pete-grain-l1.png'), require('../assets/trucks/lamps/seq-top-pete-grain-l2.png'), require('../assets/trucks/lamps/seq-top-pete-grain-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-pete-grain-r1.png'), require('../assets/trucks/lamps/seq-top-pete-grain-r2.png'), require('../assets/trucks/lamps/seq-top-pete-grain-r3.png')],
  },
  'volvo-van': {
    l: [require('../assets/trucks/lamps/seq-top-volvo-van-l1.png'), require('../assets/trucks/lamps/seq-top-volvo-van-l2.png'), require('../assets/trucks/lamps/seq-top-volvo-van-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-volvo-van-r1.png'), require('../assets/trucks/lamps/seq-top-volvo-van-r2.png'), require('../assets/trucks/lamps/seq-top-volvo-van-r3.png')],
  },
  'tour-bus': {
    l: [require('../assets/trucks/lamps/seq-top-tour-bus-l1.png'), require('../assets/trucks/lamps/seq-top-tour-bus-l2.png'), require('../assets/trucks/lamps/seq-top-tour-bus-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-tour-bus-r1.png'), require('../assets/trucks/lamps/seq-top-tour-bus-r2.png'), require('../assets/trucks/lamps/seq-top-tour-bus-r3.png')],
  },
  'dump-truck': {
    l: [require('../assets/trucks/lamps/seq-top-dump-truck-l1.png'), require('../assets/trucks/lamps/seq-top-dump-truck-l2.png'), require('../assets/trucks/lamps/seq-top-dump-truck-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-dump-truck-r1.png'), require('../assets/trucks/lamps/seq-top-dump-truck-r2.png'), require('../assets/trucks/lamps/seq-top-dump-truck-r3.png')],
  },
  'wrecker': {
    l: [require('../assets/trucks/lamps/seq-top-wrecker-l1.png'), require('../assets/trucks/lamps/seq-top-wrecker-l2.png'), require('../assets/trucks/lamps/seq-top-wrecker-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-wrecker-r1.png'), require('../assets/trucks/lamps/seq-top-wrecker-r2.png'), require('../assets/trucks/lamps/seq-top-wrecker-r3.png')],
  },
  'white-car-hauler': {
    l: [require('../assets/trucks/lamps/seq-top-white-car-hauler-l1.png'), require('../assets/trucks/lamps/seq-top-white-car-hauler-l2.png'), require('../assets/trucks/lamps/seq-top-white-car-hauler-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-white-car-hauler-r1.png'), require('../assets/trucks/lamps/seq-top-white-car-hauler-r2.png'), require('../assets/trucks/lamps/seq-top-white-car-hauler-r3.png')],
  },
};

export const BOBTAIL_SEQ_LAMPS: Record<string, { l: ImageSourcePropType[]; r: ImageSourcePropType[] }> = {
  'cascadia': {
    l: [require('../assets/trucks/lamps/seq-bobtail-cascadia-l1.png'), require('../assets/trucks/lamps/seq-bobtail-cascadia-l2.png'), require('../assets/trucks/lamps/seq-bobtail-cascadia-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-cascadia-r1.png'), require('../assets/trucks/lamps/seq-bobtail-cascadia-r2.png'), require('../assets/trucks/lamps/seq-bobtail-cascadia-r3.png')],
  },
  'volvo-red': {
    l: [require('../assets/trucks/lamps/seq-bobtail-volvo-red-l1.png'), require('../assets/trucks/lamps/seq-bobtail-volvo-red-l2.png'), require('../assets/trucks/lamps/seq-bobtail-volvo-red-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-volvo-red-r1.png'), require('../assets/trucks/lamps/seq-bobtail-volvo-red-r2.png'), require('../assets/trucks/lamps/seq-bobtail-volvo-red-r3.png')],
  },
  'teal-flatbed': {
    l: [require('../assets/trucks/lamps/seq-bobtail-teal-flatbed-l1.png'), require('../assets/trucks/lamps/seq-bobtail-teal-flatbed-l2.png'), require('../assets/trucks/lamps/seq-bobtail-teal-flatbed-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-teal-flatbed-r1.png'), require('../assets/trucks/lamps/seq-bobtail-teal-flatbed-r2.png'), require('../assets/trucks/lamps/seq-bobtail-teal-flatbed-r3.png')],
  },
  'log-truck': {
    l: [require('../assets/trucks/lamps/seq-bobtail-log-truck-l1.png'), require('../assets/trucks/lamps/seq-bobtail-log-truck-l2.png'), require('../assets/trucks/lamps/seq-bobtail-log-truck-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-log-truck-r1.png'), require('../assets/trucks/lamps/seq-bobtail-log-truck-r2.png'), require('../assets/trucks/lamps/seq-bobtail-log-truck-r3.png')],
  },
  'green-tanker': {
    l: [require('../assets/trucks/lamps/seq-bobtail-green-tanker-l1.png'), require('../assets/trucks/lamps/seq-bobtail-green-tanker-l2.png'), require('../assets/trucks/lamps/seq-bobtail-green-tanker-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-green-tanker-r1.png'), require('../assets/trucks/lamps/seq-bobtail-green-tanker-r2.png'), require('../assets/trucks/lamps/seq-bobtail-green-tanker-r3.png')],
  },
  'car-hauler': {
    l: [require('../assets/trucks/lamps/seq-bobtail-car-hauler-l1.png'), require('../assets/trucks/lamps/seq-bobtail-car-hauler-l2.png'), require('../assets/trucks/lamps/seq-bobtail-car-hauler-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-car-hauler-r1.png'), require('../assets/trucks/lamps/seq-bobtail-car-hauler-r2.png'), require('../assets/trucks/lamps/seq-bobtail-car-hauler-r3.png')],
  },
  'purple-bulk': {
    l: [require('../assets/trucks/lamps/seq-bobtail-purple-bulk-l1.png'), require('../assets/trucks/lamps/seq-bobtail-purple-bulk-l2.png'), require('../assets/trucks/lamps/seq-bobtail-purple-bulk-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-purple-bulk-r1.png'), require('../assets/trucks/lamps/seq-bobtail-purple-bulk-r2.png'), require('../assets/trucks/lamps/seq-bobtail-purple-bulk-r3.png')],
  },
  'blue-doubles': {
    l: [require('../assets/trucks/lamps/seq-bobtail-blue-doubles-l1.png'), require('../assets/trucks/lamps/seq-bobtail-blue-doubles-l2.png'), require('../assets/trucks/lamps/seq-bobtail-blue-doubles-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-blue-doubles-r1.png'), require('../assets/trucks/lamps/seq-bobtail-blue-doubles-r2.png'), require('../assets/trucks/lamps/seq-bobtail-blue-doubles-r3.png')],
  },
  'volvo-bw': {
    l: [require('../assets/trucks/lamps/seq-bobtail-volvo-bw-l1.png'), require('../assets/trucks/lamps/seq-bobtail-volvo-bw-l2.png'), require('../assets/trucks/lamps/seq-bobtail-volvo-bw-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-volvo-bw-r1.png'), require('../assets/trucks/lamps/seq-bobtail-volvo-bw-r2.png'), require('../assets/trucks/lamps/seq-bobtail-volvo-bw-r3.png')],
  },
  'ram-hotshot': {
    l: [require('../assets/trucks/lamps/seq-bobtail-ram-hotshot-l1.png'), require('../assets/trucks/lamps/seq-bobtail-ram-hotshot-l2.png'), require('../assets/trucks/lamps/seq-bobtail-ram-hotshot-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-ram-hotshot-r1.png'), require('../assets/trucks/lamps/seq-bobtail-ram-hotshot-r2.png'), require('../assets/trucks/lamps/seq-bobtail-ram-hotshot-r3.png')],
  },
  'pete-livestock': {
    l: [require('../assets/trucks/lamps/seq-bobtail-pete-livestock-l1.png'), require('../assets/trucks/lamps/seq-bobtail-pete-livestock-l2.png'), require('../assets/trucks/lamps/seq-bobtail-pete-livestock-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-pete-livestock-r1.png'), require('../assets/trucks/lamps/seq-bobtail-pete-livestock-r2.png'), require('../assets/trucks/lamps/seq-bobtail-pete-livestock-r3.png')],
  },
  'pete-grain': {
    l: [require('../assets/trucks/lamps/seq-bobtail-pete-grain-l1.png'), require('../assets/trucks/lamps/seq-bobtail-pete-grain-l2.png'), require('../assets/trucks/lamps/seq-bobtail-pete-grain-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-pete-grain-r1.png'), require('../assets/trucks/lamps/seq-bobtail-pete-grain-r2.png'), require('../assets/trucks/lamps/seq-bobtail-pete-grain-r3.png')],
  },
  'volvo-van': {
    l: [require('../assets/trucks/lamps/seq-bobtail-volvo-van-l1.png'), require('../assets/trucks/lamps/seq-bobtail-volvo-van-l2.png'), require('../assets/trucks/lamps/seq-bobtail-volvo-van-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-volvo-van-r1.png'), require('../assets/trucks/lamps/seq-bobtail-volvo-van-r2.png'), require('../assets/trucks/lamps/seq-bobtail-volvo-van-r3.png')],
  },
  'white-car-hauler': {
    l: [require('../assets/trucks/lamps/seq-bobtail-white-car-hauler-l1.png'), require('../assets/trucks/lamps/seq-bobtail-white-car-hauler-l2.png'), require('../assets/trucks/lamps/seq-bobtail-white-car-hauler-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-white-car-hauler-r1.png'), require('../assets/trucks/lamps/seq-bobtail-white-car-hauler-r2.png'), require('../assets/trucks/lamps/seq-bobtail-white-car-hauler-r3.png')],
  },
};

/** The turning side's 3 sequential lamp layers, innermost first. */
export function truckSeqLampImages(
  make: TruckMake,
  bobtail: boolean,
  side: 'left' | 'right',
): ImageSourcePropType[] | null {
  const set = bobtail
    ? BOBTAIL_SEQ_LAMPS[make] ?? TRUCK_SEQ_LAMPS[make]
    : TRUCK_SEQ_LAMPS[make];
  if (!set) return null;
  return side === 'left' ? set.l : set.r;
}

// ---------- Wrecker front light bar (facingseq step) ----------
// Austin's own design (Dec 25, 2026, 3:25 PM CT): a real
// light bar across the FRONT TOP of the wrecker's cab —
// black housing, 12 round LED lenses in three sections
// (4 red · 4 yellow · 4 white). The sections strobe IN
// TURN (red section lit, then yellow, then white) while
// the stopped hazards run; the approved preview is
// wrecker-with-light-bar.mp4. Three full-canvas state
// layers [red, yellow, white] — the housing and the dark
// lenses are identical in all three; only the lit section
// changes. Rendered by the generator
// hidden_files/gen_lamps_facingseq.py from the standalone
// bar design he had made. Wrecker only.
export const TRUCK_LIGHTBAR_IMAGES: Partial<Record<TruckMake, ImageSourcePropType[]>> = {
  wrecker: [
    require('../assets/trucks/lamps/lightbar-wrecker-red.png'),
    require('../assets/trucks/lamps/lightbar-wrecker-yellow.png'),
    require('../assets/trucks/lamps/lightbar-wrecker-white.png'),
  ],
};

/** The wrecker's light-bar state layers [red, yellow, white], else null. */
export function truckLightBarImages(
  make: TruckMake,
  bobtail: boolean,
): ImageSourcePropType[] | null {
  if (bobtail) return null;
  return TRUCK_LIGHTBAR_IMAGES[make] ?? null;
}

// ---------- Wrecker back-window strobes (menu-dash step) ----------
// Austin (Dec 25, 2026, 3:29-3:33 PM CT), final form v3,
// approved "Perfect": two SMALL strobes INSIDE the cab's
// back window — red on one side, blue on the other,
// ALTERNATING while the stopped hazards run, alongside the
// front light bar and the rear side clusters. The white
// window flash idea is dropped (do not revive it). Each
// layer is one small radial light clipped to the window
// glass detected in the art itself — never a panel over
// the window, never light on the paint. Rendered by
// hidden_files/gen_winstrobe_menudash.py. Wrecker only.
export const TRUCK_WINSTROBE_IMAGES: Partial<Record<TruckMake, ImageSourcePropType[]>> = {
  wrecker: [
    require('../assets/trucks/lamps/winstrobe-wrecker-red.png'),
    require('../assets/trucks/lamps/winstrobe-wrecker-blue.png'),
  ],
};

/** The wrecker's back-window strobe layers [red, blue], else null. */
export function truckWinStrobeImages(
  make: TruckMake,
  bobtail: boolean,
): ImageSourcePropType[] | null {
  if (bobtail) return null;
  return TRUCK_WINSTROBE_IMAGES[make] ?? null;
}
