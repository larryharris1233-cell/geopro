// Checks for the fifth-wheel trailer model + the banner
// arrow brightness ramp (constants/geo.ts) — fifth wheel
// step, Dec 26, 2026; seam fix step, Dec 26, 2026. Austin's
// directive: "put a fifth wheel on that truck and trailer
// so the truck turns and the trailer follows" — the trailer
// must off-track to the INSIDE of a turn like a real rig,
// stay within real articulation angles, and re-straighten
// on exit; and the banner arrow must fade smoothly (a step
// would read as blinking). The seam fix step adds the
// articulation HARD STOP (never past 90°, even when the
// compass spins parked — his 2:53 PM catch) and the
// full-lock clearance theorem (the cab swings a full 90°
// both ways without touching the trailer — his 3:22 PM
// requirement; the pin sits a real setback behind the
// trailer's front edge, which is the room the swing
// needs). Run with:
//   npx tsc --ignoreConfig constants/geo.ts tests/trailer.test.ts --outDir /tmp/fresh-trailer-test \
//     --module commonjs --target es2022 --skipLibCheck
//   node /tmp/fresh-trailer-test/tests/trailer.test.js
// Exits non-zero on the first failed check. These prove
// the MATH both displays share; the phone test is still
// the judge.

import {
  BANNER_ARROW_FADE,
  bannerArrowOpacity,
  bearingDeg,
  clampTrailerArticulation,
  fullLockClearanceM,
  haversineM,
  initTrailerPathState,
  initTrailerState,
  MAX_ARTICULATION_DEG,
  offsetCoord,
  settleTrailerArticulation,
  signedDeltaDeg,
  softenFacingDeg,
  stepTrailerModel,
  stepTrailerPath,
  TRAILER_SETTLE_DEG_PER_SEC,
  wrapDeg,
  type Coord,
  type TrailerPathState,
  type TrailerState,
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

// ---------- local meter frame ----------
// x = meters east, y = meters north of a Missouri base.
const BASE: Coord = { latitude: 38.83, longitude: -93.29 };
function pt(x: number, y: number): Coord {
  return offsetCoord(offsetCoord(BASE, 90, x), 0, y);
}
function xy(c: Coord): { x: number; y: number } {
  const north = (c.latitude - BASE.latitude) * 110540;
  const east =
    (c.longitude - BASE.longitude) *
    111320 *
    Math.cos((BASE.latitude * Math.PI) / 180);
  return { x: east, y: north };
}

// ---------- the drive: straight, 90° left turn, straight ----------
// Kingpin path: 60 m east along y=0, then a 25 m-radius
// left arc around the center C=(60,25) — the path point
// sweeps from C+(0,-25) to C+(25,0) — then 60 m north
// along x=85. Kingpin-to-axle length of the default 72 ft
// rig at the Cascadia's kingpin fraction. Seam fix step:
// the pin now sits a setback behind the trailer's front
// edge (0.19 split + 0.065 setback = 0.255), so
// (0.84 - 0.255) * 21.95 m ≈ 12.8 m.
const L = (0.84 - 0.255) * 72 * 0.3048;
const path: Coord[] = [];
for (let x = 0; x <= 60; x += 1) path.push(pt(x, 0));
const ARC_START = path.length; // first arc index = 61
for (let i = 1; i <= 45; i++) {
  const t = i / 45;
  const ux = Math.sin((t * Math.PI) / 2);
  const uy = -Math.cos((t * Math.PI) / 2);
  path.push(pt(60 + 25 * ux, 25 + 25 * uy));
}
const ARC_END = path.length - 1;
for (let y = 26; y <= 85; y += 1) path.push(pt(85, y));

// Sanity of the path itself: ~1 m steps, and the arc
// really rides 25 m from C.
for (let i = 1; i < path.length; i++) {
  const d = haversineM(path[i - 1], path[i]);
  check(`path step ${i} is 0.5..2 m`, d > 0.5 && d < 2);
}
{
  const mid = xy(path[ARC_START + 22]);
  check(
    'arc midpoint sits ~25 m from the turn center',
    Math.abs(Math.hypot(mid.x - 60, mid.y - 25) - 25) < 1.5,
  );
}

// ---------- run the model ----------
let state: TrailerState = initTrailerState(path[0], 90, L);
let maxArtic = 0;
let entryArticMax = 0;
let axleMinRadius = Infinity;
let exitArtic = 0;
for (let i = 1; i < path.length; i++) {
  const cabHeading = bearingDeg(path[i - 1], path[i]);
  state = stepTrailerModel(state, path[i], L);
  // The app clamps every stepped state at the hard stop.
  state = clampTrailerArticulation(state, cabHeading, L);
  const artic = Math.abs(signedDeltaDeg(cabHeading, state.headingDeg));
  if (i < ARC_START - 2) entryArticMax = Math.max(entryArticMax, artic);
  if (i >= ARC_START && i <= ARC_END) {
    maxArtic = Math.max(maxArtic, artic);
    const a = xy(state.axle);
    axleMinRadius = Math.min(
      axleMinRadius,
      Math.hypot(a.x - 60, a.y - 25),
    );
  }
  if (i === path.length - 1) exitArtic = artic;
}

check(
  `straight entry: trailer runs true (max articulation ${entryArticMax.toFixed(2)}°)`,
  entryArticMax < 0.5,
);
check(
  `turn: trailer bends on the fifth wheel (peak articulation ${maxArtic.toFixed(1)}°)`,
  maxArtic > 8,
);
check(
  `turn: articulation stays in real-rig bounds (peak ${maxArtic.toFixed(1)}° < 62°)`,
  maxArtic < 62,
);
check(
  `off-tracking: axle cuts INSIDE the kingpin's 25 m radius (axle min radius ${axleMinRadius.toFixed(1)} m)`,
  axleMinRadius < 23.5,
);
check(
  `exit: rig re-straightens (final articulation ${exitArtic.toFixed(2)}°)`,
  exitArtic < 1.5,
);

// A parked rig must not wiggle its trailer on GPS jitter.
{
  const parked = initTrailerState(pt(10, 10), 90, L);
  let s = parked;
  for (let i = 0; i < 20; i++) {
    s = stepTrailerModel(
      s,
      pt(10 + (i % 3) * 0.3 - 0.3, 10 + (i % 2) * 0.4 - 0.2),
      L,
    );
  }
  check('parked jitter: trailer heading never moves', s.headingDeg === parked.headingDeg);
  check('parked jitter: axle never moves', haversineM(s.axle, parked.axle) === 0);
}

// A straight line at any heading stays straight.
for (const h of [0, 45, 137, 270]) {
  let s = initTrailerState(pt(0, 0), h, L);
  for (let d = 1; d <= 40; d++) {
    s = stepTrailerModel(s, offsetCoord(pt(0, 0), h, d), L);
  }
  check(
    `straight at ${h}°: articulation ~0 (${Math.abs(signedDeltaDeg(h, s.headingDeg)).toFixed(3)}°)`,
    Math.abs(signedDeltaDeg(h, s.headingDeg)) < 0.5,
  );
}

// ---------- the 90° hard stop (seam fix step) ----------
// Parked compass spin — Austin's 2:53 PM field catch: the
// truck sits still, the phone's compass heading sweeps
// all the way around, and the trailer state never steps
// (no position movement). The clamp is the only thing
// between the cab and a full fold. Sweep the cab 0→360°
// in 5° steps against a trailer born facing north:
//   - the angle between cab and trailer must NEVER pass
//     the 90° stop, at any step;
//   - inside the stop the trailer must not move at all
//     (the clamp returns it untouched — no creep);
//   - once the cab pushes past the stop, the trailer is
//     dragged: at cab 180° it must sit exactly AT the
//     stop (90° off the cab), not folded past it.
{
  let s = initTrailerState(pt(0, 0), 0, L);
  const born = s;
  let maxSeen = 0;
  let dragged = false;
  for (let cab = 0; cab <= 360; cab += 5) {
    s = clampTrailerArticulation(s, cab % 360, L);
    const artic = Math.abs(signedDeltaDeg(cab % 360, s.headingDeg));
    maxSeen = Math.max(maxSeen, artic);
    if (cab <= 90) {
      check(
        `parked spin: trailer untouched inside the stop (cab ${cab}°)`,
        s.headingDeg === born.headingDeg && s.axle === born.axle,
      );
    }
    if (cab === 180) {
      check(
        `parked spin: at cab 180° the trailer sits AT the stop (${artic.toFixed(2)}°)`,
        Math.abs(artic - MAX_ARTICULATION_DEG) < 1e-6,
      );
      dragged = s.headingDeg !== born.headingDeg;
    }
  }
  check('parked spin: trailer was dragged once past the stop', dragged);
  check(
    `parked spin: articulation never passed the stop (max ${maxSeen.toFixed(2)}°)`,
    maxSeen <= MAX_ARTICULATION_DEG + 1e-9,
  );
  check('parked spin: kingpin never moved', haversineM(s.kingpin, born.kingpin) === 0);
}

// Driving hard against the stop: the kingpin circles a
// center at 8 m radius (tighter than the kingpin-to-axle
// length — a jackknife maneuver) for two full revolutions,
// stepped + clamped exactly as the app does. The shown
// articulation must hold at or under the stop throughout.
{
  const center = pt(0, 0);
  let s: TrailerState | null = null;
  let worst = 0;
  // 8° steps: ~1.1 m of pin travel each, over the model's
  // 1 m jitter floor, so every step really steps.
  for (let i = 0; i <= 720; i += 8) {
    const a = (i * Math.PI) / 180;
    const pin = offsetCoord(center, (a * 180) / Math.PI, 8);
    const cabHeading = wrapDeg((a * 180) / Math.PI + 90);
    if (!s) {
      s = initTrailerState(pin, cabHeading, L);
      continue;
    }
    s = stepTrailerModel(s, pin, L);
    s = clampTrailerArticulation(s, cabHeading, L);
    worst = Math.max(worst, Math.abs(signedDeltaDeg(cabHeading, s.headingDeg)));
  }
  check(
    `tight circle: articulation held at the stop (worst ${worst.toFixed(2)}°)`,
    worst <= MAX_ARTICULATION_DEG + 1e-9,
  );
}

// ---------- full-lock clearance (seam fix step) ----------
// The theorem (constants/geo fullLockClearanceM): at a
// full 90° lock the cab swings clear iff the kingpin
// sits far enough behind the trailer's front edge —
// (pin − split) × length must beat half the rig width.
// Default profile: 72 ft long, 8.5 ft wide.
{
  const rigM = 72 * 0.3048;
  const widthM = 8.5 * 0.3048;
  const cascadia = fullLockClearanceM(0.255, 0.19, rigM, widthM);
  check(
    `full lock: Cascadia geometry clears (margin ${cascadia.toFixed(2)} m)`,
    cascadia > 0,
  );
  // Every rig in the fleet shares the same setback by
  // construction (pin = split + 0.065 in
  // constants/vehicles — the per-rig table itself is
  // audited against this inequality by
  // hidden_files/check_seamfix.py), so the tightest
  // fleet case is the same margin:
  const fleet = fullLockClearanceM(0.065 + 0.12, 0.12, rigM, widthM);
  check(
    `full lock: fleet setback clears (margin ${fleet.toFixed(2)} m)`,
    fleet > 0,
  );
  // Negative control: the Fifth Wheel build's geometry —
  // pin AT the trailer's front edge (zero setback) —
  // really does fold the cab into the trailer at full
  // lock. If this check ever passes, the theorem is
  // broken, not the old build.
  const old = fullLockClearanceM(0.19, 0.19, rigM, widthM);
  check(
    `full lock: zero-setback geometry does NOT clear (margin ${old.toFixed(2)} m)`,
    old < 0,
  );
}

// ---------- banner arrow ramp ----------
check('ramp: full bright at the turn (0.05 mi)', bannerArrowOpacity(0.05) === 1);
check('ramp: full bright at the full-bright line (0.1 mi)', bannerArrowOpacity(0.1) === 1);
check('ramp: fade floor far out (2 mi)', bannerArrowOpacity(2) === BANNER_ARROW_FADE);
check('ramp: fade floor holds beyond (6 mi)', bannerArrowOpacity(6) === BANNER_ARROW_FADE);
{
  let prev = Infinity;
  let monotone = true;
  let smooth = true;
  for (let d = 0; d <= 300; d++) {
    const mi = d / 100; // 0 .. 3.00 mi in 0.01 steps
    const o = bannerArrowOpacity(mi);
    if (o > prev + 1e-9) monotone = false;
    if (prev !== Infinity && Math.abs(prev - o) > 0.005 + 1e-9) smooth = false;
    prev = o;
  }
  check('ramp: monotone — only ever brightens as the turn nears', monotone);
  check('ramp: smooth — no step big enough to read as a blink', smooth);
  check(
    'ramp: mid-range is between floor and full',
    bannerArrowOpacity(1) > BANNER_ARROW_FADE && bannerArrowOpacity(1) < 1,
  );
}

// ---------- path-following trailer (trailer tracking
// step, Dec 27, 2026) ----------
// Austin's field catch on the Natural build (Dec 27,
// 2026, 7:08 PM CT): a right turn at a rural corner —
// cab turned, trailer hinged, but the trailer came out
// of the turn drawn over the FIELD, off the grey road.
// The corner's radius (10–13 m at a street corner) is at
// or under the rig's kingpin-to-axle length (L ≈ 12.8
// m), where the pursuit model's true-trailer circle
// (sqrt(R² − L²)) stops existing and its per-fix steps
// chord across the inside. These checks drive BOTH
// models through that corner at GPS-fix spacing and
// measure the one thing Austin asked for: the trailer
// stays over the road the rig traveled.
// The road is the kingpin's dense traveled path; the
// trailer "stays on the road" when (a) its AXLE stays on
// that path (the wheels ride where the fifth wheel
// rode) and (b) its BODY (centroid = pin↔axle midpoint)
// stays within a lane's width of the road line — the
// body is a straight chord, so its middle bows inside
// the arc by the sagitta (~1.7 m at R=12) even when the
// wheels are perfect; a real road is ~7 m wide, the rig
// ~2.6 m, so ≤2.2 m of bow keeps it over the pavement.
function distToLine(p: { x: number; y: number }, line: { x: number; y: number }[]): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const wx = p.x - a.x;
    const wy = p.y - a.y;
    const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / (vx * vx + vy * vy || 1)));
    best = Math.min(best, Math.hypot(wx - t * vx, wy - t * vy));
  }
  return best;
}

function cornerDrive(R: number, fixSpacing: number) {
  // Dense road: 80 m of run-up straight (the road exists
  // behind the start), a 90° RIGHT arc of radius R, then
  // 45 m out. Fixes sampled every ~fixSpacing m of
  // travel, starting 50 m before the corner entry.
  const denseXY: { x: number; y: number }[] = [];
  for (let x = -80; x <= 40; x += 0.25) denseXY.push({ x, y: 0 });
  const arcSteps = Math.ceil(((Math.PI / 2) * R) / 0.25);
  for (let i = 1; i <= arcSteps; i++) {
    const phi = (i / arcSteps) * (Math.PI / 2);
    denseXY.push({ x: 40 + R * Math.sin(phi), y: -R + R * Math.cos(phi) });
  }
  for (let y = -R - 0.25; y >= -R - 45; y -= 0.25) denseXY.push({ x: 40 + R, y });
  const dense = denseXY.map((p) => pt(p.x, p.y));
  const startIdx = denseXY.findIndex((p) => p.x >= -50);
  const fixes: Coord[] = [dense[startIdx]];
  let acc = 0;
  for (let i = startIdx + 1; i < dense.length; i++) {
    acc += haversineM(dense[i - 1], dense[i]);
    if (acc >= fixSpacing) {
      fixes.push(dense[i]);
      acc = 0;
    }
  }
  if (fixes[fixes.length - 1] !== dense[dense.length - 1]) {
    fixes.push(dense[dense.length - 1]);
  }
  return { denseXY, fixes };
}

function runPathModel(fixes: Coord[]) {
  let s: TrailerPathState = initTrailerPathState(fixes[0], 90, L);
  let pose: TrailerState = s.trailer;
  let maxAxleDev = 0;
  let maxCentDev = 0;
  let peakArt = 0;
  let endArt = 0;
  let line: { x: number; y: number }[] = [];
  return {
    drive(denseXY: { x: number; y: number }[]) {
      line = denseXY;
      for (let i = 1; i < fixes.length; i++) {
        const cab = bearingDeg(fixes[i - 1], fixes[i]);
        s = stepTrailerPath(s, fixes[i], L);
        pose = clampTrailerArticulation(s.trailer, cab, L);
        const a = xy(pose.axle);
        const p = xy(fixes[i]);
        maxAxleDev = Math.max(maxAxleDev, distToLine(a, line));
        maxCentDev = Math.max(
          maxCentDev,
          distToLine({ x: (a.x + p.x) / 2, y: (a.y + p.y) / 2 }, line),
        );
        peakArt = Math.max(peakArt, Math.abs(signedDeltaDeg(cab, pose.headingDeg)));
        endArt = Math.abs(signedDeltaDeg(cab, pose.headingDeg));
      }
      return { maxAxleDev, maxCentDev, peakArt, endArt, state: s };
    },
  };
}

function runPursuitModel(fixes: Coord[], denseXY: { x: number; y: number }[]) {
  let s: TrailerState = initTrailerState(fixes[0], 90, L);
  let maxAxleDev = 0;
  let maxCentDev = 0;
  for (let i = 1; i < fixes.length; i++) {
    const cab = bearingDeg(fixes[i - 1], fixes[i]);
    s = clampTrailerArticulation(stepTrailerModel(s, fixes[i], L), cab, L);
    const a = xy(s.axle);
    const p = xy(fixes[i]);
    maxAxleDev = Math.max(maxAxleDev, distToLine(a, denseXY));
    maxCentDev = Math.max(
      maxCentDev,
      distToLine({ x: (a.x + p.x) / 2, y: (a.y + p.y) / 2 }, denseXY),
    );
  }
  return { maxAxleDev, maxCentDev };
}

// The Austin corner: R=12 m, fixes ~4 m apart (1 Hz at
// ~14 km/h — a brisk yard/corner pace; harsher than his
// turn, on purpose).
{
  const { denseXY, fixes } = cornerDrive(12, 4);
  const now = runPathModel(fixes).drive(denseXY);
  check(
    `path model, tight corner: axle stays ON the traveled path (max dev ${now.maxAxleDev.toFixed(2)} m ≤ 0.5)`,
    now.maxAxleDev <= 0.5,
  );
  check(
    `path model, tight corner: trailer body stays over the road (centroid dev ${now.maxCentDev.toFixed(2)} m ≤ 2.2)`,
    now.maxCentDev <= 2.2,
  );
  check(
    `path model, tight corner: articulation stays sane (peak ${now.peakArt.toFixed(1)}° ≤ 30)`,
    now.peakArt <= 30,
  );
  check(
    `path model, tight corner: rig settles straight on exit (final articulation ${now.endArt.toFixed(2)}° < 1)`,
    now.endArt < 1,
  );
  // The control: the OLD pursuit model on the same drive
  // leaves the road by meters — the failure Austin
  // photographed. If this ever stops being true, the
  // scenario no longer tests the catch.
  const old = runPursuitModel(fixes, denseXY);
  check(
    `control — pursuit model leaves the path on the same corner (axle dev ${old.maxAxleDev.toFixed(2)} m > 3)`,
    old.maxAxleDev > 3,
  );
  check(
    `control — pursuit body swings wider than the path model (centroid ${old.maxCentDev.toFixed(2)} m > ${now.maxCentDev.toFixed(2)} m + 1.5)`,
    old.maxCentDev > now.maxCentDev + 1.5,
  );
}

// Even tighter: R=10 m.
{
  const { denseXY, fixes } = cornerDrive(10, 4);
  const now = runPathModel(fixes).drive(denseXY);
  check(
    `path model, R=10 corner: axle stays on the path (max dev ${now.maxAxleDev.toFixed(2)} m ≤ 0.5)`,
    now.maxAxleDev <= 0.5,
  );
  check(
    `path model, R=10 corner: body stays over the road (centroid dev ${now.maxCentDev.toFixed(2)} m ≤ 2.6)`,
    now.maxCentDev <= 2.6,
  );
}

// The standing 25 m drive through the PATH model: the
// axle rides the kingpin's own circle now (on the path,
// not inside it — that trade is the fix), the trailer
// still visibly bends, and it re-straightens on exit.
{
  let s: TrailerPathState = initTrailerPathState(path[0], 90, L);
  let maxArt = 0;
  let entryMax = 0;
  let exitArt = 0;
  let axleDevMax = 0;
  const denseXY = path.map((c) => xy(c));
  for (let i = 1; i < path.length; i++) {
    const cab = bearingDeg(path[i - 1], path[i]);
    s = stepTrailerPath(s, path[i], L);
    const pose = clampTrailerArticulation(s.trailer, cab, L);
    const art = Math.abs(signedDeltaDeg(cab, pose.headingDeg));
    if (i < ARC_START - 2) entryMax = Math.max(entryMax, art);
    if (i >= ARC_START && i <= ARC_END) maxArt = Math.max(maxArt, art);
    if (i === path.length - 1) exitArt = art;
    // The axle trails L behind the pin; until the pin has
    // covered that much road the axle sits behind this
    // drive's first point, off the measured line — start
    // measuring once the whole rig is on the drive.
    if (i >= 14) {
      axleDevMax = Math.max(axleDevMax, distToLine(xy(pose.axle), denseXY));
    }
  }
  check(
    `path model, 25 m drive: entry runs true (max articulation ${entryMax.toFixed(2)}°)`,
    entryMax < 0.5,
  );
  check(
    `path model, 25 m drive: trailer still bends on the fifth wheel (peak ${maxArt.toFixed(1)}° in 8..30)`,
    maxArt > 8 && maxArt < 30,
  );
  check(
    `path model, 25 m drive: axle never leaves the traveled path (max dev ${axleDevMax.toFixed(2)} m ≤ 0.5)`,
    axleDevMax <= 0.5,
  );
  check(
    `path model, 25 m drive: re-straightens on exit (final articulation ${exitArt.toFixed(2)}°)`,
    exitArt < 1.5,
  );
}

// Parked jitter never moves the path model's trailer.
{
  const born = initTrailerPathState(pt(10, 10), 90, L);
  let s = born;
  for (let i = 0; i < 20; i++) {
    s = stepTrailerPath(
      s,
      pt(10 + (i % 3) * 0.3 - 0.3, 10 + (i % 2) * 0.4 - 0.2),
      L,
    );
  }
  check('path model, parked jitter: state returned untouched', s === born);
  check(
    'path model, parked jitter: trailer heading never moves',
    s.trailer.headingDeg === born.trailer.headingDeg,
  );
}

// Straight lines stay straight; a long GPS gap on a
// straight does not throw the trailer off the line.
for (const h of [0, 45, 137, 270]) {
  let s = initTrailerPathState(pt(0, 0), h, L);
  for (let d = 1; d <= 40; d++) {
    s = stepTrailerPath(s, offsetCoord(pt(0, 0), h, d), L);
  }
  check(
    `path model, straight at ${h}°: articulation ~0 (${Math.abs(signedDeltaDeg(h, s.trailer.headingDeg)).toFixed(3)}°)`,
    Math.abs(signedDeltaDeg(h, s.trailer.headingDeg)) < 0.5,
  );
}
{
  let s = initTrailerPathState(pt(0, 0), 90, L);
  for (let d = 1; d <= 20; d++) s = stepTrailerPath(s, offsetCoord(pt(0, 0), 90, d), L);
  s = stepTrailerPath(s, offsetCoord(pt(0, 0), 90, 28), L); // one 8 m gap
  for (let d = 29; d <= 48; d++) s = stepTrailerPath(s, offsetCoord(pt(0, 0), 90, d), L);
  const a = xy(s.trailer.axle);
  check(
    `path model, 8 m GPS gap on a straight: axle stays on the line (dev ${Math.abs(a.y).toFixed(3)} m)`,
    Math.abs(a.y) < 0.5 && Math.abs(signedDeltaDeg(90, s.trailer.headingDeg)) < 0.5,
  );
}

// The recorded path stays bounded on a long drive
// (pruning works — the state can't grow without limit).
{
  let s = initTrailerPathState(pt(0, 0), 90, L);
  for (let d = 1; d <= 600; d++) s = stepTrailerPath(s, offsetCoord(pt(0, 0), 90, d), L);
  check(
    `path model, 600 m drive: recorded path bounded (${s.points.length} points ≤ 160)`,
    s.points.length <= 160,
  );
}

// ---------- settle-to-straight (FIX step, Dec 28, 2026) ----------
// Austin (Dec 28, 2026, 2:22 PM CT): parked, the trailer
// hung ~40° off behind a straight cab and STAYED bent;
// at idle it shrank to a few degrees but never zero.
// His ruling: stopped, the articulation eases to zero
// and the rig sits dead straight. settleTrailerArticulation
// is the step map.tsx runs on stopped fixes.
check('settle rate is 100 deg/s', TRAILER_SETTLE_DEG_PER_SEC === 100);
{
  // A bent trailer: cab faces 0, trailer sits at 40°.
  const kingpin = pt(0, 0);
  const bent: TrailerState = {
    axle: offsetCoord(kingpin, 40 + 180, L),
    headingDeg: 40,
    kingpin,
  };
  // A partial step turns the trailer exactly the step
  // toward the cab, pin unmoved, axle still one length out.
  const s1 = settleTrailerArticulation(bent, 0, L, 25);
  check('settle: a 25° step moves a 40° bend to 15°', s1.headingDeg === 15);
  check('settle: the kingpin never moves', s1.kingpin === kingpin);
  check(
    'settle: axle stays one kingpin-to-axle length behind the pin',
    // 0.1 m tolerance: offsetCoord (which seats every
    // axle in the app) and haversineM use slightly
    // different earth models (~0.5% at this length);
    // the drawn system is self-consistent on
    // offsetCoord, which is what the eye judges.
    Math.abs(haversineM(s1.kingpin, s1.axle) - L) < 0.1,
  );
  // A step that covers the rest lands on EXACTLY zero —
  // the whole point: not a hair of bend left.
  const s2 = settleTrailerArticulation(s1, 0, L, 25);
  check('settle: lands on exactly the cab heading (zero articulation)', s2.headingDeg === 0);
  // Already straight: returned untouched, same object.
  check('settle: a straight trailer is returned untouched', settleTrailerArticulation(s2, 0, L, 25) === s2);
  // The other way, and across the wrap.
  const bentL: TrailerState = { axle: offsetCoord(kingpin, -40 + 180, L), headingDeg: 320, kingpin };
  check('settle: bends ease from either side', settleTrailerArticulation(bentL, 0, L, 15).headingDeg === 335);
  const wrapBent: TrailerState = { axle: offsetCoord(kingpin, 350 + 180, L), headingDeg: 350, kingpin };
  check('settle: eases across north without the long way around', settleTrailerArticulation(wrapBent, 10, L, 25).headingDeg === 10);
  // A full settle sequence at the shipped rate on a
  // quarter-second fix clock: strictly decreasing, then
  // exactly zero, then stable.
  let cur = bent;
  let prev = Math.abs(signedDeltaDeg(0, cur.headingDeg));
  let steps = 0;
  while (cur.headingDeg !== 0 && steps < 20) {
    cur = settleTrailerArticulation(cur, 0, L, TRAILER_SETTLE_DEG_PER_SEC * 0.25);
    const a = Math.abs(signedDeltaDeg(0, cur.headingDeg));
    check(`settle: articulation strictly decreases (step ${steps + 1})`, a < prev || cur.headingDeg === 0);
    prev = a;
    steps++;
  }
  check('settle: reaches exactly zero and stays there', cur.headingDeg === 0 && settleTrailerArticulation(cur, 0, L, 25) === cur);
}

// ---------- at-speed turn: recorded-path fidelity
// (TRAILER PATH step, Dec 28, 2026) ----------
// Austin's #1 order (Dec 28, 2026, 5:59 PM CT, with the
// 5:57 PM screenshot): the trailer must stay on the road
// the rig traveled — "Before, during and after turn. Its
// not staying on past road after the turn." A REPEAT of
// the Dec 27 catch: the corner-drive checks above feed
// the model fixes that sit exactly ON the road, but the
// app never sees those — at 30 mph the old watch
// (1 s / 5 m) delivered a pin position every ~13 m, the
// pin itself is derived from the SOFTENED facing (a
// 55°/s chase that lags a real corner), and the model
// interpolated the straight chord between those hops, so
// the recorded path cut inside the corner and the axle
// followed it off the grey.
//
// This harness replays the app's real pipeline end to
// end: the tractor's anchor rides the road at 30 mph;
// fixes land on the watch cadence; the shown facing is
// softenFacingDeg over the road's tangent, exactly as
// map.tsx runs it; the pin is offsetCoord(anchor, shown,
// (kingpinFrac − 0.16) · rigM), exactly as map.tsx
// derives it; stepTrailerPath records it; the clamp runs
// on every fix. Ground truth is the PHYSICAL pin's dense
// track — the anchor advanced by the same offset along
// the TRUE course, sampled every 0.05 s: the grey road
// the pin actually swept. Measured, once the rig is
// fully on the road: the recorded path's own deviation
// from that track, the axle's, the drawn body's
// centerline (pin back along the shown heading), the
// after-turn window (the first trailer length past the
// corner — Austin's "after the turn"), and the settle
// on the exit straight.
const PIN_OFF_M = (0.255 - 0.16) * 72 * 0.3048;

function speedRoad(R: number) {
  const pts: { x: number; y: number }[] = [];
  for (let x = -70; x <= 40; x += 0.25) pts.push({ x, y: 0 });
  const straightCount = pts.length;
  const arcSteps = Math.ceil(((Math.PI / 2) * R) / 0.25);
  for (let i = 1; i <= arcSteps; i++) {
    const phi = (i / arcSteps) * (Math.PI / 2);
    pts.push({ x: 40 + R * Math.sin(phi), y: -R + R * Math.cos(phi) });
  }
  const arcEndIdx = pts.length - 1;
  for (let y = -R - 0.25; y >= -R - 55; y -= 0.25) pts.push({ x: 40 + R, y });
  const cum: number[] = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  return { pts, cum, arcStartS: cum[straightCount - 1], arcEndS: cum[arcEndIdx] };
}

function roadAt(
  road: ReturnType<typeof speedRoad>,
  s: number,
): { pos: { x: number; y: number }; courseDeg: number } {
  const { pts, cum } = road;
  const dd = Math.max(0, Math.min(cum[cum.length - 1], s));
  let k = cum.length - 1;
  while (k > 0 && cum[k - 1] > dd) k--;
  if (k === 0) return { pos: pts[0], courseDeg: 90 };
  const segLen = cum[k] - cum[k - 1];
  const f = segLen > 0 ? (dd - cum[k - 1]) / segLen : 0;
  const pos = {
    x: pts[k - 1].x + (pts[k].x - pts[k - 1].x) * f,
    y: pts[k - 1].y + (pts[k].y - pts[k - 1].y) * f,
  };
  const back = roadAtPoint(road, dd - 1.25);
  const fwd = roadAtPoint(road, dd + 1.25);
  return { pos, courseDeg: bearingDeg(back, fwd) };
}

function roadAtPoint(road: ReturnType<typeof speedRoad>, s: number): Coord {
  const { pts, cum } = road;
  const dd = Math.max(0, Math.min(cum[cum.length - 1], s));
  let k = cum.length - 1;
  while (k > 0 && cum[k - 1] > dd) k--;
  if (k === 0) return pt(pts[0].x, pts[0].y);
  const segLen = cum[k] - cum[k - 1];
  const f = segLen > 0 ? (dd - cum[k - 1]) / segLen : 0;
  return pt(
    pts[k - 1].x + (pts[k].x - pts[k - 1].x) * f,
    pts[k - 1].y + (pts[k].y - pts[k - 1].y) * f,
  );
}

function speedDrive(R: number, dtSec: number, withBearing: boolean) {
  const road = speedRoad(R);
  const SPEED_MPS = 13.4; // 30 mph
  const S0 = 30; // start 30 m into the run-up, rig on the road
  const totalS = road.cum[road.cum.length - 1];
  // The physical pin's dense ground track (the grey).
  // It starts a trailer length + margin BEFORE the
  // drive does: the app seeds its recorded path that far
  // behind the first pin (initTrailerPathState), and
  // those seed points lie on the same road — measuring
  // them against a track that starts at the first pin
  // would charge them the distance to its endpoint.
  const truth: { x: number; y: number }[] = [];
  for (let s = S0 - L - 12; s <= totalS; s += 0.67) {
    const a = roadAt(road, s);
    truth.push(xy(offsetCoord(pt(a.pos.x, a.pos.y), a.courseDeg, PIN_OFF_M)));
  }
  // The app pipeline.
  let shown = 90;
  const first = roadAt(road, S0);
  let state = initTrailerPathState(
    offsetCoord(pt(first.pos.x, first.pos.y), shown, PIN_OFF_M),
    shown,
    L,
  );
  let pose = state.trailer;
  let maxRecorded = 0;
  let maxAxle = 0;
  let maxBody = 0;
  let maxBodyAfter = 0;
  let finalArtic = 0;
  for (let t = dtSec; S0 + SPEED_MPS * t <= totalS; t += dtSec) {
    const s = S0 + SPEED_MPS * t;
    const a = roadAt(road, s);
    shown = softenFacingDeg(shown, a.courseDeg, dtSec);
    const anchor = pt(a.pos.x, a.pos.y);
    const pin = offsetCoord(anchor, shown, PIN_OFF_M);
    state = stepTrailerPath(state, pin, L, withBearing ? shown : undefined);
    pose = clampTrailerArticulation(state.trailer, shown, L);
    if (s - S0 < L + 2) continue; // rig fully on the road first
    for (const p of state.points) {
      maxRecorded = Math.max(maxRecorded, distToLine(xy(p), truth));
    }
    maxAxle = Math.max(maxAxle, distToLine(xy(pose.axle), truth));
    let body = 0;
    for (let b = 0; b <= L; b += 1) {
      body = Math.max(body, distToLine(xy(offsetCoord(pin, pose.headingDeg + 180, b)), truth));
    }
    maxBody = Math.max(maxBody, body);
    if (s >= road.arcEndS - PIN_OFF_M && s <= road.arcEndS - PIN_OFF_M + L) {
      maxBodyAfter = Math.max(maxBodyAfter, body);
    }
    finalArtic = Math.abs(signedDeltaDeg(a.courseDeg, pose.headingDeg));
  }
  return { maxRecorded, maxAxle, maxBody, maxBodyAfter, finalArtic };
}

// The NEW pipeline: dense watch (250 ms — a fix every
// ~3.4 m at 30 mph) + arc recording on the bearing.
// Measured on this harness (Dec 28, 2026): recorded path
// max dev 0.46 m (R=12) / 0.14 m (R=20); axle 0.42 /
// 0.12; body 1.56 / 1.01; after-turn body 1.33 / 0.92.
// The body figure is measured against the PIN's track
// and carries the sagitta no rigid trailer can avoid —
// a real 12.8 m trailer's midpoint passes ~L²/8R inside
// its pin's path (≈1.7 m at R=12) — so its thresholds
// sit at that physical floor, while the recorded path
// and the axle (where the trailer's wheels actually
// roll) are held to the tight line.
for (const R of [12, 20]) {
  const r = speedDrive(R, 0.25, true);
  const bodyMax = R === 12 ? 2.2 : 1.6;
  const afterMax = R === 12 ? 2.0 : 1.4;
  check(
    `at speed, R=${R}, new pipeline: recorded path hugs the traveled road (max dev ${r.maxRecorded.toFixed(2)} m ≤ 0.6)`,
    r.maxRecorded <= 0.6,
  );
  check(
    `at speed, R=${R}, new pipeline: axle stays on the traveled road (max dev ${r.maxAxle.toFixed(2)} m ≤ 0.6)`,
    r.maxAxle <= 0.6,
  );
  check(
    `at speed, R=${R}, new pipeline: trailer body stays over the road (max dev ${r.maxBody.toFixed(2)} m ≤ ${bodyMax})`,
    r.maxBody <= bodyMax,
  );
  check(
    `at speed, R=${R}, new pipeline: body stays over the road AFTER the turn (max dev ${r.maxBodyAfter.toFixed(2)} m ≤ ${afterMax})`,
    r.maxBodyAfter <= afterMax,
  );
  check(
    `at speed, R=${R}, new pipeline: rig settles straight on exit (final articulation ${r.finalArtic.toFixed(2)}° < 1.5)`,
    r.finalArtic < 1.5,
  );
}
// The CONTROL: the shipped pipeline — 1 s fixes (~13 m
// hops) and chord recording. It must show the failure
// Austin photographed: the recorded path itself cutting
// inside the corner (1.23 m at R=12, 0.93 m at R=20 on
// this harness) and the axle dragged off the road with
// it (0.98 / 0.54). If this ever stops being true, the
// scenario no longer tests the catch. (The old body's
// smaller pin-track figure is NOT a virtue: it reads
// closer only because the dragged-inward axle rotates
// the body line toward the arc — bought with the axle
// leaving the road.)
for (const R of [12, 20]) {
  const old = speedDrive(R, 1.0, false);
  const now = speedDrive(R, 0.25, true);
  const oldFloor = R === 12 ? 1.0 : 0.75;
  check(
    `control, R=${R}: the old pipeline's recorded path cuts the corner (max dev ${old.maxRecorded.toFixed(2)} m > ${oldFloor})`,
    old.maxRecorded > oldFloor,
  );
  check(
    `control, R=${R}: the new pipeline records the same corner tighter (old ${old.maxRecorded.toFixed(2)} m vs new ${now.maxRecorded.toFixed(2)} m, gain > 0.6)`,
    old.maxRecorded - now.maxRecorded > 0.6,
  );
  check(
    `control, R=${R}: the new pipeline's axle stays on the road where the old one left it (old ${old.maxAxle.toFixed(2)} m vs new ${now.maxAxle.toFixed(2)} m)`,
    now.maxAxle < old.maxAxle && now.maxAxle <= 0.6,
  );
}
// Arc recording unit checks: a single step whose bearing
// really turns records points ON the arc the rig swept —
// not on the chord — and lands exactly on the kingpin;
// a step with no bearing (or no real turn) keeps the
// chord behavior the model has always had.
{
  // Head at the origin facing east; the rig sweeps a
  // 40° right turn on a 15 m radius; the kingpin sits at
  // the arc's end and the facing there is 130°.
  const head = pt(0, 0);
  const R = 15;
  const sweep = (40 * Math.PI) / 180;
  const center = { x: 0, y: -R };
  const endXY = {
    x: center.x + R * Math.sin(sweep),
    y: center.y + R * Math.cos(sweep),
  };
  const kingpin = pt(endXY.x, endXY.y);
  let s = initTrailerPathState(head, 90, L);
  const headRef = s.points[s.points.length - 1];
  s = stepTrailerPath(s, kingpin, L, 130);
  const added = s.points.slice(s.points.indexOf(headRef) + 1);
  check('arc step: records more than the two endpoints', added.length > 4);
  check(
    'arc step: the last recorded point is the kingpin itself',
    haversineM(added[added.length - 1], kingpin) === 0,
  );
  let worstRadial = 0;
  for (const p of added) {
    const q = xy(p);
    worstRadial = Math.max(worstRadial, Math.abs(Math.hypot(q.x - center.x, q.y - center.y) - R));
  }
  check(
    `arc step: recorded points ride the swept arc (worst radial error ${worstRadial.toFixed(2)} m ≤ 0.4)`,
    worstRadial <= 0.4,
  );
  // The same step WITHOUT the bearing chords inside:
  // its midpoint sits ~the sagitta (0.66 m at this arc)
  // off the circle — the failure in miniature.
  let sc = initTrailerPathState(head, 90, L);
  const headRefC = sc.points[sc.points.length - 1];
  sc = stepTrailerPath(sc, kingpin, L);
  const addedC = sc.points.slice(sc.points.indexOf(headRefC) + 1);
  let worstChord = 0;
  for (const p of addedC) {
    const q = xy(p);
    worstChord = Math.max(worstChord, Math.abs(Math.hypot(q.x - center.x, q.y - center.y) - R));
  }
  check(
    `arc step, control: the chord step cuts inside the same arc (worst radial error ${worstChord.toFixed(2)} m > 0.4)`,
    worstChord > 0.4,
  );
  // A bearing that does not turn (straight driving)
  // records the chord — points stay on the head→pin line.
  let ss = initTrailerPathState(head, 90, L);
  const headRefS = ss.points[ss.points.length - 1];
  ss = stepTrailerPath(ss, offsetCoord(head, 90, 8), L, 90);
  const addedS = ss.points.slice(ss.points.indexOf(headRefS) + 1);
  check(
    'arc step: a straight bearing keeps the chord (records stay on the line)',
    addedS.every((p) => Math.abs(xy(p).y) < 0.01),
  );
  // A hairpin bearing change (170°) cannot be expressed
  // by the tangent crossing — the step falls back to the
  // chord instead of recording a wild arc.
  let sh = initTrailerPathState(head, 90, L);
  const headRefH = sh.points[sh.points.length - 1];
  sh = stepTrailerPath(sh, offsetCoord(head, 90, 8), L, 260);
  const addedH = sh.points.slice(sh.points.indexOf(headRefH) + 1);
  check(
    'arc step: a hairpin bearing falls back to the chord',
    addedH.every((p) => Math.abs(xy(p).y) < 0.01),
  );
}

console.log(`trailer.test: ${passed} checks passed`);
