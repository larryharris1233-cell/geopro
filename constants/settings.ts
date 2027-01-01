// Settings for the FRESH app — one store, defaults-merged on
// load (the #113 lesson: a stored blob from an older build
// can never crash a newer one, new fields arrive as their
// defaults). Every switch the design promises lives here:
// "a switch for everything that talks", OFF means OFF, and
// nothing is more than two taps deep in the More tab.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { ROUTE_COLOR_PICKS, type RouteColorPick } from './theme';

const STORAGE_KEY = 'geopro-fresh/settings/v1';

export type VoicePick = 'patty' | 'sandy' | 'hadley' | 'henry';
export type NightMode = 'auto' | 'day' | 'night';
/** Step 3: 'google' is the Google Maps picture (react-native-maps,
 *  Google provider) — Austin's ask (Dec 24, 2026: Google Maps with
 *  their auto zoom, our pinch on top). It only takes the screen
 *  when the build carries a Maps key (extra.googleMapsKey);
 *  without one the MapLibre picture stays up and the Map type
 *  row says the Google display needs its key. */
export type MapDisplay = 'map' | 'satellite' | 'terrain' | 'google';
/** Route settings (menu-dash step, ported from the parked
 *  phase 4): the driver's routing-engine pick — the picked
 *  engine plans first, the other takes over for that trip if
 *  the pick can't answer, and the screen says which one
 *  answered (the old app's semantics, routeSettings.ts #35). */
export type RoutingEngine = 'google' | 'valhalla';

export const VOICE_PICKS: { key: VoicePick; label: string }[] = [
  { key: 'patty', label: 'Patty' },
  { key: 'sandy', label: 'Sandy' },
  { key: 'hadley', label: 'Hadley' },
  { key: 'henry', label: 'Henry' },
];

/** Voice-only language pick: mic + speech change, screen stays English.
 *  (Austin, Dec 28, 2026, 2:20 PM CT: "Change Portuguese
 *  and Dutch remove. Add Ukrainian and Russian.") */
export const SPEECH_LANGUAGES: { code: string; label: string }[] = [
  { code: 'en-US', label: 'English' },
  { code: 'es-US', label: 'Spanish' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
  { code: 'it-IT', label: 'Italian' },
  { code: 'pl-PL', label: 'Polish' },
  { code: 'uk-UA', label: 'Ukrainian' },
  { code: 'ru-RU', label: 'Russian' },
];

export interface TruckProfile {
  heightFt: number; // 13.5
  weightLb: number; // 80000
  lengthFt: number; // 72
  widthFt: number; // 8.5
  hazmat: boolean;
}

export interface Settings {
  // Driving screen pieces
  headingTape: boolean;
  /** Direction letter on/off (Dec 27, 2026 — Austin:
   *  "No button to do that off/on. Just the N option
   *  on/off"): the More tab's "Direction Letter" switch.
   *  It gates ONLY the compass letter beside the compass
   *  button — the button itself has no on/off and keeps
   *  its tap (north-up lock) either way. Default ON.
   *  (headingTape above is the retired name for the same
   *  letter's gate; it stays in the blob shape so stored
   *  settings from older builds still parse, and nothing
   *  reads it any more.) */
  directionLetter: boolean;
  weighChip: boolean;
  nightMode: NightMode;
  mapDisplay: MapDisplay;
  routeColor: RouteColorPick;
  themePacman: boolean; // false = Hammer Lane theme, true = Pac-Man theme (test builds only)
  // Voice
  voiceOn: boolean;
  voicePick: VoicePick;
  /** Per-persona device voice assignments from the
   *  in-app voice chooser (VOICE CHOOSER step, Dec 29,
   *  2026): persona pick → expo-speech voice identifier
   *  the DRIVER picked by ear from the voices actually
   *  installed on his phone. A persona with no entry
   *  here resolves by the ranking in
   *  constants/voicePick, exactly as before — the
   *  Fix build's picks are the defaults the chooser
   *  starts from. */
  voiceAssignments: Record<string, string>;
  cbVoice: boolean;
  speechLanguage: string;
  // (turnChime was REMOVED by the fifth wheel step,
  // Dec 26, 2026 — the turn bell it gated is gone at
  // Austin's ruling: click only. Stored blobs carrying
  // the old key are ignored by the defaults merge.)
  arrivalHorn: boolean;
  // Announcements (voice only)
  announceWeigh: boolean;
  announceConstruction: boolean;
  announceWeatherAlerts: boolean;
  announceStateLine: boolean;
  // Per-brand stop announcements — all default OFF (standing
  // rule). Written by the More tab's Truck Stops by Brand
  // screen and read by the nav store's 10-mile brand
  // announcements (Mile Keeper step, Dec 26, 2026) — the
  // one source of truth for both.
  announceBrands: Record<string, boolean>;
  // Heavy systems, each behind its own kill switch (design rule 7)
  trafficLines: boolean;
  radarOverlay: boolean;
  animatedWeather: boolean;
  poiBadges: boolean;
  drivenTrail: boolean;
  // Routing
  avoidTolls: boolean;
  avoidHighways: boolean;
  avoidFerries: boolean;
  /** Route type (menu Route settings): false = Fastest,
   *  true = Shortest — the panel's two words for this flag. */
  shortest: boolean;
  /** Routing engine pick (menu Route settings). */
  routingEngine: RoutingEngine;
  // Rig
  truckMake: string;
  bobtail: boolean;
  truckProfile: TruckProfile;
  homeLabel: string;
  homeAddress: string;
}

export const DEFAULT_SETTINGS: Settings = {
  headingTape: true,
  directionLetter: true,
  weighChip: true,
  nightMode: 'auto',
  mapDisplay: 'map',
  routeColor: 'blue',
  themePacman: false,
  voiceOn: true,
  voicePick: 'patty',
  voiceAssignments: {},
  cbVoice: true,
  speechLanguage: 'en-US',
  arrivalHorn: true,
  announceWeigh: true,
  announceConstruction: true,
  announceWeatherAlerts: true,
  announceStateLine: true,
  announceBrands: {},
  trafficLines: true,
  radarOverlay: true,
  animatedWeather: true,
  poiBadges: true,
  drivenTrail: true,
  avoidTolls: false,
  avoidHighways: false,
  avoidFerries: false,
  shortest: false,
  routingEngine: 'google',
  truckMake: 'cascadia',
  bobtail: false,
  truckProfile: { heightFt: 13.5, weightLb: 80000, lengthFt: 72, widthFt: 8.5, hazmat: false },
  homeLabel: 'Home',
  homeAddress: '19744 McCurdy Road, Hughesville, MO 65334',
};

let current: Settings = DEFAULT_SETTINGS;
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function getSettings(): Settings {
  return current;
}

export async function loadSettings(): Promise<Settings> {
  if (loaded) return current;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const stored = JSON.parse(raw) as Partial<Settings>;
      current = {
        ...DEFAULT_SETTINGS,
        ...stored,
        truckProfile: { ...DEFAULT_SETTINGS.truckProfile, ...(stored.truckProfile ?? {}) },
        announceBrands: { ...(stored.announceBrands ?? {}) },
        voiceAssignments: { ...(stored.voiceAssignments ?? {}) },
      };
      // Route sheet step migration (Austin, Dec 25, 2026):
      // the route-color lineup was replaced wholesale — a
      // stored pick from the old lineup is not in the new
      // one, so it lands on the new default, bright azure
      // blue, instead of pointing at a color that no
      // longer exists.
      if (!ROUTE_COLOR_PICKS.some((p) => p.key === current.routeColor)) {
        current = { ...current, routeColor: 'blue' };
      }
      // Voice step migration (Austin, Dec 28, 2026):
      // Portuguese and Dutch left the voice language
      // lineup — a stored pick of a removed language
      // (his own was Portuguese) lands on English, the
      // default, instead of pointing at a language the
      // picker no longer offers.
      if (!SPEECH_LANGUAGES.some((l) => l.code === current.speechLanguage)) {
        current = { ...current, speechLanguage: 'en-US' };
      }
    }
  } catch {
    // A bad blob can never take the app down; defaults stand.
    current = DEFAULT_SETTINGS;
  }
  emit();
  return current;
}

export function updateSettings(patch: Partial<Settings>): Settings {
  current = { ...current, ...patch };
  emit();
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(current)).catch(() => {});
  return current;
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, getSettings, getSettings);
}
