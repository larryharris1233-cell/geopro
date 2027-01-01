// PRECISE (Dec 26, 2026) — signal display state matrix.
// Run: npx tsc --ignoreConfig constants/signalDisplay.ts
// tests/signals.test.ts --outDir /tmp/fresh-signals-test
// --module commonjs --target es2020 --skipLibCheck &&
// node /tmp/fresh-signals-test/tests/signals.test.js
import { signalDisplay } from '../constants/signalDisplay';

declare const process: { exit: (code: number) => never };

let fails = 0;
function eq(name: string, got: unknown, want: unknown): void {
  if (got !== want) {
    console.log(`FAIL ${name}: got ${String(got)} want ${String(want)}`);
    fails++;
  }
}

// Wrecker: outside arrows in EVERY state (Austin's
// exception — byte-for-byte behavior, never the mirror).
eq('wrecker sitting', signalDisplay({ make: 'wrecker', sitting: true, hasMirror: true }), 'outside');
eq('wrecker rolling', signalDisplay({ make: 'wrecker', sitting: false, hasMirror: true }), 'outside');
eq('wrecker sitting no-mirror-flag', signalDisplay({ make: 'wrecker', sitting: true, hasMirror: false }), 'outside');

// Ordinary rig with mirrors: mirror while sitting,
// outside arrows while making the turn.
eq('cascadia sitting', signalDisplay({ make: 'cascadia', sitting: true, hasMirror: true }), 'mirror');
eq('cascadia turning', signalDisplay({ make: 'cascadia', sitting: false, hasMirror: true }), 'outside');
eq('white hauler sitting', signalDisplay({ make: 'white-car-hauler', sitting: true, hasMirror: true }), 'mirror');
eq('white hauler turning', signalDisplay({ make: 'white-car-hauler', sitting: false, hasMirror: true }), 'outside');

// No mirror to carry the signal (Pac-Man): current
// behavior in every state.
eq('pacman sitting', signalDisplay({ make: 'pacman', sitting: true, hasMirror: false }), 'outside');
eq('pacman rolling', signalDisplay({ make: 'pacman', sitting: false, hasMirror: false }), 'outside');

if (fails) {
  console.log(`signals: ${fails} FAILURES`);
  process.exit(1);
}
console.log('signals: all checks passed');
