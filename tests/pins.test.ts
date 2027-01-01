// Pure-logic checks for constants/pinMath.ts — run with:
//   npx tsc --ignoreConfig constants/pinMath.ts tests/pins.test.ts \
//     --outDir /tmp/fresh-pins-test \
//     --module commonjs --target es2022 --skipLibCheck
//   node /tmp/fresh-pins-test/tests/pins.test.js
// Exits non-zero on the first failed check.

import {
  makeSavedPin,
  parseSavedPins,
  pinIdFor,
  renamePin,
  serializeSavedPins,
  upsertPin,
  withoutPin,
  type SavedPin,
} from '../constants/pinMath';

declare const process: { exit: (code: number) => never };

let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) {
    console.error(`FAIL: ${name}`);
    process.exit(1);
  }
  passed++;
}

// --- ids: one pin per spot, stable for the same spot ---
check('id is coordinate-based', pinIdFor(38.707432, -93.228301) === 'pin-38.707432--93.228301');
check('id stable', pinIdFor(38.7074324, -93.2283012) === pinIdFor(38.7074321, -93.2283008));

// --- make / upsert ---
const a = makeSavedPin({ name: 'Dropped pin', detail: '', latitude: 38.707432, longitude: -93.228301 });
const b = makeSavedPin({ name: 'Dropped pin', detail: '', latitude: 39.1, longitude: -94.2 });
let pins: SavedPin[] = [];
pins = upsertPin(pins, a);
pins = upsertPin(pins, b);
check('two pins held', pins.length === 2);
const a2 = makeSavedPin({ name: 'Dropped pin', detail: '', latitude: 38.707432, longitude: -93.228301 });
pins = upsertPin(pins, a2);
check('same spot refreshes, never stacks', pins.length === 2);
check('refreshed pin goes last', pins[1].id === a.id);

// --- rename (the reverse-geocode upgrade) ---
pins = renamePin(pins, a.id, 'Petro Stopping Center', 'Sedalia, Missouri');
check('rename lands', pins.find((p) => p.id === a.id)?.name === 'Petro Stopping Center');
check('rename keeps the other pin', pins.find((p) => p.id === b.id)?.name === 'Dropped pin');

// --- remove ---
pins = withoutPin(pins, b.id);
check('remove takes one out', pins.length === 1 && pins[0].id === a.id);
pins = withoutPin(pins, 'pin-nope');
check('remove of a missing id is a no-op', pins.length === 1);

// --- serialize / parse round trip (the restart story) ---
const raw = serializeSavedPins(pins);
const back = parseSavedPins(raw);
check('round trip survives', back.length === 1 && back[0].id === a.id && back[0].name === 'Petro Stopping Center');

// --- bad blobs: no pins, never a throw ---
check('null blob', parseSavedPins(null).length === 0);
check('garbage blob', parseSavedPins('{not json').length === 0);
check('non-array blob', parseSavedPins('{"a":1}').length === 0);
check(
  'one bad entry never costs the good ones',
  parseSavedPins(
    JSON.stringify([
      { id: 'x', name: 'Bad', detail: '', latitude: 'north', longitude: 0 },
      { id: a.id, name: 'Good', detail: '', latitude: 38.7, longitude: -93.2 },
      { id: 'y', name: 'Off-world', detail: '', latitude: 140, longitude: 0 },
      null,
      42,
    ]),
  ).length === 1,
);

console.log(`pins: ${passed}/${passed} passed`);
