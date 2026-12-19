# Build #84 — Report

**Status: built, download link verified, both fixes
ATTEMPTED and UNPROVEN until Austin's road test.** Nothing
below is claimed fixed — the road test decides, as always.

Extra build approved by Austin Dec 18, 2026, 9:19 PM CT —
exactly two items: the facing lock that missed the #83 APK,
and the wrecker light-bar flash that failed its #83 road
test. Nothing else was added.

- EAS build: `00ec747a-4422-4268-b6a5-fd2bf1c9bbfe`,
  FINISHED, cross-confirmed FINISHED on `build:view` AND
  `build:list` (both report the same artifact URL).
  build:view reported no gitCommitHash — EAS ran without a
  VCS hash attached, same as #83; the submitted tree was
  local HEAD `b7cd5fe`.
- APK (URL taken ONLY from `eas build:view --json`):
  https://expo.dev/artifacts/eas/3ISd90xpiJYc-ymd4WFiSWNNAvd-5Hwba4ZO4DUWDWg.apk
  — verified: range GET HTTP 206, PK header, **268,487,104
  bytes**. (Method note: the artifact endpoint 307-redirects
  to the signed CDN URL; a plain urllib range GET off the
  redirect answered 403, so the check was run with curl -L,
  which followed it to the 206 + PK + Content-Range above.)
- Exactly ONE EAS build was run for #84, as ordered. EAS
  reported the included build credits for the cycle are
  exhausted; the submit output noted 47 builds beyond
  included credits this period, $2.00 in additional usage
  so far — this build ran at pay-as-you-go rates.
- Gates: tsc clean (0 errors); lint 0 errors / 4 warnings
  (the baseline set); address suite (suite54 via
  run_suite84_full.py, live keys loaded the established
  way): **52 PASS / exactly the 3 known Lake City FL
  baseline failures** (4a 0.178 mi, 4b 0.178 mi, 4c
  0.141 mi — identical to #80–#83), no new failures.
- Local commits: `b745759` (item 2 fix + epoch 84),
  `b7cd5fe` (build tooling), `258f9e6` (report/checklist),
  plus the backup-record commit.
- GitHub backup (larryharris1233-cell/geopro): `master`
  force-updated ONLY (`main` untouched) to snapshot
  commit `b04dd35`, read back and verified — remote tree
  `29d50ac` == local HEAD tree at backup time. (The first
  backup run was SIGTERM-killed mid-upload; the ref was
  never pointed at partial state, and the completed run
  re-used its uploaded blobs and finished the job.)
- Frozen, untouched: pinch zoom / follow / Resume
  mechanics, the turn card, the lane-strip design, themes
  (Hammer Lane + Pac-Man only), the stack-smoke gates.
  FIRST_LAUNCH_EPOCH 83 → 84.

## Item 1 — Facing lock at nav start (ATTEMPTED, unproven)

The #83 report recorded this fix as commit `38cf007`,
implemented after the #83 build was submitted and therefore
NOT in the #83 APK. Verified for #84: `38cf007` is present
in the tree (HEAD descends from it) and its diff is intact —
the nav-start/standstill route lock sits at the top of the
facing ladder in app/(tabs)/map.tsx (navigating +
speed <2 mph → facing = the route bearing at his position;
#68's parked rung preserved off-nav; the rolling ladder
untouched). It was NOT re-applied or modified — it ships in
this build exactly as written. Diagnosis on record (from
#83): #81 seeded the route's initial bearing, but the facing
ladder's #68 parked rung (last real heading) outranked the
route bearing, so the seed never governed the cab; the lock
puts the route bearing first while navigating at a
standstill. Road test decides: address in, hit navigate
sitting still — the rig should open facing along the route.

## Item 2 — Wrecker flashing amber lights (ATTEMPTED, unproven)

Austin's #83 road test (Dec 18, 9:07 PM CT, satellite/Google
display, parked at the Joplin QuikTrip, 0 MPH): "I was not
able to get the flashing yellow lights." Diagnosis, two
causes, both ours:

1. **The flash was gated to rolling on BOTH displays.** The
   #83 swap inherited the stack smoke's cadence gate —
   speed >= 1 mph — on the Google toggle
   (`setGoogleFlashOn((on) => (speed >= 1 ? !on : false))`)
   and on the MapLibre dot mount alike. Austin's test was
   parked at 0 MPH, so the flash was hard-off no matter
   what. A wrecker's light bar is exactly what you check
   standing at a stop.
2. **On the Google display the flash frames were nearly
   identical to the plain icon.** Measured on the shipped
   #83 assets: the baked glow differed by 71 of 13,800
   pixels (0.51%) inside a 34×7 px patch at 1x, over a base
   art whose bar is already amber-lit — the plain↔flash
   swap, even when rolling, was perceptually invisible on
   satellite imagery. (The icon-swap mechanism itself is
   the smoke's, and smoke demonstrably animates; the frames
   were the failure, not the swap.)

Fix:
- **Gates:** the flash now toggles on the same 800 ms
  cadence whenever the wrecker is the selected vehicle and
  its marker is on screen — parked or rolling. Google: the
  swap effect no longer reads speed (gates remain: Google
  display active, navigating, wrecker pick). MapLibre:
  WreckerFlashLights mounts on the pick alone, starts lit,
  and the dots grow 12 → 14 px with a pale rim and a wider
  halo shadow. The stack smoke keeps its own rolling gate
  and the running lights are unchanged.
- **Art:** the flash sets (plain + smoke, all three tiers)
  were re-baked at the SAME measured bar anchors from #83
  (bar span x 0.195–0.833 at y 0.095 of the art; anchors at
  its quarter points — build83-marker-data.json) with a
  strobe glow built to read at marker scale: a wide halo, a
  saturated amber mid glow, and a near-white hot core
  (hidden_files/gen_wrecker_flash84.py). The new frames
  differ from plain by 270 px (2.0%) in a 46×20 px patch at
  1x with max channel diff 253, and the preview composite
  (hidden_files/wrecker-flash-preview84.jpg) was eyeballed
  before install: the two glows read clearly against the
  plain frame. The wrecker stays a rigid single unit
  (TRUCK_ARTICULATION null), so the Google single-marker
  chain — where the flash branch lives — is the path that
  renders it; that was confirmed in code, not assumed.

Road test decides: pick the wrecker and look for two amber
lights flashing on the bar — parked and rolling, on both
displays.

## NOT in this build (by order)

- The Joplin QuikTrip reroute / stop-awareness fix —
  diagnosed in build83-report.md, top item for the NEXT
  build.
- Sweep data (still crawling), the Google Proto, any
  picker/vehicle changes.
