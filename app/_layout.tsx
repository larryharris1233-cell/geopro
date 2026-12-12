import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { installGlobalErrorRecorder } from '@/constants/diagnostics';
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
    return subscribePipModeChanged((isInPip) => setInPip(isInPip));
  }, []);
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="+not-found" />
      </Stack>
    </>
  );
}
