// The two picked looks (Austin, Dec 24, 2026, 10:16 AM CT):
// Style 1 "Highway Classic" by day — deep navy + orange,
// bold like a highway sign. Style 3 "Night Haul" by night —
// warm dark + amber, easy on the eyes at 2 AM. Every screen
// reads its colors from here; nothing hard-codes a color.

export interface ThemePalette {
  /** Panel fill (banner, column boxes, chips). */
  panel: string;
  /** Panel fill at the see-through alpha the design calls for. */
  panelTranslucent: string;
  /** Thin outline on panels (Night Haul's amber hairline). */
  panelBorder: string;
  /** Primary text. */
  text: string;
  /** Secondary text. */
  textDim: string;
  /** Accent — numbers, the correct lane, brand marks. */
  accent: string;
  /** Danger ONLY (overspeed, real warnings). Nothing else is ever red. */
  danger: string;
  /** The steady banner arrow — white in both styles, never green. */
  arrowSteady: string;
  /** The near-turn blink green (the only green on the driving screen). */
  turnBlink: string;
  /** Route line when the driver hasn't picked a custom color. */
  routeLine: string;
  routeLineCasing: string;
  /** Wrong-lane grey in the lane strip. */
  laneWrong: string;
  /** Switch ON color in Settings. */
  switchOn: string;
  /** Tab bar / chrome behind panels. */
  chrome: string;
  /** Map veil alpha overlay at night (dims map + truck warm/dark). */
  nightVeil: string;
}

export const DAY_THEME: ThemePalette = {
  panel: '#0A1E3C',
  panelTranslucent: 'rgba(10,30,60,0.88)',
  panelBorder: '#FF7A1A',
  text: '#FFFFFF',
  textDim: '#C7D3E8',
  accent: '#FF7A1A',
  danger: '#FF3B30',
  arrowSteady: '#FFFFFF',
  turnBlink: '#2EE66B',
  routeLine: '#FF7A1A',
  routeLineCasing: '#0A1E3C',
  laneWrong: '#8A8F98',
  switchOn: '#FF7A1A',
  chrome: '#0A1E3C',
  nightVeil: 'rgba(0,0,0,0)',
};

export const NIGHT_THEME: ThemePalette = {
  panel: '#14100B',
  panelTranslucent: 'rgba(20,16,11,0.9)',
  panelBorder: '#B97A2E',
  text: '#FFE9C4',
  textDim: '#C8A06A',
  accent: '#FFB84D',
  danger: '#FF3B30',
  arrowSteady: '#FFFFFF',
  turnBlink: '#2EE66B',
  routeLine: '#FFB84D',
  routeLineCasing: '#000000',
  laneWrong: '#6E675C',
  switchOn: '#FFB84D',
  chrome: '#0B0906',
  nightVeil: 'rgba(26,14,4,0.22)',
};

/** Route-color choices: his knob, in Settings. ROUTE SHEET
 *  step (Austin, Dec 25, 2026, 1:27–1:48 AM CT): "Show
 *  colors. Not words" — the choices are picked from color
 *  CIRCLES in Settings, never word buttons. And the lineup
 *  is exactly these six bright solids plus rainbow: "Yes
 *  add those plus rainbow. Remove all others." Every older
 *  option (the style-following color and all the two-tone
 *  pairs) is GONE — options, settings values, and rendering
 *  paths. A stored value from before this step migrates to
 *  the bright azure blue (see settings.ts load). */
export type RouteColorPick =
  | 'blue'
  | 'orange'
  | 'teal'
  | 'pink'
  | 'yellow'
  | 'violet'
  | 'rainbow';

/** The rainbow's stripes, in order — the circle in Settings
 *  and the segmented line on the map use the same six. */
export const RAINBOW_ROUTE_COLORS: string[] = [
  '#FF3B30',
  '#FF7A1A',
  '#FFD60A',
  '#2EE66B',
  '#0A84FF',
  '#BF5AF2',
];

/** Circle colors for Settings; rainbow's circle is striped
 *  (color null = draw RAINBOW_ROUTE_COLORS as stripes). */
export const ROUTE_COLOR_PICKS: { key: RouteColorPick; color: string | null }[] = [
  { key: 'blue', color: '#00B0FF' },
  { key: 'orange', color: '#FF7A1A' },
  { key: 'teal', color: '#00E6C8' },
  { key: 'pink', color: '#FF2D96' },
  { key: 'yellow', color: '#FFEB00' },
  { key: 'violet', color: '#8C50FF' },
  { key: 'rainbow', color: null },
];

/** Line colors for a pick: one color for the solids, the
 *  six stripes cycled tight for rainbow. */
export function routeSegmentColors(pick: RouteColorPick): string[] {
  if (pick === 'rainbow') return RAINBOW_ROUTE_COLORS;
  const found = ROUTE_COLOR_PICKS.find((p) => p.key === pick);
  return [found?.color ?? '#00B0FF'];
}
