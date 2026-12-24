# Build #88 — Checklist

- EAS build: 073e1e84-3d68-4507-9e55-21279084c34a — FINISHED (exactly ONE build registered; two earlier submit attempts were killed mid-upload before registering — verified via `build:list` — so Austin's 12:10/12:14 PM refinements could be folded in)
- APK: https://expo.dev/artifacts/eas/eF5ns4ybmbE44y0QEtdNKkRo8eVoHAiIJxhth68nYRo.apk — **284,082,123 bytes**, verified range GET HTTP 206 + PK header
- In-APK: chime 2A md5 f241e04f… ✓ · arrival horn H3 md5 b85b1320… ✓ · 1.5x trailer PNG sets present (138×225 ×80) · Pac-Man original (48×62) ✓
- Gates: tsc 0 errors · lint 0 errors (4 pre-existing warnings) · address suite 52 PASS + exactly the 3 known Lake City FL failures (4a/4b/4c), run twice on final code — baseline held
- Epoch: FIRST_LAUNCH_EPOCH 87 → 88 ✓
- GitHub backup: master force-updated e0da907 → f321957 + read back, remote tree == local tree ✓ (BACKUP OK; only master touched, never main). Note: hidden_files/sweep2026-12-18-highways.json (190 MB sweep scratch) was removed from the tree before backup — over GitHub's 100 MB blob limit; the file stays on disk, excluded via .git/info/exclude.

## Item 1 — turn auto-zoom reroute loop (HEADLINE)
- [x] Diagnosis written in the report BEFORE the fix (detector never reads the camera; wrong-way pair had no near-maneuver suppression; crawl-speed snap drop; reroute→fresh route→zoom window loop)
- [x] Approach shield: distReal ≤ 0.5 mi (or <45 s after a reroute) — distance held to sustained (5 fixes/6 s/acc ≤80 m) or gross (>0.25 mi ×2); fast signals suppressed; wrong-way pair suppressed (streak resets); passed-maneuver bars doubled across the shield
- [x] Shield keyed to route geometry only — zoom writes only navZoomTargetRef, rerouter reads no camera state
- [x] Throttled `reroute-shield` crumb when evidence is held
- [x] Snap rolling gate 3 → 1 mph inside the near-turn window (≤0.35 mi); #68 stationary protection intact
- [ ] ROAD TEST: full turn with "Zoom on turns" ON — banner stays up, no "Rerouting," position never drops

## Item 2 — audio focus
- [x] Native requestDuck reuses the held AudioFocusRequest (never two live requests)
- [x] speak() outer catch releases the duck when the call owns the sequence (duckSeq88)
- [x] setAudioModeAsync({ interruptionMode: 'duckOthers' }) at startup in app/_layout.tsx
- [ ] ROAD TEST: radio returns on its own within ~1 s of a prompt/chime ending

## Item 3 — banner signs
- [x] EXIT box (green sign box, number parsed from the maneuver's instruction; none in text → no box)
- [x] Shield of the road the maneuver joins: InterstateShield (interstate) / new USShield (US routes) / white badge (state); county excluded
- [x] Gated to bannerDistMi < 25 mi; #87 banner-to-top cover untouched and composing
- [ ] ROAD TEST: exit maneuver shows EXIT box + correct shield; plain street turn shows neither (or state badge only)

## Item 4 — brand badges
- [x] components/BrandBadge — drawn wordmark faces for all 16 chains (heart/stripe/ring signature details), one SVG element each
- [x] renderBrandBadge prefers the drawn face on both displays + the alert card; independents keep the TS letter badge
- [ ] ROAD TEST: Pilot/Flying J/Love's/TA stops show brand faces, independents show TS

## Item 5 — marker size + framing (trailer rigs only, per Austin's 12:14 PM correction)
- [x] Trailer rigs: constant 1.5x at every zoom (tier pinned regular, shrink retired for rigs, spin factor 1.5 about the fifth wheel)
- [x] Google regular sets for the 13 articulated makes regenerated 1.5x in place — 249 files; verified exactly 249 diffs vs #87, zero non-trailer diffs
- [x] Dolly ground-step ×1.5; marker stage 292 → 436
- [x] Framing: aheadCenter prices the trailer rig's full below-fifth-wheel extent (doubles' trailer2 included); non-trailer budgets unchanged (88 / 31)
- [x] Tail lights: all 20 trailer files visually verified to carry rear light bars — no art change needed
- [x] Bobtails / single-units / Pac-Man: sizes, tiers, bitmaps, framing EXACTLY as #87
- [ ] ROAD TEST: trailer rig same size zoomed in and out; whole rig incl. tail lights above the bottom bar; bobtail unchanged

## Sanity — #85–#87 items present
- [x] Stop-aware reroute gate · EIA fetch · "Road construction ahead" · one-clock facing · fifth-wheel anchor · chime 2A · horn H3 · banner-to-top · Google realism overlay
- [x] Pinch/follow/Resume untouched · geopro-proto untouched

## NOT in #88
- [ ] The 12:40 PM refinement (bobtail/single-unit constant 1.0x at every zoom) — arrived after submission; spec'd at the end of build88-report.md as the head of #89 (code-only)
