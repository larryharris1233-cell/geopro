// Checks for the PARKED HEADING HOLD (constants/geo.ts
// stepParkedHeading) and its FIX-step rewrite.
//
// Dec 27, 2026 origin (Austin's 9:54 PM CT field catch):
// parked at home, the compass heading swung S -> NE -> N
// inside a minute and the CAB swung with it while the
// trailer stayed put, twisting the rig apart to ~90°.
// "Can we keep truck and trailer together and not turn
// like in the pictures." The first hold (ParkedCompass
// build) anchored the settled heading until the position
// traveled 0.5 m past the anchor.
//
// FIX step (Dec 28, 2026) — the parked hold did NOT hold
// across an app reopen: a REPEAT FAILURE. Austin closed
// and reopened the app at 2:24 PM CT and the rig came up
// twisted (letter E, cab ~90° off the trailer); at
// 3:13 PM on the Voice build the white car hauler sat
// with its cab swung 30-45° off the trailer, compass
// wandering at a standstill; 5:06 PM again sideways.
// Cause, read in the code: the release was 0.5 m of
// travel — INSIDE parked GPS jitter, whose fixes wander
// meters — so jitter kept "traveling past the anchor"
// and re-seating the settled heading off the wandering
// compass, fix by fix; and the trailer path stepped on
// the same jitter, the kingpin orbiting the anchor as
// the bearing swung. The rewrite is SPEED-GATED:
// stopped (< 2 mph, the picker's own threshold) the
// settled heading stands UNCONDITIONALLY and the anchor
// follows the rig; rolling, a release takes TWO
// consecutive fixes past the anchor, so one GPS speed
// spike can never re-seat it. The trailer side of the
// same fix (settle-to-straight + no path steps while
// stopped) is covered in tests/trailer.test.ts and in
// the chain replays below.
//
// Run with:
//   npx tsc --ignoreConfig constants/geo.ts tests/parked.test.ts --outDir /tmp/fresh-parked-test \
//     --module commonjs --target es2022 --skipLibCheck
//   node /tmp/fresh-parked-test/tests/parked.test.js
// Exits non-zero on the first failed check. These prove
// the MATH of the chain map.tsx runs (picker -> hold ->
// soften -> trailer settle/path -> clamp); the phone
// test is still the judge.

import {
  PARKED_HEADING_ANCHOR_M,
  PARKED_HOLD_RELEASE_FIXES,
  PARKED_HOLD_STOPPED_MPH,
  clampTrailerArticulation,
  initParkedHeading,
  initTrailerPathState,
  offsetCoord,
  pickFacingDeg,
  settleTrailerArticulation,
  signedDeltaDeg,
  softenFacingDeg,
  stepParkedHeading,
  stepTrailerPath,
  TRAILER_SETTLE_DEG_PER_SEC,
  type Coord,
  type ParkedHeadingState,
  type TrailerPathState,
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

// Hughesville, MO — Austin's yard, where the catches happened.
const HOME: Coord = { latitude: 39.2275, longitude: -93.1215 };
const TRAILER_LEN_M = 12.8;

// ---- the hold unit: constants, stopped gate, release streak ----
check('anchor distance is the trailer stillness (0.5 m)', PARKED_HEADING_ANCHOR_M === 0.5);
check('stopped gate is the picker threshold (2 mph)', PARKED_HOLD_STOPPED_MPH === 2);
check('a release takes two rolling fixes', PARKED_HOLD_RELEASE_FIXES === 2);
{
  const s0 = initParkedHeading(HOME, 370);
  check('init wraps the settled heading', s0.headingDeg === 10);
  check('init anchors at the settle position', s0.anchor === HOME);
  check('init starts with no release streak', s0.releaseStreak === 0);

  // STOPPED, fixed position: any target is ignored and
  // the state comes back untouched (same object).
  for (const t of [0, 45, 90, 180, 270, 359]) {
    const r = stepParkedHeading(s0, HOME, t, 0);
    check(`stopped, fixed position holds against target ${t}`, r.held && r.headingDeg === 10 && r.state === s0);
  }
  // STOPPED with the position JITTERED — clear past the
  // old 0.5 m release line, meters away: still held, the
  // settled heading stands, and the anchor FOLLOWS the
  // rig so drift can never accumulate toward a release.
  // (This is the exact step that failed in the field:
  // the shipped hold released here and re-seated off
  // the wandering compass.)
  for (const d of [0.4, 2, 6, 12]) {
    const jitter = offsetCoord(HOME, 90, d);
    const r = stepParkedHeading(s0, jitter, 200, 0);
    check(`stopped, ${d} m of jitter still holds`, r.held && r.headingDeg === 10);
    check(`stopped, ${d} m of jitter: anchor follows the rig`, r.state.anchor === jitter && r.state.headingDeg === 10);
  }
  // A single rolling fix past the anchor — one GPS
  // speed spike in a parking spot — never releases.
  const far = offsetCoord(HOME, 90, 5);
  const spike = stepParkedHeading(s0, far, 200, 9);
  check('one rolling spike past the anchor still holds', spike.held && spike.headingDeg === 10 && spike.state.releaseStreak === 1);
  // Stopped again after the spike: the streak is gone,
  // the settled heading never moved.
  const calm = stepParkedHeading(spike.state, far, 300, 0);
  check('stopped after the spike: streak cleared, heading unmoved',
    calm.held && calm.headingDeg === 10 && calm.state.releaseStreak === 0);
  // ROLLING in earnest: two consecutive fixes past the
  // anchor — the second accepts the target and
  // re-anchors at the new position.
  const roll1 = stepParkedHeading(s0, offsetCoord(HOME, 90, 2), 200, 9);
  check('rolling fix 1 past the anchor: held (streak builds)', roll1.held && roll1.headingDeg === 10);
  const roll2 = stepParkedHeading(roll1.state, offsetCoord(HOME, 90, 4), 200, 9);
  check('rolling fix 2 past the anchor: target accepted', !roll2.held && roll2.headingDeg === 200);
  check('acceptance re-anchors, streak reset',
    roll2.state.anchor.latitude === offsetCoord(HOME, 90, 4).latitude && roll2.state.releaseStreak === 0);
  // Rolling but still within the anchor of the settle
  // point: holds, and any streak clears.
  const s1 = initParkedHeading(HOME, 350);
  const within = stepParkedHeading(s1, offsetCoord(HOME, 90, 0.4), 10, 9);
  check('rolling within the anchor still holds', within.held && within.headingDeg === 350);
  // Acceptance across the wrap: settled 350, target 10.
  const a1 = stepParkedHeading(s1, offsetCoord(HOME, 0, 2), 10, 9);
  const a2 = stepParkedHeading(a1.state, offsetCoord(HOME, 0, 4), 10, 9);
  check('acceptance wraps the new heading', !a2.held && a2.headingDeg === 10);
}

// ---- SlimBarZoomLand (Jan 1, 2027): the streak must
// agree with itself ----
// The Dec 31, 2026 field catch (blue doubles at home,
// VoiceWeighSmoke): parked, the rig sat twisted ~90° at
// the hitch while a rolling shot minutes later was
// perfectly straight. The speed gate above was already
// shipped for that shot — what it could not stop: GPS
// jitter at a standstill can REPORT rolling speed, and
// two consecutive jitter fixes that both land past the
// anchor completed the bare two-fix streak and re-seated
// the settled heading onto a wandering fix. The streak
// now also has to keep moving the SAME WAY (within 60°)
// and FARTHER OUT — a real pull-away does both by
// construction; jitter hopping around the anchor in
// changing directions at changing radii restarts it.
{
  const s0 = initParkedHeading(HOME, 10);
  // Rolling-speed fixes hopping around the anchor in
  // changing directions: the hold NEVER releases.
  let st = s0;
  const hops: Array<[number, number]> = [
    [90, 3], [0, 3], [270, 2.5], [180, 3.5],
    [45, 2], [225, 3], [135, 2.5], [315, 3],
    [90, 2], [180, 2.5], [0, 3], [270, 2],
  ];
  let allHeld = true;
  for (const [brg, d] of hops) {
    const r = stepParkedHeading(st, offsetCoord(HOME, brg, d), 200, 9);
    if (!r.held || r.headingDeg !== 10) allHeld = false;
    st = r.state;
  }
  check('jitter at rolling speed, changing directions: hold never releases', allHeld);
  check('jitter burst leaves the settled heading untouched', st.headingDeg === 10);

  // Out-and-back: a fix FARTHER out builds the streak;
  // the next fix CLOSER in (past the slack) restarts it
  // instead of completing it.
  const out1 = stepParkedHeading(s0, offsetCoord(HOME, 90, 4), 200, 9);
  check('pull-away fix 1 (4 m east): held, streak builds', out1.held && out1.state.releaseStreak === 1);
  const back = stepParkedHeading(out1.state, offsetCoord(HOME, 90, 2), 200, 9);
  check('next fix closer in (2 m): streak restarts, still held',
    back.held && back.headingDeg === 10 && back.state.releaseStreak === 1);
  const out2 = stepParkedHeading(back.state, offsetCoord(HOME, 90, 5), 200, 9);
  check('farther out again on the restarted streak: target accepted',
    !out2.held && out2.headingDeg === 200);

  // A genuine pull-away bends gently: direction changes
  // inside the 60° agreement still complete the streak.
  const g1 = stepParkedHeading(s0, offsetCoord(HOME, 90, 2), 200, 9);
  const g2 = stepParkedHeading(g1.state, offsetCoord(HOME, 130, 4), 200, 9);
  check('gentle bend (40° change) still releases on the second fix',
    !g2.held && g2.headingDeg === 200);
}

// ---- the chain map.tsx runs, mirrored ----
// Per fix: target = pickFacingDeg -> parked hold (the
// FIX step's speed-gated step; useHold=false replays the
// LEGACY pre-hold chain as the control) -> soften ->
// kingpin at the shown bearing -> trailer: rolling, the
// recorded path steps; stopped, the path NEVER steps —
// the articulation settles toward the shown bearing and
// the path re-seeds from the settled pose -> clamp.
interface Fix {
  pos: Coord;
  compassDeg: number;
  gpsCourseDeg: number | null;
  speedMph: number;
  dtSec: number;
}
function runChain(useHold: boolean, fixes: Fix[]) {
  let shown: number | null = null;
  let heldDeg = 0;
  let hold: ParkedHeadingState | null = null;
  let path: TrailerPathState | null = null;
  const out: { shown: number; articulation: number }[] = [];
  for (const fix of fixes) {
    const picked = pickFacingDeg({
      speedMph: fix.speedMph,
      routeBearingDeg: null,
      gpsCourseDeg: fix.gpsCourseDeg,
      compassDeg: fix.compassDeg,
      heldDeg,
    });
    let target = picked;
    if (useHold) {
      if (hold == null) {
        hold = initParkedHeading(fix.pos, picked);
      } else {
        const ph = stepParkedHeading(hold, fix.pos, picked, fix.speedMph);
        hold = ph.state;
        target = ph.headingDeg;
      }
    }
    heldDeg = target;
    shown = shown == null ? target : softenFacingDeg(shown, target, fix.dtSec);
    const kingpin = offsetCoord(fix.pos, shown, 3.0);
    if (path == null) {
      path = initTrailerPathState(kingpin, shown, TRAILER_LEN_M);
    } else if (fix.speedMph < PARKED_HOLD_STOPPED_MPH) {
      // The settle is part of the NEW chain only: the
      // legacy control below keeps the trailer where it
      // was seeded, which is what tore the rig open in
      // the Dec 27 photographs.
      if (useHold) {
        const eased = settleTrailerArticulation(
          path.trailer,
          shown,
          TRAILER_LEN_M,
          TRAILER_SETTLE_DEG_PER_SEC * fix.dtSec,
        );
        path = initTrailerPathState(kingpin, eased.headingDeg, TRAILER_LEN_M);
      }
    } else {
      path = stepTrailerPath(path, kingpin, TRAILER_LEN_M);
    }
    const t = clampTrailerArticulation(path.trailer, shown, TRAILER_LEN_M);
    out.push({ shown, articulation: Math.abs(signedDeltaDeg(shown, t.headingDeg)) });
  }
  return out;
}

// His Dec 27 screenshots: settled facing SOUTH (180),
// then the compass wandered NE (45) -> N (0) -> W (270)
// -> S (180) inside a minute, position never moving.
const swings = [180, 45, 0, 270, 180, 90, 315, 180];
const parkedFixes: Fix[] = swings.map((compassDeg) => ({
  pos: HOME, compassDeg, gpsCourseDeg: null, speedMph: 0, dtSec: 1,
}));
const heldRun = runChain(true, parkedFixes);
check('held: rig heading never leaves the settled south', heldRun.every((r) => near(r.shown, 180)));
check('held: cab-vs-trailer angle stays 0 through the whole swing', heldRun.every((r) => near(r.articulation, 0)));

// The control — the SAME chain without the hold (the
// pre-hold behavior): the cab chases the compass and the
// angle against the parked trailer tears open. If this
// control ever stops tearing, the test above proves
// nothing.
const freeRun = runChain(false, parkedFixes);
check(
  'control: without the hold the same swing tears the rig open (>45 deg)',
  freeRun.some((r) => r.articulation > 45),
);

// The FIX replay — the Dec 28 field failure itself:
// parked GPS positions random-walk METERS around home
// (deterministic offsets, up to ~8 m out) while the
// compass swings wildly and the speed reads 0. The
// shipped ParkedCompass hold released on this jitter
// and re-seated off the compass; the rewritten hold
// must keep the rig at the settled heading, one piece.
{
  const offsets: [number, number][] = [
    [0, 0], [3, 2], [-4, 5], [6, -3], [-7, -4], [2, 7], [-5, 1], [8, 4], [-2, -6], [4, -5],
  ];
  const compass = [180, 40, 320, 90, 200, 10, 270, 150, 60, 180];
  const fixes: Fix[] = offsets.map(([x, y], i) => ({
    pos: offsetCoord(offsetCoord(HOME, 90, x), 0, y),
    compassDeg: compass[i],
    gpsCourseDeg: null,
    speedMph: 0,
    dtSec: 1,
  }));
  const run = runChain(true, fixes);
  check('jitter replay: shown heading never leaves the settled south',
    run.every((r) => near(r.shown, 180)));
  check('jitter replay: articulation stays exactly 0 — the rig never splits',
    run.every((r) => near(r.articulation, 0)));
}

// COLD START — the reopen failure: the app's first fix
// reads compass E (90) and seeds cab, hold, and trailer
// from that one bearing; then the compass wanders wild
// and the position jitters, all at speed 0. The rig
// must stay ONE straight piece at the seeded heading —
// the cab never swings away from the trailer's line,
// including before anything has "settled."
{
  const fixes: Fix[] = [
    { pos: HOME, compassDeg: 90, gpsCourseDeg: null, speedMph: 0, dtSec: 1 },
    { pos: offsetCoord(HOME, 45, 3), compassDeg: 200, gpsCourseDeg: null, speedMph: 0, dtSec: 1 },
    { pos: offsetCoord(HOME, 200, 5), compassDeg: 0, gpsCourseDeg: null, speedMph: 0, dtSec: 1 },
    { pos: offsetCoord(HOME, 90, 2), compassDeg: 315, gpsCourseDeg: null, speedMph: 0, dtSec: 1 },
    { pos: HOME, compassDeg: 140, gpsCourseDeg: null, speedMph: 0, dtSec: 1 },
  ];
  const run = runChain(true, fixes);
  check('cold start: rig holds the seeded heading through the wander',
    run.every((r) => near(r.shown, 90)));
  check('cold start: articulation 0 from the very first fix',
    run.every((r) => near(r.articulation, 0)));
}

// STOP MID-BEND — Austin's 2:22 PM ruling: rolling
// through a bend (articulation built up), then stopping:
// the articulation settles to EXACTLY zero while stopped
// and stays there, and rolling out again starts from
// straight — no snap back to the bend the path
// remembered. (The step-by-step easing itself — a 40°
// bend walking 25° at a time onto exactly zero — is
// proven at the unit level in tests/trailer.test.ts; at
// the shipped 100°/s the chain-level settle lands fast,
// so here the assertions are: never grows while stopped,
// reaches zero, holds zero.)
{
  const fixes: Fix[] = [];
  let pos = HOME;
  const courses = [180, 180, 170, 160, 150, 140, 130, 120, 110, 100, 90];
  for (const course of courses) {
    pos = offsetCoord(pos, course, 1);
    fixes.push({ pos, compassDeg: course, gpsCourseDeg: course, speedMph: 10, dtSec: 1 });
  }
  const bendEnd = pos;
  const jit: [number, number][] = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [0, 0], [0, 0]];
  const wild = [0, 200, 45, 315, 90, 180, 260, 130];
  jit.forEach(([x, y], i) => {
    fixes.push({
      pos: offsetCoord(offsetCoord(bendEnd, 90, x), 0, y),
      compassDeg: wild[i],
      gpsCourseDeg: null,
      speedMph: 0,
      dtSec: 0.25,
    });
  });
  let rollPos = bendEnd;
  for (let i = 0; i < 6; i++) {
    rollPos = offsetCoord(rollPos, 90, 2);
    fixes.push({ pos: rollPos, compassDeg: 90, gpsCourseDeg: 90, speedMph: 10, dtSec: 1 });
  }
  const run = runChain(true, fixes);
  const drive = run.slice(0, courses.length);
  const stopped = run.slice(courses.length, courses.length + jit.length);
  const rollOut = run.slice(courses.length + jit.length);
  check('mid-bend: the drive really built articulation (>15 deg)',
    drive[drive.length - 1].articulation > 15);
  let neverGrows = true;
  for (let i = 1; i < stopped.length; i++) {
    if (stopped[i].articulation > stopped[i - 1].articulation + 1e-9) neverGrows = false;
  }
  check('stopped: articulation never grows while parked', neverGrows);
  check('stopped: articulation lands on EXACTLY zero and holds it',
    stopped.slice(1).every((r) => near(r.articulation, 0, 1e-6)));
  check('roll-out: starts from straight, no snap back (<3 deg)',
    rollOut.every((r) => r.articulation < 3));
}

// ---- the release: rolling again, headings flow ----
// Parked facing south, then the rig rolls and turns
// east: 2 m fixes, course swinging 180 -> 90. Under the
// two-fix release the targets land every other fix; the
// settled heading must still end on the new course, and
// parking again holds THERE.
{
  let hold: ParkedHeadingState = initParkedHeading(HOME, 180);
  let pos = HOME;
  let shown = 180;
  const courses = [180, 170, 150, 120, 100, 90, 90, 90];
  const heldFlags: boolean[] = [];
  for (const course of courses) {
    pos = offsetCoord(pos, course, 2);
    const r = stepParkedHeading(hold, pos, course, 10);
    heldFlags.push(r.held);
    hold = r.state;
    shown = softenFacingDeg(shown, r.headingDeg, 1);
  }
  check('rolling: the first fix past the anchor is held (streak), the second accepted',
    heldFlags[0] === true && heldFlags[1] === false);
  check('rolling: shown heading ends on the new course', Math.abs(signedDeltaDeg(shown, 90)) <= 3 + 30);
  check('rolling: settled heading is the new course', hold.headingDeg === 90);
  const again = stepParkedHeading(hold, pos, 200, 0);
  check('parked again: holds at the new settled heading', again.held && again.headingDeg === 90);
}

console.log(`parked.test: ${passed} checks passed`);
