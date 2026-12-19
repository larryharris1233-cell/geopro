// Truck-stop alert-card state shared between the Map screen
// (which raises the 5-mile truck-stop card in its alert dock)
// and the tab layout (which must keep the bottom TAB BAR hidden
// while the card is up — build #65, item 4: build #64 hid the
// right-side control cluster for the card's life, but the tab
// bar still slid up with it because showing the card un-hides
// the clean-map chrome). Same plain module-store pattern as
// pipState.ts / cleanMap.ts / navBanner.ts. The Map screen's
// in-screen chrome (trip bar, Report) is NOT driven by this —
// only the layout's tab bar is.
let stopCardUp = false;
const listeners = new Set<(value: boolean) => void>();

export function setStopCardUp(value: boolean) {
  if (stopCardUp === value) return;
  stopCardUp = value;
  for (const fn of listeners) fn(value);
}

export function getStopCardUp(): boolean {
  return stopCardUp;
}

export function subscribeStopCardUp(
  fn: (value: boolean) => void,
): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
