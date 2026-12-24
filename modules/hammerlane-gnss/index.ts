import { requireNativeModule } from 'expo-modules-core';

// Local native module (modules/hammerlane-gnss): GNSS satellite
// status for the Map screen's SAT chip (build #33 — Austin saw
// "28" satellites in use on his other GPS and wants the same
// readout here). The count is satellites USED in the position
// fix (GnssStatus usedInFix), pushed as an event whenever the
// constellation changes.
//
// Guarded like the other local modules: on any platform or
// build where the native side is missing (web, an older
// install), subscribing is a no-op and the chip never appears —
// no crash, and never a made-up number.

interface SatelliteStatusEvent {
  used: number;
  visible: number;
}

interface HammerlaneGnssNative {
  getSatelliteUsedCount?: () => number;
  addListener?: (
    event: string,
    cb: (status: SatelliteStatusEvent) => void,
  ) => { remove: () => void };
}

let nativeModule: HammerlaneGnssNative | null = null;
try {
  nativeModule = requireNativeModule('HammerlaneGnss');
} catch {
  nativeModule = null;
}

/**
 * Subscribe to satellites-used updates. Returns an unsubscribe
 * function (a no-op when the native module is unavailable).
 */
export function subscribeSatelliteStatus(
  cb: (used: number) => void,
): () => void {
  if (!nativeModule?.addListener) return () => {};
  try {
    const sub = nativeModule.addListener('onSatelliteStatus', (status) => {
      if (status && typeof status.used === 'number') cb(status.used);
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

/**
 * Build #80 (item 4): the last satellites-used count the
 * native side already knows, read synchronously (-1 or null
 * when it has never reported). The Map screen seeds its SAT
 * chip from this on mount and on foreground: through #79 the
 * chip depended solely on the change EVENT, so after a Map
 * remount (fresh install, display/theme switch) the count
 * sat at null — chip invisible — until the constellation
 * happened to change, which is why Austin's #79 shots show
 * Elev + WEIGH with no SAT while a pre-#79 shot showed SAT 32.
 */
export function getSatelliteUsedCount(): number | null {
  if (!nativeModule?.getSatelliteUsedCount) return null;
  try {
    const n = nativeModule.getSatelliteUsedCount();
    return typeof n === 'number' && n >= 0 ? n : null;
  } catch {
    return null;
  }
}

export default { subscribeSatelliteStatus, getSatelliteUsedCount };
