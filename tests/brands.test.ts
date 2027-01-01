// Checks for the Truck Stops by Brand list
// (constants/poiData.ts stopBrands) — Dec 27, 2026.
// Austin's ruling: "Alpha betical order and remove how
// many stops" — the list is A–Z by the label the driver
// reads, and the Brand screen no longer renders the
// per-brand stop counts (the count stays in the data
// record; the screen assertion lives in
// hidden_files/check_slidefill.py). Run with:
//   npx tsc --ignoreConfig constants/poiData.ts tests/brands.test.ts \
//     --outDir /tmp/fresh-brands-test \
//     --module commonjs --target es2022 --skipLibCheck \
//     --resolveJsonModule --esModuleInterop
//   node /tmp/fresh-brands-test/tests/brands.test.js
// Exits non-zero on the first failed check.

import { stopBrands, TRUCK_STOPS } from '../constants/poiData';

declare const process: { exit: (code: number) => never };

let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) {
    console.error(`FAIL: ${name}`);
    process.exit(1);
  }
  passed++;
}

const brands = stopBrands();

check('brands derived from the stop data', brands.length >= 10);
check(
  'every stop is counted exactly once',
  brands.reduce((sum, b) => sum + b.count, 0) === TRUCK_STOPS.length,
);
check('every brand has stops', brands.every((b) => b.count > 0));

// A–Z by the label the driver reads.
for (let i = 1; i < brands.length; i++) {
  check(
    `alphabetical: "${brands[i - 1].label}" before "${brands[i].label}"`,
    brands[i - 1].label.localeCompare(brands[i].label, 'en-US') < 0,
  );
}

// The dataset's unbranded bucket rides under its label.
const indie = brands.filter((b) => b.chain === 'Independent');
check('Independent bucket present exactly once', indie.length === 1);
check('Independent label reads "Independent / other"', indie[0].label === 'Independent / other');

// The big chains Austin announces by name are all there.
for (const chain of ['Pilot', "Love's", 'Flying J']) {
  check(`brand present: ${chain}`, brands.some((b) => b.chain === chain));
}

console.log(`brands: ${passed} checks passed`);
