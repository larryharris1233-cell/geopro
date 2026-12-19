// Build #58 — THEMES. Austin's direction (Dec 11, 2026 voice
// call): the design mockups become selectable THEMES in
// Settings; a theme is a starting point (route color, banner
// color, banner text size, truck marker, voice), and every
// piece stays individually changeable inside the theme — the
// change is written back into that theme's profile and
// persists until he changes it again or hits Reset, which
// restores the theme's factory defaults.
//
// Two themes ship in #58: the current look ("Hammer Lane",
// the base theme — the app exactly as it was) and "Pac-Man"
// (marker + dots + the four ghosts; test builds only, like
// every character asset).
//
// Build #62 (Austin, Dec 13, 2026): the four confirmed design
// themes ship — A Command Panel, B Almost All Map, G Stealth
// Lime, H Desert Sunset. His rules for them, stated Dec 12–13:
// themes change LOOKS ONLY — routing, voice guidance, alerts
// and every nav behavior underneath stay identical; the truck
// marker stays DOWN toward the bottom of the screen in every
// theme (the camera framing is not a theme piece and no theme
// touches it); B Almost All Map keeps its high, zoomed-out
// satellite view with a long stretch of road ahead. The
// profile therefore gains three look-only pieces: an accent
// color (banner numerals/labels, strip trim), a starting map
// type applied when the theme is activated (the nine-dots
// picker stays the manual control afterwards), and a
// minimal-chrome flag (B: slim translucent banner + strip).
//
// Persistence follows the house pattern (constants/
// routeSettings.ts): one AsyncStorage key, defaults merged
// under stored values, validation on load, errors swallowed.
// Marker / voice / route color themselves still live in
// NavOptions (every existing consumer reads them there);
// applying a theme writes the profile's values INTO
// NavOptions, and More's update() writes per-piece changes
// back into the active profile (see applyThemeProfile /
// withProfileOverride below). Banner color, text scale,
// accent, map type and chrome exist ONLY here — the Map
// screen reads them from this module's settings.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { isTruckMake, type TruckMake } from './navOptions';

// Build #79 (Austin, Dec 17, 2026): THEMES CUT TO TWO. His
// ruling, sending the picker: "Remove all bit keep hammer and
// pacman" — only Hammer Lane and Pac-Man remain. A, B, G and H
// are removed entirely; a stored settings blob still naming
// one of them as active falls back to Hammer Lane on load
// (see loadThemeSettings — isThemeId no longer accepts them).
export type ThemeId = 'standard' | 'pacman';

// The map views the nine-dots picker offers (Build #62). A
// theme may name the view it starts in; null leaves the
// driver's current view alone.
export type ThemeMapType = 'standard' | 'satellite' | 'terrain';

export interface ThemeProfile {
  truckMake: TruckMake;
  // null = the theme has no voice preference: applying the
  // theme leaves the driver's current voice pick alone.
  voiceId: string | null;
  routeColor: string;
  bannerColor: string;
  // Banner instruction text scale: 1 = standard, 1.25 = large.
  textScale: number;
  // Build #62: accent for the banner's distance numeral and
  // label, the PiP banner distance, and the bottom strip's
  // trim — the color each design leads with.
  accentColor: string;
  // Build #62: the map view the theme starts in when it is
  // activated (and on app start while it is the active
  // theme). null = no preference.
  mapType: ThemeMapType | null;
  // Build #62: slim, translucent banner + bottom strip
  // (B Almost All Map — the map itself is the interface).
  minimalChrome: boolean;
}

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  blurb: string;
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'standard',
    name: 'Hammer Lane',
    blurb: 'The standard look — gold-route green, charcoal banner.',
  },
  {
    id: 'pacman',
    name: 'Pac-Man',
    blurb: 'Pac-Man marker, dots on the route, and the four ghosts up ahead. Test builds only.',
  },
];

export const THEME_DEFAULTS: Record<ThemeId, ThemeProfile> = {
  standard: {
    // Build #72: 'red' retired with the old lineup — the Red
    // Volvo is its successor pick.
    truckMake: 'volvo-red',
    voiceId: null,
    routeColor: '#39FF14',
    bannerColor: 'rgba(10,10,12,0.95)',
    textScale: 1,
    accentColor: '#E8762D',
    mapType: null,
    minimalChrome: false,
  },
  pacman: {
    truckMake: 'pacman',
    voiceId: null,
    routeColor: '#FFEA00',
    bannerColor: 'rgba(10,10,12,0.95)',
    textScale: 1,
    accentColor: '#FFEA00',
    mapType: null,
    minimalChrome: false,
  },
};

// Banner background choices offered inside every theme.
export const BANNER_COLORS: { label: string; value: string }[] = [
  { label: 'Charcoal', value: 'rgba(10,10,12,0.95)' },
  { label: 'Midnight', value: 'rgba(10,21,38,0.95)' },
  { label: 'Black', value: 'rgba(0,0,0,0.95)' },
  { label: 'Deep Green', value: 'rgba(6,32,16,0.95)' },
];

// Build #62: accent choices offered inside every theme — the
// designs' lead colors plus the brand orange.
export const ACCENT_COLORS: { label: string; value: string }[] = [
  { label: 'Brand Orange', value: '#E8762D' },
  { label: 'Sunset Gold', value: '#FFB35C' },
  { label: 'Stealth Lime', value: '#B6FF2E' },
  { label: 'Route Pink', value: '#FF4D8D' },
  { label: 'Pac-Man Yellow', value: '#FFEA00' },
  { label: 'Cream', value: '#F5EDD8' },
];

export const TEXT_SCALES: { label: string; value: number }[] = [
  { label: 'Standard', value: 1 },
  { label: 'Large', value: 1.25 },
];

export interface ThemeSettings {
  activeTheme: ThemeId;
  profiles: Record<ThemeId, ThemeProfile>;
}

function defaultProfiles(): Record<ThemeId, ThemeProfile> {
  return {
    standard: { ...THEME_DEFAULTS.standard },
    pacman: { ...THEME_DEFAULTS.pacman },
  };
}

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  activeTheme: 'standard',
  profiles: defaultProfiles(),
};

const THEME_KEY = 'geopro.theme.v1';

const THEME_IDS: ThemeId[] = ['standard', 'pacman'];

function isThemeId(v: unknown): v is ThemeId {
  return typeof v === 'string' && (THEME_IDS as string[]).includes(v);
}

function isThemeMapType(v: unknown): v is ThemeMapType {
  return v === 'standard' || v === 'satellite' || v === 'terrain';
}

function sanitizeProfile(
  raw: Partial<ThemeProfile> | undefined,
  fallback: ThemeProfile,
): ThemeProfile {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  return {
    truckMake: isTruckMake(raw.truckMake) ? raw.truckMake : fallback.truckMake,
    voiceId: typeof raw.voiceId === 'string' ? raw.voiceId : null,
    routeColor:
      typeof raw.routeColor === 'string' ? raw.routeColor : fallback.routeColor,
    bannerColor:
      typeof raw.bannerColor === 'string'
        ? raw.bannerColor
        : fallback.bannerColor,
    textScale:
      raw.textScale === 1.25 || raw.textScale === 1
        ? raw.textScale
        : fallback.textScale,
    accentColor:
      typeof raw.accentColor === 'string'
        ? raw.accentColor
        : fallback.accentColor,
    mapType: isThemeMapType(raw.mapType) ? raw.mapType : fallback.mapType,
    minimalChrome:
      typeof raw.minimalChrome === 'boolean'
        ? raw.minimalChrome
        : fallback.minimalChrome,
  };
}

export async function loadThemeSettings(): Promise<ThemeSettings> {
  try {
    const raw = await AsyncStorage.getItem(THEME_KEY);
    if (raw) {
      const stored = JSON.parse(raw) as Partial<ThemeSettings>;
      const profiles = defaultProfiles();
      for (const id of THEME_IDS) {
        profiles[id] = sanitizeProfile(stored.profiles?.[id], THEME_DEFAULTS[id]);
      }
      return {
        activeTheme: isThemeId(stored.activeTheme)
          ? stored.activeTheme
          : DEFAULT_THEME_SETTINGS.activeTheme,
        profiles,
      };
    }
  } catch {}
  return {
    activeTheme: DEFAULT_THEME_SETTINGS.activeTheme,
    profiles: defaultProfiles(),
  };
}

export async function saveThemeSettings(s: ThemeSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(THEME_KEY, JSON.stringify(s));
  } catch {}
}

// The active theme's profile with a per-piece override folded
// in (More's write-back when the driver changes the marker,
// voice, route color, banner color, or text size by hand).
export function withProfileOverride(
  s: ThemeSettings,
  patch: Partial<ThemeProfile>,
): ThemeSettings {
  return {
    ...s,
    profiles: {
      ...s.profiles,
      [s.activeTheme]: { ...s.profiles[s.activeTheme], ...patch },
    },
  };
}

// Switch the active theme, returning the settings to store.
// The caller applies the newly active profile into NavOptions
// (applyThemeProfile) so every existing consumer follows.
export function withActiveTheme(s: ThemeSettings, id: ThemeId): ThemeSettings {
  return { ...s, activeTheme: id };
}

// Restore one theme's profile to its factory defaults.
export function withResetProfile(s: ThemeSettings, id: ThemeId): ThemeSettings {
  return {
    ...s,
    profiles: { ...s.profiles, [id]: { ...THEME_DEFAULTS[id] } },
  };
}

// Fold a theme profile into a NavOptions-shaped patch: marker
// and route color always; voice only when the profile names
// one (null = leave the current voice alone).
export function themeNavPatch(profile: ThemeProfile): {
  truckMake: TruckMake;
  routeColor: string;
  voiceId?: string;
  voice?: boolean;
} {
  const patch: {
    truckMake: TruckMake;
    routeColor: string;
    voiceId?: string;
    voice?: boolean;
  } = { truckMake: profile.truckMake, routeColor: profile.routeColor };
  if (profile.voiceId) {
    patch.voiceId = profile.voiceId;
    patch.voice = true;
  }
  return patch;
}
