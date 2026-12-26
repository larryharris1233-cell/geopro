// Root layout — boots the fresh app's foundations in order:
// error trap first (so even a boot error is logged), then
// diagnostics + settings, then the saved trip is restored,
// then the nav engine starts watching GPS. The restore runs
// BEFORE the first fix so miles re-base from where the
// driver actually is (design rule 2).

import { setAudioModeAsync } from 'expo-audio';
import { Stack } from 'expo-router';
import { useEffect } from 'react';

import {
  installErrorTrap,
  loadDiagnostics,
  startStallRecorder,
} from '../constants/diagnostics';
import { restoreSession, startNavEngine } from '../constants/navStore';
import { loadSettings } from '../constants/settings';

export default function RootLayout() {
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
      await restoreSession();
      await startNavEngine();
    })();
  }, []);
  return <Stack screenOptions={{ headerShown: false }} />;
}
