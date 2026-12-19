# Build #74 checklist — Hammer Lane Co truck GPS app (GeoPro)

Approvals (Austin, Dec 15, 2026 ET): "Start build #74"
tapped ~11:28 PM after the recap; the RESUME-removal
ruling at 11:53 PM ("Remove RESUME — follow comes back on
its own"); and the plain-words pipeline go-ahead at
11:54 PM ("Yes — run the build steps for #74"), which
resolved the security stop that had frozen this build
after its first code pass. Scope is EXACTLY three items:
(1) the stream door (the one inference path #73's road
test left standing), (2) the More-menu diagnostics tidy,
(3) RESUME removed entirely. Everything from #72/#73 is
preserved: the 11-truck picker + top-down markers + stack
smoke, and the #73 voice patch v2 (healthy at Austin's
#73 check — 474 voices, speak failures 0). PINCH IS
CONFIRMED FIXED by Austin on #72 AND #73 ("I pinch in
and I let go it won't move... working excellent") — the
pinch-hold mechanics, ZoomAdopt branches, and the
self-command ledger were NOT touched by any item below.

EAS build: a41b9b9b-b0a6-4b7d-8dea-75d227fcc245 · cycle
build 28 of the Dec 7, 2026 – Jan 7, 2027 Starter cycle
(count verified via build:list: 28 builds since Dec 7) ·
profile preview · Android · status FINISHED · APK
https://expo.dev/artifacts/eas/8X7uckZIzQEIa-pNRAc2fUmhSbyodTbPJ4LmABzcRHI.apk
· 187,643,554 bytes · verified from the EAS build record
only (`eas build:view --json`): range GET final response
HTTP 206 + PK header, Content-Range total 187,643,554
matches the full download byte-for-byte, zip integrity
OK, and the shipped JS bundle contains this build's new
code ('auto-return', 'follow-discard', 'follow-heal',
'Show diagnostics', 'Hide diagnostics') plus #73
preservation literals ('watchdog-probe', 'picker-reload',
'voices-back-', 'Last voice recovery', 'Last follow
event', 'picker-cascadia', 'top-volvo-bw'). The deleted
chip's accessibility label 'Resume automatic zoom' is
ABSENT from the bundle, and 'chip-sync' is absent too.
Build record gitCommitHash 6c456881 = the #74 code
commit.

Gates: tsc clean · lint 0 errors (4 warnings — exactly
the baseline: require-import, persistRouteSettings +
startTripWatch exhaustive-deps, unused geocodeAddress;
nothing new) · address suite 52 passes, failures exactly
the 3 Lake City FL baseline (4a/4b/4c, dist 0.178/0.178/
0.141 mi — identical to #73).

NOTHING below is claimed fixed from the build record.
Austin's road test decides the follow items; each entry
states what shipped, what is proven (in code / in the
build), and what remains unproven.

## 1. Follow — the stream door — ATTEMPTED (road test decides)

The #73 evidence (Austin's diagnostics, Dec 15 11:26 PM
ET): "Last follow event: drop · stream · inferred ·
11:22:10 PM" — #73 had closed the GRAB inference, but an
UNFLAGGED stream frame that escaped the self-command
band still entered a full manual-control session in
notePinchStream, self-corroborated at the door, so the
heal never touched it and follow stayed suspended (his
report: pushed RESUME, the ease ran, the chip did not go
away).

What shipped (first #74 code pass, verified intact in
the working tree before this pipeline ran): an unflagged
stream frame that escapes the band is now DISCARDED
exactly like the g-pan inference — it stamps
recordFollowEvent('discard', 'stream · inferred') plus a
'follow-discard' crumb (throttled 1/s on its own ref),
records the streamed level in pinchStreamRef as inert
bookkeeping, and returns: no session entered,
manualEscapedRef never set, follow never leaves. A
genuine unflagged pinch now enters only at its settle
adoption (noteNavZoomGesture, ledger-vetted — untouched).
The FLAGGED stream path is byte-for-byte #73 behavior.
The entry audit stands: enterNavManualControl is the
only path that suspends follow, and every remaining
caller is a flagged gesture or a pinch's corroborated
settle adoption; the locate-me tap still sets a held zoom
WITHOUT suspending follow (explicit command).
PROVEN: code + gates + bundle literals. UNPROVEN:
everything on the road — see the road-test asks; the
follow-event line should now show 'discard · stream ·
inferred' where #73 showed the fatal 'drop'.

## 2. More menu tidy — diagnostics behind one row — SHIPPED

Austin: "that's a lot of writing for the menu." The
entire diagnostics readout in More (engine voices, last
error, recent errors, session life/trail, screen flip,
heading source, pinch zoom, follow event, voice
recovery) now sits behind ONE "Diagnostics" row with a
Show/Hide pill, collapsed by default. The lines
themselves are byte-for-byte unchanged, and every record
keeps writing exactly as before whether the section is
open or shut — display only. (This is also where the
road-test evidence below now lives: More → Diagnostics →
Show.) PROVEN: code + gates + the 'Show diagnostics' /
'Hide diagnostics' literals in the shipped bundle.
UNPROVEN: only that the row reads well on his phone.

## 3. RESUME removed entirely — ATTEMPTED (road test decides)

Austin's ruling (Dec 15, 11:53 PM ET), superseding the
#71 "touch owns the camera until RESUME" spec: "get rid
of this resume... that resume shouldn't even be on the
screen" — follow is the permanent default and comes back
on its own.

What shipped:
- The chip is GONE: the render block, its four styles,
  the manualZoomOn state, and its #73 ref mirror
  (setManualZoomUi) are all deleted — that state existed
  only to show/hide the chip. The bundle check above
  confirms its label string is absent.
- resumeAutoZoom is replaced by exitNavManualControl,
  the one door out of a manual session, with two causes:
  'heal' (the watchdog undoing an uncorroborated session
  — the #73 full hand-back, zoom included, unchanged) and
  'auto-return' (new). The 1 Hz 'chip-sync' watchdog
  block is REMOVED: its only job was reconciling the
  chip's UI mirror against follow state — it never
  touched follow state itself, so there was no state part
  to keep. (Follow-state reconciliation proper — the
  heal in the same watchdog — remains.)
- THE AUTO-RETURN: a timer (navAutoReturnTimerRef) is
  armed — and re-armed — by every camera-owning touch:
  enterNavManualControl (entry AND extension) and any
  settle heard while a session is live. ~4 s after the
  LAST touch it exits the session by itself: follow
  re-engages (centering + bearing), stamped
  recordFollowEvent('heal', 'auto-return') + a
  'follow-heal' crumb + a ZoomAdopt record (branch
  'auto-return'), so More → Diagnostics proves the return
  fired with no button press. A stale firing (trip over,
  session already ended) no-ops; stopNav / startNav /
  the Follow button / the locate-me tap all clear a
  pending timer as they exit sessions in their own right.
- THE PINCH CONSTRAINT, held: on auto-return the adopted
  zoom is NOT handed back. manualZoomRef keeps the
  pinch's level, which driveFollowCamera already ranks
  above the staged turn/speed target — so follow resumes
  AT his zoom and the staged program cannot snap it back.
  The baseline ends only with the trip, a fresh pinch's
  re-adoption, or the locate-me tap's explicit level.
  During the look itself nothing changed: the driver
  still stands down for the whole session, however long
  he keeps touching.
- Inferences still can never pause follow at all (the
  #73 grab discard + item 1's stream discard stand).
  The "Follow" button and locate-me behavior are
  unchanged as explicit driver taps.
SCOPE NOTE, stated plainly: the trip-resume OFFER card
(resumeOffer — "Trip didn't finish — Resume to …?" after
an unclean exit, the #70 card) is a different feature
from the follow RESUME chip and was deliberately NOT
removed; Austin's ruling and every road-test report
target the auto-zoom chip. If he wants the offer card
gone too, that is a one-line follow-up, not assumed here.
PROVEN: code + gates + bundle literals (incl. the
chip's absence). UNPROVEN: the feel and the fact of the
return on the road — ~4 s is the specified "a few
seconds"; whether the return reads as calm or eager at
highway speed is his call, and the follow-event line is
the evidence.

## Audit finding — the stale 'build 70' session tag — FIXED

Austin's #73 diagnostics quoted his previous (build #72)
session as "launch (build 70)". Proven cause: the
session-capture build tag was a hardcoded 'build 70'
literal at three call sites (app/_layout.tsx,
app/(tabs)/map.tsx, app/(tabs)/more.tsx), untouched
since build #70. All three now stamp
`build ${FIRST_LAUNCH_EPOCH}` (74 in this build), so
future diagnostics quote the true build. Label-only; no
behavior change. (The #74 backup script's snapshot
message had the same disease — a stale "(build #69)"
literal in the copied script — fixed to #74 before it
ran.)

## Road-test asks (Austin)

1. Follow, hands off: during nav, grab or pinch the map,
   then DON'T touch anything. Within ~4 s the map should
   come back to following you on its own — and there is
   no RESUME button anywhere, at any point. Then check
   More → Diagnostics (tap Show): "Last follow event"
   should read "heal · auto-return".
2. Pinch, both halves: pinch to a level and let go — it
   must stay put while you look (as in #72/#73) AND stay
   at that same level after follow returns on its own.
   Any snap back toward the automatic zoom = fail, flag
   it immediately.
3. Voice: unchanged from #73 — if it dies mid-trip, note
   whether it comes back on its own and check "Last voice
   recovery" in the same Diagnostics section.
