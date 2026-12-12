import Slider from '@react-native-community/slider';
import { useFocusEffect } from 'expo-router';
import * as Speech from 'expo-speech';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  loadNavOptions,
  ROUTE_COLORS,
  saveNavOptions,
  TRUCK_MAKES,
  type NavOptions,
  type TruckMake,
} from '@/constants/navOptions';
import { clearHome, loadHome, type HomePlace } from '@/constants/home';
import {
  loadPoiLayers,
  POI_CATEGORIES,
  savePoiLayers,
  type PoiCategory,
  type PoiLayerPrefs,
} from '@/constants/poi';
import {
  getVoiceHealth,
  loadErrorHistory,
  loadLastDiagnosticError,
  loadVoiceHealth,
  recordVoiceFailure,
  recordVoiceProbe,
  recordVoiceSuccess,
  type DiagnosticError,
  type VoiceHealth,
} from '@/constants/diagnostics';
import {
  BANNER_COLORS,
  loadThemeSettings,
  saveThemeSettings,
  TEXT_SCALES,
  THEMES,
  themeNavPatch,
  withActiveTheme,
  withProfileOverride,
  withResetProfile,
  type ThemeId,
  type ThemeProfile,
  type ThemeSettings,
} from '@/constants/themeSettings';
import { colors, shared, spacing } from '@/constants/theme';
import {
  loadTripLog,
  stateName,
  tripToCsv,
  type TripRecord,
} from '@/constants/tripLog';

const ROADMAP = [
  {
    title: 'User accounts + crowdsourced reports',
    detail: 'Sign in, then report weigh station status, parking availability, and shower wait times for other drivers in real time.',
  },
  {
    title: 'Live fuel prices (EIA API)',
    detail: 'Pull the weekly EIA diesel series with a free api.eia.gov key, plus per-station pump prices where available.',
  },
  {
    title: 'Real-time parking availability',
    detail: 'Crowdsourced + partner lot-sensor data so you know before you exit whether there is a spot.',
  },
  {
    title: 'ELD / Hours of Service',
    detail: 'Duty-status logging, 11/14/70-hour clocks, and break reminders built for the cab.',
  },
  {
    title: 'Hammer Lane Co subscription',
    detail: 'Free core app; paid tier unlocks offline maps and ad-free fuel tracking.',
  },
];

// Build #34 (lag): the My truck / character picker as a
// memoized component with per-choice memoized cells. Austin's
// symptom: tapping a character (Luigi) took 2–4 seconds to even
// acknowledge — the tap queued behind the (then constantly
// re-rendering) map screen on the shared JS thread, and this
// grid re-rendered wholesale on any settings-screen state
// change. Now the grid re-renders only when the selection
// actually changes, and a tap flips exactly one cell pair.
const TruckChoiceCell = memo(function TruckChoiceCell({
  makeKey,
  label,
  image,
  selected,
  onPick,
}: {
  makeKey: TruckMake;
  label: string;
  image: (typeof TRUCK_MAKES)[number]['image'];
  selected: boolean;
  onPick: (key: TruckMake) => void;
}) {
  return (
    <Pressable
      onPress={() => onPick(makeKey)}
      accessibilityRole="button"
      accessibilityLabel={`My truck: ${label}`}
      style={[styles.truckChoice, selected && styles.truckChoiceOn]}>
      <Image source={image} style={styles.truckPhoto} resizeMode="contain" />
      <Text
        style={[
          styles.truckChoiceText,
          selected && styles.truckChoiceTextOn,
        ]}>
        {label}
      </Text>
    </Pressable>
  );
});

const TruckPicker = memo(function TruckPicker({
  selected,
  onPick,
}: {
  selected: TruckMake;
  onPick: (key: TruckMake) => void;
}) {
  return (
    <View style={styles.truckRow}>
      {/* Build #58: Pac-Man is no longer a standalone marker
          pick — he is the Pac-Man THEME (Themes section
          below). The 'pacman' entry stays in TRUCK_MAKES
          because truckMakeImage() resolves the marker art
          through it; it is only filtered out of this picker. */}
      {TRUCK_MAKES.filter((t) => t.key !== 'pacman').map((t) => (
        <TruckChoiceCell
          key={t.key}
          makeKey={t.key}
          label={t.label}
          image={t.image}
          selected={selected === t.key}
          onPick={onPick}
        />
      ))}
    </View>
  );
});

function fmtDate(ts: number): string {
  return new Date(ts).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
}

function TripTable({
  trip,
  onExport,
}: {
  trip: TripRecord;
  onExport?: () => void;
}) {
  const rows = Object.entries(trip.stateMiles)
    .filter(([, mi]) => mi > 0.05)
    .sort((a, b) => b[1] - a[1]);
  return (
    <View>
      <View style={styles.tripHeaderRow}>
        <Text style={styles.tripDate}>
          {trip.endedAt
            ? `${fmtDate(trip.startedAt)} · completed`
            : `Started ${fmtDate(trip.startedAt)} · in progress`}
        </Text>
        <Text style={styles.tripTotal}>{trip.totalMiles.toFixed(1)} mi</Text>
      </View>
      {rows.length === 0 ? (
        <Text style={styles.tripEmpty}>
          No miles logged yet — miles appear here as you drive.
        </Text>
      ) : (
        rows.map(([abbr, mi]) => (
          <View key={abbr} style={styles.tripRow}>
            <Text style={styles.tripState}>
              {abbr === '??' ? 'Unknown' : `${stateName(abbr)} (${abbr})`}
            </Text>
            <Text style={styles.tripMiles}>{mi.toFixed(1)} mi</Text>
          </View>
        ))
      )}
      {onExport ? (
        <Pressable
          onPress={onExport}
          accessibilityRole="button"
          accessibilityLabel="Export this trip as a CSV file for IFTA"
          style={({ pressed }) => [styles.exportButton, pressed && styles.pressed]}>
          <Text style={styles.exportButtonText}>Export CSV (IFTA)</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function MoreScreen() {
  const [options, setOptions] = useState<NavOptions | null>(null);
  const [voiceChoices, setVoiceChoices] = useState<{ id: string; label: string }[]>(
    [],
  );
  // Build #55: how many voice choices the last load produced,
  // mirrored to a ref so the focus callback can tell "not
  // loaded yet" from "loaded" without re-subscribing.
  const voiceCountRef = useRef(0);
  useEffect(() => {
    voiceCountRef.current = voiceChoices.length;
  }, [voiceChoices]);
  // Build #57 (item 3): Test voice state — the result of the
  // last on-demand sample, plus the persisted voice-health and
  // last-error records (constants/diagnostics) so a voice that
  // died on the road can be diagnosed here instead of guessed
  // at.
  const [voiceTestMsg, setVoiceTestMsg] = useState<string | null>(null);
  const [voiceHealth, setVoiceHealth] = useState<VoiceHealth | null>(null);
  const [lastError, setLastError] = useState<DiagnosticError | null>(null);
  const [currentTrip, setCurrentTrip] = useState<TripRecord | null>(null);
  const [pastTrips, setPastTrips] = useState<TripRecord[]>([]);
  // Build #21: the saved home for the "Route home" shortcut —
  // set from a place card on the Map, shown/cleared here. Stored
  // on-device only.
  const [homePlace, setHomePlace] = useState<HomePlace | null>(null);
  // Build #56: the map's POI layer preferences, mirrored here so
  // the More tab and the map rail panel edit the SAME saved
  // settings (constants/poi loadPoiLayers/savePoiLayers).
  const [poiLayers, setPoiLayers] = useState<PoiLayerPrefs | null>(null);
  // Build #58: theme settings (active theme + per-theme
  // profiles, constants/themeSettings) and the recorded-error
  // history for the diagnostics readout.
  const [themeSettings, setThemeSettings] = useState<ThemeSettings | null>(
    null,
  );
  const themeSettingsRef = useRef<ThemeSettings | null>(null);
  useEffect(() => {
    themeSettingsRef.current = themeSettings;
  }, [themeSettings]);
  const [errorHistory, setErrorHistory] = useState<DiagnosticError[]>([]);

  const refresh = useCallback(() => {
    loadNavOptions().then(setOptions);
    loadTripLog().then((log) => {
      setCurrentTrip(log.current);
      setPastTrips(log.history);
    });
    loadHome().then(setHomePlace);
    loadPoiLayers().then(setPoiLayers);
    loadThemeSettings().then(setThemeSettings);
  }, []);

  async function exportTrip(trip: TripRecord) {
    try {
      await Share.share({
        title: `Hammer Lane Co IFTA trip ${fmtDate(trip.startedAt)}`,
        message: tripToCsv(trip),
      });
    } catch {}
  }

  // Build #55 (item 10): the voice load is its own callback
  // now, retried and re-run on focus while it comes up empty —
  // the old one-shot effect swallowed a cold TTS engine's
  // empty first answer (or an outright failure) and left the
  // Voice section with NO pills until the screen remounted,
  // which reads as "the voices are gone." The four slots
  // themselves (Google Maps / Woman / Man 1 / Man 2, build
  // #53) and their strict gender rules are unchanged.
  const loadVoicesRef = useRef<(attempt?: number) => Promise<void>>(
    async () => {},
  );
  const loadVoices = useCallback(
    async (attempt: number = 0): Promise<void> => {
      try {
        const voices = await Speech.getAvailableVoicesAsync();
        if (voices.length === 0 && attempt < 2) {
          setTimeout(() => {
            void loadVoicesRef.current(attempt + 1);
          }, 1200);
          return;
        }
        {
        // Build #53 (Austin's call, Dec 8, 2026): the voice
        // lineup is now FOUR fixed slots, in this order —
        // "Google Maps", "Woman", "Man 1", "Man 2" — replacing
        // the Build #30/#31 two-and-two picks and their neutral
        // top-up. Gender still comes from the voice
        // identifier/name, which is where the Android TTS
        // engines carry it (Google TTS: "...#female_1-local" /
        // "...#male_2-local"; Samsung voices spell it in the
        // name too). Female is tested before male because
        // "female" contains "male".
        //
        // Slot 1 pins the voice Google Maps itself speaks
        // with: the Google speech engine's US English voice.
        // expo-speech reports the Android voice name as both
        // identifier and name, and Google-engine voices carry
        // the mark either literally ("goog" in the name) or in
        // Google's naming scheme ("en-us-x-sfg#female_1-local"
        // — an "-x-" voice code plus a "#female_N-local" /
        // "#male_N-local" suffix no other stock engine uses).
        // Maps speaks with the female variant, so a Google
        // female wins the slot and any Google voice is next.
        // If the phone has NO Google-engine voice at all, the
        // best en-US female stands in under the same
        // "Google Maps" label — the closest match the device
        // can offer.
        //
        // Slots 3 and 4 are STRICT: only voices the engine
        // itself labels male may fill them. The #31 neutral
        // top-up is gone — an unlabelled voice never fills a
        // man's slot, so a phone with fewer than two real male
        // voices simply shows fewer pills instead of a woman
        // wearing a "Man" label. The same honesty applies to
        // slot 2: no second genuine female, no "Woman" pill.
        const norm = (v: (typeof voices)[number]) =>
          `${v.identifier ?? ''} ${v.name ?? ''}`.toLowerCase();
        const isUs = (v: (typeof voices)[number]) =>
          (v.language || '').toLowerCase().replace(/_/g, '-').startsWith('en-us');
        const isEn = (v: (typeof voices)[number]) =>
          (v.language || '').toLowerCase().startsWith('en');
        const pools = [voices.filter(isUs), voices.filter(isEn), voices];
        const isFemale = (v: (typeof voices)[number]) =>
          norm(v).includes('female');
        const isMale = (v: (typeof voices)[number]) =>
          !isFemale(v) && norm(v).includes('male');
        const isGoogle = (v: (typeof voices)[number]) => {
          const n = norm(v);
          return n.includes('goog') || /-x-[a-z0-9]+#(female|male)_\d+-/.test(n);
        };
        // First voice matching `test` in widening pools
        // (en-US, then any English, then every voice the
        // engine offers), skipping ids already claimed by an
        // earlier slot.
        const takeFirst = (
          test: (v: (typeof voices)[number]) => boolean,
          used: Set<string>,
        ) => {
          for (const pool of pools) {
            for (const v of pool) {
              if (test(v) && !used.has(v.identifier)) return v;
            }
          }
          return undefined;
        };
        const picks: { id: string; label: string }[] = [];
        const used = new Set<string>();
        const claim = (v: (typeof voices)[number] | undefined, label: string) => {
          if (!v) return;
          used.add(v.identifier);
          picks.push({ id: v.identifier, label });
        };
        // Slot 1 — Google Maps (see the note above).
        claim(
          takeFirst((v) => isGoogle(v) && isFemale(v), used) ??
            takeFirst(isGoogle, used) ??
            takeFirst(isFemale, used),
          'Google Maps',
        );
        // Slot 2 — one more genuine woman's voice, never the
        // same voice as slot 1.
        claim(takeFirst(isFemale, used), 'Woman');
        // Slots 3 and 4 — genuine male voices only (strict;
        // see the note above). As many as the device actually
        // has, up to two.
        for (let i = 1; i <= 2; i++) {
          const before = picks.length;
          claim(takeFirst(isMale, used), `Man ${i}`);
          if (picks.length === before) break;
        }
        // Build #56: Austin's phone exposes TTS voices, but none
        // of their identifiers or names carries a readable gender
        // label, so every strict slot above can legitimately come
        // up empty. Never leave the picker blank in that case:
        // fall back to the device's en-US voices (then any English,
        // then any voice), labelled with the engine's REAL name
        // rather than an invented gender. Identifiers are deduped
        // and long engine names are shortened for the pill.
        //
        // Build #58 (Austin, Dec 11, 2026): he re-checked the
        // four fallback voices by ear — ALL FOUR sounded female.
        // The old fallback grabbed the first four voices in list
        // order, which on his phone are near-identical variants.
        // Two changes. (1) The top-up now fires whenever the
        // strict slots filled FEWER than four pills (not only
        // when they filled none), so a partial labelled lineup
        // is completed instead of left short. (2) Top-up picks
        // are SPREAD across distinct voice stems — a stem is
        // the identifier minus its -local/-network suffix
        // ("en-us-x-sfg-network" and "en-us-x-sfg-local" are
        // ONE voice in two qualities) — round-robin, one voice
        // per stem before any stem repeats, en-US pools first.
        // The four picks are then four genuinely different
        // voices. Honest limit, unchanged from #56: expo-speech
        // exposes NO gender metadata (identifier / name /
        // quality / language only), and where an engine
        // encodes no gender in its names there is nothing in
        // code that can prove a 2-and-2 split — the spread is
        // what makes the set actually varied, and Austin
        // confirms and names the four by ear (his parked step).
        // Labels stay the engine's real names; no gender is
        // ever guessed onto a raw code.
        if (picks.length < 4 && voices.length > 0) {
          const labelCounts = new Map<string, number>();
          const pushFallback = (v: (typeof voices)[number]) => {
            used.add(v.identifier);
            const rawLabel = (v.name || v.identifier || 'Voice')
              .replace(/_/g, ' ')
              .trim();
            let label =
              rawLabel.length > 22
                ? `${rawLabel.slice(0, 21).trimEnd()}…`
                : rawLabel;
            if (!label) label = 'Voice';
            const seen = (labelCounts.get(label) ?? 0) + 1;
            labelCounts.set(label, seen);
            if (seen > 1) label = `${label} ${seen}`;
            picks.push({ id: v.identifier, label });
          };
          const stemOf = (v: (typeof voices)[number]) =>
            (v.identifier || '').replace(/-(local|network)$/i, '');
          for (const pool of pools) {
            if (picks.length >= 4) break;
            // Group this pool's unclaimed voices by stem,
            // preserving pool order within and across stems.
            const stems = new Map<string, (typeof voices)[number][]>();
            for (const v of pool) {
              if (used.has(v.identifier)) continue;
              const s = stemOf(v);
              const arr = stems.get(s) ?? [];
              arr.push(v);
              stems.set(s, arr);
            }
            // Round-robin across stems until the lineup is
            // full or this pool is exhausted.
            let progressed = true;
            while (picks.length < 4 && progressed) {
              progressed = false;
              for (const arr of stems.values()) {
                if (picks.length >= 4) break;
                const v = arr.find((x) => !used.has(x.identifier));
                if (v) {
                  pushFallback(v);
                  progressed = true;
                }
              }
            }
          }
        }
        setVoiceChoices(picks);
        // Build #53: if the saved voice isn't in the new
        // lineup — e.g. a Build #30 pick the stricter rules
        // dropped, or a voice the engine no longer offers —
        // repoint it at the first choice (Google Maps) in the
        // stored options instead of leaving a dead selection
        // that no pill highlights and the map keeps asking
        // the engine for. The screen state is patched only
        // if it still shows that same stale id.
        if (picks.length > 0) {
          loadNavOptions()
            .then((saved) => {
              if (!saved.voiceId) return;
              if (picks.some((p) => p.id === saved.voiceId)) return;
              void saveNavOptions({ ...saved, voiceId: picks[0].id });
              setOptions((cur) =>
                cur && cur.voiceId === saved.voiceId
                  ? { ...cur, voiceId: picks[0].id }
                  : cur,
              );
            })
            .catch(() => {});
        }
        }
      } catch {
        if (attempt < 2) {
          setTimeout(() => {
            void loadVoicesRef.current(attempt + 1);
          }, 1200);
        }
      }
    },
    [],
  );
  useEffect(() => {
    loadVoicesRef.current = loadVoices;
  }, [loadVoices]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      refresh();
      // The voice lineup loads here (focus fires on first
      // mount too) — and if a cold engine left it empty, it
      // is asked again every time this screen comes back
      // into view until the lineup exists.
      if (voiceCountRef.current === 0) void loadVoices();
      // Build #57: refresh the diagnostics readouts for the
      // Test voice row (voice health + the last recorded
      // error, e.g. from a mid-route shutdown).
      void loadVoiceHealth().then(setVoiceHealth);
      void loadLastDiagnosticError().then(setLastError);
      // Build #58: the recorded-error history (the last error
      // is only the newest entry now).
      void loadErrorHistory().then(setErrorHistory);
    }, [refresh, loadVoices]),
  );

  // Build #57 (item 3): the Test voice button — probe the
  // engine (which also forces its lazy init), speak a sample
  // with the selected voice, and report what actually happened
  // either way. The result feeds the same voice-health record
  // the road failures land in.
  const runVoiceTest = useCallback(async () => {
    if (!options) return;
    setVoiceTestMsg('Testing…');
    try {
      const voices = await Speech.getAvailableVoicesAsync();
      await recordVoiceProbe(voices.length);
      if (voices.length === 0) {
        setVoiceTestMsg(
          'The speech engine reported no voices. If this keeps happening, restart the app — the engine can latch off.',
        );
        await recordVoiceFailure('test: engine reported no voices');
        setVoiceHealth(getVoiceHealth());
        return;
      }
      Speech.speak('In two miles, turn right. In half a mile, turn left.', {
        voice: options.voiceId ?? undefined,
        volume: options.voiceVolume,
        onDone: () => {
          setVoiceTestMsg(
            `Voice is working — engine reports ${voices.length} voices.`,
          );
          void recordVoiceSuccess().then(() =>
            setVoiceHealth(getVoiceHealth()),
          );
        },
        onError: (e: unknown) => {
          const msg = e instanceof Error ? e.message : String(e ?? 'error');
          setVoiceTestMsg(`Voice failed: ${msg}`);
          void recordVoiceFailure(`test: ${msg}`).then(() =>
            setVoiceHealth(getVoiceHealth()),
          );
        },
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e ?? 'error');
      setVoiceTestMsg(`Voice failed: ${msg}`);
      await recordVoiceFailure(`test: ${msg}`);
      setVoiceHealth(getVoiceHealth());
    }
  }, [options]);

  // Build #58: per-piece theme write-back. When the driver
  // changes the marker, voice, or route color by hand, the
  // change is ALSO folded into the active theme's profile, so
  // the theme remembers his version of it (switching away and
  // back restores his pieces, not the factory ones). Reset is
  // the way back to factory.
  function noteProfileOverride(patch: Partial<ThemeProfile>) {
    const cur = themeSettingsRef.current;
    if (!cur) return;
    const next = withProfileOverride(cur, patch);
    setThemeSettings(next);
    void saveThemeSettings(next);
  }

  function update(patch: Partial<NavOptions>) {
    if (!options) return;
    const next = { ...options, ...patch };
    setOptions(next);
    void saveNavOptions(next);
    // Build #58 write-back (see noteProfileOverride).
    const profilePatch: Partial<ThemeProfile> = {};
    if (patch.truckMake !== undefined) {
      profilePatch.truckMake = patch.truckMake;
    }
    if (patch.routeColor !== undefined) {
      profilePatch.routeColor = patch.routeColor;
    }
    if (patch.voiceId !== undefined && patch.voiceId !== null) {
      profilePatch.voiceId = patch.voiceId;
    }
    if (Object.keys(profilePatch).length > 0) {
      noteProfileOverride(profilePatch);
    }
  }

  // Build #58: apply a theme profile into NavOptions so every
  // existing consumer (map marker, route color, voice) follows
  // the theme without knowing themes exist.
  function applyProfileToOptions(profile: ThemeProfile) {
    if (!options) return;
    const next = { ...options, ...themeNavPatch(profile) };
    setOptions(next);
    void saveNavOptions(next);
  }

  function pickTheme(id: ThemeId) {
    const cur = themeSettingsRef.current;
    if (!cur || cur.activeTheme === id) return;
    const next = withActiveTheme(cur, id);
    setThemeSettings(next);
    void saveThemeSettings(next);
    applyProfileToOptions(next.profiles[id]);
  }

  function resetActiveTheme() {
    const cur = themeSettingsRef.current;
    if (!cur) return;
    const next = withResetProfile(cur, cur.activeTheme);
    setThemeSettings(next);
    void saveThemeSettings(next);
    applyProfileToOptions(next.profiles[cur.activeTheme]);
  }

  function setBannerColor(value: string) {
    noteProfileOverride({ bannerColor: value });
  }

  function setTextScale(value: number) {
    noteProfileOverride({ textScale: value });
  }

  // Build #34 (lag): stable pick handler for the memoized
  // TruckPicker — reads the latest options from a ref so the
  // callback identity never changes and the picker's memo holds.
  const optionsRef = useRef<NavOptions | null>(null);
  useEffect(() => {
    optionsRef.current = options;
  }, [options]);
  function togglePoiLayer(key: PoiCategory) {
    if (!poiLayers) return;
    const next = { ...poiLayers, [key]: !poiLayers[key] };
    setPoiLayers(next);
    void savePoiLayers(next);
  }

  const pickTruck = useCallback((key: TruckMake) => {
    const cur = optionsRef.current;
    if (!cur || cur.truckMake === key) return;
    const next = { ...cur, truckMake: key };
    setOptions(next);
    void saveNavOptions(next);
    // Build #58 write-back: the marker pick is a per-piece
    // theme override too (this callback bypasses update()).
    const ts = themeSettingsRef.current;
    if (ts) {
      const nextTs = withProfileOverride(ts, { truckMake: key });
      setThemeSettings(nextTs);
      void saveThemeSettings(nextTs);
    }
  }, []);

  return (
    <ScrollView style={shared.screen} contentContainerStyle={styles.content}>
      <View style={[shared.card, styles.about]}>
        {/* Build #52: the About card heads with the ONE logo
            for the whole app — Austin's gold light-streak HLC
            mark (Dec 9, 2026 ruling). Replaced the Nov 23
            patch logo. */}
        <Image
          source={require('../../assets/brand/hlc-logo.png')}
          style={styles.brandLogo}
        />
        <Text style={styles.appName}>Hammer Lane Co</Text>
        <Text style={styles.version}>v1.0.0 · built for drivers</Text>
        <Text style={styles.blurb}>
          The state-of-the-art trucker companion for US highways: truck stops,
          diesel prices, and weigh stations — dark, glove-friendly, and fast.
        </Text>
      </View>

      <Text style={styles.sectionTitle}>Home</Text>
      <View style={[shared.card, styles.settingsCard]}>
        {homePlace ? (
          <>
            <View style={styles.row}>
              <Text style={styles.settingLabel}>Saved home</Text>
            </View>
            <Text style={styles.blurb}>{homePlace.name ?? 'Dropped pin'}</Text>
            <View style={styles.row}>
              <Pressable
                onPress={() => {
                  void clearHome();
                  setHomePlace(null);
                }}
                accessibilityRole="button"
                accessibilityLabel="Clear the saved home"
                style={styles.pill}>
                <Text style={styles.pillText}>Clear home</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <Text style={styles.blurb}>
            No home set yet. Search your home address on the Map, open its
            card, and tap “Set as home”. It stays on this phone — then
            long-press the app icon to place the “Route home” button on
            your home screen.
          </Text>
        )}
      </View>

      <Text style={styles.sectionTitle}>Navigation</Text>
      <View style={[shared.card, styles.settingsCard]}>
        {options ? (
          <>
            <View style={styles.row}>
              <Text style={styles.settingLabel}>Voice</Text>
              <Pressable
                onPress={() => update({ voice: !options.voice })}
                accessibilityRole="button"
                accessibilityLabel="Toggle voice guidance"
                style={[styles.pill, options.voice && styles.pillOn]}>
                <Text
                  style={[styles.pillText, options.voice && styles.pillTextOn]}>
                  {options.voice ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
              {voiceChoices.map((choice) => (
                <Pressable
                  key={choice.id}
                  onPress={() => {
                    update({ voice: true, voiceId: choice.id });
                    try {
                      Speech.stop();
                      Speech.speak('In two miles, turn right.', {
                        voice: choice.id,
                        volume: options.voiceVolume,
                      });
                    } catch {}
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Use ${choice.label} and hear a sample`}
                  style={[
                    styles.pill,
                    options.voiceId === choice.id && styles.pillOn,
                  ]}>
                  <Text
                    style={[
                      styles.pillText,
                      options.voiceId === choice.id && styles.pillTextOn,
                    ]}>
                    {choice.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Build #27 (item 10b): the voice-volume slider —
                Larry turns the prompt voice up or down in the
                app, independent of the phone's media volume.
                Releasing the slider speaks a sample at the new
                level so he hears exactly what he set. */}
            <View style={styles.row}>
              <Text style={styles.settingLabel}>Voice volume</Text>
              <Text style={styles.volumePct}>
                {Math.round(options.voiceVolume * 100)}%
              </Text>
            </View>
            <Slider
              style={styles.volumeSlider}
              value={options.voiceVolume}
              minimumValue={0.1}
              maximumValue={1}
              step={0.05}
              minimumTrackTintColor={colors.primary}
              maximumTrackTintColor={colors.border}
              thumbTintColor={colors.primary}
              accessibilityLabel="Voice prompt volume"
              onValueChange={(v) => update({ voiceVolume: v })}
              onSlidingComplete={(v) => {
                if (!options.voice) return;
                try {
                  Speech.stop();
                  Speech.speak('Voice volume.', {
                    voice: options.voiceId ?? undefined,
                    volume: v,
                  });
                } catch {}
              }}
            />

            {/* Build #57 (item 3): the Test voice button —
                speaks a sample on demand with the selected
                voice and reports the engine's real state
                (voice count, recent failures, last error)
                instead of failing silently like the road path
                used to. */}
            <View style={styles.row}>
              <Text style={styles.settingLabel}>Test voice</Text>
              <Pressable
                onPress={() => void runVoiceTest()}
                accessibilityRole="button"
                accessibilityLabel="Test the guidance voice"
                style={[styles.pill, styles.pillOn]}>
                <Text style={[styles.pillText, styles.pillTextOn]}>
                  Speak sample
                </Text>
              </Pressable>
            </View>
            {voiceTestMsg ? (
              <Text style={styles.voiceTestText}>{voiceTestMsg}</Text>
            ) : null}
            {voiceHealth &&
            (voiceHealth.voicesCount !== null ||
              voiceHealth.totalFailures > 0) ? (
              <Text style={styles.voiceTestText}>
                Engine voices: {voiceHealth.voicesCount ?? '—'}
                {' · '}Speak failures: {voiceHealth.totalFailures}
                {voiceHealth.lastError
                  ? ` · Last: ${voiceHealth.lastError}`
                  : ''}
              </Text>
            ) : null}
            {lastError ? (
              <Text style={styles.voiceTestText}>
                Last app error ({lastError.source}): {lastError.message}
              </Text>
            ) : null}
            {errorHistory.length > 1 ? (
              <Text style={styles.voiceTestText}>
                Recent errors ({errorHistory.length}):{' '}
                {errorHistory
                  .map(
                    (e) =>
                      `${e.source} — ${e.message}${
                        e.fatal ? ' (fatal)' : ''
                      }`,
                  )
                  .join(' · ')}
              </Text>
            ) : null}

            <View style={styles.row}>
              <Text style={styles.settingLabel}>Auto reroute</Text>
              <Pressable
                onPress={() => update({ reroute: !options.reroute })}
                accessibilityRole="button"
                accessibilityLabel="Toggle automatic rerouting"
                style={[styles.pill, options.reroute && styles.pillOn]}>
                <Text
                  style={[styles.pillText, options.reroute && styles.pillTextOn]}>
                  {options.reroute ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.row}>
              <Text style={styles.settingLabel}>Zoom on turns</Text>
              <Pressable
                onPress={() => update({ zoom: !options.zoom })}
                accessibilityRole="button"
                accessibilityLabel="Toggle zooming in on turns"
                style={[styles.pill, options.zoom && styles.pillOn]}>
                <Text style={[styles.pillText, options.zoom && styles.pillTextOn]}>
                  {options.zoom ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>

            {/* Build #30 (item 10): day/night map mode. Auto
                follows the sun at the truck's position; the Map's
                moon button flips between Auto and Night — this
                three-way setting is where Day can be forced too. */}
            <View style={styles.row}>
              <Text style={styles.settingLabel}>Night mode</Text>
              {(
                [
                  { key: 'auto', label: 'Auto' },
                  { key: 'day', label: 'Day' },
                  { key: 'night', label: 'Night' },
                ] as const
              ).map((mode) => (
                <Pressable
                  key={mode.key}
                  onPress={() => update({ nightMode: mode.key })}
                  accessibilityRole="button"
                  accessibilityLabel={`Night mode: ${mode.label}`}
                  style={[
                    styles.pill,
                    options.nightMode === mode.key && styles.pillOn,
                  ]}>
                  <Text
                    style={[
                      styles.pillText,
                      options.nightMode === mode.key && styles.pillTextOn,
                    ]}>
                    {mode.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.row}>
              <Text style={styles.settingLabel}>Weather + storm alerts</Text>
              <Pressable
                onPress={() => update({ weather: !options.weather })}
                accessibilityRole="button"
                accessibilityLabel="Toggle weather conditions and severe weather voice alerts"
                style={[styles.pill, options.weather && styles.pillOn]}>
                <Text style={[styles.pillText, options.weather && styles.pillTextOn]}>
                  {options.weather ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.row}>
              <Text style={styles.settingLabel}>Weather radar on map</Text>
              <Pressable
                onPress={() => update({ radar: !options.radar })}
                accessibilityRole="button"
                accessibilityLabel="Toggle the weather radar overlay on the map"
                style={[styles.pill, options.radar && styles.pillOn]}>
                <Text style={[styles.pillText, options.radar && styles.pillTextOn]}>
                  {options.radar ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.row}>
              <Text style={styles.settingLabel}>Hazard reports + alerts</Text>
              <Pressable
                onPress={() => update({ hazards: !options.hazards })}
                accessibilityRole="button"
                accessibilityLabel="Toggle road hazard reports and spoken reported-ahead alerts"
                style={[styles.pill, options.hazards && styles.pillOn]}>
                <Text style={[styles.pillText, options.hazards && styles.pillTextOn]}>
                  {options.hazards ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.row}>
              <Text style={styles.settingLabel}>Speeding alert (5 over)</Text>
              <Pressable
                onPress={() => update({ speedAlert: !options.speedAlert })}
                accessibilityRole="button"
                accessibilityLabel="Toggle the spoken alert when driving 5 or more over the speed limit"
                style={[styles.pill, options.speedAlert && styles.pillOn]}>
                <Text style={[styles.pillText, options.speedAlert && styles.pillTextOn]}>
                  {options.speedAlert ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.row}>
              <Text style={styles.settingLabel}>Route color</Text>
              {ROUTE_COLORS.map((c) => (
                <Pressable
                  key={c.hex}
                  onPress={() => update({ routeColor: c.hex })}
                  accessibilityRole="button"
                  accessibilityLabel={`Route line color ${c.label}`}
                  style={[
                    styles.colorDot,
                    { backgroundColor: c.hex },
                    options.routeColor === c.hex && styles.colorDotOn,
                  ]}
                />
              ))}
            </View>

            <Text style={[styles.settingLabel, styles.truckLabel]}>My truck</Text>
            <TruckPicker selected={options.truckMake} onPick={pickTruck} />
            {options.truckMake === 'pacman' ? (
              <Text style={styles.themeNote}>
                Pac-Man is on — he comes with the Pac-Man theme (Themes
                below). Picking a truck here swaps the marker of this
                theme to that truck instead.
              </Text>
            ) : null}

            <Text style={[styles.settingLabel, styles.truckLabel]}>
              Places on map
            </Text>
            {poiLayers ? (
              POI_CATEGORIES.map((meta) => (
                <View key={meta.key} style={styles.row}>
                  <Text style={[styles.settingLabel, styles.poiLabel]}>
                    {meta.label}
                  </Text>
                  <Pressable
                    onPress={() => togglePoiLayer(meta.key)}
                    accessibilityRole="button"
                    accessibilityLabel={`Toggle ${meta.label} on the map`}
                    style={[styles.pill, poiLayers[meta.key] && styles.pillOn]}>
                    <Text
                      style={[
                        styles.pillText,
                        poiLayers[meta.key] && styles.pillTextOn,
                      ]}>
                      {poiLayers[meta.key] ? 'ON' : 'OFF'}
                    </Text>
                  </Pressable>
                </View>
              ))
            ) : (
              <Text style={styles.settingLabel}>Loading places…</Text>
            )}
          </>
        ) : (
          <Text style={styles.settingLabel}>Loading settings…</Text>
        )}
      </View>

      {/* Build #58: THEMES — a theme is a starting look (route
          color, banner color, banner text size, truck marker,
          voice). Pick one to apply it whole; change any single
          piece (route color / truck / voice above, banner color
          / text size here) and the change is saved INTO the
          active theme. Reset restores the factory pieces. */}
      <Text style={styles.sectionTitle}>Themes</Text>
      <View style={[shared.card, styles.settingsCard]}>
        {themeSettings ? (
          <>
            <View style={styles.truckRow}>
              {THEMES.map((t) => {
                const profile = themeSettings.profiles[t.id];
                const active = themeSettings.activeTheme === t.id;
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => pickTheme(t.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Theme: ${t.name}`}
                    style={[
                      styles.truckChoice,
                      active && styles.truckChoiceOn,
                    ]}>
                    <View
                      style={[
                        styles.themeSwatch,
                        { backgroundColor: profile.routeColor },
                      ]}
                    />
                    <Text
                      style={[
                        styles.truckChoiceText,
                        active && styles.truckChoiceTextOn,
                      ]}>
                      {t.name}
                    </Text>
                    <Text
                      style={[
                        styles.themeBlurb,
                        active && styles.truckChoiceTextOn,
                      ]}>
                      {t.blurb}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.row}>
              <Text style={styles.settingLabel}>Banner color</Text>
              {BANNER_COLORS.map((c) => (
                <Pressable
                  key={c.value}
                  onPress={() => setBannerColor(c.value)}
                  accessibilityRole="button"
                  accessibilityLabel={`Banner color: ${c.label}`}
                  style={[
                    styles.colorDot,
                    { backgroundColor: c.value },
                    themeSettings.profiles[themeSettings.activeTheme]
                      .bannerColor === c.value && styles.colorDotOn,
                  ]}
                />
              ))}
            </View>

            <View style={styles.row}>
              <Text style={styles.settingLabel}>Banner text</Text>
              {TEXT_SCALES.map((s) => {
                const on =
                  themeSettings.profiles[themeSettings.activeTheme]
                    .textScale === s.value;
                return (
                  <Pressable
                    key={s.label}
                    onPress={() => setTextScale(s.value)}
                    accessibilityRole="button"
                    accessibilityLabel={`Banner text size: ${s.label}`}
                    style={[styles.pill, on && styles.pillOn]}>
                    <Text style={[styles.pillText, on && styles.pillTextOn]}>
                      {s.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.row}>
              <Text style={styles.settingLabel}>Theme pieces</Text>
              <Pressable
                onPress={resetActiveTheme}
                accessibilityRole="button"
                accessibilityLabel="Reset this theme to its factory pieces"
                style={styles.pill}>
                <Text style={styles.pillText}>Reset to defaults</Text>
              </Pressable>
            </View>
            <Text style={styles.themeNote}>
              Changing the route color, truck, or voice above saves that
              piece into the active theme. Reset puts the factory pieces
              of the theme back.
            </Text>
          </>
        ) : (
          <Text style={styles.settingLabel}>Loading themes…</Text>
        )}
      </View>

      <Text style={styles.sectionTitle}>IFTA / Trip Log</Text>
      <View style={[shared.card, styles.settingsCard]}>
        {currentTrip ? (
          <>
            <Text style={styles.tripStatus}>
              Trip running — logging miles by state. Start or stop it from
              the “Start trip” button on the Map tab.
            </Text>
            <TripTable
              trip={currentTrip}
              onExport={() => void exportTrip(currentTrip)}
            />
          </>
        ) : (
          <Text style={styles.tripStatus}>
            No trip running. Tap “Start trip” on the Map tab before you roll
            and Hammer Lane Co logs your miles state by state for IFTA — offline, on
            this phone only.
          </Text>
        )}
        {pastTrips.length > 0 ? (
          <>
            <Text style={[styles.settingLabel, styles.pastTripsLabel]}>
              Past trips
            </Text>
            {pastTrips.map((t) => (
              <View key={t.id} style={styles.pastTripBlock}>
                <TripTable trip={t} onExport={() => void exportTrip(t)} />
              </View>
            ))}
          </>
        ) : null}
      </View>

      <Text style={styles.sectionTitle}>v2 roadmap</Text>
      {ROADMAP.map((item, i) => (
        <View key={item.title} style={[shared.card, styles.roadmapCard]}>
          <View style={styles.roadmapHeader}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{i + 1}</Text>
            </View>
            <Text style={styles.roadmapTitle}>{item.title}</Text>
          </View>
          <Text style={styles.roadmapDetail}>{item.detail}</Text>
        </View>
      ))}

      <View style={[shared.card, styles.disclaimer]}>
        <Text style={styles.disclaimerTitle}>Fine print</Text>
        <Text style={styles.disclaimerText}>
          Seed locations, prices, and station statuses are approximate sample
          data for v1 — always confirm with signage and official sources before
          you roll. Never use the app while driving.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  about: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  // Build #38: About-card patch logo (see the JSX note).
  brandLogo: {
    // Build #52: rounded square, not the old patch's circle —
    // the HLC art is a full-bleed square mark.
    borderRadius: 24,
    height: 120,
    marginBottom: spacing.md,
    width: 120,
  },
  appName: {
    color: colors.primary,
    fontSize: 32,
    fontWeight: '800',
  },
  version: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
  blurb: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '800',
    marginBottom: spacing.sm,
    marginTop: spacing.lg,
  },
  settingsCard: {
    paddingVertical: spacing.sm,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  settingLabel: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    minWidth: 118,
  },
  // Build #27 (item 10b): voice-volume slider row pieces.
  volumePct: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  // Build #57: the Test voice result / diagnostics readout
  // under the button — small, muted, wraps as long as it needs.
  voiceTestText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 4,
  },
  volumeSlider: {
    height: 36,
    marginBottom: spacing.sm,
    width: '100%',
  },
  pill: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  pillOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pillText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  pillTextOn: {
    color: '#FFFFFF',
  },
  colorDot: {
    borderColor: 'transparent',
    borderRadius: 999,
    borderWidth: 3,
    height: 44,
    width: 44,
  },
  colorDotOn: {
    borderColor: '#FFFFFF',
  },
  truckLabel: {
    marginTop: spacing.sm,
  },
  poiLabel: {
    flex: 1,
  },
  truckRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  truckChoice: {
    alignItems: 'stretch',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flexBasis: '30%',
    flexGrow: 1,
    padding: 6,
  },
  truckPhoto: {
    borderRadius: 8,
    height: 76,
    width: '100%',
  },
  truckChoiceOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  truckChoiceText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  // Build #58: theme preview card pieces.
  themeSwatch: {
    borderRadius: 6,
    height: 26,
    width: '80%',
  },
  themeBlurb: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 2,
    textAlign: 'center',
  },
  themeNote: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
    marginTop: spacing.sm,
  },
  truckChoiceTextOn: {
    color: '#FFFFFF',
  },
  roadmapCard: {
    marginBottom: spacing.md,
  },
  roadmapHeader: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  badge: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 999,
    height: 32,
    justifyContent: 'center',
    marginRight: spacing.sm,
    width: 32,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  roadmapTitle: {
    color: colors.text,
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
  },
  roadmapDetail: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.sm,
  },
  pressed: {
    opacity: 0.75,
  },
  tripStatus: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: spacing.sm,
  },
  tripHeaderRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  tripDate: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  tripTotal: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '800',
  },
  tripRow: {
    alignItems: 'center',
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  tripState: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  tripMiles: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  tripEmpty: {
    color: colors.muted,
    fontSize: 14,
    paddingVertical: spacing.sm,
  },
  exportButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 10,
    justifyContent: 'center',
    marginTop: spacing.md,
    minHeight: 48,
  },
  exportButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  pastTripsLabel: {
    marginTop: spacing.lg,
  },
  pastTripBlock: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    marginTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  disclaimer: {
    marginTop: spacing.sm,
  },
  disclaimerTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  disclaimerText: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.xs,
  },
});
