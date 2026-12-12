// Clean-map chrome state shared between the Map screen (which
// runs the auto-hide timer while navigating — ~20 s in Build
// #33, set to 10 s in Build #36 per Austin's road-test
// praise) and the tab layout (which must hide the bottom tab bar —
// "the stuff on the very bottom" — while the Map screen's own
// floating chrome is hidden, so the map truly fills the screen).
// Same plain module-store pattern as pipState.ts / navBanner.ts.
let cleanHidden = false;
const listeners = new Set<(value: boolean) => void>();

export function setCleanHidden(value: boolean) {
  if (cleanHidden === value) return;
  cleanHidden = value;
  for (const fn of listeners) fn(value);
}

export function getCleanHidden(): boolean {
  return cleanHidden;
}

export function subscribeCleanHidden(
  fn: (value: boolean) => void,
): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
