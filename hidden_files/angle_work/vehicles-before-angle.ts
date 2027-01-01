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
  | 'black-lowboy'
  | 'blue-reefer'
  | 'red-tanker'
  | 'white-car-hauler'
  | 'blue-van'
  | 'green-volvo-lowboy'
  | 'blue-peterbilt-van'
  | 'white-kenworth-reefer'
  | 'black-volvo-flatbed'
  | 'red-volvo-carhauler'
  | 'black-kenworth-tanker'
  | 'blue-volvo-van'
  | 'red-peterbilt-carhauler'
  | 'purple-freightliner-van'
  | 'green-mack-sidedump'
  | 'white-kenworth-log'
  | 'teal-kenworth-grain'
  | 'black-volvo-livestock'
  | 'yellow-peterbilt-lowboy'
  | 'orange-international-van'
  | 'maroon-freightliner-van'
  | 'silver-mack-tanker'
  | 'blue-kenworth-coil'
  | 'white-volvo-flatbed'
  | 'red-kenworth-tanker'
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
  {
    key: 'wrecker',
    label: 'Wrecker',
    image: require('../assets/trucks/picker-wrecker.png'),
  },
  // Showcase step (Dec 25, 2026): 25 new trucks join the
  // lineup — Austin's five from his photos today first,
  // then the 20-truck arsenal batch. Full names, never
  // shortened (the showcase picker shows them whole).
  {
    key: 'black-lowboy',
    label: 'Black Lowboy Excavator',
    image: require('../assets/trucks/picker-black-lowboy.png'),
  },
  {
    key: 'blue-reefer',
    label: 'Blue Reefer',
    image: require('../assets/trucks/picker-blue-reefer.png'),
  },
  {
    key: 'red-tanker',
    label: 'Red Fuel Tanker',
    image: require('../assets/trucks/picker-red-tanker.png'),
  },
  {
    key: 'white-car-hauler',
    label: 'White Car Hauler',
    image: require('../assets/trucks/picker-white-car-hauler.png'),
  },
  {
    key: 'blue-van',
    label: 'Blue Dry Van',
    image: require('../assets/trucks/picker-blue-van.png'),
  },
  {
    key: 'green-volvo-lowboy',
    label: 'Green Volvo Lowboy',
    image: require('../assets/trucks/picker-green-volvo-lowboy.png'),
  },
  {
    key: 'blue-peterbilt-van',
    label: 'Blue Peterbilt Van',
    image: require('../assets/trucks/picker-blue-peterbilt-van.png'),
  },
  {
    key: 'white-kenworth-reefer',
    label: 'White Kenworth Reefer',
    image: require('../assets/trucks/picker-white-kenworth-reefer.png'),
  },
  {
    key: 'black-volvo-flatbed',
    label: 'Black Volvo Flatbed',
    image: require('../assets/trucks/picker-black-volvo-flatbed.png'),
  },
  {
    key: 'red-volvo-carhauler',
    label: 'Red Volvo Car Hauler',
    image: require('../assets/trucks/picker-red-volvo-carhauler.png'),
  },
  {
    key: 'black-kenworth-tanker',
    label: 'Black Kenworth Tanker',
    image: require('../assets/trucks/picker-black-kenworth-tanker.png'),
  },
  {
    key: 'blue-volvo-van',
    label: 'Blue Volvo Van',
    image: require('../assets/trucks/picker-blue-volvo-van.png'),
  },
  {
    key: 'red-peterbilt-carhauler',
    label: 'Red Peterbilt Car Hauler',
    image: require('../assets/trucks/picker-red-peterbilt-carhauler.png'),
  },
  {
    key: 'purple-freightliner-van',
    label: 'Purple Freightliner Van',
    image: require('../assets/trucks/picker-purple-freightliner-van.png'),
  },
  {
    key: 'green-mack-sidedump',
    label: 'Green Mack Side Dump',
    image: require('../assets/trucks/picker-green-mack-sidedump.png'),
  },
  {
    key: 'white-kenworth-log',
    label: 'White Kenworth Log Truck',
    image: require('../assets/trucks/picker-white-kenworth-log.png'),
  },
  {
    key: 'teal-kenworth-grain',
    label: 'Teal Kenworth Hopper',
    image: require('../assets/trucks/picker-teal-kenworth-grain.png'),
  },
  {
    key: 'black-volvo-livestock',
    label: 'Black Volvo Livestock',
    image: require('../assets/trucks/picker-black-volvo-livestock.png'),
  },
  {
    key: 'yellow-peterbilt-lowboy',
    label: 'Yellow Peterbilt Lowboy',
    image: require('../assets/trucks/picker-yellow-peterbilt-lowboy.png'),
  },
  {
    key: 'orange-international-van',
    label: 'Orange International Van',
    image: require('../assets/trucks/picker-orange-international-van.png'),
  },
  {
    key: 'maroon-freightliner-van',
    label: 'Maroon Freightliner Van',
    image: require('../assets/trucks/picker-maroon-freightliner-van.png'),
  },
  {
    key: 'silver-mack-tanker',
    label: 'Silver Mack Tanker',
    image: require('../assets/trucks/picker-silver-mack-tanker.png'),
  },
  {
    key: 'blue-kenworth-coil',
    label: 'Blue Kenworth Coil Flatbed',
    image: require('../assets/trucks/picker-blue-kenworth-coil.png'),
  },
  {
    key: 'white-volvo-flatbed',
    label: 'White Volvo Flatbed',
    image: require('../assets/trucks/picker-white-volvo-flatbed.png'),
  },
  {
    key: 'red-kenworth-tanker',
    label: 'Red Kenworth Tanker',
    image: require('../assets/trucks/picker-red-kenworth-tanker.png'),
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
    value === 'black-lowboy' ||
    value === 'blue-reefer' ||
    value === 'red-tanker' ||
    value === 'white-car-hauler' ||
    value === 'blue-van' ||
    value === 'green-volvo-lowboy' ||
    value === 'blue-peterbilt-van' ||
    value === 'white-kenworth-reefer' ||
    value === 'black-volvo-flatbed' ||
    value === 'red-volvo-carhauler' ||
    value === 'black-kenworth-tanker' ||
    value === 'blue-volvo-van' ||
    value === 'red-peterbilt-carhauler' ||
    value === 'purple-freightliner-van' ||
    value === 'green-mack-sidedump' ||
    value === 'white-kenworth-log' ||
    value === 'teal-kenworth-grain' ||
    value === 'black-volvo-livestock' ||
    value === 'yellow-peterbilt-lowboy' ||
    value === 'orange-international-van' ||
    value === 'maroon-freightliner-van' ||
    value === 'silver-mack-tanker' ||
    value === 'blue-kenworth-coil' ||
    value === 'white-volvo-flatbed' ||
    value === 'red-kenworth-tanker' ||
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
  'black-lowboy': require('../assets/trucks/top-black-lowboy.png'),
  'blue-reefer': require('../assets/trucks/top-blue-reefer.png'),
  'red-tanker': require('../assets/trucks/top-red-tanker.png'),
  'white-car-hauler': require('../assets/trucks/top-white-car-hauler.png'),
  'blue-van': require('../assets/trucks/top-blue-van.png'),
  'green-volvo-lowboy': require('../assets/trucks/top-green-volvo-lowboy.png'),
  'blue-peterbilt-van': require('../assets/trucks/top-blue-peterbilt-van.png'),
  'white-kenworth-reefer': require('../assets/trucks/top-white-kenworth-reefer.png'),
  'black-volvo-flatbed': require('../assets/trucks/top-black-volvo-flatbed.png'),
  'red-volvo-carhauler': require('../assets/trucks/top-red-volvo-carhauler.png'),
  'black-kenworth-tanker': require('../assets/trucks/top-black-kenworth-tanker.png'),
  'blue-volvo-van': require('../assets/trucks/top-blue-volvo-van.png'),
  'red-peterbilt-carhauler': require('../assets/trucks/top-red-peterbilt-carhauler.png'),
  'purple-freightliner-van': require('../assets/trucks/top-purple-freightliner-van.png'),
  'green-mack-sidedump': require('../assets/trucks/top-green-mack-sidedump.png'),
  'white-kenworth-log': require('../assets/trucks/top-white-kenworth-log.png'),
  'teal-kenworth-grain': require('../assets/trucks/top-teal-kenworth-grain.png'),
  'black-volvo-livestock': require('../assets/trucks/top-black-volvo-livestock.png'),
  'yellow-peterbilt-lowboy': require('../assets/trucks/top-yellow-peterbilt-lowboy.png'),
  'orange-international-van': require('../assets/trucks/top-orange-international-van.png'),
  'maroon-freightliner-van': require('../assets/trucks/top-maroon-freightliner-van.png'),
  'silver-mack-tanker': require('../assets/trucks/top-silver-mack-tanker.png'),
  'blue-kenworth-coil': require('../assets/trucks/top-blue-kenworth-coil.png'),
  'white-volvo-flatbed': require('../assets/trucks/top-white-volvo-flatbed.png'),
  'red-kenworth-tanker': require('../assets/trucks/top-red-kenworth-tanker.png'),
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

export interface MirrorSpot {
  lx: number;
  rx: number;
  y: number;
}

export const TRUCK_MIRROR_SPOTS: Partial<Record<TruckMake, MirrorSpot>> = {
  cascadia: { lx: 0.081, rx: 0.919, y: 0.086 },
  'volvo-red': { lx: 0.125, rx: 0.875, y: 0.108 },
  'teal-flatbed': { lx: 0.185, rx: 0.815, y: 0.165 },
  'log-truck': { lx: 0.15, rx: 0.85, y: 0.125 },
  'green-tanker': { lx: 0.145, rx: 0.858, y: 0.165 },
  'car-hauler': { lx: 0.072, rx: 0.928, y: 0.075 },
  rv: { lx: 0.084, rx: 0.9, y: 0.145 },
  'purple-bulk': { lx: 0.095, rx: 0.905, y: 0.088 },
  'blue-doubles': { lx: 0.043, rx: 0.946, y: 0.101 },
  'volvo-bw': { lx: 0.045, rx: 0.955, y: 0.055 },
  'ram-hotshot': { lx: 0.148, rx: 0.857, y: 0.072 },
  'pete-livestock': { lx: 0.2, rx: 0.8, y: 0.125 },
  'pete-grain': { lx: 0.128, rx: 0.872, y: 0.117 },
  'volvo-van': { lx: 0.135, rx: 0.865, y: 0.07 },
  'tour-bus': { lx: 0.161, rx: 0.837, y: 0.134 },
  'dump-truck': { lx: 0.185, rx: 0.824, y: 0.15 },
  wrecker: { lx: 0.007, rx: 0.988, y: 0.144 },
  'black-lowboy': { lx: 0.241, rx: 0.754, y: 0.125 },
  'blue-reefer': { lx: 0.33, rx: 0.67, y: 0.055 },
  'red-tanker': { lx: 0.135, rx: 0.855, y: 0.146 },
  'white-car-hauler': { lx: 0.154, rx: 0.848, y: 0.105 },
  'blue-van': { lx: 0.11, rx: 0.882, y: 0.085 },
  'green-volvo-lowboy': { lx: 0.049, rx: 0.955, y: 0.145 },
  'blue-peterbilt-van': { lx: 0.055, rx: 0.945, y: 0.235 },
  'white-kenworth-reefer': { lx: 0.055, rx: 0.945, y: 0.25 },
  'black-volvo-flatbed': { lx: 0.06, rx: 0.94, y: 0.19 },
  'red-volvo-carhauler': { lx: 0.295, rx: 0.705, y: 0.215 },
  'black-kenworth-tanker': { lx: 0.155, rx: 0.44, y: 0.125 },
  'blue-volvo-van': { lx: 0.075, rx: 0.925, y: 0.126 },
  'red-peterbilt-carhauler': { lx: 0.14, rx: 0.86, y: 0.135 },
  'purple-freightliner-van': { lx: 0.045, rx: 0.955, y: 0.19 },
  'green-mack-sidedump': { lx: 0.035, rx: 0.965, y: 0.25 },
  'white-kenworth-log': { lx: 0.045, rx: 0.955, y: 0.2 },
  'teal-kenworth-grain': { lx: 0.05, rx: 0.95, y: 0.18 },
  'black-volvo-livestock': { lx: 0.1, rx: 0.9, y: 0.06 },
  'yellow-peterbilt-lowboy': { lx: 0.04, rx: 0.96, y: 0.216 },
  'orange-international-van': { lx: 0.045, rx: 0.955, y: 0.17 },
  'maroon-freightliner-van': { lx: 0.06, rx: 0.94, y: 0.145 },
  'silver-mack-tanker': { lx: 0.045, rx: 0.955, y: 0.216 },
  'blue-kenworth-coil': { lx: 0.1, rx: 0.9, y: 0.135 },
  'white-volvo-flatbed': { lx: 0.05, rx: 0.95, y: 0.17 },
  'red-kenworth-tanker': { lx: 0.045, rx: 0.955, y: 0.17 },
};

export const BOBTAIL_MIRROR_SPOTS: Partial<Record<TruckMake, MirrorSpot>> = {
  cascadia: { lx: 0.072, rx: 0.928, y: 0.35 },
  'volvo-red': { lx: 0.082, rx: 0.918, y: 0.375 },
  'teal-flatbed': { lx: 0.002, rx: 0.998, y: 0.235 },
  'log-truck': { lx: 0.008, rx: 0.992, y: 0.305 },
  'green-tanker': { lx: 0.015, rx: 0.987, y: 0.295 },
  'car-hauler': { lx: 0.012, rx: 0.988, y: 0.215 },
  'purple-bulk': { lx: 0.012, rx: 0.988, y: 0.32 },
  'blue-doubles': { lx: 0.051, rx: 0.945, y: 0.176 },
  'volvo-bw': { lx: 0.038, rx: 0.962, y: 0.395 },
  'ram-hotshot': { lx: 0.014, rx: 0.978, y: 0.146 },
  'pete-livestock': { lx: 0.002, rx: 0.998, y: 0.35 },
  'pete-grain': { lx: 0.038, rx: 0.962, y: 0.28 },
  'volvo-van': { lx: 0.112, rx: 0.888, y: 0.36 },
  'black-lowboy': { lx: 0.04, rx: 0.96, y: 0.25 },
  'blue-reefer': { lx: 0.055, rx: 0.945, y: 0.28 },
  'red-tanker': { lx: 0.083, rx: 0.92, y: 0.157 },
  'white-car-hauler': { lx: 0.03, rx: 0.97, y: 0.3 },
  'blue-van': { lx: 0.005, rx: 0.993, y: 0.25 },
  'green-volvo-lowboy': { lx: 0.119, rx: 0.876, y: 0.215 },
  'blue-peterbilt-van': { lx: 0.045, rx: 0.955, y: 0.26 },
  'white-kenworth-reefer': { lx: 0.05, rx: 0.95, y: 0.225 },
  'black-volvo-flatbed': { lx: 0.045, rx: 0.955, y: 0.28 },
  'red-volvo-carhauler': { lx: 0.031, rx: 0.972, y: 0.162 },
  'black-kenworth-tanker': { lx: 0.075, rx: 0.925, y: 0.235 },
  'blue-volvo-van': { lx: 0.05, rx: 0.95, y: 0.216 },
  'red-peterbilt-carhauler': { lx: 0.03, rx: 0.97, y: 0.25 },
  'purple-freightliner-van': { lx: 0.099, rx: 0.897, y: 0.075 },
  'green-mack-sidedump': { lx: 0.015, rx: 0.985, y: 0.4 },
  'white-kenworth-log': { lx: 0.03, rx: 0.97, y: 0.325 },
  'teal-kenworth-grain': { lx: 0.025, rx: 0.975, y: 0.325 },
  'black-volvo-livestock': { lx: 0.01, rx: 0.99, y: 0.35 },
  'yellow-peterbilt-lowboy': { lx: 0.02, rx: 0.98, y: 0.325 },
  'orange-international-van': { lx: 0.015, rx: 0.985, y: 0.31 },
  'maroon-freightliner-van': { lx: 0.045, rx: 0.955, y: 0.135 },
  'silver-mack-tanker': { lx: 0.02, rx: 0.98, y: 0.35 },
  'blue-kenworth-coil': { lx: 0.015, rx: 0.985, y: 0.35 },
  'white-volvo-flatbed': { lx: 0.02, rx: 0.98, y: 0.34 },
  'red-kenworth-tanker': { lx: 0.02, rx: 0.98, y: 0.235 },
};

/** The mirror spot for the art actually drawn (bobtail-aware). */
export function truckMirrorSpot(make: TruckMake, bobtail: boolean): MirrorSpot | null {
  if (bobtail) {
    return BOBTAIL_MIRROR_SPOTS[make] ?? TRUCK_MIRROR_SPOTS[make] ?? null;
  }
  return TRUCK_MIRROR_SPOTS[make] ?? null;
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
  'black-lowboy': require('../assets/trucks/bobtail-black-lowboy.png'),
  'blue-reefer': require('../assets/trucks/bobtail-blue-reefer.png'),
  'red-tanker': require('../assets/trucks/bobtail-red-tanker.png'),
  'white-car-hauler': require('../assets/trucks/bobtail-white-car-hauler.png'),
  'blue-van': require('../assets/trucks/bobtail-blue-van.png'),
  'green-volvo-lowboy': require('../assets/trucks/bobtail-green-volvo-lowboy.png'),
  'blue-peterbilt-van': require('../assets/trucks/bobtail-blue-peterbilt-van.png'),
  'white-kenworth-reefer': require('../assets/trucks/bobtail-white-kenworth-reefer.png'),
  'black-volvo-flatbed': require('../assets/trucks/bobtail-black-volvo-flatbed.png'),
  'red-volvo-carhauler': require('../assets/trucks/bobtail-red-volvo-carhauler.png'),
  'black-kenworth-tanker': require('../assets/trucks/bobtail-black-kenworth-tanker.png'),
  'blue-volvo-van': require('../assets/trucks/bobtail-blue-volvo-van.png'),
  'red-peterbilt-carhauler': require('../assets/trucks/bobtail-red-peterbilt-carhauler.png'),
  'purple-freightliner-van': require('../assets/trucks/bobtail-purple-freightliner-van.png'),
  'green-mack-sidedump': require('../assets/trucks/bobtail-green-mack-sidedump.png'),
  'white-kenworth-log': require('../assets/trucks/bobtail-white-kenworth-log.png'),
  'teal-kenworth-grain': require('../assets/trucks/bobtail-teal-kenworth-grain.png'),
  'black-volvo-livestock': require('../assets/trucks/bobtail-black-volvo-livestock.png'),
  'yellow-peterbilt-lowboy': require('../assets/trucks/bobtail-yellow-peterbilt-lowboy.png'),
  'orange-international-van': require('../assets/trucks/bobtail-orange-international-van.png'),
  'maroon-freightliner-van': require('../assets/trucks/bobtail-maroon-freightliner-van.png'),
  'silver-mack-tanker': require('../assets/trucks/bobtail-silver-mack-tanker.png'),
  'blue-kenworth-coil': require('../assets/trucks/bobtail-blue-kenworth-coil.png'),
  'white-volvo-flatbed': require('../assets/trucks/bobtail-white-volvo-flatbed.png'),
  'red-kenworth-tanker': require('../assets/trucks/bobtail-red-kenworth-tanker.png'),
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
  'black-lowboy': require('../assets/trucks/lamps/lamp-top-black-lowboy.png'),
  'blue-reefer': require('../assets/trucks/lamps/lamp-top-blue-reefer.png'),
  'red-tanker': require('../assets/trucks/lamps/lamp-top-red-tanker.png'),
  'white-car-hauler': require('../assets/trucks/lamps/lamp-top-white-car-hauler.png'),
  'blue-van': require('../assets/trucks/lamps/lamp-top-blue-van.png'),
  'green-volvo-lowboy': require('../assets/trucks/lamps/lamp-top-green-volvo-lowboy.png'),
  'blue-peterbilt-van': require('../assets/trucks/lamps/lamp-top-blue-peterbilt-van.png'),
  'white-kenworth-reefer': require('../assets/trucks/lamps/lamp-top-white-kenworth-reefer.png'),
  'black-volvo-flatbed': require('../assets/trucks/lamps/lamp-top-black-volvo-flatbed.png'),
  'red-volvo-carhauler': require('../assets/trucks/lamps/lamp-top-red-volvo-carhauler.png'),
  'black-kenworth-tanker': require('../assets/trucks/lamps/lamp-top-black-kenworth-tanker.png'),
  'blue-volvo-van': require('../assets/trucks/lamps/lamp-top-blue-volvo-van.png'),
  'red-peterbilt-carhauler': require('../assets/trucks/lamps/lamp-top-red-peterbilt-carhauler.png'),
  'purple-freightliner-van': require('../assets/trucks/lamps/lamp-top-purple-freightliner-van.png'),
  'green-mack-sidedump': require('../assets/trucks/lamps/lamp-top-green-mack-sidedump.png'),
  'white-kenworth-log': require('../assets/trucks/lamps/lamp-top-white-kenworth-log.png'),
  'teal-kenworth-grain': require('../assets/trucks/lamps/lamp-top-teal-kenworth-grain.png'),
  'black-volvo-livestock': require('../assets/trucks/lamps/lamp-top-black-volvo-livestock.png'),
  'yellow-peterbilt-lowboy': require('../assets/trucks/lamps/lamp-top-yellow-peterbilt-lowboy.png'),
  'orange-international-van': require('../assets/trucks/lamps/lamp-top-orange-international-van.png'),
  'maroon-freightliner-van': require('../assets/trucks/lamps/lamp-top-maroon-freightliner-van.png'),
  'silver-mack-tanker': require('../assets/trucks/lamps/lamp-top-silver-mack-tanker.png'),
  'blue-kenworth-coil': require('../assets/trucks/lamps/lamp-top-blue-kenworth-coil.png'),
  'white-volvo-flatbed': require('../assets/trucks/lamps/lamp-top-white-volvo-flatbed.png'),
  'red-kenworth-tanker': require('../assets/trucks/lamps/lamp-top-red-kenworth-tanker.png'),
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
  'black-lowboy': require('../assets/trucks/lamps/lamp-bobtail-black-lowboy.png'),
  'blue-reefer': require('../assets/trucks/lamps/lamp-bobtail-blue-reefer.png'),
  'red-tanker': require('../assets/trucks/lamps/lamp-bobtail-red-tanker.png'),
  'white-car-hauler': require('../assets/trucks/lamps/lamp-bobtail-white-car-hauler.png'),
  'blue-van': require('../assets/trucks/lamps/lamp-bobtail-blue-van.png'),
  'green-volvo-lowboy': require('../assets/trucks/lamps/lamp-bobtail-green-volvo-lowboy.png'),
  'blue-peterbilt-van': require('../assets/trucks/lamps/lamp-bobtail-blue-peterbilt-van.png'),
  'white-kenworth-reefer': require('../assets/trucks/lamps/lamp-bobtail-white-kenworth-reefer.png'),
  'black-volvo-flatbed': require('../assets/trucks/lamps/lamp-bobtail-black-volvo-flatbed.png'),
  'red-volvo-carhauler': require('../assets/trucks/lamps/lamp-bobtail-red-volvo-carhauler.png'),
  'black-kenworth-tanker': require('../assets/trucks/lamps/lamp-bobtail-black-kenworth-tanker.png'),
  'blue-volvo-van': require('../assets/trucks/lamps/lamp-bobtail-blue-volvo-van.png'),
  'red-peterbilt-carhauler': require('../assets/trucks/lamps/lamp-bobtail-red-peterbilt-carhauler.png'),
  'purple-freightliner-van': require('../assets/trucks/lamps/lamp-bobtail-purple-freightliner-van.png'),
  'green-mack-sidedump': require('../assets/trucks/lamps/lamp-bobtail-green-mack-sidedump.png'),
  'white-kenworth-log': require('../assets/trucks/lamps/lamp-bobtail-white-kenworth-log.png'),
  'teal-kenworth-grain': require('../assets/trucks/lamps/lamp-bobtail-teal-kenworth-grain.png'),
  'black-volvo-livestock': require('../assets/trucks/lamps/lamp-bobtail-black-volvo-livestock.png'),
  'yellow-peterbilt-lowboy': require('../assets/trucks/lamps/lamp-bobtail-yellow-peterbilt-lowboy.png'),
  'orange-international-van': require('../assets/trucks/lamps/lamp-bobtail-orange-international-van.png'),
  'maroon-freightliner-van': require('../assets/trucks/lamps/lamp-bobtail-maroon-freightliner-van.png'),
  'silver-mack-tanker': require('../assets/trucks/lamps/lamp-bobtail-silver-mack-tanker.png'),
  'blue-kenworth-coil': require('../assets/trucks/lamps/lamp-bobtail-blue-kenworth-coil.png'),
  'white-volvo-flatbed': require('../assets/trucks/lamps/lamp-bobtail-white-volvo-flatbed.png'),
  'red-kenworth-tanker': require('../assets/trucks/lamps/lamp-bobtail-red-kenworth-tanker.png'),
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
  'black-lowboy': {
    l: [require('../assets/trucks/lamps/seq-top-black-lowboy-l1.png'), require('../assets/trucks/lamps/seq-top-black-lowboy-l2.png'), require('../assets/trucks/lamps/seq-top-black-lowboy-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-black-lowboy-r1.png'), require('../assets/trucks/lamps/seq-top-black-lowboy-r2.png'), require('../assets/trucks/lamps/seq-top-black-lowboy-r3.png')],
  },
  'blue-reefer': {
    l: [require('../assets/trucks/lamps/seq-top-blue-reefer-l1.png'), require('../assets/trucks/lamps/seq-top-blue-reefer-l2.png'), require('../assets/trucks/lamps/seq-top-blue-reefer-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-blue-reefer-r1.png'), require('../assets/trucks/lamps/seq-top-blue-reefer-r2.png'), require('../assets/trucks/lamps/seq-top-blue-reefer-r3.png')],
  },
  'red-tanker': {
    l: [require('../assets/trucks/lamps/seq-top-red-tanker-l1.png'), require('../assets/trucks/lamps/seq-top-red-tanker-l2.png'), require('../assets/trucks/lamps/seq-top-red-tanker-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-red-tanker-r1.png'), require('../assets/trucks/lamps/seq-top-red-tanker-r2.png'), require('../assets/trucks/lamps/seq-top-red-tanker-r3.png')],
  },
  'white-car-hauler': {
    l: [require('../assets/trucks/lamps/seq-top-white-car-hauler-l1.png'), require('../assets/trucks/lamps/seq-top-white-car-hauler-l2.png'), require('../assets/trucks/lamps/seq-top-white-car-hauler-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-white-car-hauler-r1.png'), require('../assets/trucks/lamps/seq-top-white-car-hauler-r2.png'), require('../assets/trucks/lamps/seq-top-white-car-hauler-r3.png')],
  },
  'blue-van': {
    l: [require('../assets/trucks/lamps/seq-top-blue-van-l1.png'), require('../assets/trucks/lamps/seq-top-blue-van-l2.png'), require('../assets/trucks/lamps/seq-top-blue-van-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-blue-van-r1.png'), require('../assets/trucks/lamps/seq-top-blue-van-r2.png'), require('../assets/trucks/lamps/seq-top-blue-van-r3.png')],
  },
  'green-volvo-lowboy': {
    l: [require('../assets/trucks/lamps/seq-top-green-volvo-lowboy-l1.png'), require('../assets/trucks/lamps/seq-top-green-volvo-lowboy-l2.png'), require('../assets/trucks/lamps/seq-top-green-volvo-lowboy-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-green-volvo-lowboy-r1.png'), require('../assets/trucks/lamps/seq-top-green-volvo-lowboy-r2.png'), require('../assets/trucks/lamps/seq-top-green-volvo-lowboy-r3.png')],
  },
  'blue-peterbilt-van': {
    l: [require('../assets/trucks/lamps/seq-top-blue-peterbilt-van-l1.png'), require('../assets/trucks/lamps/seq-top-blue-peterbilt-van-l2.png'), require('../assets/trucks/lamps/seq-top-blue-peterbilt-van-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-blue-peterbilt-van-r1.png'), require('../assets/trucks/lamps/seq-top-blue-peterbilt-van-r2.png'), require('../assets/trucks/lamps/seq-top-blue-peterbilt-van-r3.png')],
  },
  'white-kenworth-reefer': {
    l: [require('../assets/trucks/lamps/seq-top-white-kenworth-reefer-l1.png'), require('../assets/trucks/lamps/seq-top-white-kenworth-reefer-l2.png'), require('../assets/trucks/lamps/seq-top-white-kenworth-reefer-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-white-kenworth-reefer-r1.png'), require('../assets/trucks/lamps/seq-top-white-kenworth-reefer-r2.png'), require('../assets/trucks/lamps/seq-top-white-kenworth-reefer-r3.png')],
  },
  'black-volvo-flatbed': {
    l: [require('../assets/trucks/lamps/seq-top-black-volvo-flatbed-l1.png'), require('../assets/trucks/lamps/seq-top-black-volvo-flatbed-l2.png'), require('../assets/trucks/lamps/seq-top-black-volvo-flatbed-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-black-volvo-flatbed-r1.png'), require('../assets/trucks/lamps/seq-top-black-volvo-flatbed-r2.png'), require('../assets/trucks/lamps/seq-top-black-volvo-flatbed-r3.png')],
  },
  'red-volvo-carhauler': {
    l: [require('../assets/trucks/lamps/seq-top-red-volvo-carhauler-l1.png'), require('../assets/trucks/lamps/seq-top-red-volvo-carhauler-l2.png'), require('../assets/trucks/lamps/seq-top-red-volvo-carhauler-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-red-volvo-carhauler-r1.png'), require('../assets/trucks/lamps/seq-top-red-volvo-carhauler-r2.png'), require('../assets/trucks/lamps/seq-top-red-volvo-carhauler-r3.png')],
  },
  'black-kenworth-tanker': {
    l: [require('../assets/trucks/lamps/seq-top-black-kenworth-tanker-l1.png'), require('../assets/trucks/lamps/seq-top-black-kenworth-tanker-l2.png'), require('../assets/trucks/lamps/seq-top-black-kenworth-tanker-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-black-kenworth-tanker-r1.png'), require('../assets/trucks/lamps/seq-top-black-kenworth-tanker-r2.png'), require('../assets/trucks/lamps/seq-top-black-kenworth-tanker-r3.png')],
  },
  'blue-volvo-van': {
    l: [require('../assets/trucks/lamps/seq-top-blue-volvo-van-l1.png'), require('../assets/trucks/lamps/seq-top-blue-volvo-van-l2.png'), require('../assets/trucks/lamps/seq-top-blue-volvo-van-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-blue-volvo-van-r1.png'), require('../assets/trucks/lamps/seq-top-blue-volvo-van-r2.png'), require('../assets/trucks/lamps/seq-top-blue-volvo-van-r3.png')],
  },
  'red-peterbilt-carhauler': {
    l: [require('../assets/trucks/lamps/seq-top-red-peterbilt-carhauler-l1.png'), require('../assets/trucks/lamps/seq-top-red-peterbilt-carhauler-l2.png'), require('../assets/trucks/lamps/seq-top-red-peterbilt-carhauler-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-red-peterbilt-carhauler-r1.png'), require('../assets/trucks/lamps/seq-top-red-peterbilt-carhauler-r2.png'), require('../assets/trucks/lamps/seq-top-red-peterbilt-carhauler-r3.png')],
  },
  'purple-freightliner-van': {
    l: [require('../assets/trucks/lamps/seq-top-purple-freightliner-van-l1.png'), require('../assets/trucks/lamps/seq-top-purple-freightliner-van-l2.png'), require('../assets/trucks/lamps/seq-top-purple-freightliner-van-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-purple-freightliner-van-r1.png'), require('../assets/trucks/lamps/seq-top-purple-freightliner-van-r2.png'), require('../assets/trucks/lamps/seq-top-purple-freightliner-van-r3.png')],
  },
  'green-mack-sidedump': {
    l: [require('../assets/trucks/lamps/seq-top-green-mack-sidedump-l1.png'), require('../assets/trucks/lamps/seq-top-green-mack-sidedump-l2.png'), require('../assets/trucks/lamps/seq-top-green-mack-sidedump-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-green-mack-sidedump-r1.png'), require('../assets/trucks/lamps/seq-top-green-mack-sidedump-r2.png'), require('../assets/trucks/lamps/seq-top-green-mack-sidedump-r3.png')],
  },
  'white-kenworth-log': {
    l: [require('../assets/trucks/lamps/seq-top-white-kenworth-log-l1.png'), require('../assets/trucks/lamps/seq-top-white-kenworth-log-l2.png'), require('../assets/trucks/lamps/seq-top-white-kenworth-log-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-white-kenworth-log-r1.png'), require('../assets/trucks/lamps/seq-top-white-kenworth-log-r2.png'), require('../assets/trucks/lamps/seq-top-white-kenworth-log-r3.png')],
  },
  'teal-kenworth-grain': {
    l: [require('../assets/trucks/lamps/seq-top-teal-kenworth-grain-l1.png'), require('../assets/trucks/lamps/seq-top-teal-kenworth-grain-l2.png'), require('../assets/trucks/lamps/seq-top-teal-kenworth-grain-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-teal-kenworth-grain-r1.png'), require('../assets/trucks/lamps/seq-top-teal-kenworth-grain-r2.png'), require('../assets/trucks/lamps/seq-top-teal-kenworth-grain-r3.png')],
  },
  'black-volvo-livestock': {
    l: [require('../assets/trucks/lamps/seq-top-black-volvo-livestock-l1.png'), require('../assets/trucks/lamps/seq-top-black-volvo-livestock-l2.png'), require('../assets/trucks/lamps/seq-top-black-volvo-livestock-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-black-volvo-livestock-r1.png'), require('../assets/trucks/lamps/seq-top-black-volvo-livestock-r2.png'), require('../assets/trucks/lamps/seq-top-black-volvo-livestock-r3.png')],
  },
  'yellow-peterbilt-lowboy': {
    l: [require('../assets/trucks/lamps/seq-top-yellow-peterbilt-lowboy-l1.png'), require('../assets/trucks/lamps/seq-top-yellow-peterbilt-lowboy-l2.png'), require('../assets/trucks/lamps/seq-top-yellow-peterbilt-lowboy-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-yellow-peterbilt-lowboy-r1.png'), require('../assets/trucks/lamps/seq-top-yellow-peterbilt-lowboy-r2.png'), require('../assets/trucks/lamps/seq-top-yellow-peterbilt-lowboy-r3.png')],
  },
  'orange-international-van': {
    l: [require('../assets/trucks/lamps/seq-top-orange-international-van-l1.png'), require('../assets/trucks/lamps/seq-top-orange-international-van-l2.png'), require('../assets/trucks/lamps/seq-top-orange-international-van-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-orange-international-van-r1.png'), require('../assets/trucks/lamps/seq-top-orange-international-van-r2.png'), require('../assets/trucks/lamps/seq-top-orange-international-van-r3.png')],
  },
  'maroon-freightliner-van': {
    l: [require('../assets/trucks/lamps/seq-top-maroon-freightliner-van-l1.png'), require('../assets/trucks/lamps/seq-top-maroon-freightliner-van-l2.png'), require('../assets/trucks/lamps/seq-top-maroon-freightliner-van-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-maroon-freightliner-van-r1.png'), require('../assets/trucks/lamps/seq-top-maroon-freightliner-van-r2.png'), require('../assets/trucks/lamps/seq-top-maroon-freightliner-van-r3.png')],
  },
  'silver-mack-tanker': {
    l: [require('../assets/trucks/lamps/seq-top-silver-mack-tanker-l1.png'), require('../assets/trucks/lamps/seq-top-silver-mack-tanker-l2.png'), require('../assets/trucks/lamps/seq-top-silver-mack-tanker-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-silver-mack-tanker-r1.png'), require('../assets/trucks/lamps/seq-top-silver-mack-tanker-r2.png'), require('../assets/trucks/lamps/seq-top-silver-mack-tanker-r3.png')],
  },
  'blue-kenworth-coil': {
    l: [require('../assets/trucks/lamps/seq-top-blue-kenworth-coil-l1.png'), require('../assets/trucks/lamps/seq-top-blue-kenworth-coil-l2.png'), require('../assets/trucks/lamps/seq-top-blue-kenworth-coil-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-blue-kenworth-coil-r1.png'), require('../assets/trucks/lamps/seq-top-blue-kenworth-coil-r2.png'), require('../assets/trucks/lamps/seq-top-blue-kenworth-coil-r3.png')],
  },
  'white-volvo-flatbed': {
    l: [require('../assets/trucks/lamps/seq-top-white-volvo-flatbed-l1.png'), require('../assets/trucks/lamps/seq-top-white-volvo-flatbed-l2.png'), require('../assets/trucks/lamps/seq-top-white-volvo-flatbed-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-white-volvo-flatbed-r1.png'), require('../assets/trucks/lamps/seq-top-white-volvo-flatbed-r2.png'), require('../assets/trucks/lamps/seq-top-white-volvo-flatbed-r3.png')],
  },
  'red-kenworth-tanker': {
    l: [require('../assets/trucks/lamps/seq-top-red-kenworth-tanker-l1.png'), require('../assets/trucks/lamps/seq-top-red-kenworth-tanker-l2.png'), require('../assets/trucks/lamps/seq-top-red-kenworth-tanker-l3.png')],
    r: [require('../assets/trucks/lamps/seq-top-red-kenworth-tanker-r1.png'), require('../assets/trucks/lamps/seq-top-red-kenworth-tanker-r2.png'), require('../assets/trucks/lamps/seq-top-red-kenworth-tanker-r3.png')],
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
  'black-lowboy': {
    l: [require('../assets/trucks/lamps/seq-bobtail-black-lowboy-l1.png'), require('../assets/trucks/lamps/seq-bobtail-black-lowboy-l2.png'), require('../assets/trucks/lamps/seq-bobtail-black-lowboy-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-black-lowboy-r1.png'), require('../assets/trucks/lamps/seq-bobtail-black-lowboy-r2.png'), require('../assets/trucks/lamps/seq-bobtail-black-lowboy-r3.png')],
  },
  'blue-reefer': {
    l: [require('../assets/trucks/lamps/seq-bobtail-blue-reefer-l1.png'), require('../assets/trucks/lamps/seq-bobtail-blue-reefer-l2.png'), require('../assets/trucks/lamps/seq-bobtail-blue-reefer-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-blue-reefer-r1.png'), require('../assets/trucks/lamps/seq-bobtail-blue-reefer-r2.png'), require('../assets/trucks/lamps/seq-bobtail-blue-reefer-r3.png')],
  },
  'red-tanker': {
    l: [require('../assets/trucks/lamps/seq-bobtail-red-tanker-l1.png'), require('../assets/trucks/lamps/seq-bobtail-red-tanker-l2.png'), require('../assets/trucks/lamps/seq-bobtail-red-tanker-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-red-tanker-r1.png'), require('../assets/trucks/lamps/seq-bobtail-red-tanker-r2.png'), require('../assets/trucks/lamps/seq-bobtail-red-tanker-r3.png')],
  },
  'white-car-hauler': {
    l: [require('../assets/trucks/lamps/seq-bobtail-white-car-hauler-l1.png'), require('../assets/trucks/lamps/seq-bobtail-white-car-hauler-l2.png'), require('../assets/trucks/lamps/seq-bobtail-white-car-hauler-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-white-car-hauler-r1.png'), require('../assets/trucks/lamps/seq-bobtail-white-car-hauler-r2.png'), require('../assets/trucks/lamps/seq-bobtail-white-car-hauler-r3.png')],
  },
  'blue-van': {
    l: [require('../assets/trucks/lamps/seq-bobtail-blue-van-l1.png'), require('../assets/trucks/lamps/seq-bobtail-blue-van-l2.png'), require('../assets/trucks/lamps/seq-bobtail-blue-van-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-blue-van-r1.png'), require('../assets/trucks/lamps/seq-bobtail-blue-van-r2.png'), require('../assets/trucks/lamps/seq-bobtail-blue-van-r3.png')],
  },
  'green-volvo-lowboy': {
    l: [require('../assets/trucks/lamps/seq-bobtail-green-volvo-lowboy-l1.png'), require('../assets/trucks/lamps/seq-bobtail-green-volvo-lowboy-l2.png'), require('../assets/trucks/lamps/seq-bobtail-green-volvo-lowboy-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-green-volvo-lowboy-r1.png'), require('../assets/trucks/lamps/seq-bobtail-green-volvo-lowboy-r2.png'), require('../assets/trucks/lamps/seq-bobtail-green-volvo-lowboy-r3.png')],
  },
  'blue-peterbilt-van': {
    l: [require('../assets/trucks/lamps/seq-bobtail-blue-peterbilt-van-l1.png'), require('../assets/trucks/lamps/seq-bobtail-blue-peterbilt-van-l2.png'), require('../assets/trucks/lamps/seq-bobtail-blue-peterbilt-van-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-blue-peterbilt-van-r1.png'), require('../assets/trucks/lamps/seq-bobtail-blue-peterbilt-van-r2.png'), require('../assets/trucks/lamps/seq-bobtail-blue-peterbilt-van-r3.png')],
  },
  'white-kenworth-reefer': {
    l: [require('../assets/trucks/lamps/seq-bobtail-white-kenworth-reefer-l1.png'), require('../assets/trucks/lamps/seq-bobtail-white-kenworth-reefer-l2.png'), require('../assets/trucks/lamps/seq-bobtail-white-kenworth-reefer-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-white-kenworth-reefer-r1.png'), require('../assets/trucks/lamps/seq-bobtail-white-kenworth-reefer-r2.png'), require('../assets/trucks/lamps/seq-bobtail-white-kenworth-reefer-r3.png')],
  },
  'black-volvo-flatbed': {
    l: [require('../assets/trucks/lamps/seq-bobtail-black-volvo-flatbed-l1.png'), require('../assets/trucks/lamps/seq-bobtail-black-volvo-flatbed-l2.png'), require('../assets/trucks/lamps/seq-bobtail-black-volvo-flatbed-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-black-volvo-flatbed-r1.png'), require('../assets/trucks/lamps/seq-bobtail-black-volvo-flatbed-r2.png'), require('../assets/trucks/lamps/seq-bobtail-black-volvo-flatbed-r3.png')],
  },
  'red-volvo-carhauler': {
    l: [require('../assets/trucks/lamps/seq-bobtail-red-volvo-carhauler-l1.png'), require('../assets/trucks/lamps/seq-bobtail-red-volvo-carhauler-l2.png'), require('../assets/trucks/lamps/seq-bobtail-red-volvo-carhauler-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-red-volvo-carhauler-r1.png'), require('../assets/trucks/lamps/seq-bobtail-red-volvo-carhauler-r2.png'), require('../assets/trucks/lamps/seq-bobtail-red-volvo-carhauler-r3.png')],
  },
  'black-kenworth-tanker': {
    l: [require('../assets/trucks/lamps/seq-bobtail-black-kenworth-tanker-l1.png'), require('../assets/trucks/lamps/seq-bobtail-black-kenworth-tanker-l2.png'), require('../assets/trucks/lamps/seq-bobtail-black-kenworth-tanker-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-black-kenworth-tanker-r1.png'), require('../assets/trucks/lamps/seq-bobtail-black-kenworth-tanker-r2.png'), require('../assets/trucks/lamps/seq-bobtail-black-kenworth-tanker-r3.png')],
  },
  'blue-volvo-van': {
    l: [require('../assets/trucks/lamps/seq-bobtail-blue-volvo-van-l1.png'), require('../assets/trucks/lamps/seq-bobtail-blue-volvo-van-l2.png'), require('../assets/trucks/lamps/seq-bobtail-blue-volvo-van-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-blue-volvo-van-r1.png'), require('../assets/trucks/lamps/seq-bobtail-blue-volvo-van-r2.png'), require('../assets/trucks/lamps/seq-bobtail-blue-volvo-van-r3.png')],
  },
  'red-peterbilt-carhauler': {
    l: [require('../assets/trucks/lamps/seq-bobtail-red-peterbilt-carhauler-l1.png'), require('../assets/trucks/lamps/seq-bobtail-red-peterbilt-carhauler-l2.png'), require('../assets/trucks/lamps/seq-bobtail-red-peterbilt-carhauler-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-red-peterbilt-carhauler-r1.png'), require('../assets/trucks/lamps/seq-bobtail-red-peterbilt-carhauler-r2.png'), require('../assets/trucks/lamps/seq-bobtail-red-peterbilt-carhauler-r3.png')],
  },
  'purple-freightliner-van': {
    l: [require('../assets/trucks/lamps/seq-bobtail-purple-freightliner-van-l1.png'), require('../assets/trucks/lamps/seq-bobtail-purple-freightliner-van-l2.png'), require('../assets/trucks/lamps/seq-bobtail-purple-freightliner-van-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-purple-freightliner-van-r1.png'), require('../assets/trucks/lamps/seq-bobtail-purple-freightliner-van-r2.png'), require('../assets/trucks/lamps/seq-bobtail-purple-freightliner-van-r3.png')],
  },
  'green-mack-sidedump': {
    l: [require('../assets/trucks/lamps/seq-bobtail-green-mack-sidedump-l1.png'), require('../assets/trucks/lamps/seq-bobtail-green-mack-sidedump-l2.png'), require('../assets/trucks/lamps/seq-bobtail-green-mack-sidedump-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-green-mack-sidedump-r1.png'), require('../assets/trucks/lamps/seq-bobtail-green-mack-sidedump-r2.png'), require('../assets/trucks/lamps/seq-bobtail-green-mack-sidedump-r3.png')],
  },
  'white-kenworth-log': {
    l: [require('../assets/trucks/lamps/seq-bobtail-white-kenworth-log-l1.png'), require('../assets/trucks/lamps/seq-bobtail-white-kenworth-log-l2.png'), require('../assets/trucks/lamps/seq-bobtail-white-kenworth-log-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-white-kenworth-log-r1.png'), require('../assets/trucks/lamps/seq-bobtail-white-kenworth-log-r2.png'), require('../assets/trucks/lamps/seq-bobtail-white-kenworth-log-r3.png')],
  },
  'teal-kenworth-grain': {
    l: [require('../assets/trucks/lamps/seq-bobtail-teal-kenworth-grain-l1.png'), require('../assets/trucks/lamps/seq-bobtail-teal-kenworth-grain-l2.png'), require('../assets/trucks/lamps/seq-bobtail-teal-kenworth-grain-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-teal-kenworth-grain-r1.png'), require('../assets/trucks/lamps/seq-bobtail-teal-kenworth-grain-r2.png'), require('../assets/trucks/lamps/seq-bobtail-teal-kenworth-grain-r3.png')],
  },
  'black-volvo-livestock': {
    l: [require('../assets/trucks/lamps/seq-bobtail-black-volvo-livestock-l1.png'), require('../assets/trucks/lamps/seq-bobtail-black-volvo-livestock-l2.png'), require('../assets/trucks/lamps/seq-bobtail-black-volvo-livestock-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-black-volvo-livestock-r1.png'), require('../assets/trucks/lamps/seq-bobtail-black-volvo-livestock-r2.png'), require('../assets/trucks/lamps/seq-bobtail-black-volvo-livestock-r3.png')],
  },
  'yellow-peterbilt-lowboy': {
    l: [require('../assets/trucks/lamps/seq-bobtail-yellow-peterbilt-lowboy-l1.png'), require('../assets/trucks/lamps/seq-bobtail-yellow-peterbilt-lowboy-l2.png'), require('../assets/trucks/lamps/seq-bobtail-yellow-peterbilt-lowboy-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-yellow-peterbilt-lowboy-r1.png'), require('../assets/trucks/lamps/seq-bobtail-yellow-peterbilt-lowboy-r2.png'), require('../assets/trucks/lamps/seq-bobtail-yellow-peterbilt-lowboy-r3.png')],
  },
  'orange-international-van': {
    l: [require('../assets/trucks/lamps/seq-bobtail-orange-international-van-l1.png'), require('../assets/trucks/lamps/seq-bobtail-orange-international-van-l2.png'), require('../assets/trucks/lamps/seq-bobtail-orange-international-van-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-orange-international-van-r1.png'), require('../assets/trucks/lamps/seq-bobtail-orange-international-van-r2.png'), require('../assets/trucks/lamps/seq-bobtail-orange-international-van-r3.png')],
  },
  'maroon-freightliner-van': {
    l: [require('../assets/trucks/lamps/seq-bobtail-maroon-freightliner-van-l1.png'), require('../assets/trucks/lamps/seq-bobtail-maroon-freightliner-van-l2.png'), require('../assets/trucks/lamps/seq-bobtail-maroon-freightliner-van-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-maroon-freightliner-van-r1.png'), require('../assets/trucks/lamps/seq-bobtail-maroon-freightliner-van-r2.png'), require('../assets/trucks/lamps/seq-bobtail-maroon-freightliner-van-r3.png')],
  },
  'silver-mack-tanker': {
    l: [require('../assets/trucks/lamps/seq-bobtail-silver-mack-tanker-l1.png'), require('../assets/trucks/lamps/seq-bobtail-silver-mack-tanker-l2.png'), require('../assets/trucks/lamps/seq-bobtail-silver-mack-tanker-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-silver-mack-tanker-r1.png'), require('../assets/trucks/lamps/seq-bobtail-silver-mack-tanker-r2.png'), require('../assets/trucks/lamps/seq-bobtail-silver-mack-tanker-r3.png')],
  },
  'blue-kenworth-coil': {
    l: [require('../assets/trucks/lamps/seq-bobtail-blue-kenworth-coil-l1.png'), require('../assets/trucks/lamps/seq-bobtail-blue-kenworth-coil-l2.png'), require('../assets/trucks/lamps/seq-bobtail-blue-kenworth-coil-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-blue-kenworth-coil-r1.png'), require('../assets/trucks/lamps/seq-bobtail-blue-kenworth-coil-r2.png'), require('../assets/trucks/lamps/seq-bobtail-blue-kenworth-coil-r3.png')],
  },
  'white-volvo-flatbed': {
    l: [require('../assets/trucks/lamps/seq-bobtail-white-volvo-flatbed-l1.png'), require('../assets/trucks/lamps/seq-bobtail-white-volvo-flatbed-l2.png'), require('../assets/trucks/lamps/seq-bobtail-white-volvo-flatbed-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-white-volvo-flatbed-r1.png'), require('../assets/trucks/lamps/seq-bobtail-white-volvo-flatbed-r2.png'), require('../assets/trucks/lamps/seq-bobtail-white-volvo-flatbed-r3.png')],
  },
  'red-kenworth-tanker': {
    l: [require('../assets/trucks/lamps/seq-bobtail-red-kenworth-tanker-l1.png'), require('../assets/trucks/lamps/seq-bobtail-red-kenworth-tanker-l2.png'), require('../assets/trucks/lamps/seq-bobtail-red-kenworth-tanker-l3.png')],
    r: [require('../assets/trucks/lamps/seq-bobtail-red-kenworth-tanker-r1.png'), require('../assets/trucks/lamps/seq-bobtail-red-kenworth-tanker-r2.png'), require('../assets/trucks/lamps/seq-bobtail-red-kenworth-tanker-r3.png')],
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
