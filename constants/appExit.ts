// Build #65 (item 8, Austin, Dec 14, 2026): the one clean way
// OUT of the app. The phone's back button must close the app —
// Austin: "When I hit the back arrow on my phone itself it
// doesn't shut down the map. I have to hit the three dots
// [recents] and swipe it away for it to close out."
//
// The Map screen registers its trip teardown here on mount
// (clearRoute — the same full stop the in-app End control
// performs, which marks the persisted trip cleanExit and
// stamps the nav heartbeat inactive, so the next launch reads
// a NORMAL end, not a crash-style abnormal one). Every back
// handler — the Map screen's focused handler (build #36) and
// the tab layout's app-wide handler (build #65) — exits through
// this function, so the teardown runs whichever tab he is on.
//
// The exit itself is deferred a beat (~60 ms): the clean-exit
// marks are AsyncStorage writes, and exitApp() finishes the
// activity immediately — the beat lets the storage bridge
// flush them before the process goes away.
import { BackHandler } from 'react-native';

import { markSessionCleanEnd } from './diagnostics';

let cleanExitHandler: (() => void) | null = null;

export function registerCleanExitHandler(
  fn: (() => void) | null,
): void {
  cleanExitHandler = fn;
}

export function exitAppCleanly(): void {
  try {
    cleanExitHandler?.();
  } catch {}
  // Build #70 (item 1): mark the session life CLEAN — this
  // deliberate exit is the only clean end a session can have;
  // any other process death leaves the record unclean and the
  // next launch reports it (constants/diagnostics session
  // life). The write rides the same ~60 ms flush beat below.
  void markSessionCleanEnd();
  setTimeout(() => {
    try {
      BackHandler.exitApp();
    } catch {}
  }, 60);
}
