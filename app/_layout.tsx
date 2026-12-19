import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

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
