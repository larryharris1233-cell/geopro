import AsyncStorage from '@react-native-async-storage/async-storage';

// Build #93 (Austin, Dec 20, 2026): VOICE-ANNOUNCEMENT
// switches — which POI voices speak, chosen by the driver.
// Through #92 every truck stop announced at 5 miles if its
// layer was on, construction and rest areas announced with
// no say at all, and the only voice switch anywhere was the
// WEIGH chip. His ruling, from the road: truck stops become
// PER-BRAND switches — every brand gets its own toggle,
// NO brand hard-wired on (Love's included — "Love's needs
// to be a switch as well"), default ALL brands OFF; a brand
// that IS on announces at 10 miles out. Rest areas and
// construction get their own switches too. These switches
// gate VOICE ONLY — map markers and the POI strip draw
// exactly as before, whatever the switches say.
//
// Defaults preserve today's behavior where he didn't rule
// otherwise: rest areas announce today (through the POI
// candidate loop), so restAreas defaults ON; construction
// announces today (the 511 announcer + the OSM category),
// so construction defaults ON. Brands are the exception he
// spelled out: ALL OFF until he turns them on.
//
// Persisted in AsyncStorage like every other settings
// record in the app (poiLayers / routeSettings pattern).
// The Map screen loads it at mount and re-loads on focus,
// so a switch flipped on the More tab is live the moment
// he comes back to the map.

export interface AnnounceSettings {
  // Per-brand voice switches, keyed by brand display name
  // (BRAND_NAMES). A missing key reads as OFF.
  brands: Record<string, boolean>;
  restAreas: boolean;
  construction: boolean;
  // Build #98 (item 1, Austin, Dec 21, 2026): the time-zone
  // crossing voice — when the device time zone changes while
  // the app runs, speak the new zone and the current time.
  // Voice only, nothing visual. Default ON per his ask; a
  // missing key in an older stored record reads as ON.
  timeZone: boolean;
}

// Every brand the bundled stop data / name matching can
// name — the same sixteen faces as the map's CHAIN_BADGES,
// plus 'Independent' for the stops no chain claims (they
// still get a switch; a driver may want the independents
// spoken and the chains quiet, or the other way round).
export const BRAND_NAMES: string[] = [
  'Pilot',
  'Flying J',
  "Love's",
  'TA',
  'Petro',
  'QuikTrip',
  'Kwik Trip',
  "Casey's",
  "Buc-ee's",
  'Maverik',
  'Sapp Bros',
  'AMBEST',
  'Bosselman',
  'Town Pump',
  'Speedway',
  'Road Ranger',
  'Independent',
];

export const DEFAULT_ANNOUNCE_SETTINGS: AnnounceSettings = {
  brands: {},
  restAreas: true,
  construction: true,
  timeZone: true,
};

const ANNOUNCE_SETTINGS_KEY = 'geopro.announceSettings.v1';

export async function loadAnnounceSettings(): Promise<AnnounceSettings> {
  try {
    const raw = await AsyncStorage.getItem(ANNOUNCE_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AnnounceSettings>;
      return {
        brands:
          parsed.brands && typeof parsed.brands === 'object'
            ? parsed.brands
            : {},
        restAreas:
          typeof parsed.restAreas === 'boolean'
            ? parsed.restAreas
            : DEFAULT_ANNOUNCE_SETTINGS.restAreas,
        construction:
          typeof parsed.construction === 'boolean'
            ? parsed.construction
            : DEFAULT_ANNOUNCE_SETTINGS.construction,
        timeZone:
          typeof parsed.timeZone === 'boolean'
            ? parsed.timeZone
            : DEFAULT_ANNOUNCE_SETTINGS.timeZone,
      };
    }
  } catch {
    // A bad stored record falls back to the defaults —
    // never to a crash on the settings path.
  }
  return DEFAULT_ANNOUNCE_SETTINGS;
}

export async function saveAnnounceSettings(
  settings: AnnounceSettings,
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      ANNOUNCE_SETTINGS_KEY,
      JSON.stringify(settings),
    );
  } catch {
    // A failed save loses the pick, nothing more.
  }
}

// The brand key a stop announces under — the same
// resolution the map's badges use (stopBrandBadge /
// chainBadgeForName in the map screen): the data's chain
// field first when it names a known brand, the stop's own
// name as fallback, 'Independent' when neither names one.
// A brand is never guessed from location alone.
export function brandKeyForStop(stop: {
  chain?: string;
  name?: string;
}): string {
  if (stop.chain && stop.chain !== 'Independent') {
    if (BRAND_NAMES.includes(stop.chain)) return stop.chain;
  }
  const name = stop.name ?? '';
  const n = ` ${name.toLowerCase()} `;
  if (n.includes('flying j')) return 'Flying J';
  if (n.includes('pilot')) return 'Pilot';
  if (n.includes("love's") || n.includes('loves')) return "Love's";
  if (n.includes('petro')) return 'Petro';
  if (/\bta\b/.test(n) || n.includes('travelcenters')) return 'TA';
  if (n.includes('quiktrip') || n.includes('quik trip')) return 'QuikTrip';
  if (n.includes('kwik trip')) return 'Kwik Trip';
  if (n.includes("casey's") || n.includes('caseys')) return "Casey's";
  if (n.includes('buc-ee')) return "Buc-ee's";
  if (n.includes('maverik')) return 'Maverik';
  if (n.includes('sapp bros')) return 'Sapp Bros';
  if (n.includes('ambest')) return 'AMBEST';
  if (n.includes('bosselman')) return 'Bosselman';
  if (n.includes('town pump')) return 'Town Pump';
  if (n.includes('speedway')) return 'Speedway';
  if (n.includes('road ranger')) return 'Road Ranger';
  return 'Independent';
}

export function brandAnnounces(
  settings: AnnounceSettings,
  stop: { chain?: string; name?: string },
): boolean {
  return settings.brands[brandKeyForStop(stop)] === true;
}
