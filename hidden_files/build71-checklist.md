# Build #71 checklist — Hammer Lane Co truck GPS app (GeoPro)

Austin's go: Dec 15, 2026 ~1:58 PM CT, in his words: "When
I'm navigating and I touch the screen to move it around, to
zoom out or zoom in, it needs to stop wherever I zoom at —
because it doesn't want to stop, it wants to navigate
somewhere else. That needs to be fixed." Scope is exactly
ONE job: nav manual camera control. This is a REPEAT
failure — the nav pinch / follow-reclaim thread has now
failed road tests on #67, #68, #69 and #70; #71 attacks it
with a different structure (a manual-control session plus a
self-command ledger), not another threshold. Street View is
NOT in this build (Austin still owes the HaulPro key → EAS
GOOGLE_STREETVIEW_API_KEY step; the var is unset and the
code already prefers it). Firestore seeds remain Austin's
steps. Build #70's flight recorder is untouched.

EAS build: 4526c470-311c-40de-8241-b5eefd744f3d · cycle
build 25 of the Dec 7, 2026 – Jan 7, 2027 Starter cycle ·
profile preview · Android · status FINISHED · APK
https://expo.dev/artifacts/eas/QDDaRhOUWIVTgiwxp-KLUfiNl3FbMsiKRbBMjh_Bn0o.apk
· 167,775,541 bytes · verified from the EAS build record
only: range GET HTTP 206 + PK header, Content-Range total
matches the full download byte-for-byte, zip integrity OK,
and the shipped JS bundle contains this build's new code
(the 'stream-self' / 'manual-cam' / 'g-pan' / 'ml-pan'
stamp literals). One process note: the submission's local
waiter process was killed by a runtime restart mid-build;
the build itself was confirmed on the EAS record (same
commit c4b2824) and polled to FINISHED from the record — no
duplicate was submitted.

Gates: tsc clean · lint 0 errors (4 warnings — exactly the
#69/#70 baseline: require-import, persistRouteSettings +
startTripWatch exhaustive-deps, unused geocodeAddress;
nothing new) · address suite 52 passes, failures exactly
the 3 Lake City FL baseline (4a/4b/4c).

NOTHING below is claimed fixed from the build record.
Austin's road test decides every item; each entry states
what was attempted, what is proven (in code / in the
build), and what remains unproven.

## The one job — nav manual camera control

Road-test facts carried in (#70, Dec 15, 1:48–1:58 PM CT):
free-drive pinch/pan is PERFECT (holds wherever he leaves
it — that path is untouched by this build). While
navigating: pinch in/out, let go → the camera moves around
on its own. RESUME loop: tap RESUME → auto zoom re-engages
→ ~2 s later the RESUME chip is back with NO screen touch
(Austin confirmed the timing and the no-touch detail, and
confirmed the read that the app was misreading its own
camera moves).

Mechanisms (code-proven in the #70 tree before this build
— the diagnosis recorded in road-test-bugs.md, verified
against the source):
- resumeAutoZoom cleared the manual zoom but NOT
  pinchSuspectedAtRef (3 s window) or lastPinchSettleRef,
  and stamped no record of its own ease. After RESUME the
  follow driver eased camZoomRef toward the staged target
  at 0.08/tick; a settle read mid-ease (async getCamera)
  could disagree with the by-then-advanced camZoomRef by
  >0.06, so the flag-free g-safetynet branch — or a still-
  live g-suspected stamp — adopted the app's OWN ease as a
  manual zoom → RESUME chip back in ~2 s, no touch. The
  region-stream twin: the suspicion branch fired on the
  ease's own region events, suspended follow, and the
  gesture-stream hold then adopted the ease mid-stream.
- notePinchStream set manualZoomRef but never synced
  camZoomRef and never cancelled the 5 s auto-follow timer,
  so when follow re-engaged the driver eased from the OLD
  camZoom toward the streamed level — movement after his
  fingers lifted.
- Structurally: an adopted pinch kept position FOLLOW
  running at his zoom (#63 design) and a grab only paused
  follow ~5 s (#19) — the nav camera program was never
  actually cancelled, so it always reclaimed the camera.

Attempted:
- MANUAL CONTROL SESSION (new manualControlRef +
  enterNavManualControl): any genuine manual input during
  nav — a flagged gesture settle, the gesture-stream hold,
  or a plain grab (pan/rotate) — enters a session that
  CANCELS the nav camera program: driveFollowCamera stands
  down entirely (explicit gate, on top of follow being
  suspended), so no follow recentering, no turn/speed
  zoom, no ahead-center shifting, no bearing commands. The
  #19 5 s auto re-center during nav is REMOVED — a grab is
  a session entry now, not a pause. The camera stays
  exactly where he leaves it until RESUME (or trip end).
- SELF-COMMAND LEDGER (new lastSelfCamRef, stamped in
  camJumpTo / camFlyTo — the only shims the nav camera
  paths use — plus selfExplainsZoom): every app-commanded
  move is on record with its zoom and time. The unflagged
  inference branches can no longer classify a reading the
  ledger explains (fresh <1.5 s and within 0.35 of the
  commanded zoom): the Google suspicion branch vets before
  stamping/grabbing, notePinchStream refuses unflagged
  self-explained frames ('stream-self' stamp), and
  noteNavZoomGesture — the adoption choke point — refuses
  any unflagged self-explained settle, stamping it
  '<branch>-self' (adopted=false). Flagged gestures are
  never gated: a native gesture flag is believed outright.
- RESUME SCRUBBED (resumeAutoZoom): clears
  pinchSuspectedAtRef and lastPinchSettleRef (they survived
  RESUME through #70), clears the stream hold and the
  driver's camera memory, and re-engages follow explicitly
  (a manual session suspends it). Stamps a 'resume'
  ZoomAdopt record and a 'manual-cam' crumb. The ease that
  follows a RESUME tap is ledger-stamped self traffic on
  every tick, so the loop's fuel is gone at both ends.
- STREAM HOLD SYNC: notePinchStream now routes through
  enterNavManualControl, which syncs camZoomRef to the
  streamed level on entry and kills the grab timer for
  good — no post-release ease from a stale value.
- EXPLICIT COMMANDS END SESSIONS CLEANLY: the Follow
  button and the locate-me takeover now clear manual
  control + the inference stamps before re-engaging (the
  locate tap would otherwise have read as dead — its own
  driveFollowCamera call stands down on the manual gate).
  A held zoom survives a Follow tap (the #63 contract);
  a pan-only session's chip clears with it.
- TRIP BOUNDARIES: startNav and stopNav reset manual
  control and both inference stamps (resumeTrip funnels
  through startNav). FIRST_LAUNCH_EPOCH bumped 70 → 71.
- NORTH SNAP PRESERVED AS A ONE-SHOT: the #64 deliberate
  zoom-out → north ruling and the #69 gesture-only arming
  are untouched in their logic; since the follow driver no
  longer runs during a manual session, the arming gesture
  now commands the single swing itself (camFlyTo bearing 0,
  300 ms — one commanded move that ends, not the program).
  Its settles carry no zoom change and are ledger-stamped
  self traffic. The 'north' → 'free' rotation release is
  unchanged bookkeeping.
- INSTRUMENTATION EXTENDED, NOT REPLACED: the ZoomAdopt
  stamp gains branches g-pan / ml-pan (grab entries),
  stream-self and '<branch>-self' (suppressed self
  classifications), and resume; manual sessions also leave
  'manual-cam' crumbs in the #70 breadcrumb trail. The
  g-missed stamp no longer fires when a session is already
  held. More → diagnostics "Last pinch zoom" reads the new
  branches verbatim.

Proven: all of the above is in the shipped code and
bundle; gates are green; the free-drive path is untouched
(every new gate and the session itself are nav-only —
noteNavMapGrabbed / notePinchStream / noteNavZoomGesture
all still no-op without a live trip).
Unproven: everything on the road. Whether the ledger's
1.5 s / 0.35 band matches the real lag of the async camera
reads on Austin's phone; whether a genuine unflagged pinch
always escapes the self band as fast as the code assumes;
whether the one-shot north swing reads the same as the old
driver-eased snap; and whether some fourth mechanism (a
native camera reset, a display remount) also feeds the
reclaim — if the camera still moves after his fingers lift,
the ZoomAdopt stamp in More now names the branch that
fired (or a '-self' suppression that shouldn't have), and
the 'manual-cam' crumbs bracket the session.

## Regression guardrails — held in code

#70 flight recorder (breadcrumbs, session-life, fatal key,
error boundary) untouched · #69 voice native patch +
watchdog + picker settle fix untouched · chrome flip
stamps + prompt funnel never un-hiding chrome untouched ·
startup settle gate / jump centering / heading seed /
voice warm-up untouched · #69 heading-source capture +
gesture-only north-snap ARMING untouched (the snap's
delivery is the one-shot above) · #68 low-speed heading
seams + state-border confirmation ledger untouched ·
WEIGH chip top-left + OPEN face untouched · back-button
one-press exit untouched · OFF means OFF untouched ·
alert cards show only the card untouched · truck low in
frame untouched · nine-dots position untouched · the
locate-me manual-zoom-at-18.5 contract untouched (it now
also exits a manual session first, per above).

## Austin's road test decides

While navigating: (1) pinch in or out and let go — the
camera must not move at all afterward; (2) pan the map
away from the truck — it must stay there, RESUME chip up,
until he taps RESUME; (3) tap RESUME once — follow
re-engages and the chip must NOT come back on its own
(the ~2 s loop); (4) a deliberate pinch-OUT still swings
the map north once. If any of these fail, More →
diagnostics "Last pinch zoom" names the branch — send
that line with the report.
