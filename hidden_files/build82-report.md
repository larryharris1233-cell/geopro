# Build #82 — Report

**Status: built, download link verified, all fixes ATTEMPTED and
UNPROVEN until Austin's road test.** Nothing below is claimed fixed —
the road test decides, as always.

- EAS build: `804a20ff-3856-47d5-9f5d-ac3ca8f455de`, FINISHED,
  cross-confirmed on `build:view` AND `build:list`, gitCommitHash
  `4f0b052` (items 1–8).
- APK (URL taken ONLY from `eas build:view --json`):
  https://expo.dev/artifacts/eas/HfQAyQAFwZsCHT3jaJd_RDPDwMNA7Up8UImABiCi3As.apk
  — verified: range GET HTTP 206, PK header, **213,156,683 bytes**.
- Exactly ONE EAS build was run for #82, as ordered. Note: EAS
  reported the included build credits for the cycle are exhausted;
  this build ran at pay-as-you-go rates.
- Gates: tsc clean (0 errors); lint 0 errors / 4 warnings (the #80–#81
  baseline set, pre-existing style only); address suite (suite54 via
  run_suite82_full.py): **52 PASS / exactly the 3 known Lake City FL
  baseline failures** (4a 0.178 mi, 4b 0.178 mi, 4c 0.141 mi —
  identical to #80/#81), no new failures.
- Local commits: `4f0b052` (items 1–8 + epoch 82), `e801da2` (item 9),
  `dea61d6` (item 10 + interchange addendum).
- Frozen, untouched: pinch zoom / follow / Resume mechanics, the #81
  turn card, the lane-strip design, themes (Hammer Lane + Pac-Man
  only). FIRST_LAUNCH_EPOCH 81 → 82.

## ⚠️ Items 9, 10 and the interchange addendum are NOT in this APK

The single EAS build was submitted at ~4:35 PM CT from `4f0b052`.
Item 9 arrived 4:43 PM CT, the interchange evidence 4:51 PM CT, and
item 10 at 4:53 PM CT — all after submission. They are implemented in
source (commits above), included in the GitHub backup, and ride the
NEXT build. They are listed separately below so nobody mistakes them
for road-testable in #82.

## What was attempted per item (in the #82 APK)

1. **Marker stays in the lane (straights + curves/ramps)** — two
   root causes found and addressed. (a) #81's on-line override only
   engaged when the road bent >6° across the rig's 10 m span; gentle
   interstate curves/ramps bend 1–4° across that span, so the gate
   never opened and the exponential chase chorded every curve.
   Replaced with an **every-tick lateral pin**: while route-driven,
   the chased badge position is projected locally onto the route line
   (`projectAlongNear`, added to constants/activeRoute.ts) and pushed
   on-line — lateral offset zeroed on straights and curves alike,
   along-track smoothing preserved. (b) The snap's accuracy gate
   (≤50 m, ≤80 m near a turn) refused exactly the city fixes where
   GPS error is worst — the Mayor Ln grass shot at 4 MPH. Relaxed to
   ≤90 m / ≤120 m near a turn; the ≥3 mph rolling gate and the leap
   guard are unchanged, so a parked truck still shows where it sits.
2. **Smooth movement** — root cause: glide targets were anchored to
   the fix's *processing* time (Date.now()), but an Android fix is
   typically 0.5–2 s old on delivery, so the dead-reckoned aim
   trailed the truck by fix-age × speed (~30 m at highway speed —
   "approaching the underpasses faster than the GPS"), then lunged
   on each new fix ("skips back and forth, then catches up").
   Targets now anchor to the fix's own measurement timestamp at both
   glide call sites; chase constant 280 → 200 ms; display push
   cadence 200 ms → 100 ms and 0.4 m → 0.3 m (~6 m steps at highway
   speed become ~3 m).
3. **Bobtail** — USE TRUCK + BOBTAIL buttons on every truck picker
   card; the RV card has NO buttons, per his ruling. `NavOptions.
   bobtail` persists the mode; a plain card tap or USE TRUCK clears
   it. Bobtail renders the cab alone on both displays from new
   rear-view sets (92×92 dp canvas). **Disclosure: the 13 bobtail
   masters are AI re-draws** (generated in the approved realistic-3D
   rear-view style, chroma-keyed and tight-cropped; purple-bulk is
   the approved concept image itself). Per-key sources, light colors
   and verdicts: hidden_files/bobtail-art/manifest.md. Known soft
   spots from the manifest: teal-flatbed leans side-profile,
   ram-hotshot is a side/rear-3/4 angle, green-tanker's light row
   reads lime-green, volvo-van's white swoosh can read like
   volvo-bw at small size. No smoke swap in bobtail mode this build.
4. **Sizing** — whole rig +12%: car hauler, blue doubles, black
   Volvo VNL + white van (#14 volvo-van), cattle hauler (#12
   pete-livestock). Google carries pre-rendered BIG density sets
   (103×168 dp canvas, split at the scaled fifth-wheel row, plus 0.7
   smalls); MapLibre applies the same factor on its spin group; the
   fifth-wheel ground offset scales with it. Cab only: black Volvo
   + black trailer (volvo-bw) cab art scaled 1.12× about the fifth
   wheel, cabH 29 → 32 on a 153 dp frame, trailer exact; the
   see-through windshield is the same art, untouched. (volvo-van has
   no smoke art in any build — its big-smoke record entries were
   removed rather than pointing at files that can't exist.)
5. **Teal flatbed halo** — the "halo" is a baked black smoke blob
   over the LEFT (driver's-side) stack tip in the master art itself
   (measured dark component: x 96–148, y 1–39, area 1379 px on the
   415×688 master). Cleared from the master (original backed up to
   hidden_files/pre82-top-teal-flatbed.png; the chrome tip survives
   intact, visually verified) and all teal density sets recomposed
   through the #77 pipeline. The right stack's blob is untouched —
   his stated scope was the left stack only.
6. **Doubles two-point articulation** — the trailer bitmap is split
   at the measured dolly: the two trailers overlap in the art (no
   alpha gap), so the split sits at the first trailer's rear
   light-bar / dolly band, row 114 of the 405 px @3x trailer canvas
   → trailer1H 38 / trailer2H 97, dollyFrac 0.353 (placeholder values
   71/64/0.575 were corrected to the measurement). A second trailer
   heading pursues the route line one more span (~8 m) behind the
   first trailer's reading point while route-driven; off-snap it
   chases the first trailer's heading with the trailer equation.
   Renders as a third marker (Google, dolly coordinate, zIndex 8)
   and a third pivot layer (MapLibre).
7. **Red Volvo** — CLOSED before the build, no action.
8. **Voice hardening** — **ROOT CAUSE FOUND.** Austin's diagnostics
   screenshot (Dec 18, 3:57 PM CT, #81): "engine-restart ·
   foreground · restart-failed · ERR_UNAVAILABLE — The method or
   property Speech.restartEngine is not available on android…"
   Every recovery since #79 escalated to `Speech.restartEngineAsync`,
   which does not exist in the shipped Android build — the
   restart never ran; the engine was never given the chance to come
   back. Second data point (Dec 18, 4:10 PM CT): after "Tap to
   reload voices," the log read "getvoices-rejected" — the plain
   getVoices() call itself rejects in the dead-engine state, so a
   recovery built on one probe call would die the same way.
   **The #82 path** (new constants/voiceRecovery.ts, shared by all
   three call sites — map watchdog, More picker chain, language
   sample): Speech.stop() → 600 ms settle → a bounded probe loop
   over getAvailableVoicesAsync (the re-initialization trigger on
   stock and patched modules alike) that treats a REJECTED probe as
   retryable — stop() re-issued, longer beat, up to three probes —
   and names the failure mode (probe-rejected / probe-timeout /
   probe-empty, plus the diagnostics snapshot where available).
   `Speech.restartEngineAsync` is called NOWHERE in the app anymore;
   no recovery path can stamp ERR_UNAVAILABLE again. Attempted,
   unproven: only a road test with a dead engine proves it.

## Post-submit source additions (NOT in the #82 APK — next build)

9. **"TA" spoken as "tall"** (Austin, 4:43 PM CT) — spoken-text
   normalization inside speak() only: TA → "T A", QT → "Q T",
   BP → "B P" (word boundaries, idempotent, applied before
   translation). Screen text never changes. Commit `e801da2`.
10. **New turn auto-zoom** (Austin's ruling, 4:53 PM CT) — the
    staged program's targets reworked, same #81 gate architecture,
    frozen mechanics untouched: boosts +1.4 / +2.8 / +4.2 / +5.2 at
    5 / 1 / 0.5 / 0.25 mi, a new tightest stage +5.6 inside 0.12 mi
    under an 18.75 cap, visibility margins tightened (0.3 → 0.25 mi
    mid-approach, 0.18 → 0.12 mi final) so the close-in arrives
    while the turn stays framed; his pinch remains the manual
    override and Resume returns to following with the auto
    behavior. Commit `dea61d6`.
- **Interchange addendum** (evidence: Dec 18, 4:51 PM CT, I-40/I-49
  Alma AR, White Cascadia — rig stretched across the junction, cab
  on the new road, trailer over the old highway, view zoomed out):
  (a) the lateral pin's local-projection window halved
  (±0.12 → ±0.06 mi) so parallel ramp segments where the route
  doubles back through an interchange are out of the projection's
  reach — in `dea61d6`; (b) the other half is the fixed-dp marker
  model itself: at a zoomed-out view the 150 dp rig spans both
  highways in ground distance. Item 10's closer turn zoom is the
  partial mitigation in this pass; **a zoom-relative marker size
  (marker dp scales with camera zoom so the rig's ground length
  stays near-real) is NOT implemented** — it touches every marker
  anchor and belongs in the next build's recap, not as a
  post-submit patch.

## Asset pipeline

hidden_files/gen_markers_nav82.py (teal cleanup + recomposition,
BIG sets, volvo-bw big cab, doubles split, bobtail sets) +
hidden_files/build82-marker-data.json. Backups: pre82-top-teal-
flatbed.png, pre82-blue-doubles-trailer*.png. Every file referenced
from constants/navOptions.ts was verified to exist on disk.
