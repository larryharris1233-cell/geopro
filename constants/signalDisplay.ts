// PRECISE (Dec 26, 2026): where a turn / hazard signal is
// shown, per Austin's ruling. While the truck is SITTING
// (stopped), the outside green arrows stay OFF and the
// signal shows inside the mirror instead; when the truck
// is actually making the turn, the green arrows come back
// out beside the mirrors as before. THE WRECKER IS THE
// EXCEPTION: its outside arrows stay exactly as shipped in
// every state (Austin: "Leave these signals on the
// wrecker, I'm good") — it never uses the mirror. A vehicle
// with no mirror spot to carry the signal (Pac-Man) keeps
// its current outside-arrow behavior in every state.

export type SignalDisplay = 'outside' | 'mirror';

export function signalDisplay(opts: {
  make: string;
  sitting: boolean;
  hasMirror: boolean;
}): SignalDisplay {
  if (opts.make === 'wrecker') return 'outside';
  if (!opts.hasMirror) return 'outside';
  return opts.sitting ? 'mirror' : 'outside';
}
