# Build #70 checklist — Hammer Lane Co truck GPS app (GeoPro)

Austin's go: Dec 15, 2026 ~1:02 PM CT ("Lets rebuild. Its
stuck.") — spoken while stuck on #69's frozen resume card.
Scope is exactly the 2 items: (1) the shutdown — top priority,
with persistent crash capture; (2) the frozen resume card.
Street View is NOT in this build (Austin still owes the
HaulPro key → EAS GOOGLE_STREETVIEW_API_KEY step; the var is
unset and the code already prefers it). Tennessee stations
shipped in #68. Firestore seeds remain Austin's steps.

EAS build: cd9cac63-a020-48de-a413-29012084b685 · cycle build 24
of the Dec 7, 2026 – Jan 7, 2027 Starter cycle · profile preview ·
Android · status FINISHED · APK
https://expo.dev/artifacts/eas/uZydCqqxBDtQfCQsd50w2I5tFQWBEw18ew5SmgQGl1s.apk
· 167,774,369 bytes · verified from the EAS build record only:
range GET HTTP 206 + PK header, Content-Range total matches the
full download byte-for-byte, zip integrity OK, and the shipped
JS bundle contains this build's new code (crumb / session-life /
fatal-error storage keys, the "Last session trail" readout, the
error-boundary fallback).

Gates: tsc clean · lint 0 errors (4 warnings — the #69 baseline:
3 pre-existing + the behavior-neutral persistRouteSettings
exhaustive-deps warning from #69's refactor; nothing new) ·
address suite 52 passes, failures exactly the 3 Lake City FL
baseline (4a/4b/4c).

NOTHING below is claimed fixed from the build record. Austin's
road test decides every item; each entry states what was
attempted, what is proven (in code / in the build), and what
remains unproven.

## Item 1 — The shutdown (TOP PRIORITY) + persistent crash capture

The thread, honestly: abnormal closes on Dec 14 (11:20 / 11:33
/ 11:44 AM, 3:14:33 PM, ~7:09 PM) and Dec 15 (11:50:05 AM,
after an 8-minute #69 session) — and #63's guardian/heartbeat
never root-caused any of them. The #69 fatal session's own
diagnostics showed a HEALTHY session (voice working, 474
voices, 0 failures; chrome flip = auto-hide 11:42:35; heading
source = course 11:42:38; last JS-alive stamp 11:50:26) and
then silence. No fatal JS error has EVER surfaced in the error
history after a field shutdown.

What the hunt established (code-proven):
- The existing capture had three structural gaps. (a) A fatal
  JS error's record is an async AsyncStorage write racing the
  process teardown — if the death is a fatal JS error, the
  record can lose the race; if the death is native (map /
  camera / module), JS capture sees nothing at all. Either
  way the evidence came back empty, which is what happened
  every time. (b) The error history is capped at 5 and the
  last-error record is overwritten by ANY later error — the
  relaunch's own benign notes could push a fatal record out
  before More was ever opened. (c) The heartbeat only stamps
  while NAVIGATING (~1/min), so a death off-trip left no
  trace, and even on-trip nothing recorded what the app was
  DOING in its final minute — only that it had been alive.
- No single mechanism (native crash, JS fatal, memory kill,
  guardian interaction) can be proven from here. This build
  therefore does NOT claim a root cause. It fixes the
  provable gaps, hardens the one death class that is fixable
  in JS (render throws), and makes the NEXT close — if there
  is one — name its context.

Attempted:
- BREADCRUMB TRAIL (constants/diagnostics): a persisted ring
  of the last ~30 significant events — launch, nav-start,
  nav-end, a heartbeat crumb every minute of nav, AppState
  moves during nav, window resizes during nav (the Activity-
  recreation signal), camera-watchdog interventions (all
  three: bearing tripwire, Google camera-reality, out-of-
  frame marker remount — the remount path the #57 crash
  audit ranked a shutdown suspect), voice failures, resume-
  card events (offer / tap / dismiss / failed), JS errors,
  and boundary catches. Routine crumbs persist on a 4 s
  throttle; the kinds that can be a dying session's last act
  (launch, fatal-js, boundary, nav-start, resume-tap)
  persist immediately. The trail is per-session: at launch
  the stored trail becomes the PREVIOUS session's and a
  fresh one starts.
- SESSION LIFE RECORD (constants/diagnostics): one record
  per process — startedAt, lastSeenAt (touched on the
  guardian's minute tick), cleanEnd. The back-button exit
  (constants/appExit) is the ONLY writer of cleanEnd=true.
  On launch, a previous life with cleanEnd=false and a stale
  lastSeen is recorded as "Previous session ended without a
  clean exit," NAMING THE DEAD SESSION'S LAST BREADCRUMB —
  the note now says what the app was last doing, not just
  when it stopped. This widens #63's nav-only detection to
  every session; when the heartbeat already explained a
  death, the generic note stands down (no double record).
- FATAL-ERROR DEDICATED KEY: fatal errors are additionally
  written to geopro.fatalError.v1, read back in preference
  to the general last-error record when newer — a fatal can
  no longer be pushed out of view by benign relaunch notes.
- GLOBAL HANDLER: stamps a 'fatal-js' / 'js-error' crumb
  synchronously BEFORE the async error record and before
  chaining to the previous handler, so the trail carries the
  event even if the record's write loses its race.
- ERROR BOUNDARY (components/AppErrorBoundary, wired around
  the root navigator in app/_layout): the app previously had
  NO error boundary anywhere; a render/lifecycle throw in
  the 23k-line Map screen (or any screen) tore the tree down
  with the process at its mercy. A throw now lands on a
  recorded fallback ("Something went wrong" + one Restart
  button that remounts the tree), is persisted as FATAL with
  its stack, and is crumbed. The trip survives in the nav
  session record, so the resume offer restores it after a
  restart.
- More → diagnostics shows the new evidence: "Last session:
  ended cleanly / ended WITHOUT a clean exit · last seen …"
  and "Last session trail: kind HH:MM:SS → …" (last 10
  crumbs of the previous session).
- FIRST_LAUNCH_EPOCH bumped 69 → 70 (the file's own rule —
  the survival audit records against the new build).

Proven: all of the above is in the shipped code and bundle;
the capture paths are the same AsyncStorage machinery the
existing records already use successfully on-device.
Unproven: EVERYTHING about the deaths themselves. Whether
the closes are native (in which case the trail brackets them
but cannot name the native cause — no JS capture can), a
fatal JS error whose record lost its race (the crumb +
dedicated key now address exactly that), or render throws
(the boundary now converts those into recoverable, recorded
events). If #70 still closes on the road, the More readout
after relaunch — last session line + trail tail — is the
evidence the next pass starts from, and it will show the
app's final minute instead of a blank.

## Item 2 — Frozen resume card

Field facts (Dec 15, #69): after the 11:50 AM close, the
relaunch showed "Trip didn't finish — Resume to 3500 South
Corporate Parkway?" and Austin's taps did NOTHING ("Frozen
nothing happens"). He reached More a minute later, so either
he force-closed and relaunched, or the tab bar (a different
tree) worked while the card's own Pressables never fired —
the dismiss handler's FIRST act was a state clear, so a fired
handler would have removed the card; it never fired.

Mechanism (honest): not provable from here. The card was a
plain in-flow View inside the top-left stack (zIndex 16),
underneath every later absolute layer in the render tree
(search layers zIndex 31/32, status strip zIndex 80, bottom
docks, dash overlay); a transparent sibling over the card's
area eats its touches while leaving it fully visible. Launch-
time JS saturation starving press handling is the other
candidate. The fix is structural, so it holds under either:

Attempted:
- The card now renders in a React Native MODAL (its own
  native window on Android, above every in-tree layer),
  gated exactly as before (offer exists + no trip live). The
  backdrop is deliberately NOT pressable — a stray tap can
  never silently drop his trip.
- BOTH exits clear the visible state FIRST, before any work
  that could throw. Dismiss (✕, the new "Not now" button, and
  the Android back button via onRequestClose — the Modal's
  own back handling consumes the press before the tab
  layout's exit handler, the same consumption rule as every
  other pop-up) does nothing but state clears + a storage
  clear.
- RESUME runs through acceptResumeOffer: card dismissed
  first, resumeTrip wrapped in try/catch. If the restore
  itself throws, the error is recorded, the stored session
  is cleared (a broken record can't re-offer itself on every
  launch), and the driver is told plainly via the alert line.
- The crash-note text on the card is capped at 5 lines so a
  long diagnostics string can never push the buttons off
  the card.
- Resume events are breadcrumbed (offer / tap / dismiss /
  failed) — a recurrence now leaves its own evidence.

Proven: the Modal + hardened handlers are in the shipped
code; the in-stack card block is removed (no second copy can
render).
Unproven: on-device behavior — whether the Modal card
answers taps on Austin's phone after a real abnormal close
is a road-test fact, and whether the original freeze was
overlay interception vs JS saturation stays unproven (the
fix covers both, which is why it was built that way).

## Regression guardrails — held in code

#69's voice native patch + utterance watchdog + picker
settle fix untouched · chrome flip source stamps + prompt
funnel never un-hiding chrome untouched · startup settle
gate / jump centering / heading seed / voice warm-up
untouched · heading gesture-only north-snap arming +
heading-source capture untouched · nav pinch gesture-stream
hold untouched · #68 low-speed heading seams + state-border
confirmation ledger untouched · WEIGH chip top-left + OPEN
face untouched · back-button one-press exit untouched (the
Modal's back consumption follows the same panel-first rule
the #65 exit design already uses) · OFF means OFF untouched
· alert cards show only the card untouched · truck low in
frame untouched · nine-dots position untouched ·
guardian/heartbeat intact (extended with crumbs + session-
life touches, not changed) · Street View code untouched
(still waiting on Austin's GOOGLE_STREETVIEW_API_KEY step).

## Austin's road test decides

Per item: (1) the app stays running — or, if it closes
again, the relaunch's More → diagnostics "Last session"
line + trail tail name the final minute (and a render-throw
death now lands on the boundary's Restart screen instead of
killing the app); (2) after any abnormal close, the resume
card's RESUME, ✕, "Not now", and back button all answer —
the card can never be a dead end again.
