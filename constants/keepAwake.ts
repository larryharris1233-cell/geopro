import {
  activateKeepAwakeAsync,
  deactivateKeepAwake,
} from 'expo-keep-awake';

// Build #99 (item 7, Austin, Dec 21, 2026, ~5:22 PM CT):
// SCREEN STAYS ON — the root-cause fix. The app has held
// keep-awake tags since #30 (map/nav) and app-wide since
// #95 ('hammerlane-app'), with re-asserts on foreground
// returns, on a 30 s guardian tick during nav, and on
// window resizes — and the screen STILL timed out at his
// phone's 10-minute setting, on #98 as on #95 before it.
//
// Why every one of those re-asserts was a no-op, from the
// vendored native source (expo-keep-awake ~57,
// ExpoKeepAwakeManager.kt): the manager keeps a Set of
// tags in memory, and activate() adds
// FLAG_KEEP_SCREEN_ON to the current Activity's window
// ONLY when the set is empty (`if (!isActivated)`). The
// flag lives on that one window instance. When Android
// recreates the Activity — Samsung PiP / pop-up-view
// transitions do this with the JS context surviving (the
// #63 note documents the pattern), and a uiMode (dark
// mode) flip can too — the new window is born WITHOUT the
// flag, the in-memory tag set still reads "activated",
// and every later activate() call short-circuits: it adds
// the tag to the set and never touches the new window.
// The screen then obeys the phone timeout until the
// process restarts. That is the exact field pattern:
// fine after a fresh start, dead later in the session,
// "fixed" by a restart, on Dec 20 and again Dec 21.
//
// The repair: this module tracks the DESIRED tag set in
// JS (the app's own truth), and reassertKeepAwake()
// CYCLES the tags — deactivate every known tag (the last
// one out makes the native side clear the flag on the
// CURRENT window), then activate the desired set again,
// which re-adds the flag to the CURRENT window because
// the set is momentarily empty. A cycle is a few native
// calls on the UI thread; the flag is off for
// milliseconds, nowhere near any screen timeout.
//
// Every keep-awake call site goes through here so the
// desired set stays truthful:
//  - app/_layout.tsx: 'hammerlane-app' held for the app's
//    life; foreground returns + a 30 s backstop interval
//    re-assert (the cycle).
//  - map.tsx focus effect: 'hammerlane-map'.
//  - map.tsx nav effect: 'hammerlane-nav' (route start
//    also runs a full cycle), and the #63 guardian's
//    30 s / foreground / window-resize re-asserts call
//    the cycle instead of a bare activate.
// Calls made with no current Activity (mid-transition)
// reject/throw natively; every call here is swallowed,
// and the next tick / foreground return heals it — the
// desired set is never lost.

const KNOWN_TAGS = [
  'hammerlane-app',
  'hammerlane-map',
  'hammerlane-nav',
] as const;

export type KeepAwakeTag = (typeof KNOWN_TAGS)[number];

const desired = new Set<KeepAwakeTag>();

function safeActivate(tag: KeepAwakeTag): void {
  void activateKeepAwakeAsync(tag).catch(() => {});
}

function safeDeactivate(tag: KeepAwakeTag): void {
  try {
    deactivateKeepAwake(tag);
  } catch {}
}

export function holdKeepAwake(tag: KeepAwakeTag): void {
  desired.add(tag);
  safeActivate(tag);
}

export function releaseKeepAwake(tag: KeepAwakeTag): void {
  desired.delete(tag);
  safeDeactivate(tag);
}

export function reassertKeepAwake(): void {
  for (const t of KNOWN_TAGS) safeDeactivate(t);
  for (const t of desired) safeActivate(t);
}
