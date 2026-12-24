# Build #86 — Checklist

**EAS build ID:** 88303f5f-4a83-44e0-927d-1a5857cf4364 — FINISHED
**APK:** https://expo.dev/artifacts/eas/BvX64uZsTipD8JT9EOEctakVh6Lu8dgvula_LF6GQ04.apk
**APK verified:** range GET 206 + PK header; total **270,949,159 bytes** (full download matched)
**Epoch:** FIRST_LAUNCH_EPOCH 85 → 86
**EAS builds submitted for #86:** exactly 1 (pay-as-you-go; included credits exhausted, reset Jan 7, 2027)

## Gates
- [x] tsc — 0 errors
- [x] lint — 0 errors / 4 warnings (all pre-existing; two #86 set-state-in-effect errors found and fixed first)
- [x] Address suite — 52 PASS + exactly the 3 known Lake City FL failures (4a/4b/4c) — baseline held
- [x] #85 sanity — stop-aware reroute gate, EIA fetch, "Road construction ahead" all present in tree + bundle; no regression

## Items (all ATTEMPTED in code — road test decides)
- [x] 1. Nav-start facing — root cause: #83 seed never seeded the camera's course feed (`navHeadingRef`); seed + tick standstill alignment fixed
- [x] 2. Flat 90° turns — tick-rate facing on the road's local bearing; cab leads, trailer off-tracks
- [x] 3. Smooth movement — tick glide + ease-in/ease-out launch/stop ramp
- [x] 4. Bigger turn-card text — card widened, maneuver text 21 → 25, road line 15 → 17
- [x] 5. Turn signals — cab + trailer rear, ON at 0.02 mi, off after; bobtails cab-only
- [x] 6. Brake lights — decelerating or stopped in nav
- [x] 7. Hazards — both sides, stopped/crawling < 3 mph, signal outranks
- [x] 8. Steering — cab-lead yaw gesture (art has no separable wheels — stated limit)
- [x] 9. Stack puff on pull-away — stopped → rolling transition burst
- [x] 10. Cab lean — folded into the item 8 cab transform (stated limit)
- [x] 11. Headlight glow at night — synthesized sprite ahead of the cab
- [x] 12. Ground shadow — synthesized sprite under all marker branches
- [x] 13. Idle shake — subtle, while stopped
- [x] 14. Trailer side marker lights — amber/red dots at night
- [x] 15. Signal click — synthesized WAV, 450 ms beat, volume 0.3, under the voice
- [x] 16. Blinking turn-card arrow — same side, same phase as lights + click

## Discipline
- [x] Pinch / follow / Resume untouched (frozen)
- [x] geopro-proto untouched
- [x] Exactly ONE EAS build
- [x] GitHub backup — master force-updated only (never main), readback verified: see the final record commit after this checklist (snapshot sha recorded there and in the delivery report)

## Road-test verdicts owed from Austin
- Nav start at a lot: truck faces UP the route on the first frame (item 1 — the "2902 Doughboy" test)
- A full 90° turn: flat, full rotation, cab first, trailer trailing inside (item 2)
- Highway-speed glide: stutter gone or not (item 3)
- Turn card readable at a glance (item 4)
- Signals at 0.02 mi on cab + trailer; brakes; hazards at a stop; night glow/markers; click audible but under the voice; banner arrow side matches (items 5–16)
- Still owed from #85/#84/#83: stop reroute silence + no illegal left on rollout; wrecker flash; voice "back and staying back"
