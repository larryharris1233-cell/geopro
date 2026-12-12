import { requireNativeModule } from 'expo-modules-core';

// Local native module (modules/hammerlane-pip): Android
// picture-in-picture for the navigation map. Google Maps behavior —
// while turn-by-turn navigation is running, leaving the app shrinks
// it into a small floating window that keeps navigating instead of
// disappearing.
//
// Every call is guarded: on any platform or build where the native
// side is missing (web, an install from before this module existed),
// the functions no-op instead of crashing.
export interface PipWindowState {
  inPip: boolean;
  multiWindow: boolean;
  windowWidth: number;
  windowHeight: number;
  screenWidth: number;
  screenHeight: number;
}

export interface PipModeChangedEvent {
  isInPip: boolean;
}

interface HammerlanePipNative {
  isSupported?: () => boolean;
  setArmed?: (armed: boolean) => void;
  enterPip?: () => boolean;
  isInPip?: () => boolean;
  windowState?: () => PipWindowState | null;
  addListener?: (
    event: string,
    cb: (event: PipModeChangedEvent) => void,
  ) => { remove: () => void };
}

let nativeModule: HammerlanePipNative | null = null;
try {
  nativeModule = requireNativeModule('HammerlanePip');
} catch {
  nativeModule = null;
}

export function isPipSupported(): boolean {
  try {
    return nativeModule?.isSupported?.() ?? false;
  } catch {
    return false;
  }
}

/** Arm/disarm PiP. Armed only while navigating — see the Kotlin side. */
export function setPipArmed(armed: boolean): void {
  try {
    nativeModule?.setArmed?.(armed);
  } catch {
    // PiP is a nicety — never let it take the app down.
  }
}

/** Ask the native side to enter PiP right now. Returns success. */
export function enterPip(): boolean {
  try {
    return nativeModule?.enterPip?.() ?? false;
  } catch {
    return false;
  }
}

/**
 * Whether the activity is currently in picture-in-picture.
 * Build #21: the JS side polls this while navigating so the app can
 * swap to the nav-only PiP layout (map + compact turn banner, no
 * tab bar / search bar / chrome) exactly while the mini window is
 * up, and restore the full layout on exit.
 */
export function isInPip(): boolean {
  try {
    return nativeModule?.isInPip?.() ?? false;
  } catch {
    return false;
  }
}

/**
 * Build #23: the native window state — system PiP flag, multi-
 * window flag, and the ACTUAL window bounds vs the physical
 * screen. Samsung's pop-up view never sets the PiP flag, so the
 * Map screen polls this to detect ANY shrunken window (PiP,
 * pop-up view, split-screen) and swap to the map-only layout.
 * Returns null on any build/platform without the native side.
 */
export function getWindowState(): PipWindowState | null {
  try {
    return nativeModule?.windowState?.() ?? null;
  } catch {
    return null;
  }
}

/**
 * Build #57: subscribe to the system's OWN picture-in-picture
 * mode changes, pushed from the native side the moment Android
 * flips the mode — no polling, no window-size guessing. This is
 * the primary PiP signal now: builds #55/#56 keyed the layout
 * swap off a 350 ms poll of window metrics, and on Austin's
 * Samsung the swap still never landed (the PiP window kept the
 * tab bar). The poll survives only as a backstop for Samsung's
 * freeform pop-up view, which is not system PiP and emits no
 * PiP-mode event. Returns an unsubscribe function (a no-op when
 * the native module is unavailable).
 */
export function subscribePipModeChanged(
  cb: (isInPip: boolean) => void,
): () => void {
  if (!nativeModule?.addListener) return () => {};
  try {
    const sub = nativeModule.addListener('onPipModeChanged', (event) => {
      if (event && typeof event.isInPip === 'boolean') cb(event.isInPip);
    });
    return () => {
      try {
        sub?.remove?.();
      } catch {}
    };
  } catch {
    return () => {};
  }
}

export default {
  isPipSupported,
  setPipArmed,
  enterPip,
  isInPip,
  getWindowState,
  subscribePipModeChanged,
};
