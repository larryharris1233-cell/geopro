// Root layout — boots the fresh app's foundations in order:
// error trap first (so even a boot error is logged), then
// diagnostics + settings, then the saved trip is restored,
// then the nav engine starts watching GPS. The restore runs
// BEFORE the first fix so miles re-base from where the
// driver actually is (design rule 2).

import { setAudioModeAsync } from 'expo-audio';
import { useKeepAwake } from 'expo-keep-awake';
import { Stack } from 'expo-router';
import { useEffect } from 'react';

import {
  installErrorTrap,
  loadDiagnostics,
  startStallRecorder,
} from '../constants/diagnostics';
import { initMileKeeper } from '../constants/mileKeeper';
import { restoreSession, startNavEngine } from '../constants/navStore';
import { loadSavedPins } from '../constants/savedPins';
import { loadSettings } from '../constants/settings';

export default function RootLayout() {
  // KEEP SCREEN ON (fifth wheel step, Dec 26, 2026):
  // Austin's phone is set to turn off at 10 minutes, and
  // it went dark on him mid test-drive (Dec 26, 2026,
  // 1:13 PM CT — "we need the truck app to stay on at all
  // times when I have it on"). The root layout is mounted
  // for the app's whole life, so the keep-awake tag lives
  // exactly as long as the app is up front; the OS
  // releases it when the app is closed or sent to the
  // background. No setting — while the app is open, the
  // screen stays on.
  useKeepAwake();
  useEffect(() => {
    installErrorTrap();
    startStallRecorder();
    void setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'duckOthers',
    }).catch(() => {});
    void (async () => {
      await loadDiagnostics();
      await loadSettings();
      // Push-and-hold step (Dec 27, 2026): saved pins
      // load at boot, so a spot pinned on the last trip
      // is already on the map at the next open — that is
      // the whole point of pinning it.
      await loadSavedPins();
      // Mile Keeper step: the trackers + IFTA books load
      // and subscribe to the nav engine's fix stream
      // BEFORE the engine starts, so no fix is ever
      // counted by a half-loaded book.
      await initMileKeeper();
      await restoreSession();
      await startNavEngine();
    })();
  }, []);
  return <Stack screenOptions={{ headerShown: false }} />;
}
