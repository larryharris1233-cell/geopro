# Build #78 checklist — Hammer Lane Co (GeoPro)

Austin's go: "Start" — Dec 17, 2026, 12:44 PM ET, with the
explicit double-check ask: *"double check different languages
talking only English words stay on map. Talking in different
languages allowed."*

Standing language for every item below: each change is
ATTEMPTED, not proven. Austin's road test decides. Nothing
here is called "fixed" or "verified" — the gates at the
bottom are code gates (types, lint, the address suite), not
behavior proof.

## Item 1 — VOICE: why #77's restart never stamped, and the fix

Field evidence (Dec 17, 2026, 5:44 AM ET): Austin tried
different languages, the voice died, the "voice guidance is
not working" banner stayed up while the app kept navigating
home, and the diagnostics' last stamp read
"watchdog-dead · detected" — NO 'engine-restart' stamp
anywhere. Code audit found #77's machinery complete (the
expo-speech patch carries restartEngine in the JS build AND
the Kotlin module; map.tsx carries restartVoiceEngineOnce +
revalidateVoiceEngine) but the recovery path had two holes
that together explain the field evidence exactly:

(a) THE PROBE GATE. In speak()'s watchdog, the restart
    escalation only ran when the level-0 getVoices PROBE
    failed or still showed no voices. A getVoices probe can
    ANSWER — the engine lists its voices — while the speak
    path is still swallowing utterances whole. Then the
    probe "passed", no restart was spent, the plain
    re-speak died exactly like the first attempt, and the
    retry branch of the watchdog (isRetry) had NO restart in
    it at all: streak + banner + release was the end of the
    line. Dead end, silently.
(b) THE STAMP OVERWRITE. Even when a restart WAS spent and
    its recovery re-speak then died, that re-speak's own
    watchdog re-stamped plain 'watchdog-dead · detected' as
    the last diagnostics word — the 'engine-restart' stamp
    could never survive as the visible outcome.
(c) THE LANGUAGE SURFACE ITSELF. The exact surface Austin
    was tapping — the More tab's address-language pill (and
    the voice pill and the volume slider) — spoke its sample
    with a bare Speech.speak: NO callbacks, NO watchdog, NO
    health record. On a dead engine that sample fails in
    total silence, and nothing anywhere attempts a restart.

What changed:

- app/(tabs)/map.tsx — speak()'s attempt() now takes a
  LEVEL (0 first try, 1 retry, 2 post-restart final)
  instead of a boolean:
  - Level 0: unchanged (watchdog → probe → restart when the
    probe failed/still-dead → re-speak at level 1).
  - Level 1 (NEW): a retry that dies by watchdog now
    escalates to the full native restart itself. It stamps
    'engine-restart · watchdog-retry · voices-back-N' on
    success and hands the fresh engine ONE final re-speak
    at level 2; on failure it stamps
    'engine-restart · watchdog-retry · restart-failed' and
    takes the streak/banner tail (now a shared failOut()).
    A per-episode budget guards it: if any path spent a
    restart within the last 60 s (restartVoiceEngineOnce
    stamps lastWatchdogRestartAtRef on entry, whichever
    trigger called it), the retry stamps
    'watchdog-dead · retry-detected' and fails out instead
    of tearing the engine down twice in an episode.
  - Level 2 (NEW): the post-restart re-speak's death stamps
    'engine-restart · watchdog-retry · respeak-died' — the
    restart's outcome is the last diagnostics word, never
    buried under plain 'watchdog-dead' again.
  - The Kotlin restartEngine itself was re-read and is
    sound (engine reset + queue the promise on the fresh
    engine); no native change.
- app/(tabs)/more.tsx — the address-language pill's sample
  now goes through speakLanguageSample(): callbacks, a 4 s
  no-callback watchdog, failures recorded to the
  voice-health record, and ONE native restart on failure
  (stamped 'engine-restart · language-sample ·
  voices-back-N' / '· restart-failed', budgeted one per
  minute on this surface) with a single re-speak of the
  sample on the fresh engine. The voice-pill and
  volume-slider samples keep their old bare shape — noted
  here as known, deliberately out of this item's scope;
  the Test voice button already had the full recovery.

ATTEMPTED, not proven: whether the engine actually comes
back on Austin's phone — and stays back — is the road
test's call, same bar as #77 ("back and staying back").

## Item 2 — LANGUAGE DOUBLE-CHECK (Austin's explicit ask)

Verdict: AUDIT CLEAN — no code change needed, none made.
Every consumer of the addressLanguage pick is speech-side
only:
- map.tsx speak(): translateSpokenText() has exactly two
  call sites in the app, both inside speak paths (the road
  prompt and the More-tab sample); the TTS language tag and
  the per-language voice resolution hang off the same pick.
- The speech recognizer's language follows the pick
  (map.tsx, `language: recognitionLang`) — the mic only.
- The two pickers (map.tsx + more.tsx) write the option and
  speak a sample; their labels are fixed English strings
  plus each language's own name, by design.
- googleRouting.ts pins `languageCode: 'en-US'` on every
  Routes request, so the banner instruction text, step
  names, and every string derived from them are English no
  matter what is picked. No i18n library exists in the app;
  no screen string anywhere reads the language option.
So with any of the 8 languages selected: screen and map
text stay English; only the mic recognizer language and
the spoken output change. Named voices (Patty/Sandy/
Hadley/Henry) stay English-only; a non-English pick speaks
with the phone's system voice for that language (#77
design, kept).

## Item 3 — SWEPT DATA SHIPS + 'rest' BUNDLE WIRING

- data/truckStops.json already carried the swept 8,128
  stops (committed in the Dec 16 sweep, efc572f) and is
  imported directly by map.tsx and stops.tsx — the bundle
  the app reads IS the swept set. No change needed there.
- constants/poi.ts — the 'rest' category now reads its
  bundle the way 'stops' reads Overpass extras:
  data/restAreas.json (the sweep's 1,698 records) is
  imported as BUNDLED_REST_AREAS and exposed via
  bundledRestAreaPois() (same Poi shape, source 'bundled',
  restAreasOnly). withBundledRestAreas() merges bundled
  rest areas UNDER any live answer in all three fetch
  paths (fetchOsmPois, fetchOsmPoisBbox,
  fetchOsmPoisAlongRoute): live pins win; a bundled record
  is dropped when a live pin carries the same name within
  0.15 mi or any live pin sits within ~48 m. On a live
  ERROR the bundled-in-range answer is returned with
  error: null — applyOsmResult discards a result's POIs
  when its error is set, so surfacing the error there
  would have thrown the fallback away; the error surfaces
  only when neither source has anything in range. This
  matters most on the corridor path: the 5-mile rest-area
  announcement rides fetchOsmPoisAlongRoute, which is
  exactly the query that came back empty for the I-65
  Columbus IN rest area on Dec 16.
- Sweep resume (this build): the Columbus IN tile
  (39.0,-89.0) was fetched FIRST and landed — 169 elements
  checkpointed — the last owed truck tile (49.0,-89.0)
  landed too (truck tiles now 27/27), and four more rest
  tiles landed before the resume was cut off rather than
  let Overpass hold the build (rest tiles 41/60; 19 still
  owed, listed in sweep-2026-12-16.md's terms for the next
  sweep). Merged + polygon fix-up applied: restAreas.json
  grew 1,698 → 2,188 records; truckStops.json holds at
  8,128. One honest caveat: OSM's own data for the
  Columbus tile contains NO rest area on I-65 at Columbus
  proper (its Indiana records are the I-70 Plainfield /
  Greenfield areas and I-65's Lizton) — the rest area
  Austin passed Dec 16 looks like an OSM data gap, not
  just a fetch gap. The bundle + the #77 live-query
  widening are the defenses shipped; if OSM gains the
  record, the next sweep picks it up.

## Item 4 — LANE STRIP: interstate window 2.0 → 4.0 mi

- app/(tabs)/map.tsx — laneStripOn's interstate window is
  now 4.0 mi (Austin's ruling, Dec 17, 12:01 PM ET, after
  the SmartTruckRoute comparison: theirs lit at 0.4 mi
  while ours — window 2.0 mi — was still dark 4.0 mi out).
  Off-interstate window unchanged (0.5 mi). The strip is
  still the synthesized model it has always been — a wider
  window, not real lane data.

## Item 5 — TURN READABILITY cluster

(a) Stronger approach zoom — map.tsx stage table: the
    final stage's boost rises 3.8 → 4.4 and the 0.5-mi
    stage's 3.2 → 3.6, and the maneuver-visibility caps
    loosen to match (mid-stage margin 0.4 → 0.3 mi;
    final-stage margin 0.35 → 0.18 mi — at 120 ft of
    framing the final stage now solves ~17.3 against
    ~16.3 before, with the turn and ~950 ft past it still
    framed; the #63/#65 never-frame-the-turn-out
    principle is untouched). Only the two nearest stages
    changed; the far stages, the camera-follow machinery,
    pinch, and Resume are untouched.
(b) Marker on the line at turns — map.tsx: within 0.35 mi
    of the maneuver the route-snap band doubles
    (0.05 → 0.10 mi) and its accuracy gate loosens
    (50 → 80 m), so the route-snapped marker engages in
    exactly the stretch where the Dec 17 9:24 AM report
    had it sitting past the Whitestown Pkwy junction and
    off the line at 10 MPH. The leap guard and the #68
    stationary gate are unchanged. The course
    dead-reckoning branch additionally clamps its aim
    point to ≤90% of the remaining distance to the
    maneuver when a fresh (<5 s) maneuver distance
    ≤ 0.35 mi is on record (distRealRef, fed by the fix
    handler), so the marker can't glide past the junction
    between fixes. The snapped along-route branch already
    couldn't overshoot and is unchanged.
(c) Smaller icon at turns — 192 new small marker PNGs
    (0.7×, all four image sets × 3 densities × the 14
    truck makes; Pac-Man excluded by design; generated by
    hidden_files/gen_markers_small78.py from the full-size
    set). constants/navOptions.ts gains the five *_SMALL
    maps and a `small` parameter on all five marker
    getters (full-size fallback to the cascadia art when a
    small file is absent, same as the full-size chain).
    map.tsx renders the small set whenever the truck is
    navigating with a maneuver ≤ 0.3 mi out
    (markerSmallAtTurn), and NavTruckMarker additionally
    scales its spin group ×0.7 at turns as a backstop for
    any set without small art. Anchors are center /
    fifth-wheel, so the pin position stays exact — only
    the footprint shrinks. Normal size everywhere else.

## Item 6 — MIRRORED SATELLITE WORDS: DETERMINED, no code change

The huge mirrored lettering in the Dec 17 9:37 AM
screenshot (I-465 S near Speedway, IN) is BAKED INTO
GOOGLE'S SATELLITE IMAGERY TILES. Evidence, from the
screenshot itself: the lettering is enormous ground /
roof lettering at a facility west of the interstate,
photographed at an angle, blurred like the surrounding
roofs and lots, running UNDER the route line, the road
labels, and the truck marker, and mirrored only because
the ground text reads against the map's terrain rotation
— it is part of the photographed ground. The app has no
code path that draws ground text: components/
GoogleMapDisplay.tsx renders the Google tile layer plus
polylines, markers, and overlays, nothing else. Nothing
to fix in the app; the words will read differently (or be
gone) whenever Google re-flies that imagery.

## Item 7 — WHITESTOWN LIMIT CHIP stuck at 65

Root cause found in the #77 cross-check's data supply:
Google route steps carry `streetNames` ONLY when the step
instruction names a NUMBERED road — constants/
googleRouting.ts collects them via roadNamesInInstruction,
whose patterns are I- / US- / State-Road numbers only. A
"Whitestown Pkwy" step therefore has empty streetNames,
and #77's cross-check required step names non-empty AND
non-interstate before it could discard an interstate
limit — on a Google route that check could NEVER fire on
a named surface street, so the interstate trace match (65)
kept re-anchoring the #31 hold as a fresh good read and
the chip stuck. Fix (map.tsx): the logic inverts — while
navigating, an interstate trace match now STANDS only
when the route positively places the truck on an
interstate (the current step names one, or the stretch's
shield resolves to an interstate via
roadShieldForStretch); otherwise the limit is discarded,
the road is marked non-interstate, and BOTH the good-read
memory (speedLimitGoodRef) and the matched-road anchor
are cleared so the stale 65 can't re-anchor. The
surface-street OSM read then fills the chip as designed
in #31/#77. ATTEMPTED — the chip's behavior on Whitestown
Pkwy is Austin's road test to judge.

## Epoch

- constants/firstLaunch.ts — FIRST_LAUNCH_EPOCH 77 → 78.

## HARD FREEZE — untouched, as ordered

Pinch zoom, follow, and Resume mechanics: no edits. The
item-5 changes ride the existing stage table, snap gates,
and marker rendering only.

## Gates

- tsc: clean (0 errors).
- lint: 0 errors (27 warnings, all pre-existing style
  warnings in generated/legacy files).
- address-pin suite (suite54 via run_suite78_full.py):
  52 PASS / exactly the 3 known Lake City FL baseline
  failures (4a dist=0.178 mi, 4b dist=0.178 mi,
  4c dist=0.141 mi) — no new failures.
- Data counts after the sweep merge + fix-up:
  truckStops.json 8,128; restAreas.json 2,188 (was
  1,698). Truck tiles 27/27; rest tiles 41/60 (19 owed).
- GitHub backup (master only) + EAS: recorded in the
  build note appended to the road-test bug log.
- GitHub backup: snapshot commit 847f5a8 on master
  (force-updated from 5830dd2, readback verified — remote
  tree 6c0a4b6 == local HEAD tree). Local source commit
  8f3600c.
- EAS build: ed6762b1-596c-4a27-aa4d-ef032e201ce5,
  FINISHED, cycle build 32. APK (URL taken ONLY from
  `eas build:view --json`):
  https://expo.dev/artifacts/eas/RjpRx_HZjnWf1ZxWEQzA9_1j3mIUDQyNndSJHA2X-GU.apk
  — verified: range GET HTTP 206, PK header, 202,212,913
  bytes.
