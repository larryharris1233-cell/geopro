# Build #83 — Report

**Status: built, download link verified, all fixes ATTEMPTED
and UNPROVEN until Austin's road test.** Nothing below is
claimed fixed — the road test decides, as always.

- EAS build: `56c95e50-af08-4b2c-8733-d6af0178892c`,
  FINISHED, cross-confirmed FINISHED on `build:view` AND
  `build:list`. (build:view reported no gitCommitHash — EAS
  ran without a VCS hash attached; the submitted tree was
  local HEAD `a1228b9` + the build tooling files, all since
  committed locally.)
- APK (URL taken ONLY from `eas build:view --json`):
  https://expo.dev/artifacts/eas/vq7krG7qsqxoMbzcp_Go1KGZI20tgB8eQw1krG9veoM.apk
  — verified: range GET HTTP 206, PK header, **268,487,592
  bytes**.
- Exactly ONE EAS build was run for #83, as ordered. EAS
  reported the included build credits for the cycle are
  exhausted; this build ran at pay-as-you-go rates (the
  submit output noted 46 builds beyond included credits this
  period, $1.00 in additional usage so far).
- Gates: tsc clean (0 errors); lint 0 errors / 4 warnings
  (the baseline set); address suite (suite54 via
  run_suite83_full.py, live keys loaded the established
  way): **52 PASS / exactly the 3 known Lake City FL
  baseline failures** (4a 0.178 mi, 4b 0.178 mi, 4c
  0.141 mi — identical to #80–#82), no new failures. A
  first keyless run showed 3 extra St Louis failures —
  those were the missing API keys, not the code; the
  keyed run is the gate.
- Local commits: `d77a115` (item 1 voice), `b11554b`
  (items 4/6/7/13 art), `a1228b9` (items 2–8 wiring +
  epoch 83), `b0b7370` (build tooling), `36cb133`
  (report/checklist completion), `38cf007` (item 15
  route lock, post-build).
- GitHub backup (larryharris1233-cell/geopro): `master`
  force-updated ONLY (`main` untouched) to snapshot
  commit `b880a0f`, read back and verified — remote tree
  `18da9ff` == local HEAD tree at backup time (HEAD
  `38cf007`, item 15 included). One earlier backup run
  was killed mid-upload (SIGTERM, ~25 min in); the
  completed run re-used its uploaded blobs and finished
  the job — no partial state was ever pointed at by the
  ref.
- Frozen, untouched: pinch zoom / follow / Resume
  mechanics, the turn card, the lane-strip design, themes
  (Hammer Lane + Pac-Man only). FIRST_LAUNCH_EPOCH 82 → 83.

## Per item

1. **VOICE — new strategy, attempted, unproven.** Root
   cause of the #79–#82 loop: every recovery talked to
   expo-speech's ONE process-lifetime engine — the corpse
   itself. getVoices REJECTS against it (#81), the patched
   restartEngineAsync does not exist in the shipped APK
   (ERR_UNAVAILABLE since #79), and #82's probe loop
   revived it only briefly before "probe-rejected"
   (Austin's Dec 18, 5:47 PM diagnostics). The app now
   owns a SECOND, private Android TextToSpeech engine
   inside modules/hammerlane-voice (fresh construction =
   a new service binding; shutdown + recreate = a true
   in-session restart no expo state can poison).
   Recovery: one short expo probe → if dead, rebuild the
   native engine (up to 2 rounds) and flip the voice mode
   to 'native'; speak() routes utterances to the live
   engine (native completion is polled; a refused
   utterance falls through to the expo attempt/watchdog).
   The More picker chain, Test voice, language sample,
   voice pills and volume sample all read/speak through
   the same fallback, so the picked ids are valid on
   whichever engine supplied them. restartEngineAsync is
   called NOWHERE. Bar remains back AND staying back —
   only the road test can prove it.
2. **In-source items verified, not redone:** TA→"T A" /
   QT / BP speak() spelling (e801da2 — present in speak(),
   applied before translation, screen untouched); turn
   auto-zoom staging + interchange pin-window halved
   (dea61d6 — present in source).
3. **Zoom-relative marker size — attempted.** New 0.5
   TINY density sets for every composed set; the tier
   comes from the live camera zoom (regular ≥ 14.75,
   small ≥ 13.25, tiny below; the near-turn shrink can
   raise the tier to small, never past the zoom's tier).
   Google swaps bitmap tiers; MapLibre scales the spin
   group by the same factor. Anchors stay center /
   fifth-wheel, so position never moves — only the drawn
   length tracks the zoom, per the #82 root-cause.
4. **BOBTAILS — attempted.** All 13 redone as straight
   REAR masters (AI re-draws, disclosed in
   bobtail-art83/manifest.md; per-truck light colors per
   the recap — green tanker is DEEP green, purple bold,
   Ram has tail lights and NO stacks) and composed on
   the same 92×150 portrait canvas as the full rigs.
   The #82 sideways failure was the ART (landscape
   rear-3/4, length axis across the road), not a
   rotation bug — truckArtForwardOffsetDeg is 0 for
   every make — so the fix is art + render path: the
   MapLibre bobtail branch now renders like the rigid
   full rig, and the Google picks take tier + smoke.
   Stack-smoke swap runs in bobtail mode on both
   displays (measured stack fractions per master;
   volvo-bw / volvo-van use the estimator's fallback
   fractions — noted, not hidden). Blue-doubles' first
   generation was declined by the image tool; a fresh
   attempt succeeded (manifest addendum).
5. **NEW PICKER — attempted.** Wordless cards per the
   approved final mockup: big truck picture = the
   truck+trailer pick (whole picture is the button),
   small bobtail picture chip directly under it (the
   REAL bobtail nav art — no trailer in the chip),
   lighter chip fill + bright brand-orange outline,
   tight rows, pictures big, 3 across. Vehicle names
   survive only in accessibility labels. Single-unit
   vehicles get no chip.
6. **VEHICLES — attempted.** Lineup is 16: RV out of
   the picker (a stored RV pick migrates to the
   Cascadia), box truck was never added, and tour bus /
   dump truck / wrecker are in — picker + top art in
   the set's style (AI re-draws, disclosed in
   new-vehicles83-manifest.md; the dump truck's bed
   rendered in the lowered/driving position, and the
   wrecker's picker art carries a small Peterbilt
   grille badge from its reference). All three are
   rigid single units: no articulation, no bobtail.
7. **WRECKER MARKER — attempted.** Amber light bar
   with TWO flashing lights: Google swaps baked flash
   icons (glows at the measured bar anchors — span
   x 0.195–0.833, y 0.095 of the art — placement
   verified on the preview composite) on the
   smoke-cadence timer; MapLibre blinks two dots at
   the same anchors. Stack smoke puffs (measured
   stacks), running lights on — the art's own lights,
   as on every marker.
8. **WEIGH WORDING — attempted.** Spoken 5-mile and
   2-mile lines now lead with the side, in Austin's
   exact words: "Weigh station on your side in 5
   miles — open." / "Weigh station on the other side
   in 5 miles." (status clause kept; ambiguous side
   keeps the neutral "Weigh station in 5 miles"). The
   side is relative to his direction of travel — no
   compass wording anywhere in the announcement. The
   cards already carried side + distance and are
   unchanged.
9. **SWEEP DATA — SKIPPED, plainly.** No merged
   sweep-2026-12-18.md exists; the Dec 18 sweep is
   still crawling (raw tile progress file only, the
   log shows Overpass HTTP 502s). Nothing was wired
   in and no data files changed. The sweep's two
   missing-stop reports (TA at I-40/I-49 exit 12 + one
   unidentified) and Austin's "next to the highway it
   serves" criterion ride the next completed sweep.
10. **Item 13 (cattle hauler)** — see its section below;
    its Google sets WERE recomposed from the new
    master by gen_markers_nav83.py, closing the
    integration step the checklist flagged.
11. **Item 14 (Joplin reroute)** — see the top
    next-build section above. NOT in this build
    (evidence arrived after the single build was
    submitted); diagnosis + proposed fix recorded.

## ⚠️ TOP NEXT-BUILD ITEM — reroute fires inside a truck stop;
## reroute out of the stop demanded an illegal left turn
Road evidence (Austin, Dec 18, 2026, 7:32 PM CT, on #82):
QuikTrip on 32nd St, Joplin MO (~37.056, -94.423, by MHC
Kenworth). He pulled off the route into the truck stop; the
app (1) never registered the stop — it kept rerouting while
he was pulling in AND after he was stopped — and (2) the
reroute it produced looped around the interchange and
demanded a LEFT TURN out of the truck stop across 32nd St
back toward the freeway. His marked screenshot (teal = his
actual path in, red = the app's reroute):
~/workspace/user/files/Snapchat-180327158_0_px5l.jpg

NOT in #83: the single EAS build (56c95e50) was already
submitted when this evidence arrived, and #83 runs exactly
one build. The fix below is designed and scoped; it goes
first in the next build. Diagnosis from the code:

1. **The reroute trip logic is purely geometric and has no
   stop awareness.** In map.tsx's nav loop the trip signals
   are: off-line distance (>0.07 mi × 2 fixes), divergence
   (course >55° off the route bearing at >0.04 mi off-line),
   and progress reversal. Only the wrong-way signals carry
   a speed gate (≥8 mph). Turning off 32nd St into the lot
   is a ~90° course change — the divergence signal trips
   within two fixes — and maneuvering/stopping in the lot
   keeps the off-line streak alive on GPS wander alone
   (the block admits fixes with accuracy ≤160 m). Nothing
   anywhere in the trip path asks "is he at a known truck
   stop?" or "has he simply stopped?" — so after each 30 s
   cooldown it re-plans again. That is the whole of
   symptom (1): working as coded, missing a concept.
2. **The reroute origin is a bare point — no heading is
   passed to any routing engine.** planRoute(fromLat,
   fromLng, …) hands Google LVR / HERE / Valhalla only the
   GPS position inside the lot. At a standstill there is
   no course, so the engine snaps the origin to its own
   nearest segment and composes its cheapest exit: here,
   east across 32nd St and around the interchange ramps,
   with a left turn out of the stop across 32nd St as the
   first move. The app adopts the result with no
   first-maneuver sanity check. That is symptom (2). (Open
   data question for the fix build: whether OSM/Google
   even carry a turn restriction at that QT exit — the
   app-side causes above are sufficient to produce it
   either way, and are ours to fix regardless.)

**Proposed fix (next build, contained — one guard in the
trip block + one origin change):**
- STOP GATE: while navigating, if speed stays under
  ~2 mph for ~10 s with the truck off-route AND within a
  known truck-stop POI's radius (the app's own stop data;
  widen to any sustained off-route standstill if POI
  coverage proves thin), suppress tripReroute entirely,
  clear the off-route streaks, and acknowledge the stop
  on the banner ("Stopped — rerouting paused") instead of
  re-planning. Detection resumes the moment he rolls
  again (>8 mph) or returns to the line. The existing
  near-maneuver patience window is untouched.
- ORIGIN HEADING: pass the last known course with the
  reroute origin when he is rolling, so the engine starts
  the new route facing his actual direction; combined
  with the stop gate, a reroute can no longer be composed
  from a standstill inside a lot with the engine free to
  exit him across traffic.
- FIRST-MANEUVER CHECK (if it fits safely): before
  adopting a reroute whose origin was off-network, reject
  (and re-ask once he is rolling) a plan whose first
  maneuver is an immediate turn across the road he just
  left. Scope-check on the road, not from the build
  record.

## Item 13 — Cattle hauler (Peterbilt Livestock) red light outline
Added by Austin Dec 18, 2026, 6:45 PM CT (follow-up to his #82
screenshot of the cattle hauler on I-49): red lights running all
the way around the trailer — along the top and down both sides,
the whole trailer outlined in red, "like a lit up" trailer.

- Picker art and top-down map master both redone as AI edits of
  the existing art (AI re-draws, disclosed — not pixel-exact
  overlays): the trailer's amber marker lights became a glowing
  red outline running the trailer's top edge, down both sides,
  and across the rear; the black Peterbilt cab, chrome stacks,
  silver trailer, rear doors and longhorn mud flaps are
  unchanged, and the cab keeps its amber lights (the ask was
  the trailer).
- The edits returned RGB on white; transparency was restored
  with an edge-connected white key (hidden_files/
  key_livestock83.py — only border-connected near-white keyed,
  so the silver trailer survived) and both files were verified
  on a dark background before install. Originals:
  hidden_files/pre83-picker-pete-livestock.png,
  hidden_files/pre83-top-pete-livestock.png. Raws:
  hidden_files/livestock-redo83/.
- New top master 912×2400 (ratio 0.380 — the pete-livestock
  TRUCK_STACKS ratio is unchanged, so the smoke fractions
  stand). The MapLibre marker and the picker use these masters
  directly. The Google display's composed livestock sets
  (full / BIG / smoke / splits / smalls) must be recomposed
  from the new master by the #83 gen script — flagged in
  build83-checklist.md so the Google side doesn't ship the
  old amber version.
- ATTEMPTED, unproven until Austin's road test.

## Item 15 — Marker backward at nav start (REPEAT of the #81
## item; Austin-ordered fix, implemented in source AFTER the
## #83 build — NOT in the shipped #83 APK)
Evidence pair (Austin, Dec 18, 2026, 7:45 + 7:47 PM CT, on
#82, 0 MPH, Schreiber Foods): he entered the address, hit
navigate, and the rig rendered BACKWARD on the road
relative to the route — cab pointing back the way he came,
trailer rear leading.
~/workspace/user/files/Screenshot_20261218_194600_Hammer_Lane_Co_2_fpwz.jpg
~/workspace/user/files/Screenshot_20261218_194722_Hammer_Lane_Co_3_3rwc.jpg

**Correction, for the record:** an early read of the pair
suggested the marker had flipped 180° on its own between
shots. Austin corrected it himself: HE rotated the map
with his fingers between the two screenshots. There is NO
heading flip-flop symptom, and no such claim stands. In
both shots the one real symptom is the backward marker at
nav start.

**Why #81's fix did not hold (diagnosis from the code):**
#81 seeded the route's initial bearing into the
route-bearing state and the trailer headings at plan
time — but the facing ladder checks the saved last
heading BEFORE the route bearing (#68's parked rung:
stopped, the truck's own last real heading outranks the
line). Whenever Austin had driven in on any heading at
all — always — the seed never governed the cab. At
Schreiber he arrived facing one way and the route
departed the other, so the marker opened facing his
arrival heading: backward on the route.

**Fix (implemented in source Dec 18 evening, gates
re-run: tsc clean, lint 0 errors / 4 baseline warnings):**
a nav-start / standstill ROUTE LOCK at the top of the
facing ladder — while navigating and stopped or barely
creeping (<2 mph), the facing is the route bearing at
his position, which at route start is the route's
initial bearing (the #81 seed, kept current by the
projection). Both displays derive their marker rotation
from this one facing value, and the trailer was already
seeded to the same bearing, so the whole rig opens
straight along the route. Boundaries kept: #68's
parked-facing rule still governs whenever he is NOT
navigating, and the rolling ladder (live course vs
route bearing) resumes untouched the moment he rolls —
the blend back is the ladder's own rule. Nothing in the
frozen set (pinch / follow / Resume) was touched.

**Shipping status, plainly:** the #83 EAS build
(56c95e50) was submitted and FINISHED before these
screenshots arrived, and #83 runs exactly one build — so
this fix is NOT in the #83 APK Austin is about to
install. It is committed in source and rides the next
build, unless a second build is authorized. ATTEMPTED,
unproven until Austin's road test.
