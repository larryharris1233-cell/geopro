// Build #57: background location for active navigation.
//
// Through build #56 every guidance trigger lived in ONE
// foreground `Location.watchPositionAsync` callback. When
// Austin switched apps, locked the screen, or shrank the app
// into PiP, Android could suspend the process and guidance —
// ladder, step advance, weigh notices — stopped with it (the
// SOUND AUDIT's #1 root cause). Navigation now runs on
// expo-location BACKGROUND updates backed by an Android
// foreground service (the "Hammer Lane Co is navigating"
// notification), started at nav start and stopped at nav end,
// so fixes keep flowing while the app is off-screen. When the
// background ("Allow all the time") permission is not granted,
// startBackgroundLocation returns false and the caller falls
// back to the old foreground watch — guidance still works
// on-screen, and the driver is told why it may stop off-screen.
//
// The task is defined at module top level, as expo-task-manager
// requires: when Android wakes the app for a location delivery,
// the bundle loads and this definition must already exist. The
// live handler belongs to the mounted Map screen; deliveries
// that arrive with no handler registered (a cold headless
// wake) are dropped — the persisted nav session
// (constants/navSession) is what restores the trip on the next
// real launch in that case.

import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

export const NAV_LOCATION_TASK = 'hammerlane-nav-location';

type NavFixHandler = (location: Location.LocationObject) => void;

let handler: NavFixHandler | null = null;

try {
  TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(
    NAV_LOCATION_TASK,
    async ({ data, error }) => {
      if (error) return;
      const locations = data?.locations;
      if (!locations || locations.length === 0) return;
      const current = handler;
      if (!current) return;
      // One fix per delivery is what the nav loop consumes;
      // batched deliveries hand it the freshest.
      current(locations[locations.length - 1]);
    },
  );
} catch {
  // A duplicate definition (Fast Refresh) or a platform without
  // task support must never take the app down.
}

export function setNavLocationHandler(next: NavFixHandler | null): void {
  handler = next;
}

/**
 * Start background location updates for a navigation session.
 * Returns true when the foreground service is running; false
 * when background permission was not granted (the caller then
 * falls back to a foreground watch).
 */
export async function startBackgroundLocation(
  next: NavFixHandler,
): Promise<boolean> {
  setNavLocationHandler(next);
  try {
    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') return false;
    const bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status !== 'granted') return false;
    const already =
      await Location.hasStartedLocationUpdatesAsync(NAV_LOCATION_TASK);
    if (!already) {
      await Location.startLocationUpdatesAsync(NAV_LOCATION_TASK, {
        accuracy: Location.Accuracy.High,
        distanceInterval: 10,
        timeInterval: 1000,
        deferredUpdatesInterval: 1000,
        pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: 'Hammer Lane Co is navigating',
          notificationBody:
            'Turn-by-turn guidance is running. Tap to return to the map.',
          notificationColor: '#E8762D',
          killServiceOnDestroy: false,
        },
      });
    }
    return true;
  } catch {
    return false;
  }
}

export async function stopBackgroundLocation(): Promise<void> {
  setNavLocationHandler(null);
  try {
    const started =
      await Location.hasStartedLocationUpdatesAsync(NAV_LOCATION_TASK);
    if (started) {
      await Location.stopLocationUpdatesAsync(NAV_LOCATION_TASK);
    }
  } catch {}
}
