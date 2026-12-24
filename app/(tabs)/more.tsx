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
  BOBTAIL_TOP_IMAGES,
  DEFAULT_NAV_OPTIONS,
  loadNavOptions,
  ROUTE_COLORS,
  ROUTE_PATTERNS111,
  saveNavOptions,
  TRUCK_MAKES,
  type NavOptions,
  type TruckMake,
} from '@/constants/navOptions';
import { clearHome, loadHome, type HomePlace } from '@/constants/home';
import {
  getAvailableVoicesWithFallback,
  isNativeVoiceMode,
  recoverVoiceEngine,
  speakOnNativeEngine,
  stopLiveEngine,
} from '@/constants/voiceRecovery';
import {
  SPEECH_LANGUAGES,
  translateSpokenText,
  ttsLangFor,
  type SpeechLanguageCode,
} from '@/constants/speechLanguages';
import {
  DEFAULT_POI_LAYERS,
  loadPoiLayers,
  POI_CATEGORIES,
  savePoiLayers,
  type PoiCategory,
  type PoiLayerPrefs,
} from '@/constants/poi';
import {
  BRAND_NAMES,
  DEFAULT_ANNOUNCE_SETTINGS,
  loadAnnounceSettings,
  saveAnnounceSettings,
  type AnnounceSettings,
} from '@/constants/announceSettings';
import {
  getLastChromeFlip,
  getLastFollowEvent,
  getLastHeadingFlip,
  getLastVoiceRecovery,
  getLastZoomAdopt,
  getVoiceHealth,
  getLongTasks111,
  initSessionCapture,
  loadChromeFlip,
  loadErrorHistory,
  loadFollowEvent,
  loadHeadingFlip,
  loadLastDiagnosticError,
  loadLongTasks111,
  loadVoiceHealth,
  loadVoiceRecovery,
  loadZoomAdopt,
  recordDiagnosticError,
  recordVoiceFailure,
  recordVoiceProbe,
  recordVoiceRecovery,
  recordVoiceSuccess,
  subscribeChromeFlip,
  subscribeFollowEvent,
  subscribeHeadingFlip,
  subscribeLongTasks111,
  subscribeVoiceRecovery,
  subscribeZoomAdopt,
  type ChromeFlip,
  type Crumb,
  type DiagnosticError,
  type FollowEvent,
  type HeadingFlip,
  type LongTask111,
  type SessionLife,
  type VoiceHealth,
  type VoiceRecovery,
  type ZoomAdopt,
} from '@/constants/diagnostics';
import { FIRST_LAUNCH_EPOCH } from '@/constants/firstLaunch';
import {
  ACCENT_COLORS,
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
  getAvoidAreas,
  loadAvoidAreas,
  removeAvoidArea,
  subscribeAvoidAreas,
  type AvoidArea,
} from '@/constants/avoidAreas';
import {
  loadTripLog,
  stateName,
  tripToCsv,
  type TripRecord,
} from '@/constants/tripLog';

// Build #61 (Austin, Dec 12, 2026): the four voices on his
// phone, named BY HIM by ear on the Dec 12 voice call — the
// picker shows these names instead of the raw engine codes
// ("en-us-x-iob-local" and friends). The map keys on the exact
// voice identifier; selection behavior is unchanged (the saved
// voiceId still stores the identifier). Any voice NOT in this
// map keeps the existing label path (strict-slot label or the
// engine's real name) — nothing is renamed that he didn't name.
const VOICE_FRIENDLY_NAMES: Record<string, string> = {
  'en-us-x-iob-local': 'Patty',
  'en-us-x-tpf-local': 'Sandy',
  'en-us-x-sfg-network': 'Hadley',
  'en-us-x-tpd-network': 'Henry',
};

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
  bobtailImage,
  selected,
  selectedBobtail,
  bobtailCapable,
  onPickMode,
}: {
  makeKey: TruckMake;
  label: string;
  image: (typeof TRUCK_MAKES)[number]['image'];
  // Build #83 (item 5): the bobtail chip's picture — the
  // truck's real cab-only bobtail art (BOBTAIL_TOP_IMAGES),
  // never a cropped piece of the pair photo.
  bobtailImage: (typeof BOBTAIL_TOP_IMAGES)[string] | null;
  selected: boolean;
  // Build #82 (item 3): this card is the current pick AND in
  // bobtail mode (cab only on the map).
  selectedBobtail: boolean;
  // Build #83 (items 5/6): only the 13 truck/trailer pairs
  // carry a bobtail chip. The single-unit vehicles (tour
  // bus, dump truck, wrecker) have no trailer to drop.
  bobtailCapable: boolean;
  onPickMode: (key: TruckMake, bobtail: boolean) => void;
}) {
  // Build #83 (item 5, Austin, Dec 18, 2026): the WORDLESS
  // picker he approved through five mockups — no words on
  // the cards at all. The BIG picture is the truck+trailer
  // pick (the whole picture is the button); directly under
  // it, the small BOBTAIL picture button (the real cab-only
  // art, no trailer in the chip) with a lighter fill and a
  // BRIGHT outline so it reads as a push button. Rows pack
  // tight, pictures stay big, three across. The names live
  // in the accessibility labels only.
  return (
    <View style={[styles.truckChoice, selected && styles.truckChoiceOn]}>
      <Pressable
        onPress={() => onPickMode(makeKey, false)}
        accessibilityRole="button"
        accessibilityLabel={`My truck: ${label}`}
        style={[
          styles.truckBigPick,
          selected && !selectedBobtail && styles.truckBigPickOn,
        ]}>
        {/* Build #85 (item 6): resizeMethod="resize" — the
            picker masters are ~1600 px wide but display at
            ~110 dp; Android now scales them at decode time
            instead of holding 16 full-size bitmaps in memory
            while the tab scrolls. */}
        <Image
          source={image}
          style={styles.truckPhoto}
          resizeMode="contain"
          resizeMethod="resize"
        />
      </Pressable>
      {bobtailCapable && bobtailImage ? (
        <Pressable
          onPress={() => onPickMode(makeKey, true)}
          accessibilityRole="button"
          accessibilityLabel={`Bobtail: ${label}`}
          style={[
            styles.truckBobtailChip,
            selected && selectedBobtail && styles.truckBobtailChipOn,
          ]}>
          <Image
            source={bobtailImage}
            style={styles.truckBobtailPhoto}
            resizeMode="contain"
            resizeMethod="resize"
          />
        </Pressable>
      ) : null}
    </View>
  );
});

const TruckPicker = memo(function TruckPicker({
  selected,
  selectedBobtail,
  onPickMode,
}: {
  selected: TruckMake;
  selectedBobtail: boolean;
  onPickMode: (key: TruckMake, bobtail: boolean) => void;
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
          bobtailImage={BOBTAIL_TOP_IMAGES[t.key] ?? null}
          selected={selected === t.key}
          selectedBobtail={selected === t.key && selectedBobtail}
          bobtailCapable={BOBTAIL_TOP_IMAGES[t.key] != null}
          onPickMode={onPickMode}
        />
      ))}
    </View>
  );
});

// Build #83 (item 1): the More screen's one-shot samples
// (voice pills, the volume slider) route to whichever
// engine is LIVE. In native voice mode the expo engine is
// the dead one — a sample spoken into it is silence — so
// the sample goes to the app's own engine, stopping its
// current utterance first. The voice ids are valid on
// whichever engine supplied the list (see
// constants/voiceRecovery's fallback).
function speakSample(
  text: string,
  opts?: { voice?: string; language?: string; volume?: number },
): void {
  if (isNativeVoiceMode()) {
    stopLiveEngine();
    speakOnNativeEngine(text, {
      voiceName: opts?.voice ?? null,
      languageTag: opts?.language ?? null,
      volume: opts?.volume ?? 1,
    });
    return;
  }
  try {
    Speech.speak(text, opts);
  } catch {}
}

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
  // Build #95 (item 6, Austin, Dec 20, 2026, 11:30 PM ET):
  // the settings sections render INSTANTLY — the state opens
  // on the DEFAULTS and the stored values land on top when
  // their loads resolve, so Navigation / Announcements /
  // Places never sit on a blocking "Loading settings…" /
  // "Loading places…" face again (on #94 they did, for
  // seconds, on a cold tab open — the loads are the same
  // AsyncStorage reads as always, just no longer gated on).
  // The null type stays: a few guarded helpers below still
  // spell the not-loaded case, and a defaults-open state
  // simply never takes it.
  const [options, setOptions] = useState<NavOptions | null>(
    () => DEFAULT_NAV_OPTIONS,
  );
  // Build #93 (item 6): the voice-announcement switches
  // (constants/announceSettings) — per-brand truck stops,
  // rest areas, construction. Loaded on mount and on focus
  // (the shared focus reload below), saved on every tap.
  const [announce, setAnnounce] = useState<AnnounceSettings | null>(
    () => DEFAULT_ANNOUNCE_SETTINGS,
  );
  useEffect(() => {
    loadAnnounceSettings().then(setAnnounce);
  }, []);
  const updateAnnounce = (next: AnnounceSettings) => {
    setAnnounce(next);
    void saveAnnounceSettings(next);
  };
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
  // Build #65 (item 6): whether the voice lineup has SETTLED —
  // a load whose answer contains all four of Austin's named
  // voices, or the retry budget ran out. The focus effect
  // re-asks until settled, and the saved-voice repoint in
  // loadVoices only ever runs on a settled load.
  const voiceSettledRef = useRef(false);
  // Build #73 (item 2): the recovery action a live load chain
  // is answering for — 'picker-reload' when the chain was
  // started by the tap-to-reload row, 'load-retry' when a
  // getVoices rejection opened it. When the chain settles, the
  // outcome is stamped into the voice-recovery record (see
  // recordVoiceRecovery) so diagnostics can show whether the
  // dead engine actually came back, not just that it failed.
  const voiceRecoveryPendingRef = useRef<string | null>(null);
  // Build #66 (item 3): the load FAILED outright (the engine
  // rejected getVoices — Austin's Dec 14 screenshot shows the
  // rejection on this very screen) and the retry budget ran
  // out. Distinct from "not settled yet": while this is set the
  // Voice row shows a tap-to-reload row, and the load is never
  // marked settled, so focus keeps re-asking too.
  const [voiceLoadFailed, setVoiceLoadFailed] = useState(false);
  // Build #76 (item 2): a ref mirror of the failure row's
  // state, so the voice-recovery subscription below can
  // tell "the row is latched" without re-subscribing on
  // every render (the voiceCountRef pattern).
  const voiceLoadFailedRef = useRef(false);
  useEffect(() => {
    voiceLoadFailedRef.current = voiceLoadFailed;
  }, [voiceLoadFailed]);
  // Build #77 (item 1): the picker's one native engine
  // restart per dead-engine episode. When a load chain has
  // burned its whole retry budget against a corpse, the
  // chain spends this on ONE full engine restart (the
  // patched Speech.restartEngineAsync — the in-app form of
  // the reinstall that revived Austin's voice in the field)
  // before it names the failure. Reset whenever a load
  // answers with voices, so a later death in the same visit
  // earns its own restart.
  const pickerRestartTriedRef = useRef(false);
  // Build #57 (item 3): Test voice state — the result of the
  // last on-demand sample, plus the persisted voice-health and
  // last-error records (constants/diagnostics) so a voice that
  // died on the road can be diagnosed here instead of guessed
  // at.
  const [voiceTestMsg, setVoiceTestMsg] = useState<string | null>(null);
  const [voiceHealth, setVoiceHealth] = useState<VoiceHealth | null>(null);
  // Build #69 (item 2): the last clean-chrome flip and what
  // caused it (constants/diagnostics recordChromeFlip) — shown
  // in the diagnostics readout below so a mid-drive pop-up can
  // be checked against its source instead of guessed at.
  const [chromeFlip, setChromeFlip] = useState<ChromeFlip | null>(null);
  useEffect(() => {
    void loadChromeFlip().then(setChromeFlip);
    return subscribeChromeFlip(() => setChromeFlip(getLastChromeFlip()));
  }, []);
  // Build #70 (item 1): the PREVIOUS session's life record +
  // breadcrumb trail — how the last run of the app ended and
  // the last things it was doing. This is the readout the
  // shutdown hunt reads first now: a clean end says so, an
  // unclean one shows the trail's tail (the final heartbeat,
  // the last watchdog intervention, a 'fatal-js' crumb if a
  // JS error was the last act).
  const [prevLife, setPrevLife] = useState<SessionLife | null>(null);
  const [prevCrumbs, setPrevCrumbs] = useState<Crumb[]>([]);
  // Build #111 (item 2): the freeze hunt's stall log — the
  // measured JS-thread stalls (gap sizes + context) from
  // constants/diagnostics' dedicated long-task store, read
  // back here so Austin can see the numbers and read them
  // off over the phone.
  const [longTasks111, setLongTasks111] = useState<LongTask111[]>([]);
  useEffect(() => {
    void loadLongTasks111().then((list) => setLongTasks111([...list]));
    return subscribeLongTasks111(() =>
      setLongTasks111([...getLongTasks111()]),
    );
  }, []);
  useEffect(() => {
    // Build #74 (audit note): live epoch tag, not the stale
    // 'build 70' literal (see app/_layout.tsx).
    void initSessionCapture(`build ${FIRST_LAUNCH_EPOCH}`).then((capture) => {
      setPrevLife(capture.prevLife);
      setPrevCrumbs(capture.prevCrumbs);
    });
  }, []);
  // Build #69 (items 4+5): the last heading-source change and
  // the last pinch-adoption decision (constants/diagnostics
  // recordHeadingFlip / recordZoomAdopt) — shown beside the
  // chrome flip below, so a north-up sit or a pinch snap-back
  // can be checked against its recorded cause.
  const [headingFlip, setHeadingFlip] = useState<HeadingFlip | null>(null);
  useEffect(() => {
    void loadHeadingFlip().then(setHeadingFlip);
    return subscribeHeadingFlip(() =>
      setHeadingFlip(getLastHeadingFlip()),
    );
  }, []);
  const [zoomAdopt, setZoomAdopt] = useState<ZoomAdopt | null>(null);
  useEffect(() => {
    void loadZoomAdopt().then(setZoomAdopt);
    return subscribeZoomAdopt(() => setZoomAdopt(getLastZoomAdopt()));
  }, []);
  // Build #72: the last follow-camera event (drop / resume /
  // heal, with its cause) — the provable answer to "follow
  // turned itself off again": which door it left through, or
  // the heal that put it back.
  const [followEvent, setFollowEvent] = useState<FollowEvent | null>(null);
  useEffect(() => {
    void loadFollowEvent().then(setFollowEvent);
    return subscribeFollowEvent(() =>
      setFollowEvent(getLastFollowEvent()),
    );
  }, []);
  // Build #73 (item 2): the last voice-recovery stamp — a
  // dead-engine detection and each recovery attempt with its
  // outcome (see recordVoiceRecovery in diagnostics). In #72
  // this screen could only show that the engine had failed;
  // now it shows whether anything brought it back.
  const [voiceRecovery, setVoiceRecovery] =
    useState<VoiceRecovery | null>(null);
  useEffect(() => {
    void loadVoiceRecovery().then(setVoiceRecovery);
    return subscribeVoiceRecovery(() =>
      setVoiceRecovery(getLastVoiceRecovery()),
    );
  }, []);
  const [lastError, setLastError] = useState<DiagnosticError | null>(null);
  // Build #74 (item 2, Austin, Dec 15, 2026): "that's a lot
  // of writing for the menu" — the diagnostics readout below
  // (engine voices, errors, session life/trail, flips,
  // follow event, voice recovery) folds behind ONE
  // "Diagnostics" row, collapsed by default, expanded on
  // tap. Display only: every record keeps writing exactly
  // as before whether the section is open or shut.
  const [diagOpen, setDiagOpen] = useState(false);
  const [currentTrip, setCurrentTrip] = useState<TripRecord | null>(null);
  const [pastTrips, setPastTrips] = useState<TripRecord[]>([]);
  // Build #67 (item 9): his saved permanent avoid areas —
  // listed here for removal; created from the map (long-press
  // choice card / destination card). The module store is the
  // source of truth; this state mirrors it on focus + change.
  const [avoidAreas, setAvoidAreasState] = useState<AvoidArea[]>([]);
  useEffect(() => {
    void loadAvoidAreas().then((list) => setAvoidAreasState([...list]));
    return subscribeAvoidAreas(() =>
      setAvoidAreasState([...getAvoidAreas()]),
    );
  }, []);
  // Build #21: the saved home for the "Route home" shortcut —
  // set from a place card on the Map, shown/cleared here. Stored
  // on-device only.
  const [homePlace, setHomePlace] = useState<HomePlace | null>(null);
  // Build #56: the map's POI layer preferences, mirrored here so
  // the More tab and the map rail panel edit the SAME saved
  // settings (constants/poi loadPoiLayers/savePoiLayers).
  // Build #95 (item 6): opens on the defaults like the two
  // settings states above — no "Loading places…" gate.
  const [poiLayers, setPoiLayers] = useState<PoiLayerPrefs | null>(
    () => DEFAULT_POI_LAYERS,
  );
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
  // Build #66 (item 3): the retry policy — 8 tries with a
  // BACKOFF (1.5 s doubling to a 30 s cap, ~90 s of coverage)
  // instead of #65's 6 flat 1.5 s tries (~9 s). A TTS engine
  // that is still binding after an app update — or one whose
  // getVoices REJECTS outright, the failure in Austin's Dec 14
  // screenshot — gets a real window to come up, and a rejection
  // is retried exactly like an unsettled lineup.
  const VOICE_LOAD_MAX_ATTEMPT = 8;
  const voiceRetryDelayMs = (attempt: number) =>
    Math.min(1500 * 2 ** attempt, 30000);
  const loadVoices = useCallback(
    async (attempt: number = 0): Promise<void> => {
      // Build #77 (item 1): the exhausted chain's escalation
      // (see pickerRestartTriedRef). Tears the native engine
      // down and builds a fresh one; on a voices answer it
      // opens the recovery record as 'engine-restart' and
      // starts a fresh chain, whose ordinary success settle
      // stamps 'engine-restart · voices-back-N' — the picker
      // names return on their own, no reload tap. Returns
      // true when the caller should return without raising
      // the failure row.
      const tryEngineRestart = async (): Promise<boolean> => {
        if (pickerRestartTriedRef.current) return false;
        pickerRestartTriedRef.current = true;
        // Build #80 (item 3): a failed restart now stamps its
        // REASON (the patched native restart rejects with a
        // coded TTS_INIT_FAILED / TTS_INIT_TIMEOUT /
        // TTS_NO_VOICES reason) instead of the bare
        // 'restart-failed' Austin's Dec 17 diagnostics showed.
        // Build #82 (item 8): the restart this escalated to
        // DOES NOT EXIST on Android — Austin's Dec 18, 2026
        // diagnostics screenshot (3:57 PM CT, #81) showed
        // 'restart-failed · ERR_UNAVAILABLE — Speech.
        // restartEngine is not available on android', and a
        // second screenshot (4:10 PM CT) showed the plain
        // getVoices() call itself rejecting in the dead
        // state ('getvoices-rejected'). The escalation now
        // runs the shared Android-available recovery
        // (constants/voiceRecovery: stop + settle + a probe
        // loop that rides out rejected probes); the stamp
        // keeps the 'engine-restart' trigger family and
        // carries the probe outcome as its reason.
        const r = await recoverVoiceEngine();
        if (r.count !== null && r.count > 0) {
          voiceRecoveryPendingRef.current = 'engine-restart';
          setTimeout(() => {
            void loadVoicesRef.current(0);
          }, 300);
          return true;
        }
        recordVoiceRecovery(
          'engine-restart',
          `picker · recovery-failed · ${r.reason ?? 'unknown'}`,
        );
        return false;
      };
      try {
        // Build #76 (item 2): a per-attempt TIMEOUT. The
        // native promise settles from the engine's init
        // drain; if the TTS service is wedged so the init
        // callback never fires, the stock await never
        // resolves and never rejects — the chain hung
        // silently on attempt 0 and not even the failure
        // row could raise. A 10 s bound turns that wedge
        // into an ordinary failed attempt: the catch below
        // retries it on the backoff and stamps it like any
        // other detection.
        const voices = await Promise.race([
          // Build #83 (item 1): through the fallback — when
          // the expo engine rejects/empties, the chain reads
          // the app's OWN engine's list (and the mode flips,
          // so the pills' ids are native ids and the samples
          // route natively). The chain's own 10 s bound still
          // applies; a slow native rebuild lands inside the
          // chain's retry budget.
          getAvailableVoicesWithFallback(),
          new Promise<never>((_, reject) =>
            setTimeout(
              () =>
                reject(
                  new Error(
                    'getVoices timed out after 10 s (engine init never settled)',
                  ),
                ),
              10000,
            ),
          ),
        ]);
        // Build #65 (item 6): the old early return retried an
        // EMPTY answer twice over ~2.4 s and then gave up for
        // the life of the screen focus — on the first launch
        // after the #64 update the phone's TTS engine was still
        // binding past that budget, the Voice section rendered
        // with NO named pills, and nothing re-asked while
        // Austin stayed on the screen (a full close/reopen,
        // with the engine warm, is what brought Patty / Sandy /
        // Hadley / Henry back). An empty or partial answer now
        // flows through the same slot logic and is retried by
        // the SETTLED check after setVoiceChoices below: the
        // load only settles when all four named voices are in
        // the answer (or the budget runs out — #66: 8 tries on
        // a backoff, see VOICE_LOAD_MAX_ATTEMPT).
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
          // Build #61: a voice Austin named always shows HIS
          // name, whichever slot claims it.
          picks.push({
            id: v.identifier,
            label: VOICE_FRIENDLY_NAMES[v.identifier] ?? label,
          });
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
            // Build #61: Austin's named voices show his names
            // (Patty / Sandy / Hadley / Henry), never the raw
            // engine code. Unnamed voices keep the path below.
            const friendly = VOICE_FRIENDLY_NAMES[v.identifier];
            if (friendly) {
              picks.push({ id: v.identifier, label: friendly });
              return;
            }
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
        // Build #66 (item 3): any answer at all clears the
        // hard-failure state — the engine is talking to us.
        setVoiceLoadFailed(false);
        // Build #77 (item 1): an answer WITH voices also
        // re-arms the picker's one engine restart for the
        // next death (an empty answer must not — it would
        // re-arm the restart inside the same dead chain).
        if (voices.length > 0) pickerRestartTriedRef.current = false;
        // Build #73 (item 2): if this chain was answering for
        // a recovery (a reload tap, or a rejection that opened
        // the chain), a real lineup settles it — stamp the
        // outcome so diagnostics shows the engine came back,
        // with the voice count as the proof.
        if (picks.length > 0 && voiceRecoveryPendingRef.current) {
          recordVoiceRecovery(
            voiceRecoveryPendingRef.current,
            `voices-back-${voices.length}`,
          );
          voiceRecoveryPendingRef.current = null;
        }
        // Build #65 (item 6): SETTLED = this answer carries all
        // four of Austin's named voices. A cold engine (first
        // launch after an update) answers empty or partial for
        // seconds; while unsettled, keep re-asking (on the #66
        // backoff) instead of giving up on the screen, and
        // when a retry finally settles the lineup after the old
        // budget would have died (attempt ≥ 2), leave a
        // diagnostics line — the field evidence for this fix.
        const namedIds = Object.keys(VOICE_FRIENDLY_NAMES);
        const settled = namedIds.every((id) =>
          voices.some((v) => v.identifier === id),
        );
        if (!settled && attempt < VOICE_LOAD_MAX_ATTEMPT) {
          setTimeout(() => {
            void loadVoicesRef.current(attempt + 1);
          }, voiceRetryDelayMs(attempt));
        } else {
          if (!voiceSettledRef.current && attempt >= 2) {
            void recordDiagnosticError(
              'voices',
              new Error(
                `Voice lineup settled after ${attempt + 1} tries (${voices.length} engine voices, named set ${settled ? 'complete' : 'incomplete'})`,
              ),
            );
          }
          // Build #69 (item 1): an EXHAUSTED load that produced
          // no choices at all must not sit on "Voices loading…"
          // forever. An empty RESOLVED answer is how the native
          // side reports a failed engine init (it resolves an
          // empty list rather than rejecting), so this path
          // never reached the catch below and the picker spun
          // silently for the life of the screen. Raise the same
          // failure row a rejection raises: the state is named,
          // and the tap-to-reload row is the way out.
          if (picks.length === 0) {
            // Build #77 (item 1): before this chain names
            // the engine dead, spend its one native restart
            // (see tryEngineRestart above) — a fresh engine
            // answering with voices starts a fresh chain
            // instead of the failure row.
            if (await tryEngineRestart()) return;
            setVoiceLoadFailed(true);
            // Build #73 (item 2): an exhausted empty answer
            // settles any pending recovery as still-dead.
            if (voiceRecoveryPendingRef.current) {
              recordVoiceRecovery(
                voiceRecoveryPendingRef.current,
                'still-dead',
              );
              voiceRecoveryPendingRef.current = null;
            }
            void recordDiagnosticError(
              'voices',
              new Error(
                `Voice load exhausted ${attempt + 1} tries with an empty engine answer (0 voices)`,
              ),
            );
            // Deliberately NOT marked settled — same as the
            // rejection path below, so the next focus re-asks.
            return;
          }
          voiceSettledRef.current = true;
        }
        // Build #53: if the saved voice isn't in the new
        // lineup — e.g. a Build #30 pick the stricter rules
        // dropped, or a voice the engine no longer offers —
        // repoint it at the first choice (Google Maps) in the
        // stored options instead of leaving a dead selection
        // that no pill highlights and the map keeps asking
        // the engine for. The screen state is patched only
        // if it still shows that same stale id.
        // Build #65 (item 6): the repoint now runs ONLY on a
        // settled load (or with the budget exhausted). On the
        // #64 first launch it fired against a cold engine's
        // partial lineup that didn't contain Patty yet — and
        // silently rewrote his saved selection to the fallback
        // lineup's first pick, which is why Sandy showed
        // selected after the restart. A transient lineup must
        // never move his saved voice.
        if (picks.length > 0 && (settled || attempt >= VOICE_LOAD_MAX_ATTEMPT)) {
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
      } catch (e) {
        // Build #65 (item 6): the failure path shares the
        // settled budget — a throwing engine gets the same
        // tries before the load gives up for this focus.
        // Build #66 (item 3): a REJECTED getVoices is the exact
        // failure Austin screenshotted on Dec 14 ("Unable to
        // get voices. Please check if TTS is initialized
        // correctly") — #65's catch swallowed it whole (no error
        // binding, no record) and, worst, marked the load
        // SETTLED when the budget ran out, so focus never
        // re-asked and the picker stayed hidden for the life of
        // the screen. Now: the rejection retries on the backoff
        // like any unsettled answer; when the budget runs out
        // the failure is RECORDED, the load stays UNSETTLED
        // (focus re-asks), and voiceLoadFailed raises the
        // tap-to-reload row in the Voice section. His saved
        // selection is never touched by a failed load.
        // Build #73 (item 2): a rejection is a DETECTION —
        // stamp it (first rejection of a chain only) and open
        // the recovery record this chain will settle. In #73
        // the native side rebuilds the engine in-session when
        // a call exposes the corpse (see the expo-speech
        // patch), so these retries are no longer queries
        // against a dead engine — each one can be the call
        // that brings it back. The failure row also surfaces
        // EARLY now (third rejection, ~4.5 s in) instead of
        // after the full ~90 s budget: the screen names the
        // failure and offers the reload while the background
        // retries keep running — never an unexplained
        // "Voices loading…" that never ends.
        if (attempt === 0) {
          recordVoiceRecovery('getvoices-rejected', 'detected');
          if (!voiceRecoveryPendingRef.current) {
            voiceRecoveryPendingRef.current = 'load-retry';
          }
        }
        if (attempt >= 2) setVoiceLoadFailed(true);
        if (attempt < VOICE_LOAD_MAX_ATTEMPT) {
          setTimeout(() => {
            void loadVoicesRef.current(attempt + 1);
          }, voiceRetryDelayMs(attempt));
        } else {
          // Build #77 (item 1): same escalation as the
          // empty-answer path — one native engine restart
          // before this chain gives up (see
          // tryEngineRestart above).
          if (await tryEngineRestart()) return;
          setVoiceLoadFailed(true);
          if (voiceRecoveryPendingRef.current) {
            recordVoiceRecovery(
              voiceRecoveryPendingRef.current,
              'still-dead',
            );
            voiceRecoveryPendingRef.current = null;
          }
          void recordDiagnosticError('voices', e);
        }
      }
    },
    [],
  );
  useEffect(() => {
    loadVoicesRef.current = loadVoices;
  }, [loadVoices]);

  // Build #76 (item 2): THE PICKER FOLLOWS THE RECOVERY
  // PIPELINE'S FINAL STATE. Through #75 this chain and the
  // Map screen's launch/foreground probe were strangers:
  // on the Dec 16 relaunch the picker's budget ran out and
  // its "Voices didn't load" row latched, and even when an
  // engine rebuild landed afterwards (a probe success, a
  // watchdog recovery), nothing told the picker — the row
  // just sat there until a manual reload tap or a focus
  // change. Now the picker subscribes to the same
  // voice-recovery record its diagnostics readout shows:
  // when a NEW stamp lands with a 'voices-back' outcome
  // while the failure row is up, the load re-runs at once —
  // against the warm engine the recovery just proved — and
  // the row clears through the ordinary success path
  // above. Stamps are consumed by timestamp so the
  // persisted stamp from a previous session (loaded at
  // mount) can't retrigger anything, and the picker's own
  // recovery stamps are harmless here: by the time its
  // chain stamps 'voices-back', the success path has
  // already cleared the row.
  const recoverySeenAtRef = useRef(0);
  useEffect(() => {
    recoverySeenAtRef.current = getLastVoiceRecovery()?.at ?? 0;
    return subscribeVoiceRecovery(() => {
      const rec = getLastVoiceRecovery();
      if (!rec || rec.at <= recoverySeenAtRef.current) return;
      recoverySeenAtRef.current = rec.at;
      if (
        rec.outcome.includes('voices-back') &&
        voiceLoadFailedRef.current
      ) {
        void loadVoicesRef.current(0);
      }
    });
  }, []);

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
      // Build #65 (item 6): re-ask until the lineup SETTLES
      // (all four named voices present), not merely until it
      // is non-empty — a partial first answer after an update
      // used to strand the picker until a relaunch.
      if (!voiceSettledRef.current) void loadVoices();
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
      // Build #73 (item 2): remember whether the engine was in
      // a failed state when the test started — if the test's
      // speech lands anyway, the test WAS the recovery, and
      // the recovery record says so (see below).
      const wasFailing = (getVoiceHealth().consecutiveFailures ?? 0) > 0;
      // Build #83 (item 1): through the fallback, so the
      // test reads (and if needed rebuilds) the app's own
      // engine when the expo engine is the dead one.
      const voices = await getAvailableVoicesWithFallback();
      await recordVoiceProbe(voices.length);
      if (voices.length === 0) {
        // Build #73 (item 2): the probe itself now triggers
        // the native in-session rebuild (see the expo-speech
        // patch) — an empty answer means the rebuilt engine
        // still reported nothing, so the old "restart the
        // app" advice is gone: the state is named, stamped
        // still-dead, and the retry is this same button.
        recordVoiceRecovery('test-probe', 'still-dead');
        setVoiceTestMsg(
          'The speech engine reported no voices, even after an in-app rebuild. Tap Test voice to try again — if it keeps happening, check More → Diagnostics for the recovery record.',
        );
        await recordVoiceFailure('test: engine reported no voices');
        setVoiceHealth(getVoiceHealth());
        return;
      }
      // Build #83 (item 1): in native voice mode the test
      // speaks on the app's own engine (no callbacks there —
      // a started utterance is the success signal).
      if (isNativeVoiceMode()) {
        const started = speakOnNativeEngine(
          'In two miles, turn right. In half a mile, turn left.',
          {
            voiceName: options.voiceId ?? null,
            languageTag: null,
            volume: options.voiceVolume,
          },
        );
        if (started) {
          setVoiceTestMsg(
            `Voice is working — engine reports ${voices.length} voices.`,
          );
          if (wasFailing) {
            recordVoiceRecovery('test-probe', `voices-back-${voices.length}`);
          }
          void recordVoiceSuccess().then(() =>
            setVoiceHealth(getVoiceHealth()),
          );
        } else {
          setVoiceTestMsg(
            'Voice failed: the rebuilt speech engine refused the test utterance. Tap Test voice to try again.',
          );
          void recordVoiceFailure('test: native engine refused').then(() =>
            setVoiceHealth(getVoiceHealth()),
          );
        }
        return;
      }
      Speech.speak('In two miles, turn right. In half a mile, turn left.', {
        voice: options.voiceId ?? undefined,
        volume: options.voiceVolume,
        onDone: () => {
          setVoiceTestMsg(
            `Voice is working — engine reports ${voices.length} voices.`,
          );
          if (wasFailing) {
            recordVoiceRecovery('test-probe', `voices-back-${voices.length}`);
          }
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
      // Build #73 (item 2): a rejected probe is a dead-engine
      // detection — stamp it like the picker's.
      recordVoiceRecovery('getvoices-rejected', 'detected');
      const msg = e instanceof Error ? e.message : String(e ?? 'error');
      setVoiceTestMsg(`Voice failed: ${msg}`);
      await recordVoiceFailure(`test: ${msg}`);
      setVoiceHealth(getVoiceHealth());
    }
  }, [options]);

  // Build #78 (item 1): the language-pill sample speak, with
  // the recovery the bare call never had. Through #77 the
  // pill's sample was a plain Speech.speak with NO callbacks
  // — on a dead engine it failed in total silence: no stamp,
  // no health record, no recovery attempt. That is the
  // exact surface Austin was tapping on the Dec 17 road
  // test when the voice "just stopped" trying languages.
  // The sample now carries the same discipline as the road
  // path in miniature: callbacks, a 4 s no-callback
  // watchdog, failures recorded to the voice-health record,
  // and ONE native engine restart (stamped
  // 'engine-restart · language-sample · …', budgeted to
  // one per minute on this surface) with a single re-speak
  // of the sample on the fresh engine.
  const langSampleRestartAtRef = useRef(0);
  function speakLanguageSample(code: SpeechLanguageCode) {
    if (!options || code === 'en') return;
    const text = translateSpokenText('In two miles, turn right.', code);
    const lang = ttsLangFor(code);
    const volume = options.voiceVolume;
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const settle = () => {
      settled = true;
      if (timer) clearTimeout(timer);
    };
    const recover = () => {
      if (Date.now() - langSampleRestartAtRef.current < 60000) return;
      langSampleRestartAtRef.current = Date.now();
      void (async () => {
        // Build #80 (item 3): stamp the restart failure REASON
        // on this surface too (see tryEngineRestart above).
        // Build #82 (item 8): same root cause, same fix — the
        // shared Android-available recovery replaces the
        // restartEngineAsync call that could only stamp
        // ERR_UNAVAILABLE (see tryEngineRestart above).
        const r = await recoverVoiceEngine();
        const count = r.count;
        if (count !== null && count > 0) {
          void recordVoiceProbe(count);
          recordVoiceRecovery(
            'engine-restart',
            `language-sample · voices-back-${count}`,
          );
          // Build #83 (item 1): the re-speak routes to the
          // live engine (the recovery may have flipped the
          // mode to native).
          speakSample(text, { language: lang, volume });
        } else {
          recordVoiceRecovery(
            'engine-restart',
            `language-sample · recovery-failed · ${r.reason ?? 'unknown'}`,
          );
        }
      })();
    };
    // Build #83 (item 1): in native voice mode the sample
    // speaks on the app's own engine — a started utterance
    // settles as success; a refusal runs the same recovery
    // the expo error path runs.
    if (isNativeVoiceMode()) {
      const started = speakOnNativeEngine(text, {
        voiceName: null,
        languageTag: lang,
        volume,
      });
      if (started) {
        settle();
        void recordVoiceSuccess();
      } else {
        settle();
        void recordVoiceFailure('language sample: native engine refused');
        recover();
      }
      return;
    }
    try {
      Speech.stop();
      Speech.speak(text, {
        language: lang,
        volume,
        onStart: settle,
        onDone: () => {
          settle();
          void recordVoiceSuccess();
        },
        onError: (e: unknown) => {
          if (settled) return;
          settle();
          const msg = e instanceof Error ? e.message : String(e ?? 'error');
          void recordVoiceFailure(`language sample: ${msg}`);
          recover();
        },
      });
      timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        void recordVoiceFailure(
          'language sample: no callback (engine presumed dead)',
        );
        recover();
      }, 4000);
    } catch {}
  }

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

  // Build #62: the accent color is a per-theme piece like the
  // banner color — changing it writes into the active theme.
  function setAccentColor(value: string) {
    noteProfileOverride({ accentColor: value });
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

  // Build #82 (item 3): the card buttons — USE TRUCK (full
  // rig) and BOBTAIL (cab only on the nav map). Same save +
  // theme write-back as a plain pick, with the mode carried
  // in NavOptions.bobtail. The RV never reaches here (its
  // card renders no buttons).
  // Build #85 (item 12): superseded in part — in the #83
  // wordless picker the RV (back in the lineup this build)
  // DOES reach this handler, as (key, false) from its big
  // picture; it simply has no bobtail chip to send true.
  // Build #83 (item 5): the wordless picker calls this one
  // handler for both pictures — the big picture is
  // (key, false), the bobtail chip is (key, true); the old
  // separate plain-pick callback folded into it.
  const pickTruckMode = useCallback((key: TruckMake, bobtail: boolean) => {
    const cur = optionsRef.current;
    if (!cur || (cur.truckMake === key && cur.bobtail === bobtail)) return;
    const next = { ...cur, truckMake: key, bobtail };
    setOptions(next);
    void saveNavOptions(next);
    const ts = themeSettingsRef.current;
    if (ts) {
      const nextTs = withProfileOverride(ts, { truckMake: key });
      setThemeSettings(nextTs);
      void saveThemeSettings(nextTs);
    }
  }, []);

  // Build #85 (item 6): removeClippedSubviews on the tab's
  // ScrollView — this tab is one long scroll carrying 16
  // full-size picker photos; with clipping off, every
  // off-screen card stayed in the render tree and the
  // scroll dragged and stuttered (Austin, Dec 19, 2026).
  // Off-screen cards now unmount as they leave the viewport.
  return (
    <ScrollView
      style={shared.screen}
      contentContainerStyle={styles.content}
      removeClippedSubviews>
      <View style={[shared.card, styles.about]}>
        {/* Build #52: the About card heads with the ONE logo
            for the whole app — Austin's gold light-streak HLC
            mark (Dec 9, 2026 ruling). Replaced the Nov 23
            patch logo. */}
        <Image
          source={require('../../assets/brand/hlc-logo.png')}
          style={styles.brandLogo}
          resizeMethod="resize"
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
                    } catch {}
                    // Build #83 (item 1): the sample routes
                    // to the live engine (native ids in
                    // native mode).
                    speakSample('In two miles, turn right.', {
                      voice: choice.id,
                      volume: options.voiceVolume,
                    });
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
            {/* Build #89 (item 2, Austin, Dec 19, 2026): the
                CB talk toggle — an announcement STYLE layered
                over the picked voice above (see
                NavOptions.cbTalk): his six CB phrases on the
                overspeed, arrival, police, hazard, route-start
                and trip-end calls, in whichever of Patty /
                Sandy / Hadley / Henry is picked. Turning it on
                speaks a sample in the picked voice so he hears
                the style before the road does. */}
            <View style={styles.row}>
              <Text style={styles.settingLabel}>CB talk</Text>
              <Pressable
                onPress={() => {
                  const next = !options.cbTalk;
                  update({ cbTalk: next });
                  if (next) {
                    speakSample(
                      'Breaker breaker — smokey ahead, good buddy.',
                      {
                        voice: options.voiceId ?? undefined,
                        volume: options.voiceVolume,
                      },
                    );
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel="Toggle CB talk announcement style"
                style={[styles.pill, options.cbTalk && styles.pillOn]}>
                <Text
                  style={[
                    styles.pillText,
                    options.cbTalk && styles.pillTextOn,
                  ]}>
                  {options.cbTalk ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>
            {/* Build #66 (item 3): the picker is NEVER left
                silently empty. When the voice list failed to
                load (engine rejection) or hasn't produced a
                single choice, this row says so and re-runs the
                load on tap — Austin's Dec 14 state (no names, no
                explanation, restart-or-nothing) can't recur. */}
            {voiceChoices.length === 0 || voiceLoadFailed ? (
              <View style={styles.row}>
                <Text style={styles.settingLabel}>
                  {voiceLoadFailed
                    ? "Voices didn't load"
                    : 'Voices loading…'}
                </Text>
                <Pressable
                  onPress={() => {
                    setVoiceLoadFailed(false);
                    voiceSettledRef.current = false;
                    // Build #73 (item 2): this tap is a RECOVERY
                    // attempt, not just a re-query. In #73 the
                    // load it starts runs against a native side
                    // that rebuilds a dead engine in-session
                    // (see the expo-speech patch), so the chain
                    // can actually bring the voices back; the
                    // pending stamp makes its outcome land in
                    // diagnostics either way.
                    voiceRecoveryPendingRef.current = 'picker-reload';
                    void loadVoices(0);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Reload the voice list"
                  style={styles.pill}>
                  <Text style={styles.pillText}>Tap to reload voices</Text>
                </Pressable>
              </View>
            ) : null}

            {/* Build #77 (item 2, Austin, Dec 16, 2026): the
                address-language pick — "Address language"
                under the voice names, exactly where he
                approved it. One setting drives the mic's
                recognition language, the spoken directions,
                and every spoken alert; the screen stays
                English (his ruling). The named voices above
                are English-only: any other language speaks
                with the phone's system voice for it, and the
                sample on tap proves which voice that is.
                The same pick sits by the mic on the Map's
                search bar. */}
            <View style={styles.row}>
              <Text style={styles.settingLabel}>Address language</Text>
              {SPEECH_LANGUAGES.map((l) => (
                <Pressable
                  key={l.code}
                  onPress={() => {
                    update({ addressLanguage: l.code });
                    if (!options.voice || l.code === 'en') return;
                    // Build #78 (item 1): the sample goes
                    // through speakLanguageSample — callbacks,
                    // a watchdog, and a restart on failure —
                    // not the bare Speech.speak that failed
                    // silently here on the Dec 17 road test.
                    speakLanguageSample(l.code);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Set the voice and microphone language to ${l.label}`}
                  style={[
                    styles.pill,
                    (options.addressLanguage ?? 'en') === l.code &&
                      styles.pillOn,
                  ]}>
                  <Text
                    style={[
                      styles.pillText,
                      (options.addressLanguage ?? 'en') === l.code &&
                        styles.pillTextOn,
                    ]}>
                    {l.label}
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
                } catch {}
                // Build #83 (item 1): live-engine routing,
                // as the voice pills above.
                speakSample('Voice volume.', {
                  voice: options.voiceId ?? undefined,
                  volume: v,
                });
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
            {/* Build #74 (item 2, Austin): "that's a lot of
                writing for the menu" — the whole diagnostics
                readout (engine voices, errors, session
                life/trail, screen flip, heading source, pinch
                zoom, follow event, voice recovery) folds
                behind this one row: collapsed by default, tap
                Show to expand, tap Hide to fold it away. The
                lines inside are the exact readouts that sat
                open through #73 — only their visibility
                changed, and every record keeps writing
                whether the section is open or shut. */}
            <View style={styles.row}>
              <Text style={styles.settingLabel}>Diagnostics</Text>
              <Pressable
                onPress={() => setDiagOpen((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={
                  diagOpen ? 'Hide diagnostics' : 'Show diagnostics'
                }
                style={[styles.pill, diagOpen && styles.pillOn]}>
                <Text
                  style={[
                    styles.pillText,
                    diagOpen && styles.pillTextOn,
                  ]}>
                  {diagOpen ? 'Hide' : 'Show'}
                </Text>
              </Pressable>
            </View>
            {diagOpen ? (
              <>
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
            {/* Build #70 (item 1): how the PREVIOUS session
                ended, and its breadcrumb trail's tail — the
                first place to look after any shutdown. */}
            {prevLife ? (
              <Text style={styles.voiceTestText}>
                Last session:{' '}
                {prevLife.cleanEnd
                  ? 'ended cleanly (back-button exit)'
                  : 'ended WITHOUT a clean exit'}{' '}
                · last seen{' '}
                {new Date(prevLife.lastSeenAt).toLocaleTimeString('en-US')}
              </Text>
            ) : null}
            {prevCrumbs.length > 0 ? (
              <Text style={styles.voiceTestText}>
                Last session trail:{' '}
                {prevCrumbs
                  .slice(-10)
                  .map(
                    (c) =>
                      `${c.kind} ${new Date(c.at).toLocaleTimeString(
                        'en-US',
                        { hour12: false },
                      )}`,
                  )
                  .join(' → ')}
              </Text>
            ) : null}
            {/* Build #69 (item 2): the last time the map's
                buttons/bars showed or hid, and what did it —
                the provable answer to "everything popped up for
                no reason." */}
            {chromeFlip ? (
              <Text style={styles.voiceTestText}>
                Last screen flip:{' '}
                {chromeFlip.hidden ? 'buttons hid' : 'buttons showed'} · by{' '}
                {chromeFlip.source} ·{' '}
                {new Date(chromeFlip.at).toLocaleTimeString('en-US')}
              </Text>
            ) : null}
            {/* Build #69 (item 4): the last time the follow
                camera's heading source changed, with the
                inputs that produced it — the provable answer
                to "the map sat north-up, then flipped by
                itself." */}
            {headingFlip ? (
              <Text style={styles.voiceTestText}>
                Last heading source: {headingFlip.source} · course{' '}
                {headingFlip.course !== null
                  ? `${Math.round(headingFlip.course)}°`
                  : '—'}{' '}
                · applied{' '}
                {headingFlip.applied !== null
                  ? `${Math.round(headingFlip.applied)}°`
                  : '—'}{' '}
                · map{' '}
                {headingFlip.map !== null
                  ? `${Math.round(headingFlip.map)}°`
                  : '—'}{' '}
                · {headingFlip.display} ·{' '}
                {new Date(headingFlip.at).toLocaleTimeString('en-US')}
              </Text>
            ) : null}
            {/* Build #69 (item 5): whether the last nav pinch
                became a held zoom, and through which branch —
                the provable answer to "pinch still snaps
                back." */}
            {zoomAdopt ? (
              <Text style={styles.voiceTestText}>
                Last pinch zoom: {zoomAdopt.branch} ·{' '}
                {zoomAdopt.adopted ? 'held' : 'NOT held'} · settled{' '}
                {zoomAdopt.settled !== null
                  ? zoomAdopt.settled.toFixed(2)
                  : '—'}{' '}
                ·{' '}
                {new Date(zoomAdopt.at).toLocaleTimeString('en-US')}
              </Text>
            ) : null}
            {/* Build #72: the follow camera's last move — a
                drop names the door it left through (and
                whether a real gesture corroborated it), a
                heal names the unproven entry it undid.
                Build #73: a discard names the inference that
                was thrown away instead of dropping follow. */}
            {followEvent ? (
              <Text style={styles.voiceTestText}>
                Last follow event: {followEvent.kind} ·{' '}
                {followEvent.cause} ·{' '}
                {new Date(followEvent.at).toLocaleTimeString('en-US')}
              </Text>
            ) : null}
            {/* Build #73 (item 2): the last voice-engine
                recovery stamp — a detection (watchdog-dead /
                getvoices-rejected) or an attempt with its
                outcome (voices-back-N / still-dead), so a dead
                engine shows whether anything brought it back. */}
            {voiceRecovery ? (
              <Text style={styles.voiceTestText}>
                Last voice recovery: {voiceRecovery.action} ·{' '}
                {voiceRecovery.outcome} ·{' '}
                {new Date(voiceRecovery.at).toLocaleTimeString('en-US')}
              </Text>
            ) : null}
              </>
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

            {/* Build #111 (headlights fix, Austin, Dec 23,
                2026, 11:27 PM CT): HEADLIGHTS FAILED AS
                SHIPPED in #110 — after a full night run he
                never saw the beams and could not find the
                headlight option anywhere ("I'm also not
                seeing it inside an option, yeah those were
                not on"). The code audit found the beams
                themselves wired end to end (default ON —
                headlights110: true; gate = nightActive &&
                headlights110; both displays draw them), but
                the ONLY control in the whole app was the
                CockpitDash push button — and the dash only
                renders in dash mode, which is not the view
                he drives in. In the standard map view there
                was no headlight control anywhere: that is
                the findability failure, in his words exactly.
                This row is the same persisted switch in the
                place he looks for options — beside Night
                mode. The beams stay AUTOMATIC at night (ON
                by default whenever night mode is active);
                this switch and the Dash button are only the
                manual override, off/on. */}
            <View style={styles.row}>
              <Text style={styles.settingLabel}>
                Headlight beams (auto at night)
              </Text>
              <Pressable
                onPress={() =>
                  update({ headlights110: !options.headlights110 })
                }
                accessibilityRole="button"
                accessibilityLabel="Toggle the night headlight beams"
                style={[styles.pill, options.headlights110 && styles.pillOn]}>
                <Text
                  style={[
                    styles.pillText,
                    options.headlights110 && styles.pillTextOn,
                  ]}>
                  {options.headlights110 ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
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

            {/* Build #97 (Austin, Dec 21, 2026): the traffic
                lines switch — the colored live-traffic lines
                on the roads around him (HERE Traffic feed).
                Display only; the layer also needs the HERE
                traffic key in the build, so until that key
                exists this switch is ON but the map stays
                dark — no lines are ever faked. */}
            <View style={styles.row}>
              <Text style={styles.settingLabel}>Traffic lines</Text>
              <Pressable
                onPress={() => update({ trafficLines: !options.trafficLines })}
                accessibilityRole="button"
                accessibilityLabel="Toggle the colored live traffic lines on the map"
                style={[styles.pill, options.trafficLines && styles.pillOn]}>
                <Text style={[styles.pillText, options.trafficLines && styles.pillTextOn]}>
                  {options.trafficLines ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>

            {/* Build #105 (item 7, Austin, Dec 22, 2026): the
                on-map compass switch — the small dial below
                the WEIGH chip on the map. Display only; the
                tappable compass icon that opens the compass
                screen is separate and always stays.
                Build #113 (item 6, Austin, Dec 24, 2026): the
                round dial is REMOVED from the map — the thin
                heading tape across the very bottom replaces
                it, and this seat now carries the tape's
                switch. Display only; the tappable north-lock
                button on the map is separate and stays. */}
            <View style={styles.row}>
              <Text style={styles.settingLabel}>Heading tape on map</Text>
              <Pressable
                onPress={() => update({ headingTape113: !options.headingTape113 })}
                accessibilityRole="button"
                accessibilityLabel="Toggle the heading tape across the bottom of the map"
                style={[styles.pill, options.headingTape113 && styles.pillOn]}>
                <Text style={[styles.pillText, options.headingTape113 && styles.pillTextOn]}>
                  {options.headingTape113 ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>

            {/* Build #113 (item 8, Austin, Dec 24, 2026):
                the WEIGH chip's presence switch — his ruling:
                the chip is an icon the driver can remove or
                add. OFF takes the chip off the map entirely;
                the weigh-station layer keeps its own switch
                under Places on map, and the chip's tap (when
                shown) still toggles that layer. */}
            <View style={styles.row}>
              <Text style={styles.settingLabel}>Weigh chip on map</Text>
              <Pressable
                onPress={() => update({ weighChip113: !options.weighChip113 })}
                accessibilityRole="button"
                accessibilityLabel="Toggle the weigh station chip on the map"
                style={[styles.pill, options.weighChip113 && styles.pillOn]}>
                <Text style={[styles.pillText, options.weighChip113 && styles.pillTextOn]}>
                  {options.weighChip113 ? 'ON' : 'OFF'}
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

            {/* Build #111 (item 9, Austin, Dec 23, 2026):
                the PATTERN picks — the rainbow row he
                approved plus the four two-color pairs he
                named. Each swatch is striped with its own
                colors; picking one stores its sentinel in
                routeColor and the map cycles the colors
                along the route line in segments. */}
            <View style={styles.row}>
              <Text style={styles.settingLabel}>Route pattern</Text>
              {ROUTE_PATTERNS111.map((p) => (
                <Pressable
                  key={p.sentinel}
                  onPress={() => update({ routeColor: p.sentinel })}
                  accessibilityRole="button"
                  accessibilityLabel={`Route line pattern ${p.label}`}
                  style={[
                    styles.colorDot,
                    { overflow: 'hidden', flexDirection: 'row', padding: 0 },
                    options.routeColor === p.sentinel && styles.colorDotOn,
                  ]}>
                  {p.colors.map((c) => (
                    <View key={c} style={{ flex: 1, backgroundColor: c }} />
                  ))}
                </Pressable>
              ))}
            </View>

            <Text style={[styles.settingLabel, styles.truckLabel]}>My truck</Text>
            <TruckPicker
              selected={options.truckMake}
              selectedBobtail={options.bobtail}
              onPickMode={pickTruckMode}
            />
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

      {/* Build #110 (item 1 addition, Austin, Dec 23, 2026,
          8:07 PM CT): the FREEZE HUNT diagnostic kill
          switches — one per heavy system, plainly labeled,
          so he can turn whole systems off one at a time on
          the road and find the freeze by elimination. ON is
          how the app runs today; every switch defaults ON.
          These gate on top of each system's own normal
          switch elsewhere in this tab. */}
      <Text style={styles.sectionTitle}>Freeze hunt — diagnostic switches</Text>
      <View style={[shared.card, styles.settingsCard]}>
        {options ? (
          <>
        <Text style={styles.settingLabel}>
          For the freezing problem: turn ONE system off, drive
          with it, and see if the freeze stops. That tells us
          which system is doing it. ON is normal — everything
          runs. Turn them back on when the hunt is done.
        </Text>
        <View style={styles.row}>
          <Text style={styles.settingLabel}>Traffic lines (HERE)</Text>
          <Pressable
            onPress={() => update({ diagTraffic110: !options.diagTraffic110 })}
            accessibilityRole="button"
            accessibilityLabel="Diagnostic switch for the HERE traffic lines"
            style={[styles.pill, options.diagTraffic110 && styles.pillOn]}>
            <Text style={[styles.pillText, options.diagTraffic110 && styles.pillTextOn]}>
              {options.diagTraffic110 ? 'ON' : 'OFF'}
            </Text>
          </Pressable>
        </View>
        <View style={styles.row}>
          <Text style={styles.settingLabel}>Weather radar overlay</Text>
          <Pressable
            onPress={() => update({ diagRadar110: !options.diagRadar110 })}
            accessibilityRole="button"
            accessibilityLabel="Diagnostic switch for the weather radar overlay"
            style={[styles.pill, options.diagRadar110 && styles.pillOn]}>
            <Text style={[styles.pillText, options.diagRadar110 && styles.pillTextOn]}>
              {options.diagRadar110 ? 'ON' : 'OFF'}
            </Text>
          </Pressable>
        </View>
        <View style={styles.row}>
          <Text style={styles.settingLabel}>Animated weather (rain / snow)</Text>
          <Pressable
            onPress={() => update({ diagWeather110: !options.diagWeather110 })}
            accessibilityRole="button"
            accessibilityLabel="Diagnostic switch for the animated rain and snow overlay"
            style={[styles.pill, options.diagWeather110 && styles.pillOn]}>
            <Text style={[styles.pillText, options.diagWeather110 && styles.pillTextOn]}>
              {options.diagWeather110 ? 'ON' : 'OFF'}
            </Text>
          </Pressable>
        </View>
        <View style={styles.row}>
          <Text style={styles.settingLabel}>POI badges + stops layer</Text>
          <Pressable
            onPress={() => update({ diagPoi110: !options.diagPoi110 })}
            accessibilityRole="button"
            accessibilityLabel="Diagnostic switch for the POI badges and stops layer"
            style={[styles.pill, options.diagPoi110 && styles.pillOn]}>
            <Text style={[styles.pillText, options.diagPoi110 && styles.pillTextOn]}>
              {options.diagPoi110 ? 'ON' : 'OFF'}
            </Text>
          </Pressable>
        </View>
        <View style={styles.row}>
          <Text style={styles.settingLabel}>Driven trail (grey line)</Text>
          <Pressable
            onPress={() => update({ diagTrail110: !options.diagTrail110 })}
            accessibilityRole="button"
            accessibilityLabel="Diagnostic switch for the driven trail line"
            style={[styles.pill, options.diagTrail110 && styles.pillOn]}>
            <Text style={[styles.pillText, options.diagTrail110 && styles.pillTextOn]}>
              {options.diagTrail110 ? 'ON' : 'OFF'}
            </Text>
          </Pressable>
        </View>
        {/* Build #111 (item 2): the STALL LOG readout — the
            app's own freeze measurements (the motion tick's
            lateness, recorded since #110; the dedicated log
            is new in #111). Worst gap first in the summary
            line, then the most recent stalls with their
            times and context, so the evidence can be read
            off over the phone after a drive. */}
        <Text style={[styles.settingLabel, { marginTop: 12 }]}>
          {longTasks111.length === 0
            ? 'Stall log: no freezes measured yet. When the map freezes, the stall shows up here with its size.'
            : `Stall log: ${longTasks111.length} freeze(s) measured · worst ${Math.max(...longTasks111.map((t) => t.gapMs))} ms`}
        </Text>
        {longTasks111
          .slice(-6)
          .reverse()
          .map((t) => (
            <Text key={t.at} style={styles.settingLabel}>
              {new Date(t.at).toLocaleTimeString('en-US')} — froze{' '}
              {(t.gapMs / 1000).toFixed(1)} s · {t.ctx}
            </Text>
          ))}
          </>
        ) : (
          <Text style={styles.settingLabel}>Loading settings…</Text>
        )}
      </View>

      {/* Build #93 (item 6, Austin, Dec 20, 2026): the
          ANNOUNCEMENTS section — which POI voices speak.
          Truck stops are per-brand (every brand its own
          switch, none hard-wired on; a brand that is ON
          announces at 10 miles out), with master all-on /
          all-off for the brands; rest areas and road
          construction carry their own switches. Voice only —
          the map and the strip show these places either way.
          Weigh stations keep their WEIGH chip on the map,
          unchanged. */}
      <Text style={styles.sectionTitle}>Announcements</Text>
      <View style={[shared.card, styles.settingsCard]}>
        {announce ? (
          <>
            <Text style={styles.settingLabel}>
              Which places the voice calls out while you drive. These
              switches are for the voice only — the places still show
              on the map either way.
            </Text>
            <View style={styles.row}>
              <Text style={[styles.settingLabel, styles.truckLabel]}>
                Truck stops by brand — announce at 10 miles
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.settingLabel}>All brands</Text>
              <Pressable
                onPress={() =>
                  updateAnnounce({
                    ...announce,
                    brands: Object.fromEntries(
                      BRAND_NAMES.map((b) => [b, true]),
                    ),
                  })
                }
                accessibilityRole="button"
                accessibilityLabel="Turn on voice announcements for every truck stop brand"
                style={[styles.pill]}>
                <Text style={styles.pillText}>ALL ON</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  updateAnnounce({
                    ...announce,
                    brands: Object.fromEntries(
                      BRAND_NAMES.map((b) => [b, false]),
                    ),
                  })
                }
                accessibilityRole="button"
                accessibilityLabel="Turn off voice announcements for every truck stop brand"
                style={[styles.pill]}>
                <Text style={styles.pillText}>ALL OFF</Text>
              </Pressable>
            </View>
            {BRAND_NAMES.map((brand) => {
              const on = announce.brands[brand] === true;
              return (
                <View key={brand} style={styles.row}>
                  <Text style={[styles.settingLabel, styles.poiLabel]}>
                    {brand}
                  </Text>
                  <Pressable
                    onPress={() =>
                      updateAnnounce({
                        ...announce,
                        brands: { ...announce.brands, [brand]: !on },
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Toggle ${brand} truck stop voice announcements`}
                    style={[styles.pill, on && styles.pillOn]}>
                    <Text style={[styles.pillText, on && styles.pillTextOn]}>
                      {on ? 'ON' : 'OFF'}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
            <View style={styles.row}>
              <Text style={[styles.settingLabel, styles.poiLabel]}>
                Rest areas
              </Text>
              <Pressable
                onPress={() =>
                  updateAnnounce({
                    ...announce,
                    restAreas: !announce.restAreas,
                  })
                }
                accessibilityRole="button"
                accessibilityLabel="Toggle rest area voice announcements"
                style={[styles.pill, announce.restAreas && styles.pillOn]}>
                <Text
                  style={[
                    styles.pillText,
                    announce.restAreas && styles.pillTextOn,
                  ]}>
                  {announce.restAreas ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>
            <View style={styles.row}>
              <Text style={[styles.settingLabel, styles.poiLabel]}>
                Road construction
              </Text>
              <Pressable
                onPress={() =>
                  updateAnnounce({
                    ...announce,
                    construction: !announce.construction,
                  })
                }
                accessibilityRole="button"
                accessibilityLabel="Toggle road construction voice announcements"
                style={[styles.pill, announce.construction && styles.pillOn]}>
                <Text
                  style={[
                    styles.pillText,
                    announce.construction && styles.pillTextOn,
                  ]}>
                  {announce.construction ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>
            {/* Build #98 (item 1): the time-zone crossing
                voice — speaks the new zone + current time
                when the phone's time zone changes while the
                app runs. Voice only. Default ON. */}
            <View style={styles.row}>
              <Text style={[styles.settingLabel, styles.poiLabel]}>
                Time zone
              </Text>
              <Pressable
                onPress={() =>
                  updateAnnounce({
                    ...announce,
                    timeZone: !announce.timeZone,
                  })
                }
                accessibilityRole="button"
                accessibilityLabel="Toggle time zone crossing voice announcements"
                style={[styles.pill, announce.timeZone && styles.pillOn]}>
                <Text
                  style={[
                    styles.pillText,
                    announce.timeZone && styles.pillTextOn,
                  ]}>
                  {announce.timeZone ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>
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
      {/* Build #67 (item 9): permanent avoid areas — saved
          from the map ("never route me here"), removed here.
          Every plan is checked against them on the Map tab. */}
      <Text style={styles.sectionTitle}>Avoid areas</Text>
      <View style={[shared.card, styles.settingsCard]}>
        <Text style={styles.settingLabel}>
          Spots you marked “never route me here.” New routes
          steer around them when a clean option exists, and the
          route card warns you when none does. Add one from the
          map: press and hold a spot, or use the button on a
          destination card.
        </Text>
        {avoidAreas.length === 0 ? (
          <Text style={styles.avoidEmpty}>No avoid areas saved.</Text>
        ) : (
          avoidAreas.map((a) => (
            <View key={a.id} style={styles.avoidRow}>
              <View style={styles.avoidTextWrap}>
                <Text style={styles.avoidName}>{a.name}</Text>
                <Text style={styles.avoidSub}>
                  {a.radiusMi} mi around {a.latitude.toFixed(4)},{' '}
                  {a.longitude.toFixed(4)}
                </Text>
              </View>
              <Pressable
                onPress={() => void removeAvoidArea(a.id)}
                accessibilityRole="button"
                accessibilityLabel={`Remove the avoid area ${a.name}`}
                style={({ pressed }) => [
                  styles.avoidRemove,
                  pressed && styles.pressed,
                ]}>
                <Text style={styles.avoidRemoveText}>Remove</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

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
              <Text style={styles.settingLabel}>Accent color</Text>
              {ACCENT_COLORS.map((c) => (
                <Pressable
                  key={c.value}
                  onPress={() => setAccentColor(c.value)}
                  accessibilityRole="button"
                  accessibilityLabel={`Accent color: ${c.label}`}
                  style={[
                    styles.colorDot,
                    { backgroundColor: c.value },
                    themeSettings.profiles[themeSettings.activeTheme]
                      .accentColor === c.value && styles.colorDotOn,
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
  // Build #67 (item 9): avoid-area list rows.
  avoidEmpty: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: spacing.sm,
  },
  avoidRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  avoidTextWrap: { flex: 1 },
  avoidName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  avoidSub: {
    color: colors.muted,
    fontSize: 12.5,
    marginTop: 1,
  },
  avoidRemove: {
    borderColor: '#F87171',
    borderRadius: 999,
    borderWidth: 1.5,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  avoidRemoveText: {
    color: '#F87171',
    fontSize: 13,
    fontWeight: '800',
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
  // Build #83 (item 5): the wordless picker pieces — the
  // big picture is its own pressable (a light ring marks it
  // when the full rig is the live pick), and the bobtail
  // chip under it is a picture button with a lighter fill
  // and a BRIGHT outline (Austin: the outline had to read
  // clearly as a push button, not blend into the card).
  truckBigPick: {
    borderColor: 'transparent',
    borderRadius: 8,
    borderWidth: 2,
  },
  truckBigPickOn: {
    borderColor: colors.brandOrangeLight,
  },
  truckBobtailChip: {
    alignItems: 'center',
    backgroundColor: '#2A4A7F',
    borderColor: colors.brandOrangeLight,
    borderRadius: 8,
    borderWidth: 2,
    marginTop: 4,
    padding: 3,
  },
  truckBobtailChipOn: {
    backgroundColor: colors.primary,
    borderColor: '#FFFFFF',
  },
  truckBobtailPhoto: {
    height: 46,
    width: '100%',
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
