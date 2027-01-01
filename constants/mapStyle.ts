// Map styles for the FRESH app — the base styles carried
// over from the original app's map.tsx (Austin approved
// reuse, Dec 24, 2026): OSM raster day base, Esri satellite,
// OpenTopoMap terrain, and the dark OpenFreeMap vector night
// base, all under the same neon-roads overlay + road label
// layers so the road hierarchy reads identically in every
// view. The RainViewer radar is NOT part of any style here:
// the map screen mounts it as a RasterSource component
// child (TWITCH step, Dec 28, 2026 — see map.tsx), because
// baking the animated radar frame into the style object
// changed the style JSON on every 900 ms frame tick and
// the native map answered each change with a FULL style
// reload — every base tile dropped and re-faded, which is
// the satellite "twitching, fade a little and repeat"
// Austin caught on the Simple build.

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

// Build #104 (item 5, Austin, Dec 22, 2026, 1:18–1:20 PM
// CT — three screenshots at three zooms): the Current
// map's neon roads carried NO numbers and NO names — far
// out the blue lines were bare, closer in the yellow
// highways were bare, closest the small roads were bare
// white lines. His ask, tiered by zoom: interstates show
// their shield, highways show their number, small roads
// show their name. The labels are STYLE symbol layers
// over the same OpenFreeMap vector source, drawn from its
// transportation_name layer (the OpenMapTiles label
// layer; verified live Dec 22, 2026 against real tiles:
// features carry ref — the bare route number — network
// (us-interstate / us-highway / us-state / …) and name;
// junction stubs carry neither and are filtered out by
// the has-ref / has-name gates). The shield faces are
// OpenFreeMap's own sprite — the same shield art its
// published liberty style pairs with these same layer
// expressions (us-interstate_N / us-highway_N /
// us-state_N by ref_length, generic road_N for any other
// ref'd network; sprite + glyphs both serve keyless,
// verified live). GL-rendered layers only — no JS
// markers (item 4's lag work forbids them) — and living
// in the style, they draw UNDER the route line and every
// component marker. A road the tiles don't ref or name
// gets no label — never a guessed one.
const OFM_SPRITE104 =
  'https://tiles.openfreemap.org/sprites/ofm_f384/ofm';
const OFM_GLYPHS104 =
  'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const ROAD_LABEL_LAYERS104 = [
  {
    // Interstate shields, from regional zoom (his far
    // screenshot sat ~z7): the real shield art with the
    // number inside it, repeating along the line.
    id: 'roadShieldInterstate104',
    type: 'symbol',
    source: 'ofmRoads',
    'source-layer': 'transportation_name',
    minzoom: 6,
    filter: [
      'all',
      ['has', 'ref'],
      ['>', ['get', 'ref_length'], 0],
      ['<=', ['get', 'ref_length'], 3],
      ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false],
      ['==', ['get', 'network'], 'us-interstate'],
    ],
    layout: {
      'icon-image': [
        'concat',
        ['get', 'network'],
        '_',
        ['get', 'ref_length'],
      ],
      'icon-rotation-alignment': 'viewport',
      'icon-size': 1.3,
      'symbol-placement': ['step', ['zoom'], 'point', 8, 'line'],
      'symbol-spacing': 220,
      'text-field': ['to-string', ['get', 'ref']],
      'text-font': ['Noto Sans Regular'],
      'text-rotation-alignment': 'viewport',
      'text-size': 13,
    },
  },
  {
    // US highway + state route shields — the yellow
    // highways' numbers, from mid zoom.
    id: 'roadShieldUS104',
    type: 'symbol',
    source: 'ofmRoads',
    'source-layer': 'transportation_name',
    minzoom: 9,
    filter: [
      'all',
      ['has', 'ref'],
      ['>', ['get', 'ref_length'], 0],
      ['<=', ['get', 'ref_length'], 6],
      ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false],
      ['in', ['get', 'network'], ['literal', ['us-highway', 'us-state']]],
    ],
    layout: {
      'icon-image': [
        'concat',
        ['get', 'network'],
        '_',
        ['get', 'ref_length'],
      ],
      'icon-rotation-alignment': 'viewport',
      'icon-size': 1.3,
      'symbol-placement': ['step', ['zoom'], 'point', 11, 'line'],
      'symbol-spacing': 220,
      'text-field': ['to-string', ['get', 'ref']],
      'text-font': ['Noto Sans Regular'],
      'text-rotation-alignment': 'viewport',
      'text-size': 13,
    },
  },
  {
    // Any other ref'd network (county routes and the
    // like): the generic shield, so its number shows too.
    id: 'roadShieldOther104',
    type: 'symbol',
    source: 'ofmRoads',
    'source-layer': 'transportation_name',
    minzoom: 10,
    filter: [
      'all',
      ['has', 'ref'],
      ['has', 'network'],
      ['>', ['get', 'ref_length'], 0],
      ['<=', ['get', 'ref_length'], 6],
      ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false],
      [
        '!',
        [
          'in',
          ['get', 'network'],
          ['literal', ['us-interstate', 'us-highway', 'us-state']],
        ],
      ],
    ],
    layout: {
      'icon-image': ['concat', 'road_', ['get', 'ref_length']],
      'icon-rotation-alignment': 'viewport',
      'icon-size': 1.3,
      'symbol-placement': ['step', ['zoom'], 'point', 11, 'line'],
      'symbol-spacing': 220,
      'text-field': ['to-string', ['get', 'ref']],
      'text-font': ['Noto Sans Regular'],
      'text-rotation-alignment': 'viewport',
      'text-size': 13,
    },
  },
  {
    // Highway NAMES (trunk down to tertiary) — the named
    // highways read in words as well as numbers.
    id: 'roadNameMajor104',
    type: 'symbol',
    source: 'ofmRoads',
    'source-layer': 'transportation_name',
    minzoom: 12,
    filter: [
      'all',
      ['has', 'name'],
      ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false],
      [
        'in',
        ['get', 'class'],
        ['literal', ['trunk', 'primary', 'secondary', 'tertiary']],
      ],
    ],
    layout: {
      'text-field': ['coalesce', ['get', 'name_en'], ['get', 'name']],
      'text-font': ['Noto Sans Bold'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11.5, 16, 14],
      'symbol-placement': 'line',
    },
    paint: {
      'text-color': '#FFFFFF',
      'text-halo-color': 'rgba(8,10,14,0.9)',
      'text-halo-width': 1.6,
    },
  },
  {
    // Small-road NAMES — the closest tier (his
    // Prattsville shot): minor + service roads name
    // themselves along their own line.
    id: 'roadNameMinor104',
    type: 'symbol',
    source: 'ofmRoads',
    'source-layer': 'transportation_name',
    minzoom: 15,
    filter: [
      'all',
      ['has', 'name'],
      ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false],
      ['in', ['get', 'class'], ['literal', ['minor', 'service']]],
    ],
    layout: {
      'text-field': ['coalesce', ['get', 'name_en'], ['get', 'name']],
      'text-font': ['Noto Sans Bold'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 15, 11, 18, 13],
      'symbol-placement': 'line',
    },
    paint: {
      'text-color': '#FFFFFF',
      'text-halo-color': 'rgba(8,10,14,0.9)',
      'text-halo-width': 1.6,
    },
  },
];

const OSM_STYLE = {
  version: 8,
  glyphs: OFM_GLYPHS104,
  sprite: OFM_SPRITE104,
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
    ...ROAD_LABEL_LAYERS104,
  ],
};

const SAT_STYLE = {
  version: 8,
  glyphs: OFM_GLYPHS104,
  sprite: OFM_SPRITE104,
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
    // TWITCH step (Dec 28, 2026): raster-fade-duration 0 on
    // both imagery layers. MapLibre GL cross-fades every
    // freshly loaded raster tile over 300 ms by default;
    // with the fade off, tiles draw the moment they land
    // instead of washing in — the "fade a little" half of
    // Austin's satellite-twitch catch on the Simple build.
    {
      id: 'sat',
      type: 'raster',
      source: 'sat',
      paint: { 'raster-fade-duration': 0 },
    },
    // Esri's hybrid stack, minus the transportation overlay
    // (build #33 — its tile-painted shields rendered sideways;
    // see the source note above). The boundaries/places labels
    // sit on top of the imagery. Route line, markers and pins
    // are component children and still render above all of these.
    {
      id: 'labels',
      type: 'raster',
      source: 'labels',
      paint: { 'raster-fade-duration': 0 },
    },
    ...ROADS_OVERLAY_LAYERS,
    ...ROAD_LABEL_LAYERS104,
  ],
};

// Build #62: the TERRAIN base — the third map view Austin
// asked for in the nine-dots picker. OpenTopoMap raster
// (contours, hillshading, trail/peak detail) under the same
// neon roads overlay the other bases carry, so the route and
// road hierarchy read the same way they do on Map/Satellite.
// OpenTopoMap tops out at z15; overzoom scales from there.
const TERRAIN_STYLE = {
  version: 8,
  glyphs: OFM_GLYPHS104,
  sprite: OFM_SPRITE104,
  sources: {
    topo: {
      type: 'raster',
      tiles: ['https://tile.opentopomap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 15,
      attribution: '© OpenTopoMap contributors © OpenStreetMap contributors',
    },
    ofmRoads: OFM_ROADS_SOURCE,
  },
  layers: [
    { id: 'topo', type: 'raster', source: 'topo' },
    ...ROADS_OVERLAY_LAYERS,
    ...ROAD_LABEL_LAYERS104,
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
  // Build #104 (item 5): the shield sprite for the road
  // label layers below (see ROAD_LABEL_LAYERS104).
  sprite: OFM_SPRITE104,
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
    // Build #104 (item 5): the old single night-road-name
    // layer is REPLACED by ROAD_LABEL_LAYERS104 (appended
    // at the end of this layers array) — the same tiered
    // shields + names the other bases carry, brighter
    // than the gray one-size layer was.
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
    ...ROAD_LABEL_LAYERS104,
  ],
};

export type BaseMapKind = 'map' | 'satellite' | 'terrain';

export function baseStyle(kind: BaseMapKind, night: boolean): Record<string, unknown> {
  if (kind === 'satellite') return SAT_STYLE as Record<string, unknown>;
  if (kind === 'terrain') return TERRAIN_STYLE as Record<string, unknown>;
  return (night ? NIGHT_STYLE : OSM_STYLE) as Record<string, unknown>;
}

// TWITCH step (Dec 28, 2026): the old withRadar() helper
// that baked the RainViewer frame into a style copy is
// DELETED. It was the twitch mechanism: the animated
// radar advanced a frame every 900 ms, each frame made a
// new style object, and the native map reloads the WHOLE
// style on any style change (satellite tiles included).
// The radar now rides as a RasterSource component child
// in map.tsx — same RainViewer tile template, tileSize
// 256, maxzoom 7 (RainViewer tiles stop at z7; overzoom
// the real tiles instead of fetching "not supported"
// badges), opacity 0.55 — where a frame change updates
// only that one source and the base style never moves.
