// Precision checks for the facing math (constants/geo.ts facing
// helpers) — Austin's standard for this step: "It has to be
// precise. Everything's gotta be perfect." Run with:
//   npx tsc --ignoreConfig constants/geo.ts tests/facing.test.ts --outDir /tmp/fresh-facing-test \
//     --module commonjs --target es2022 --skipLibCheck
//   node /tmp/fresh-facing-test/tests/facing.test.js
// Exits non-zero on the first failed check. These prove the MATH
// on both displays' shared code path (moving course case and
// stopped compass case); the phone test is still the judge.

import {
  FACING_DEADBAND_DEG,
  FACING_EASE_MAX_STEP_DEG,
  blendHeadingDeg,
  deadbandTargetDeg,
  drawnRotationDeg,
  headingDeltaDeg,
  pickFacingDeg,
  signedDeltaDeg,
  smoothHeadingDeg,
  softenFacingDeg,
  wrapDeg,
} from '../constants/geo';

declare const process: { exit: (code: number) => never };

let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) {
    console.error(`FAIL: ${name}`);
    process.exit(1);
  }
  passed++;
}
const near = (a: number, b: number, tol = 1e-9) => Math.abs(a - b) <= tol;

// ---- wrap / delta primitives ----
check('wrap 0', wrapDeg(0) === 0);
check('wrap 360', wrapDeg(360) === 0);
check('wrap -10', wrapDeg(-10) === 350);
check('wrap 725', wrapDeg(725) === 5);
check('delta 350->10 is +20', signedDeltaDeg(350, 10) === 20);
check('delta 10->350 is -20', signedDeltaDeg(10, 350) === -20);
check('delta 0->90 is +90', signedDeltaDeg(0, 90) === 90);
check('delta 0->270 is -90', signedDeltaDeg(0, 270) === -90);
check('delta same is 0', signedDeltaDeg(123, 123) === 0);

// ---- pickFacingDeg: the five compass points, every source ----
const HEADINGS = [0, 45, 90, 180, 270];
for (const H of HEADINGS) {
  check(
    `moving route bearing ${H}`,
    pickFacingDeg({ speedMph: 55, routeBearingDeg: H, gpsCourseDeg: (H + 30) % 360, compassDeg: (H + 60) % 360, heldDeg: (H + 90) % 360 }) === H,
  );
  check(
    `moving gps course ${H}`,
    pickFacingDeg({ speedMph: 55, routeBearingDeg: null, gpsCourseDeg: H, compassDeg: (H + 60) % 360, heldDeg: (H + 90) % 360 }) === H,
  );
  check(
    `moving compass fallback ${H}`,
    pickFacingDeg({ speedMph: 30, routeBearingDeg: null, gpsCourseDeg: null, compassDeg: H, heldDeg: (H + 90) % 360 }) === H,
  );
  check(
    `moving held fallback ${H}`,
    pickFacingDeg({ speedMph: 30, routeBearingDeg: null, gpsCourseDeg: null, compassDeg: null, heldDeg: H }) === H,
  );
  check(
    `stopped compass ${H}`,
    pickFacingDeg({ speedMph: 0, routeBearingDeg: (H + 30) % 360, gpsCourseDeg: (H + 45) % 360, compassDeg: H, heldDeg: (H + 90) % 360 }) === H,
  );
  check(
    `stopped held without compass ${H}`,
    pickFacingDeg({ speedMph: 0, routeBearingDeg: null, gpsCourseDeg: null, compassDeg: null, heldDeg: H }) === H,
  );
  check(
    `crawling (1 mph) uses compass ${H}`,
    pickFacingDeg({ speedMph: 1, routeBearingDeg: (H + 30) % 360, gpsCourseDeg: null, compassDeg: H, heldDeg: (H + 90) % 360 }) === H,
  );
  check(
    `rolling threshold (2 mph) uses route ${H}`,
    pickFacingDeg({ speedMph: 2, routeBearingDeg: H, gpsCourseDeg: null, compassDeg: (H + 60) % 360, heldDeg: (H + 90) % 360 }) === H,
  );
}

// ---- drawnRotationDeg: course-up means ZERO drawn rotation ----
// When the follow camera holds the map at the facing (both
// displays), the rig must draw pointing straight up — the
// front of the truck leading — at every heading.
for (const H of HEADINGS) {
  check(`drawn rotation zero at ${H}`, drawnRotationDeg(H, H) === 0);
}
for (let H = 0; H < 360; H += 7) {
  check(`drawn rotation zero sweep ${H}`, drawnRotationDeg(H, H) === 0);
}
check('drawn 90 on north-up map', drawnRotationDeg(90, 0) === 90);
check('drawn 0 on 90 map', drawnRotationDeg(0, 90) === -90);
check('drawn wraps 350 vs 10', drawnRotationDeg(350, 10) === -20);
check('drawn wraps 10 vs 350', drawnRotationDeg(10, 350) === 20);

// ---- smoothing: shortest arc, capped, never overshoots ----
{
  let v = 350;
  const steps: number[] = [];
  for (let i = 0; i < 6 && v !== 10; i++) {
    v = smoothHeadingDeg(v, 10, 5);
    steps.push(v);
  }
  check('smooth 350->10 goes through 0', steps[0] === 355 && steps[1] === 0);
  check('smooth 350->10 lands exactly', v === 10);
  check('smooth 350->10 monotone arc', steps.every((s, i) => i === 0 || headingDeltaDeg(steps[i - 1], s) <= 5));
}
check('smooth big jump capped', headingDeltaDeg(0, smoothHeadingDeg(0, 180, 45)) === 45);
check('smooth big jump capped ccw', smoothHeadingDeg(0, 190, 45) === 315);
check('smooth within cap lands', smoothHeadingDeg(100, 130, 45) === 130);
check('smooth zero cap holds', smoothHeadingDeg(100, 130, 0) === 100);
for (let t = 0; t < 360; t += 13) {
  const v = smoothHeadingDeg(200, t, 30);
  check(`smooth never overshoots to ${t}`, headingDeltaDeg(v, t) <= headingDeltaDeg(200, t) + 1e-9 && headingDeltaDeg(200, v) <= 30 + 1e-9);
}

// ---- compass blend ----
check('blend halfway across 0', near(blendHeadingDeg(350, 10, 0.5), 0));
check('blend alpha 0 holds', blendHeadingDeg(100, 200, 0) === 100);
check('blend alpha 1 lands', blendHeadingDeg(100, 200, 1) === 200);
check('blend clamps alpha', blendHeadingDeg(100, 200, 5) === 200);

// ---- synthetic drive: full circle at speed, noisy targets ----
// Heading sweeps 0->360 in 3-degree steps (a long curve), the
// target jitters +-2 degrees (GPS/compass noise), smoothing runs
// with the app's cap rule (min(45, 120*dt), dt = 0.5 s -> 45).
// The shown facing must track within a few degrees and never
// jump more than the cap in one update.
{
  let shown = 0;
  let maxLag = 0;
  let maxJump = 0;
  for (let i = 1; i <= 120; i++) {
    const truth = (i * 3) % 360;
    const noise = ((i * 37) % 5) - 2; // deterministic -2..+2
    const target = wrapDeg(truth + noise);
    const next = smoothHeadingDeg(shown, target, Math.min(45, 120 * 0.5));
    maxJump = Math.max(maxJump, headingDeltaDeg(shown, next));
    shown = next;
    maxLag = Math.max(maxLag, headingDeltaDeg(shown, truth));
  }
  check('drive sim tracks within 6 deg', maxLag <= 6);
  check('drive sim never jumps past cap', maxJump <= 45);
  check('drive sim completes the circle', headingDeltaDeg(shown, 0) <= 6);
}

// ---- stopped at a distribution center: he turns, truck turns ----
// Compass rotates in place 0 -> 90 over 20 updates (4.5 deg
// each); stopped facing = compass (pickFacingDeg), eased with
// the app's stopped cadence cap (min(45, 120*0.25) = 30).
{
  let shown = 0;
  let maxLag = 0;
  for (let i = 1; i <= 20; i++) {
    const compass = i * 4.5;
    const target = pickFacingDeg({ speedMph: 0, routeBearingDeg: null, gpsCourseDeg: null, compassDeg: compass, heldDeg: shown });
    shown = smoothHeadingDeg(shown, target, Math.min(45, 120 * 0.25));
    maxLag = Math.max(maxLag, headingDeltaDeg(shown, compass));
  }
  check('stopped turn lands on 90', headingDeltaDeg(shown, 90) < 1e-9);
  check('stopped turn lag stays small', maxLag <= 5);
}

// ---- one bad spike cannot whip the truck around ----
{
  const shown = smoothHeadingDeg(100, 280, Math.min(45, 120 * 0.5));
  check('spike moves at most the cap', headingDeltaDeg(100, shown) <= 45);
}

// ---- SOFTEN STEP (Dec 25, 2026): deadband + slowed ease ----
// Austin's field note on the facing fix (5:01 PM CT): the
// direction is right but the truck SHAKES — "Soften it up
// so it dont shake." The picker above is untouched; these
// checks prove the chase: small wiggles move NOTHING, real
// turns still land (within the deadband), and nothing ever
// jumps or creeps.

// deadbandTargetDeg: inside the band, no pull at all
check('deadband inside +2 holds', deadbandTargetDeg(90, 92, 3) === 90);
check('deadband inside -2 holds', deadbandTargetDeg(90, 88, 3) === 90);
check('deadband at the edge holds', deadbandTargetDeg(90, 93, 3) === 90);
check('deadband inside across 0 holds', deadbandTargetDeg(359, 1, 3) === 359);
check('deadband inside across 0 ccw holds', deadbandTargetDeg(1, 359, 3) === 1);
// outside the band, the target is pulled back by the band
check('deadband outside +90 pulls to +87', deadbandTargetDeg(0, 90, 3) === 87);
check('deadband outside -90 pulls to -87', deadbandTargetDeg(0, 270, 3) === 273);
check('deadband outside across 0', deadbandTargetDeg(350, 30, 3) === 27);
check('deadband zero band is the target', deadbandTargetDeg(10, 200, 0) === 200);

// parked, compass jitter: the truck must not move AT ALL
{
  let shown = 90;
  for (let i = 0; i < 200; i++) {
    const noise = ((i * 53) % 57) / 10 - 2.8; // deterministic -2.8..+2.8
    shown = softenFacingDeg(shown, wrapDeg(90 + noise), 0.1);
  }
  check('parked compass jitter never moves the truck', shown === 90);
}
// parked across north, same story
{
  let shown = 359;
  for (let i = 0; i < 200; i++) {
    const noise = ((i * 29) % 49) / 10 - 2.4; // -2.4..+2.4 around 359/1
    shown = softenFacingDeg(shown, wrapDeg(359 + noise), 0.1);
  }
  check('parked jitter across 0 never moves the truck', shown === 359);
}
// a slow drift that stays inside the band also moves nothing
{
  let shown = 180;
  for (let i = 0; i < 60; i++) {
    shown = softenFacingDeg(shown, 180 + Math.sin(i / 9) * 2.5, 0.25);
  }
  check('slow in-band sway never moves the truck', shown === 180);
}

// stopped turn-in-place, softened: lands within the band
// of 90 and then sits perfectly still (no creep, no buzz)
{
  let shown = 0;
  let maxLag = 0;
  for (let i = 1; i <= 20; i++) {
    const compass = i * 4.5;
    const target = pickFacingDeg({ speedMph: 0, routeBearingDeg: null, gpsCourseDeg: null, compassDeg: compass, heldDeg: shown });
    shown = softenFacingDeg(shown, target, 0.25);
    maxLag = Math.max(maxLag, headingDeltaDeg(shown, compass));
  }
  for (let i = 0; i < 40; i++) shown = softenFacingDeg(shown, 90, 0.25);
  check('softened stopped turn lands within the band', headingDeltaDeg(shown, 90) <= FACING_DEADBAND_DEG);
  check('softened stopped turn lag stays small', maxLag <= 9);
  const settled = shown;
  for (let i = 0; i < 50; i++) shown = softenFacingDeg(shown, 90, 0.25);
  check('settled facing never creeps', shown === settled);
}

// rolling curve with noise, softened: tracks, never jumps
{
  let shown = 0;
  let maxLag = 0;
  let maxJump = 0;
  for (let i = 1; i <= 120; i++) {
    const truth = (i * 3) % 360;
    const noise = ((i * 37) % 5) - 2;
    const next = softenFacingDeg(shown, wrapDeg(truth + noise), 0.5);
    maxJump = Math.max(maxJump, headingDeltaDeg(shown, next));
    shown = next;
    maxLag = Math.max(maxLag, headingDeltaDeg(shown, truth));
  }
  check('softened drive sim tracks within 10 deg', maxLag <= 10);
  check('softened drive sim never jumps past the cap', maxJump <= FACING_EASE_MAX_STEP_DEG);
  check('softened drive sim completes the circle', headingDeltaDeg(shown, 0) <= FACING_DEADBAND_DEG + 3);
}

// the softened ease is genuinely slower than the shipped one
{
  const softened = softenFacingDeg(0, 90, 0.5);
  const shipped = smoothHeadingDeg(0, 90, Math.min(45, 120 * 0.5));
  check('softened step is smaller than the shipped step', headingDeltaDeg(0, softened) < headingDeltaDeg(0, shipped));
  check('softened 180 spike capped', headingDeltaDeg(100, softenFacingDeg(100, 280, 0.5)) <= 27.5 + 1e-9);
}

console.log(`facing.test: ${passed} checks passed`);
