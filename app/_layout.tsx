import { Stack } from 'expo-router';
import { setAudioModeAsync } from 'expo-audio';
import {
  holdKeepAwake,
  reassertKeepAwake,
  releaseKeepAwake,
} from '@/constants/keepAwake';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { AppErrorBoundary } from '@/components/AppErrorBoundary';
import {
  initSessionCapture,
  installGlobalErrorRecorder,
} from '@/constants/diagnostics';
// Build #74 (audit note): the session-capture build tag
// stamps the live epoch (see the initSessionCapture call
// below) — it was a hardcoded 'build 70' literal through
// #73, so every launch crumb since #70 mislabeled its build.
import { FIRST_LAUNCH_EPOCH } from '@/constants/firstLaunch';
// Build #57: importing this module DEFINES the background
// location task at bundle top level (expo-task-manager requires
// the definition to exist before any delivery can wake the app).
import '@/constants/navBackground';
import { setInPip } from '@/constants/pipState';
import { colors } from '@/constants/theme';
import { subscribePipModeChanged } from '../modules/hammerlane-pip';

// Anchor the root stack on the tabs: cold starts and deep links resolve
// against (tabs) first, so a fresh open lands on the Map tab instead of
// falling through to the not-found screen.
export const unstable_settings = {
  initialRouteName: '(tabs)',
};

export default function RootLayout() {
  // Build #95 (item 1, Austin, Dec 20, 2026, 10:10 PM ET):
  // THE SCREEN STAYS ON while the truck app is running — his
  // words, and the #94 amendment #7 diagnosis this implements.
  // Through #94 keep-awake lived only in the Map screen under
  // two tags: 'hammerlane-map' (dropped by its focus-effect
  // cleanup on ANY tab switch) and 'hammerlane-nav' (held only
  // while a trip is live). On any other tab, and in the gaps
  // around nav start/stop, nothing held the screen and the
  // phone's 10-minute timeout won. This holder is app-level:
  // a dedicated tag activated on mount and re-activated on
  // every return to the foreground (an Activity recreation —
  // Samsung PiP/freeform resizes — kills the window flag with
  // the old window, the same failure the #63 nav guardian
  // patches; the 'active' re-assert is the fast heal, and no
  // foreground code path ever deactivates this tag: the
  // per-tag map/nav cleanups cannot drop it). Release is the
  // effect cleanup at teardown, plus the platform's own
  // behavior — a backgrounded app's window flag holds nothing,
  // so the phone sleeps normally once he leaves the app.
  // Build #99 (item 7) postscript: the #95 mechanism above
  // was right about the flag dying with the old window but
  // wrong that re-activating heals it — the native manager
  // no-ops activate() while its tag set is non-empty, so
  // the heal never landed. See constants/keepAwake.ts.
  // Build #99 (item 7): the hold now runs through
  // constants/keepAwake, and the foreground re-assert is a
  // full tag CYCLE, not a bare activate — the native
  // manager short-circuits activate() whenever any tag is
  // already in its set, so after an Activity recreation
  // (new window, no flag) the old re-assert never restored
  // the flag (see the keepAwake.ts header — the root cause
  // of the Dec 20 + Dec 21 screen timeouts). A slow 30 s
  // backstop interval joins the foreground heal, so the
  // flag is re-bound to the live window within half a
  // minute of any recreation, nav or no nav.
  useEffect(() => {
    holdKeepAwake('hammerlane-app');
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        reassertKeepAwake();
      }
    });
    const backstop = setInterval(() => {
      reassertKeepAwake();
    }, 30000);
    return () => {
      sub.remove();
      clearInterval(backstop);
      releaseKeepAwake('hammerlane-app');
    };
  }, []);
  // Build #57: two app-lifetime subscriptions.
  //  - The crash/error recorder (constants/diagnostics): the
  //    last JS error is persisted so a field shutdown leaves
  //    evidence in More instead of vanishing without a trace.
  //  - The native PiP-mode event: the tab layout hides its bar
  //    and header off constants/pipState, and the subscription
  //    lives HERE — at the root, always mounted — instead of
  //    depending on the Map screen's 350 ms window-metrics poll,
  //    which is the path that kept missing on Austin's Samsung
  //    through builds #55/#56 (the PiP window kept the tab bar).
  //    The Map screen subscribes too for its own map-only
  //    layout; the poll remains only as the Samsung freeform
  //    pop-up backstop.
  useEffect(() => {
    installGlobalErrorRecorder();
    // Build #88 (item 2): the expo-audio session mode, set
    // EXPLICITLY at startup. Through #87 the app never called
    // setAudioModeAsync, so the turn cues / bell / arrival horn
    // (all expo-audio players) ran on whatever the library's
    // default session did on Austin's phone — one half of the
    // "the radio stops and never comes back" report (the other
    // half was the voice module's leaked focus requests, fixed
    // in HammerlaneVoiceModule.requestDuck).
    // Build #95 (item 5): the mode itself changes —
    // 'mixWithOthers', with playsInSilentMode and background
    // playback spelled out. Why: on the Dec 20 run the turn
    // chime (2A) and arrival horn (H3) were NEVER HEARD with
    // music playing, though both files verify inside the APK.
    // The vendored expo-audio 57.0.5 Android source names the
    // mechanism: under 'duckOthers' the module HOLDS audio
    // focus, and every AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK it
    // receives (our own voice module requests transient-duck
    // focus for every spoken prompt — the bell and horn sound
    // at exactly those moments) HALVES every player's volume,
    // restoring it only on a clean focus GAIN; the restore
    // bookkeeping (previousVolume) can itself be re-based by a
    // second duck mid-duck, so repeated prompts ratchet the
    // cue volumes down run over run until they sit under the
    // voice, the music, and the road. A transient LOSS from
    // any other app pauses them outright the same way. Short
    // nav cues are exactly the case expo-audio's own docs aim
    // 'mixWithOthers' at ("sound effects, UI feedback, or
    // short audio clips"): the module then never requests
    // focus at all, so nothing can duck, halve, or pause the
    // cues — they play at their set volumes, mixed over the
    // music. The voice keeps its own transient-duck focus
    // (the voice module), so spoken prompts still duck the
    // music as before. playsInSilentMode: true closes the
    // other gate in the same source: with it unset, play()
    // silently no-ops whenever the phone's ringer is not in
    // NORMAL mode. Best-effort — a failure here must never
    // block startup.
    void setAudioModeAsync({
      interruptionMode: 'mixWithOthers',
      playsInSilentMode: true,
      shouldPlayInBackground: true,
    }).catch(() => {});
    // Build #70 (item 1): start the breadcrumb trail + session
    // life record at the first root mount. The Map screen's
    // mount effect awaits the same cached promise to read the
    // PREVIOUS session's records for its abnormal-end note.
    void initSessionCapture(`build ${FIRST_LAUNCH_EPOCH}`);
    return subscribePipModeChanged((isInPip) => setInPip(isInPip));
  }, []);
  return (
    <>
      <StatusBar style="light" />
      {/* Build #70 (item 1): the error boundary wraps the whole
          navigator — a render throw anywhere below lands on a
          recorded, recoverable fallback screen instead of
          tearing the app down (components/AppErrorBoundary). */}
      <AppErrorBoundary>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="+not-found" />
        </Stack>
      </AppErrorBoundary>
    </>
  );
}
