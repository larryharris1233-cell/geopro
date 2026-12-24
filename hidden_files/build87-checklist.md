# Build #87 — Checklist

**EAS build ID:** 234243f4-1476-4fb4-b1f6-90a63c95f5d1 — FINISHED
**APK:** https://expo.dev/artifacts/eas/wA5j6AUFYUhF-tKCzOJZlPUCcCtbeuOjQFPaqKE2sQM.apk
**APK verified:** range GET 206 + PK header; total **271,088,283 bytes** (full download matched); sound assets inside the APK hash-match Austin's picks (cue-bell = chime 2A, cue-arrival-horn = H3)
**Epoch:** FIRST_LAUNCH_EPOCH 86 → 87
**EAS builds submitted for #87:** exactly 1 (pay-as-you-go; included credits exhausted, reset Jan 7, 2027)

## Gates
- [x] tsc — 0 errors
- [x] lint — 0 errors / 4 warnings (all pre-existing; first run OOM'd at default heap, passing run used --max-old-space-size=4608)
- [x] Address suite — 52 PASS + exactly the 3 known Lake City FL failures (4a/4b/4c) — baseline held (hidden_files/suite87-run.log)
- [x] #85/#86 sanity — stop-aware reroute gate, EIA fetch (`refreshEiaAverages`), "Road construction ahead", #86 realism blocks all present in tree + shipped bundle; no regression

## Diagnosis (before fixes — Austin's 5 screenshots, #86 road test, Dec 19 9:08–9:12 AM CT)
- [x] Two clocks: marker facing on the road's schedule vs follow camera on the lagging GPS course → up to ~45° mid-turn disagreement (the "tip"/under-rotation)
- [x] Aim lead: facing + trailer keyed to the dead-reckoned aim (up to speed × 2.5 s ahead of the drawn rig)
- [x] Doughboy split: snap drop → cab facing fell to raw course while the trailer held the road (two sources)
- [x] Mid-trailer pin confirmed in code on both displays (frame-center anchor; Google fwCoord forward shift)
- [x] Diagnosis logged in road-test-bugs.md (incl. the Google-display realism finding + overlay implementation note)

## Items (all ATTEMPTED in code — road test decides)
- [x] 1. 90° turn redo — camera targets the tick facing while the snap is live (one clock); facing/trailer re-keyed to the badge's own along; route-bearing fallback before raw course; trailer chases the cab's effective facing; watchdog tripwire on the same target. Pinch/follow/Resume untouched
- [x] 2. Fifth-wheel anchor — MapLibre stage 292, frame placed fifth-wheel-on-center, pivot layer centered on the fifth wheel; Google fwCoord = tracked point (forward shift deleted). Single-units unchanged
- [x] 3. Turn chime 2A — copied over cue-bell.wav, same player/triggers/volume; hash-verified in the APK
- [x] 4. Arrival horn H3 — bundled as cue-arrival-horn.wav; plays on setNavIndex auto-advance into an arrival step (type 4–6) at every routed stop + destination, INSTEAD of cue+bell (voice unchanged; flagged judgment call)
- [x] 5. Banner to the top — cover band in banner color + orange border at its top while the banner is up; banner's own top border suppressed in that state (one orange line); status bar untouched
- [x] 6. Realism audit fixes — Google lights-only overlay (overlayOnly NavTruckMarker as one child-view marker, zIndex 11, bitmap rig untouched); signal/brake dots 14 dp, side dots 8 dp; brake threshold ≥1.5 MPH/fix; shadow sprite ×1.7 alpha + 0.5 opacity; glow 0.65; idle shake ±1.2 dp/110 ms; steer lead 0.15/±6°; click volume 0.45; banner arrow 52 dp; puff 48 dp. Signal window kept at 0.02 mi (Austin's spec); night-only items stay night-only

## Records
- [x] Local commits: a722107 (code + scripts), report/checklist commit, final backup-record commit
- [x] GitHub backup — master force-updated only (never main), readback verified (see build87-report.md / final commit)
- [ ] Road test — Austin's: flat-90, fifth-wheel pin, chime 2A, horn at pickup + delivery, banner-to-top, Google-display realism (signals/brakes/hazards/shadow), night glow + side markers
