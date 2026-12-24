# Build #86 — Report

**Date:** Sat Dec 19, 2026 (built ~9:16 AM CT)
**EAS build ID:** 88303f5f-4a83-44e0-927d-1a5857cf4364 — FINISHED (per `eas build:view --json`)
**APK:** https://expo.dev/artifacts/eas/BvX64uZsTipD8JT9EOEctakVh6Lu8dgvula_LF6GQ04.apk
**APK verification:** range GET → HTTP 206 Partial Content, Content-Range total **270,949,159 bytes**, first bytes `PK\x03\x04`; full download matched the byte count exactly. Bundle spot-check: the three new #86 assets (cue-signal-click, headlight-glow, ground-shadow) are registered in `assets/index.android.bundle`, and the #85 literal "Road construction ahead" is present.
**Package:** com.geopro.app (main app — the Proto tree was not touched)
**FIRST_LAUNCH_EPOCH:** 85 → 86
**Status of every item below: ATTEMPTED in code, NOT proven. Austin's road test is the verdict.**

## Gates
- **tsc:** 0 errors.
- **Lint:** 0 errors / 4 warnings — all four warnings are pre-existing (MapLibre require-imports, two exhaustive-deps, one unused var); none are in #86 code. Two #86 effects initially tripped `react-hooks/set-state-in-effect` (synchronous setState in the signal/hazard blink effects); fixed by riding the phase reset on a 0 ms timeout, then re-verified 0 errors. (One lint run also OOM'd at the default Node heap; the passing runs used `--max-old-space-size=4608`.)
- **Address suite:** 52 PASS + exactly the 3 known Lake City FL failures (cases 4a/4b/4c, TravelCenters of America, 14197 US-441 — pin 0.14–0.18 mi off). Baseline held, no new failures.
- **#85 sanity check:** stop-aware reroute gate (STOP_GATE constants + call sites), EIA live fetch (`fetchLatestEiaDiesel` in constants/eiaPrices.ts), and "Road construction ahead" (constants/trafficIncidents.ts + the shipped bundle) all still present. No #85 regression found; nothing redone.

## Core turn fixes

**1. Nav-start facing — DONE IN CODE (root cause found and fixed).**
Diagnosis: the #83 seed (first shipped in #84) seeded the route bearing into `routeBearingRef`, the marker-facing state, and both trailer headings — but never into `navHeadingRef`, the GPS course feed the follow CAMERA targets. Parked at "2902 Doughboy," the marker locked to the route while the camera stayed on the stale arrival course, so the screen angle (facing − map bearing) laid the rig sideways across the lot. Fix: the seed now also sets `navHeadingRef` and the tick's smoothed facing (`facingSmoothRef`) to the route bearing, and the motion tick keeps camera and marker aligned at every standstill in nav. First rendered frame should already face up-route.

**2. Flat 90° turn rendering — DONE IN CODE.**
Facing is now computed at tick rate from the road's LOCAL bearing (the route geometry under the truck, per the approved top-down demo), so the rig stays flat/upright in screen space and rotates through the full turn angle instead of the old fix-rate facing that tipped ~45° nose-down and under-rotated. The articulated model is unchanged in structure — cab leads on its angle, trailer(s) follow with the fifth-wheel bend (real off-tracking).

**3. Smooth movement — DONE IN CODE.**
The tick facing (item 2) plus a glide launch ramp: position/facing ease in from a stop and ease out into a stop — no dead stops, no launches. (This is the third attempt at the highway-speed glitch verdict repeated since #81; the road test decides.)

**4. Bigger turn-card text — DONE IN CODE.**
Turn card widened; current-road + next-turn text bumped across the card (base maneuver text 21 → 25 with matching sub-line/distance increases, road-name line 15 → 17). Austin's Dec 19, 6:44 AM complaint ("still too small for me to read") is the test.

## Realism package (items 5–16)

All implemented on the MapLibre nav marker (the live nav display) for all 16 vehicles including bobtails, unless noted:

- **5. Turn signals — DONE IN CODE.** Side derives from the banner's own next real maneuver (`maneuverDir`) and its true folded distance: ON at **0.02 mi** before the maneuver, OFF when the maneuver passes. Dots on the cab front corner AND the rig's rear corner (articulated: trailer layer rear; doubles: rearmost piece); bobtails signal on the cab alone, per spec. Straight/roundabout maneuvers get no signal.
- **6. Brake lights — DONE IN CODE.** Screen-side brake state (decelerating or stopped in nav) drives steady red rear dots on the marker.
- **7. Hazard flashers — DONE IN CODE.** Both sides blink (800 ms phase, marker-local) while stopped or crawling (< 3 mph) in nav; a live turn signal outranks hazards.
- **8. Steering — DONE IN CODE, as a gesture.** The composed art has no separable wheels, so the visible steer is the cab layer yawing a few degrees INTO the bend (bend-derived, damped, capped at 4°) — the cab leads, the rig follows. Articulated picks only. Honest limit: the front wheels themselves cannot rotate in this art.
- **9. Stack smoke puff on pull-away — DONE IN CODE.** A one-shot bigger puff burst (LaunchPuffs) fires on the stopped → rolling transition for stack-equipped picks.
- **10. Cab lean — DONE IN CODE, folded into item 8's cab-lead yaw/settle** (same transform, subtle). No separate roll axis exists in the 2D marker; judged by feel on the road test.
- **11. Headlight glow — DONE IN CODE.** Synthesized soft-glow sprite (gen_assets86.py — radial gradient, no AI art) pooled ahead of the cab at night.
- **12. Ground shadow — DONE IN CODE.** Synthesized soft ellipse sprite under the art in every marker branch (bobtail, articulated pieces, rigid), opacity ~0.32, moves/rotates with the rig.
- **13. Idle shake — DONE IN CODE.** Subtle Animated jitter (useIdleShake) while the bucketed speed is exactly 0.
- **14. Trailer side marker lights — DONE IN CODE.** Amber side dots + red rear-side dots in the 92×150 frame geometry, lit at night.
- **15. Signal click — DONE IN CODE.** Synthesized click WAV (assets/turn-cues/cue-signal-click.wav), played on each light-up of the 450 ms blink, volume 0.3 — quiet under the voice. One interval in the screen owns phase + click + light so they cannot drift apart.
- **16. Turn-card blinking arrow — DONE IN CODE.** Big arrow glyph on the banner matching the signal side, blinking on the same screen-owned phase as the lights and click.

## Frozen / untouched
Pinch / follow / Resume untouched (turn auto-zoom staging from #83 left as-is). `~/workspace/trucker-app/geopro-proto` untouched. Exactly ONE EAS build was submitted for #86.

## Verification note
Mid-verification, bundle greps for a few internal identifier names came back empty and briefly suggested missing code; a full source inventory (every "Build #86" block, the seed block, the signal derivation, the marker branches) confirmed all 16 items are present in the shipped tree under their real names — Hermes strips local identifiers from the bytecode, so name greps are not a valid bundle check. The asset-registration and string-literal checks above are the valid ones, and they pass.

## GitHub backup
DONE — snapshot commit **d544943**, `master` force-updated (HTTP 200; `main` untouched), readback verified: remote master == d544943 and remote tree 0e047a5 == local HEAD tree.

## Post-build addenda — NOT in #86 (they lead build #87)
Both arrived after the EAS build had FINISHED and the APK was verified, so per Austin's own rule they were left out rather than rushed in:
1. **Turn chime swap (Dec 19, 9:25 AM CT):** replace `assets/turn-cues/cue-bell.wav` (the bell Austin called "a little too much") with his pick **2A — warm low two-note**, file `~/workspace/trucker-app/chimes/chime-2a-warm-low.wav`. One-file swap; `bellPlayer` triggers and volume behavior unchanged.
2. **Arrival horn (Dec 19, 9:46 AM CT):** bundle `~/workspace/trucker-app/chimes/horn-h3-trucky-beep.wav` (**H3 — trucky beep beep**) and play it when the app registers arrival at each routed stop/destination — pickups AND deliveries.
