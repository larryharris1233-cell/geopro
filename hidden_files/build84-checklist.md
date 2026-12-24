# Build #84 — checklist (extra build approved by Austin Dec 18, 2026, 9:19 PM CT)

Exactly TWO items, nothing else. All items ATTEMPTED only —
Austin's road test decides. Never headline "verified/fixed."
Frozen pinch/follow/Resume mechanics untouched.

## Item 1 — Facing lock at nav start (was #83 item 15)
- [x] Commit 38cf007 verified present and intact in the tree
      (route lock at the top of the facing ladder in
      app/(tabs)/map.tsx: navigating + speed <2 mph → facing =
      route bearing at his position; #68 parked rung preserved
      off-nav; rolling ladder untouched). NOT re-applied — it
      was already there, exactly as the #83 report recorded.
- [x] Ships in this build (EAS 00ec747a — see report).
- [ ] Road test: address in, hit navigate at a standstill —
      the rig should open facing along the route, not back
      the way he came. ATTEMPTED, unproven.

## Item 2 — Wrecker flashing amber lights (broken on #83)
Road evidence: Austin on #83, Dec 18, 9:07 PM CT, satellite/
Google display, parked at the Joplin QuikTrip (0 MPH):
"I was not able to get the flashing yellow lights."
Screenshot: ~/workspace/user/files/Screenshot_20261218_210719_Hammer_Lane_Co_0_f1w5.jpg
Diagnosis (from the code + the shipped assets):
- (a) BOTH displays gated the flash to ROLLING (speed >= 1
  mph — the toggle/dot inherited the smoke swap's gate), so
  at a standstill the flash was hard-off. His test was
  parked.
- (b) GOOGLE display: the #83 baked flash frames differed
  from the plain icon by 71 of 13,800 px (0.51%) in a 34x7
  px patch — the swap, even rolling, was perceptually
  invisible over satellite imagery; the base art's bar is
  already amber-lit. (The MapLibre dots were adequately
  visible; only their gate blocked them.)
Fix:
- [x] Gates removed on both displays: the flash toggles on
      the 800 ms cadence whenever the wrecker is the pick
      and its marker is on screen, parked or rolling.
      Google: swap effect no longer reads speed. MapLibre:
      WreckerFlashLights mounts on the pick alone. The
      stack smoke keeps its own rolling gate, untouched;
      running lights unchanged (the art's own).
- [x] Flash sets re-baked at the SAME measured bar anchors
      (build83-marker-data.json: bar span x 0.195–0.833,
      y 0.095; anchors at the quarter points) with a strobe
      glow — wide halo + saturated mid glow + near-white
      hot core (hidden_files/gen_wrecker_flash84.py). New
      frames differ from plain by 270 px (2.0%) in a 46x20
      patch at 1x, max channel diff 253; preview composite
      eyeballed (hidden_files/wrecker-flash-preview84.jpg)
      — the two glows read clearly against the plain frame.
      All three tiers, plain + smoke variants.
- [x] MapLibre dots start lit on first paint; 12 → 14 px
      with a pale rim and a wider halo shadow.
- [ ] Road test: pick the wrecker, parked AND rolling, on
      both displays — two amber lights flashing on the bar.
      ATTEMPTED, unproven.

## NOT in this build (by order)
- Joplin QuikTrip reroute / stop-awareness fix — diagnosed,
  top item for the NEXT build (see build83-report.md).
- Sweep data (still crawling). Google Proto. Any
  picker/vehicle changes.

## Gates + delivery
- [x] npx tsc --noEmit: clean, 0 errors.
- [x] npx expo lint: 0 errors / 4 warnings (baseline set).
- [x] Address suite (keyed run, run_suite84_full.py):
      52 PASS + exactly the 3 known Lake City FL baseline
      failures (4a 0.178 mi, 4b 0.178 mi, 4c 0.141 mi —
      identical to #80–#83).
- [x] Exactly ONE EAS build: 00ec747a-4422-4268-b6a5-
      fd2bf1c9bbfe, FINISHED, cross-confirmed on build:view
      AND build:list. Pay-as-you-go (included credits
      exhausted).
- [x] APK verified: range GET HTTP 206 + PK header,
      268,487,104 bytes. URL taken ONLY from
      build:view --json.
- [x] FIRST_LAUNCH_EPOCH bumped 83 → 84.
- [x] GitHub backup: master force-updated only (never
      main) to snapshot b04dd35, ref read back, remote
      tree 29d50ac == local HEAD tree — see report.
