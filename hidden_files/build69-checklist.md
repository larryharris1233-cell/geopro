# Build #69 checklist — Hammer Lane Co truck GPS app (GeoPro)

Austin's go: Dec 15, 2026 ~10:37 AM CT, after the full recap and the
start-now/wait choice — he said start. Scope is exactly the 5 items:
voice/TTS native fix, chrome pop-ups, startup stabilization, heading
(REPEAT), nav pinch zoom (REPEAT). Street View is NOT in this build
(Austin still owes the HaulPro key → EAS GOOGLE_STREETVIEW_API_KEY
step; the var is unset and the code already prefers it). Tennessee
stations shipped in #68. Firestore seeds remain Austin's steps.

EAS build: eb337483-9548-460a-9492-ee6150c62561 · cycle build 23 of
the Dec 7, 2026 – Jan 7, 2027 Starter cycle · profile preview ·
Android · status FINISHED · APK
https://expo.dev/artifacts/eas/zUZ4eeuTMnz1-qHR9aBw4zqR8BwooxvX8ogbuVQjSYI.apk
· 167,764,105 bytes · verified from the EAS build record only:
range GET HTTP 206 + PK header, Content-Range total matches the
full download byte-for-byte, zip integrity OK, and the shipped JS
bundle contains this build's new code (heading capture, zoom
branches, chrome-flip heartbeat).
Gates: tsc clean · lint 0 errors (4 warnings — the #68 baseline 3,
plus ONE new behavior-neutral exhaustive-deps warning on
persistRouteSettings, an artifact of item 2's flipCleanChrome
refactor: the function's body now calls another component-scope
helper, so the rule counts it as a dependency; its deps and
behavior are unchanged and the warning was left visible rather
than suppressed) · address suite 52 passes, failures exactly the
3 Lake City FL baseline (4a/4b/4c) · the expo-speech patch was
verified to apply cleanly to a pristine expo-speech@57.0.3
package and reproduce the edited native file byte-for-byte.

NOTHING below is claimed fixed from the build record. Austin's
road test decides every item; each entry states what was
attempted, what is proven (in code / in the build), and what
remains unproven.

## Item 1 — Voice/TTS: dead engine after activity destroy

Root cause (proven in #68 from the installed expo-speech 57.0.3
source): the Android TTS engine is a process-lifetime lazy
singleton; OnActivityDestroys shuts it down permanently while the
module keeps reporting READY — getVoices rejects, speak() is
silently dropped with no utterance callback (hence "Speak
failures: 0"), the ding survives (expo-av), close/reopen doesn't
cure it.

Attempted:
- Native patch via patch-package (patches/expo-speech+57.0.3.patch,
  applied on every install by the new postinstall hook): the
  engine is now rebuildable — a generation counter guards init
  callbacks, and OnActivityDestroys shuts the engine down AND
  resets it (instance nulled, state back to PENDING), so the
  next speak/getVoices builds a fresh engine instead of talking
  to a corpse.
- JS utterance watchdog in speak(): an utterance that produces
  no callback within 5 s (with one 5 s extension if the engine
  is genuinely busy speaking) is recorded as a voice failure,
  and recovery runs IN-SESSION — Speech.stop() + a voices probe
  (which forces the patched native rebuild) + one retry on the
  default voice. No app restart needed.
- Voice picker: a budget-exhausted load that resolves EMPTY
  (the native FAILED path resolves an empty list rather than
  rejecting) no longer "settles" with zero choices — it shows
  the load-failed state and re-asks on focus, instead of sitting
  on "Voices loading…" forever.
- A voice warm-up probe now runs at app open (see item 3), so a
  cold/latched engine is forced to initialize while the driver
  is looking at the open screen, not discovered mid-trip.

Proven: the patch applies cleanly to the pristine package and
the cloud build (whose install runs the postinstall hook —
patch-package fails the install when a patch doesn't apply)
finished. The watchdog/picker logic is in the shipped bundle.
Unproven: everything audible. Whether voices now survive an
activity destroy, whether the watchdog's recovery actually
restores speech mid-session, and whether voice names stay
loaded — only the road test proves these. If the voice still
dies, the voice-health record in More now distinguishes a
watchdog-detected dead utterance from an ordinary failure.

## Item 2 — Chrome pop-ups during nav

Mechanism (proven in #68): the prompt funnel (showWeighAlert)
un-hid ALL chrome on every prompt (build #33 design) and re-hide
needed ~19 s of quiet.

Attempted:
- The un-hide block is REMOVED from showWeighAlert, and the
  prompt-expiry timer no longer re-stamps the clean-map touch
  clock. Prompts render in the always-on top-left dock (verified
  in the render tree: the alert dock is NOT gated by the
  clean-hidden flag, and it floats in dash view too), so prompts
  stay fully visible without standing the chrome up.
- Every clean-chrome visibility flip now goes through one
  helper (flipCleanChrome) that stamps a source-tagged record
  (constants/diagnostics ChromeFlip): auto-hide, nav-end,
  clean-map-setting-off, map-tap. The stamp rides the nav
  heartbeat context and shows in More → diagnostics as "Last
  screen flip: buttons hid/showed · by <source> · <time>".

Proven: the funnel code path that un-hid chrome no longer
exists; the remaining flip sites are the four named ones.
Unproven: whether some OTHER path can still stand the chrome up
on the road (e.g. a state re-assert racing a flip). If it
recurs, the More readout and the heartbeat now name the source
instead of leaving it to inference.

## Item 3 — Startup stabilization (Austin's directive)

Research finding (code-proven): the open was a race — both map
displays are born at the whole-US view facing north; the startup
centering trusted ANY last-known fix (no age/accuracy check) and
flew there; the saved display choice could swap the whole map
component AFTER that flight (discarding it); the theme's starting
view reloaded the style whenever its load landed; no heading was
ever seeded; no voice probe ran at open.

Attempted:
- Settle gate: the centering move now waits for the route-
  settings load (which decides WHICH map renders) and the theme
  load, capped at 3 s so a storage stall can't hold the open
  hostage. The first camera move lands on the map that survives.
- Fix quality gate: a last-known fix counts only if fresh
  (≤5 min) and reasonably accurate (≤100 m when accuracy is
  reported); otherwise a live High-accuracy fix is taken, with
  the stale last-known kept only as a last resort.
- Jump, don't fly: the centering is now one instant jump at the
  final zoom instead of the 800 ms animated flight from the
  whole-US view — the first presented state is the settled one.
- Rolling-open heading seed: if the accepted fix carries a real
  course at real speed (>~5 mph), the map opens facing that way
  and the nav heading is seeded with it, so nav start doesn't
  snap from north. A parked fix carries no honest heading —
  north-up remains the truthful parked open; no direction is
  invented.
- Voice warm-up at open (item 1) removes the voices from the
  mid-trip surprise list.
- FIRST_LAUNCH_EPOCH bumped 65 → 69 (the file's own rule — it
  had not been bumped for #66–#68, so those builds' first
  launches recorded nothing; #69's will).

Proven: the sequencing and gates are in the shipped code; the
stand-down that protects a searched place / planned route /
live nav from the centering move is unchanged.
Unproven: the felt experience of the open. The gate removes the
display-swap discard and the stale-fix centering, but if his
phone still shows churn, the remaining candidates are the
theme style reload and the focus-effect reloads, which this
build deliberately did not restructure.

## Item 4 — Heading — REPEAT FAILURE (#68's fix failed its Dec 15 road test)

Road-test evidence (Dec 15, I-22, 67–69 MPH): at 10:30–10:31 the
map stayed north-up with the truck riding the LEFT EDGE after
RESUME; at 10:32 it flipped to correct heading-up by itself, no
input. #68's low-speed seams (course gate 3–5 mph band, parked
facing, stationary snap gate) are NOT touched by this build.

Research finding (code-proven): the bearing target is one
precedence chain — manual 'free' → manual 'north' snap → north
latch → live course — and through #68, ANY adopted zoom settle
could arm the 'north' snap, including the flag-free safety nets
adopting the follow driver's OWN post-RESUME ease settles (a
mid-ease camera read can sit >0.06 from the by-then-advanced
commanded zoom, and RESUME's ease is normally a zoom-OUT). That
produces exactly the observed state with no hand on the screen:
bearing eases to 0 and holds, while aheadCenter keeps shifting
the center along the live course — north-up map, truck on the
left edge. (The self-flip a minute later is NOT fully explained
by code alone; the candidates are a later settle releasing the
mode, a display remount, or the first gate-passing fix — which
is why this build ships the capture, below.)

Attempted — fix:
- The north snap can now be armed ONLY by a settle from a
  genuine gesture (the flagged gesture branches of the settle
  handlers). Tail and safety-net adoptions still hold the zoom
  exactly as before; they can no longer swing the bearing
  north. Austin's deliberate zoom-out→north gesture (#64) is
  preserved.

Attempted — diagnostics capture (as #68's checklist prescribed):
- Every CHANGE of the effective heading source is stamped
  (constants/diagnostics HeadingFlip): source (course /
  north-snap / north-latch / free / no-heading), GPS course,
  applied bearing, the map's real bearing, manual mode, latch,
  both zooms, which display. It rides the nav heartbeat and
  shows in More → diagnostics as "Last heading source: …".

Proven: the arming gate is in the shipped code; the capture
covers every source transition the follow driver makes.
Unproven: whether the north-snap-from-own-traffic mechanism was
THE cause on I-22 — it is the best-supported explanation, not a
certainty; the north latch (which RESUME deliberately does not
clear — it is his compass toggle, with its own lit indicator)
and the no-heading state remain possible contributors. If the
map sits north-up again, More → diagnostics now names the
source that held it, and the next fix starts from evidence.

## Item 5 — Nav pinch zoom — REPEAT FAILURE (#68's mechanism failed its Dec 15 road test)

Road-test evidence (Dec 15): free-drive pinch holds; while
navigating, pinch still snaps back to the follow spot. #68's
settle-event adoption is a race the follow driver can win: it
re-commands the camera every ~100 ms, and by the time a settle
handler reads the camera, the driver may already have dragged
it back inside the adoption thresholds — nothing is adopted,
the staged zoom takes the map home.

Attempted — a DIFFERENT mechanism (gesture-stream hold):
- The hold is now taken DURING the gesture: the region-change
  stream fires continuously while his fingers move, and the
  moment the streamed zoom disagrees with the driver's
  commanded zoom by >0.2 (beyond any ease step or conversion
  wobble), that level becomes the held manual zoom on the spot
  (notePinchStream). Follow is already suspended by the grab
  note on the same events, so the driver is not fighting.
  Context gates (a genuine gesture flag on MapLibre; a flagged
  gesture or follow-already-suspended on Google) keep the
  driver's own camera traffic from stream-adopting itself.
- The settle handlers remain as the refinement: their
  exact-read adoption replaces the streamed level with the
  camera's true resting zoom and consumes the stream stamp.
  If a settle adoption misses anyway, the map holds at his
  streamed level instead of snapping back to the staged zoom.
- RESUME still hands zoom back to auto (and now also clears
  any stream hold); free-drive pinch behavior is untouched.
- Every adoption decision is stamped (constants/diagnostics
  ZoomAdopt) with its branch — stream / ml-gesture / g-gesture /
  g-suspected / tails / safety nets / g-missed (a suspected
  pinch that never became a hold — the #68 failure signature) —
  plus the settled zoom and the driver's zoom it beat. It rides
  the heartbeat and shows in More → diagnostics as "Last pinch
  zoom: <branch> · held / NOT held · settled <zoom>".

Proven: the stream hold and the stamps are in the shipped
bundle; the settle branches are unchanged except their labels
and the item-4 arming gate.
Unproven: whether the stream hold fires reliably on his phone
on BOTH displays — the Google stream's zoom is read through the
latitudeDelta approximation (the stream carries no exact zoom),
so the held level there can sit a few hundredths off his exact
resting zoom until the settle refinement lands; and whether
some pinch shapes (very slow, or mostly-rotation) ever cross
the 0.2 disagreement line. The ZoomAdopt stamp will show which
branch held (or that it missed) on the next road test.

## Regression guardrails — held in code

#68 heading low-speed seams untouched · WEIGH chip top-left +
OPEN face untouched · back-button one-press exit untouched ·
OFF means OFF untouched · alert cards show only the card
untouched · truck low in frame in all themes untouched ·
nine-dots position untouched · guardian/heartbeat intact
(extended, not changed) · #68 state-border confirmation ledger
untouched · Street View code untouched (still waiting on
Austin's GOOGLE_STREETVIEW_API_KEY step).

## Austin's road test decides

Per item, the proof is on the road: (1) voices survive and, if
killed, recover mid-session without a restart; (2) no chrome
pop-ups while prompts fire — or the More readout names the
flip's source; (3) the open lands settled — truck centered, no
hunting; a rolling open faces travel direction; (4) no
north-up sit after RESUME — or the More readout names the
heading source that held it; (5) nav pinch holds at his level —
or the More readout names the branch that missed.
