# Build #82 — checklist (Austin's Start given Dec 18, 2026, 3:54 PM CT)

Recap approved by Austin on the Dec 18 voice call. All items ATTEMPTED only — Austin's road test decides. Never headline "verified/fixed."

## Items
1. **Marker stays in the lane** — #81 items 2/3 FAILED on the road (marker in the grass on Mayor Ln; rides out of lane around turns). Root-cause and fix the position path so the pushed marker rides the route line on straights AND curves/ramps. This is the headline item.
2. **Smooth marker movement** — kill the lag + catch-up jump Austin reported Dec 18 ~3:30 PM CT (truck trails his real position, skips back/forth, snaps up). Smooth interpolation of the position stream; no teleporting.
3. **Bobtail feature** —
   - Picker: every truck/trailer card gets two buttons: USE TRUCK and BOBTAIL. The RV card gets NO buttons (Austin's ruling).
   - Bobtail mode: navigation map shows the CAB ONLY, no trailer, no articulation.
   - Bobtail art for the 13 truck pairs (not the RV): rear view driving away (down-and-out angle, back of cab visible), air lines + lights on the back like the black Volvo concept, running lights in each truck's own color (green tanker → green, purple bulk → purple, teal flatbed → teal, others matched sensibly), realistic 3D style matching the existing set — NOT cartoonish (concept #1 rejected for that). Concept #2 (purple) APPROVED by Austin Dec 18. Marker must sit STRAIGHT on the road (concept tilt was art-only).
   - Keep the see-through back-window quality Austin praised on the red Volvo where the art allows.
4. **Sizing bumps** — whole rig a touch bigger: car hauler, blue Kenworth doubles, black Volvo VNL + white dry van (#14), cattle hauler (#12). Cab ONLY bigger: black Volvo with black trailer (trailer stays; keep its see-through windshield).
5. **Teal flatbed cleanup** — remove the black halo around the driver's-side (left) smoke stack in the back view.
6. **Doubles articulation** — on turns BOTH trailers articulate in sequence (cab turns, trailer 1 follows, trailer 2 offsets/follows behind trailer 1). Two articulation points.
7. ~~Red Volvo first road look~~ — CLOSED Dec 18, 3:54 PM CT: seen on I-40, centered on the line, Austin loves the see-through back window. No action.

## Hard constraints
- ❄️ FROZEN: pinch zoom, follow, Resume mechanics — do not touch (Austin, Dec 16). The #81 turn auto-zoom gate stays as-is.
- Turn card stays as #81 shipped it (passed his road test).
- Lane strip design unchanged (show every lane, highlight the one to take).
- Themes: Hammer Lane + Pac-Man only. Voices unchanged.
- EAS credits ~93% of cycle used Dec 18 — ONE build, no extras, no retries without reporting first.
- Gates before EAS: tsc clean, lint at baseline, test suite (3 known Lake City FL failures are pre-existing).
- APK verification: URL only from `eas build:view --json`, cross-confirmed on build:view AND build:list, range GET 206 + PK header + byte size recorded.
- GitHub backup after build: push master only via the API backup script, force-update master ref, read back to verify.
- Report language: "built, link verified, fixes attempted and unproven until your road test." Never "done and verified."

## Completion (Dec 18, 2026)

- Gates: tsc clean (0 errors); lint 0 errors / 4 baseline warnings;
  address suite 52 PASS / exactly the 3 known Lake City FL baseline
  failures (4a 0.178 mi, 4b 0.178 mi, 4c 0.141 mi) — no new failures.
- Local commits: 4f0b052 (items 1–8 + epoch 82), e801da2 (item 9),
  dea61d6 (item 10 + interchange addendum).
- EAS build: 804a20ff-3856-47d5-9f5d-ac3ca8f455de, FINISHED
  (gitCommitHash 4f0b052 — items 1–8), cross-confirmed FINISHED on
  build:view AND build:list. APK (URL taken ONLY from
  `eas build:view --json`):
  https://expo.dev/artifacts/eas/HfQAyQAFwZsCHT3jaJd_RDPDwMNA7Up8UImABiCi3As.apk
  — verified: range GET HTTP 206, PK header, 213,156,683 bytes.
  Exactly ONE EAS build was run for #82 (EAS reported the cycle's
  included credits exhausted; this build ran pay-as-you-go).
- Items 8 (voice), 9 (TA spelling), 10 (turn auto-zoom) and the
  I-40/I-49 interchange addendum were added by steers during the
  run. Item 8 IS in the APK. Items 9, 10 and the pin-window half of
  the interchange fix landed AFTER the single build was submitted
  (~4:35 PM CT) — they are in source + backup and ride the next
  build; the zoom-relative marker size (interchange part b) is
  documented in build82-report.md as NOT implemented, next-build
  recap material.
- Full per-item account: hidden_files/build82-report.md.
