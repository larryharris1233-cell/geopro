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
// every character asset). The A–I design themes come later,
// once the base look is dialed in — Austin's sequencing.
//
// Persistence follows the house pattern (constants/
// routeSettings.ts): one AsyncStorage key, defaults merged
// under stored values, validation on load, errors swallowed.
// Marker / voice / route color themselves still live in
// NavOptions (every existing consumer reads them there);
// applying a theme writes the profile's values INTO
// NavOptions, and More's update() writes per-piece changes
// back into the active profile (see applyThemeProfile /
// withProfileOverride below). Banner color and text scale
// exist ONLY here — the Map screen reads them from this
// module's settings.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { isTruckMake, type TruckMake } from './navOptions';

export type ThemeId = 'standard' | 'pacman';

export interface ThemeProfile {
  truckMake: TruckMake;
  // null = the theme has no voice preference: applying the
  // theme leaves the driver's current voice pick alone.
  voiceId: string | null;
  routeColor: string;
  bannerColor: string;
  // Banner instruction text scale: 1 = standard, 1.25 = large.
  textScale: number;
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
    truckMake: 'red',
    voiceId: null,
    routeColor: '#39FF14',
    bannerColor: 'rgba(10,10,12,0.95)',
    textScale: 1,
  },
  pacman: {
    truckMake: 'pacman',
    voiceId: null,
    routeColor: '#FFEA00',
    bannerColor: 'rgba(10,10,12,0.95)',
    textScale: 1,
  },
};

// Banner background choices offered inside every theme.
export const BANNER_COLORS: { label: string; value: string }[] = [
  { label: 'Charcoal', value: 'rgba(10,10,12,0.95)' },
  { label: 'Midnight', value: 'rgba(10,21,38,0.95)' },
  { label: 'Black', value: 'rgba(0,0,0,0.95)' },
  { label: 'Deep Green', value: 'rgba(6,32,16,0.95)' },
];

export const TEXT_SCALES: { label: string; value: number }[] = [
  { label: 'Standard', value: 1 },
  { label: 'Large', value: 1.25 },
];

export interface ThemeSettings {
  activeTheme: ThemeId;
  profiles: Record<ThemeId, ThemeProfile>;
}

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  activeTheme: 'standard',
  profiles: {
    standard: { ...THEME_DEFAULTS.standard },
    pacman: { ...THEME_DEFAULTS.pacman },
  },
};

const THEME_KEY = 'geopro.theme.v1';

function isThemeId(v: unknown): v is ThemeId {
  return v === 'standard' || v === 'pacman';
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
  };
}

export async function loadThemeSettings(): Promise<ThemeSettings> {
  try {
    const raw = await AsyncStorage.getItem(THEME_KEY);
    if (raw) {
      const stored = JSON.parse(raw) as Partial<ThemeSettings>;
      return {
        activeTheme: isThemeId(stored.activeTheme)
          ? stored.activeTheme
          : DEFAULT_THEME_SETTINGS.activeTheme,
        profiles: {
          standard: sanitizeProfile(
            stored.profiles?.standard,
            THEME_DEFAULTS.standard,
          ),
          pacman: sanitizeProfile(
            stored.profiles?.pacman,
            THEME_DEFAULTS.pacman,
          ),
        },
      };
    }
  } catch {}
  return {
    activeTheme: DEFAULT_THEME_SETTINGS.activeTheme,
    profiles: {
      standard: { ...THEME_DEFAULTS.standard },
      pacman: { ...THEME_DEFAULTS.pacman },
    },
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
