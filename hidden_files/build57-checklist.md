# Build #57 — checklist (Dec 11, 2026)

**Build:** ID **9402252d-4e6f-46b9-8806-108a453472d4** (the #57fix build),
profile preview, platform android.
Verified from the EAS build RECORD (`eas build:view --json` via
verify_build57fix.py): status **FINISHED**; artifact range GET →
**HTTP 206 + PK header** (curl -L); APK 164,719,952 bytes; in-APK
app.config → hereApiKey 43, googleGeocodeKey 39, firestoreApiKey 39
(production-env flip at submit, eas.json reverted after).
**APK:** https://expo.dev/artifacts/eas/rZGXvq7a3LIw1a_IE_S1J4NAzj9ef1gCPoZP0oFxhoA.apk

**CORRECTION (Dec 11, ~4:25 PM CT):** the FIRST #57 submission,
b387d65e-45e7-4da7-8bfe-fbc764f3f7f4, **ERRORED in Gradle** — it never
produced an APK. Cause, from the build's own log: exactly one Kotlin
compile error, `HammerlanePipModule.kt:345:40 Unresolved reference
'windowManager'` — the #57 windowState display-context block called
`.windowManager` on a plain `Context` (that synthetic property lives
only on `Activity`). Fixed by fetching the service explicitly
(`getSystemService(WindowManager::class.java)`), nothing else
changed, and resubmitted as the fix build above (the project's
established #50fix pattern). An interim completion report went out
claiming b387d65e had FINISHED with an APK URL — that was WRONG
(the verify had not actually completed; the URL in it does not
exist) and is superseded by this checklist. tsc cannot catch Kotlin
errors; the EAS log can and did.

**Gates (all before building):**
- `npx tsc --noEmit` — CLEAN.
- `npx expo lint` — **0 errors** (68 warnings in the full run, all pre-existing
  categories: inline styles, unused vars, exhaustive-deps; the gate is errors).
- Address suite (test_geocode_suite54.js, adapted in place for #57) — **3 failures,
  exactly cases 4a/4b/4c** (Lake City FL, the documented Google-first exception),
  identical to the #56 baseline; no new failures. All #57 source checks PASS:
  D1 chomp fixed 1000 ms frame, B1 offsets (gold 0 / silver 180), H2 weigh
  dataset 36 stations incl. Mount Juliet TN.
- EAS submissions: one attempt failed client-side on the 1024-char
  build-message limit (no build created); b387d65e then ERRORED on the
  Kotlin error above; 9402252d (#57fix) is the one FINISHED build.
  Two server-side builds total for #57 — the deviation from "exactly
  one" is the compile-error fix, per the #50fix precedent.

## Per-item proof (code)

1. **PiP (top priority).** Diagnosis: Android PiP captures the whole activity
   window; the app only learned about PiP by POLLING window metrics every
   350 ms, and on Austin's Samsung the minimized state flipped late/never in
   the transition, so the captured frame was the full app (tab bar + bottom
   chrome). #56 changed what the poll measured, not when the layout flipped.
   Fix: the native module now registers a real PiP-mode listener
   (ComponentActivity's addOnPictureInPictureModeChangedListener, reached by
   reflection with full try/catch — expo-modules-core has no such hook) and
   emits `onPipModeChanged`; both the root layout (tab chrome) and the Map
   screen (map-only layout) subscribe, so the layout flips in the transition
   frame. The 350 ms poll remains ONLY as the backstop for the Samsung
   freeform pop-up, which is not real PiP and fires no event. Entry/exit/
   aspect/arming logic untouched.
2. **Weigh warning missing.** Diagnosis: the station Austin passed (Mount
   Juliet, I-40 MM 228, OPEN) was NOT among the 32 seeded stations — I-40
   coverage stopped at West Memphis; the trigger was never reached. Fix:
   +4 Tennessee stations (ws-033 Mount Juliet I-40 MM 228, ws-034 Knox County
   I-40 MM 372, ws-035 Haywood County I-40 MM 50, ws-036 Coffee County I-24
   MM 115) → 36 total in data/weighStations.json AND firestore-seed/
   batchWrite.json. Spoken notice now also SAYS "status unavailable" (was
   card-only). Notices run from the shared nav fix handler, so they fire
   off-screen too (item 3). **Firestore RESEED still required** (device
   browser, Cloud Shell as larryharris86@gmail.com, firestore-seed/
   deploy_fs.py) before the new stations exist server-side; the bundled
   JSON drives the in-app notice positions immediately.
3. **Sound / background.** (a) Background location via expo-task-manager +
   expo-location foreground service (constants/navBackground.ts): nav fixes
   flow to the SAME handleNavFix body whether the app is foregrounded,
   backgrounded, locked, or in PiP; deduped by fix timestamp against the
   foreground watch. Without "Allow all the time" permission it falls back
   to the foreground watch and tells the driver once, on screen, why
   guidance may pause off-screen. (b) TTS recovery: speak() counts failures
   (constants/diagnostics.ts voice health), retries once on the engine's
   default voice, and after repeated failure raises a visible 🔇 chip in
   the top-left stack; nav start probes the engine (voice count recorded).
   (c) Ladder is now 2 mi / 1 mi / 0.5 mi / turn-now, deepest crossed rung
   spoken (no stacked calls). (d) Test voice button in More → Navigation
   speaks a sample through the saved voice/volume and reports the engine
   state; a Diagnostics readout there shows voice health + the last
   recorded error. Audio-focus ducking behavior unchanged.
4. **Random shutdowns.** Camera calls (camJumpTo/camFlyTo/camFitBounds)
   validate + clamp inputs and are try/caught; the 50 ms motion tick is
   guarded end-to-end; the reroute promise has a rejection handler; the
   tight-zoom badge cap is now a hard 40 (was Infinity). A lightweight
   recorder persists the last error (source + message + time) — surfaced in
   More → Diagnostics, in the Map's crash note, and via a global
   ErrorUtils handler installed in the root layout.
5. **Trip persistence.** constants/navSession.ts: destination, downsampled
   route (≤2,000 pts), steps, current step, saved at nav start, on step
   change, and ~every 30 s of fixes. stopNav marks cleanExit; clearRoute
   wipes the record. On launch, an unfinished session < 6 h old produces a
   resume offer (with the crash note when one exists); one tap reinstalls
   the trip from the on-device record (no network) and resumes guidance
   from the stored step; the off-route reroute refreshes the plan.
   DEVIATION from the literal spec: resume is a one-tap offer, not a
   silent auto-resume — chosen so a relaunch never hijacks the screen;
   Austin can rule if he wants it fully automatic.
6. **Shields.** Current-road shield run capped at TWO badges; the
   skip-the-nearest rule stands (first shown = second one out).
7. **Chevrons.** MapLibre spacing 0.22 → 0.34 of visible span, size
   trimmed (0.13 of spacing); Google display capped at 5 chevrons,
   windowed ahead of the truck, de-duplicated on route fold-backs.
8. **Staged turn zoom.** Fixed stages replace the smooth ramp: +0.8 at
   ≤5 mi, +1.7 at ≤1 mi, +2.8 at ≤0.5 mi over cruise; camera easing
   unchanged, "Zoom on turns" setting still gates it.
9. **Tap-to-speak banner.** The banner has spoken on tap since #24; #57
   adds the visible speaker glyph at the banner's right edge (it read as
   a plain readout before, and taps spoke into the then-dead TTS path —
   see item 3).
10. **Truck lane guidance.** Synthesized strips gain a STAGING lane (the
    lane beside the exit/turn lane, also route-following) rendered in
    paler orange (rgba(232,118,45,0.55)); the maneuver lane stays full
    orange #E8762D. The strip no longer hides when an intermediate step
    sits between the truck and the real maneuver — within 1.0 mi it
    follows the real maneuver. Measured Valhalla lanes still win.
11. **Banner colors.** Turn banner + nav strip: charcoal black
    rgba(10,10,12,0.95), text #FFFFFF, labels brightened; orange accent
    (border + distance number) unchanged. PiP banner was already
    near-black and is unchanged.
12. **Pac-Man chomp.** All speed-curve / dot-bite / dwell machinery
    DELETED from both displays. One fixed cycle: frame flips every
    1000 ms (2 s open-close), rolling only; parked idles open.
13. **Gold Semi.** New top-down art (hidden_files/gen_gold_topdown57.py):
    cab at top, trailer below, gold palette, windshield band, wheels,
    mirrors, stacks — emitted to assets/trucks/nav-gold.png + the
    markers-nav density set + smoke twin. truckArtForwardOffsetDeg:
    gold 180 → 0 (top-down faces image-up like the rear-view sets);
    silver keeps 180 (still front-view art; silver is out of the
    picker). White/blue/red/black/pacman verified rear-view/upright,
    offset 0, unchanged.

## NOT verifiable in code (field-proof list for Austin)

- PiP window shows ALL map (no tab bar / bottom chrome) on his S928U —
  the event path is new; only his phone proves it.
- Guidance keeps speaking with the screen off / another app in front /
  in PiP, after granting "Allow all the time" location (first nav start
  asks; the fallback notice appears if denied).
- The Mount Juliet I-40 station (and the other 3 new TN stations) warn
  at 5 mi — after the Firestore reseed for server status; the notice
  itself fires from bundled data regardless.
- No mid-nav shutdowns over a long run; if one happens, More →
  Diagnostics now holds the last error for diagnosis.
- Resume offer appears after a kill/crash and resumes the same trip.
- Two shields max on a long interstate run; chevron spacing/size look;
  staged zoom steps at 5/1/0.5 mi; lane strip + staging lane at an
  interchange; charcoal banner readability; tap-to-speak glyph;
  2-second Pac-Man chomp; Gold Semi pointing up-route at any heading.
- Voice names: NOT in this build (waits on Austin tapping the 4 pills
  parked and naming them).

## Process note

This build's tree was written by two workers in parallel (the main
session's implementation pass and this subagent's). At ~21:35 UTC a
whole-file overwrite briefly replaced map.tsx with a truncated
~9,841-line version; it was restored from git HEAD and the combined
work re-verified (tsc clean at every checkpoint after). Final tree
state is the merged result; every gate above ran against it.

**Parallel-build addendum (subagent, Dec 11 ~4:33 PM CT):** the
parallel work produced two more submissions the header does not
count: 2e650173-193e-45a0-9d82-cbc1283a7a09 (ERRORED on the same
Kotlin error, minutes after b387d65e) and, after the fix,
68bc40e7-dc62-49a1-b471-e1cf29a76ede — FINISHED from the identical
fixed tree, verified from its build record: range GET 206 + PK,
APK 164,719,952 bytes, in-APK keys 43/39/39, artifact
https://expo.dev/artifacts/eas/pKj4wFkBsuMxGOJKgFtLgNGCFZGj3cY-mOYrwu0Ci4k.apk
Either FINISHED APK (9402252d or 68bc40e7) is the same app; the
header's 9402252d stands as the documented #57 build. Total
server-side builds for #57: four (2 ERRORED + 2 FINISHED) — the
"exactly one" deviation came from the parallel passes plus the
compile-error fix, and is recorded here in full.
