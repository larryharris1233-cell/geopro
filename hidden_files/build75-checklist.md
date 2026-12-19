# Build #75 checklist — Hammer Lane Co truck GPS app (GeoPro)

Approvals (Austin, Dec 16, 2026): the Dec 15 plain-words
pipeline go-ahead ("Yes — run the build steps for #74")
plus "Start build 75" today, with the RESUME-trial ruling
(Dec 16, 12:28 PM CT): "if I could hit resume that'd be
great but the problem was it was keep stuck on resume
button… Let's go and try that resume button if not we'll
take it off." Scope is EXACTLY four items: (1) the follow
RESUME button as a trial alongside the #74 auto-return,
(2) the "Trip didn't finish" card removed entirely,
(3) voice — the background→foreground TTS lifecycle plus
the recurring cold-start picker load failure, (4) major
truck stops ranked first in the Stops surfacing.
PRESERVED untouched: pinch-hold mechanics, the ZoomAdopt
branches and the self-command ledger (pinch CONFIRMED
FIXED by Austin on #72/#73/#74), the 11-truck picker /
top-down markers / stack smoke (#72), the #73 voice patch
foundations (extended, not replaced), #74's stream
discard, the diagnostics collapse, and live build-tag
stamping.

EAS build: 40ee7018-6d9b-40ae-ad71-400d45af078d · cycle build 29 of the Dec 7, 2026 –
Jan 7, 2027 Starter cycle · profile preview · Android ·
status FINISHED · APK https://expo.dev/artifacts/eas/Ai3GH2yQJweBiyGWC_oaWggoXsKtVqaROAsCEvTgbMg.apk · 187,645,042 bytes · verified
from the EAS build record only (`eas build:view --json`):
range GET final response HTTP 206 + PK header,
Content-Range total matches the full download byte-for-
byte, zip integrity OK, and the shipped JS bundle
contains this build's new code ('resume-tap',
'foreground', 'voices-back-'; the Stops strings —
'Major truck stops', 'All stops', 'majors first, then
nearest', 'Truck stop —' — sit in the bundle's UTF-16
string table and were confirmed there) plus
preservation literals ('auto-return', 'follow-discard',
'watchdog-probe', 'Last voice recovery', 'Last follow
event'). The removed card's strings ('Trip didn't
finish', 'Resume to') are ABSENT from the bundle. Build
record gitCommitHash 523a11ef1c4a21d3940969b397326c5792578d48 = the #75 code commit 523a11e.

Gates: tsc clean · lint 0 errors (4 warnings — exactly
the baseline: require-import, persistRouteSettings +
startTripWatch exhaustive-deps, unused geocodeAddress;
nothing new) · address suite 52 passes, failures exactly
the 3 Lake City FL baseline (4a/4b/4c, dist 0.178/0.178/
0.141 mi — identical to #73/#74).

NOTHING below is claimed fixed from the build record.
Austin's road test decides items 1, 3 and 4; each entry
states what shipped, what is proven (in code / in the
build), and what remains unproven.

## 1. Follow RESUME button — TRIAL — ATTEMPTED (road test decides)

Austin's reversal (Dec 16, 12:28 PM CT): #74's
auto-return works, but he wants the instant snap-back
too. Trial terms: the button returns ALONGSIDE the
auto-return; if it sticks in his road test, it comes
back out.

What shipped:
- The button renders in its #63–#73 spot above the nav
  strip ("⟲ RESUME / follow now"), ONLY while the new
  followPaused state is up.
- followPaused is a PURE MIRROR of manualControlRef —
  the #74 state model that already reconciles follow.
  Every site that writes manualControlRef calls
  setFollowPausedUi with the same value in the same
  breath: enterNavManualControl → true;
  exitNavManualControl, stopNav, startNav, the
  locate-me tap and the Follow button → false. There is
  no second state for the button to disagree with, and
  no 1 Hz reconciler to lag behind — if follow
  re-engages by ANY path, the button is gone in the
  same state update. That is the structural answer to
  the historical bug (the #72/#73 chip surviving after
  follow re-engaged): the chip then had its own state
  (manualZoomOn) fed by inference-prone doors; sessions
  now begin only at a flagged gesture or a pinch's
  corroborated settle adoption (inferences still enter
  nothing — #73/#74 discards untouched), and the mirror
  is written by the same functions that write the state
  it mirrors.
- A tap runs exitNavManualControl('resume-tap') — the
  existing 'heal' hand-back door with a new cause name:
  follow re-engages immediately, the pinch's adopted
  zoom is KEPT as the follow baseline (same contract as
  the auto-return — no snap-back), and the return is
  stamped recordFollowEvent('heal', 'resume-tap') + a
  'follow-heal' crumb + a ZoomAdopt record under the
  'resume-tap' branch. The auto-return stamps
  'heal · auto-return' as before, so a diagnostics
  screenshot proves WHICH path brought follow back.
- The ~4 s auto-return is unchanged and remains the
  backstop: hands off, follow still returns on its own
  and the button disappears with it.
PROVEN: code + gates + bundle literals. UNPROVEN: the
button's behavior on the road — above all that it NEVER
lingers after follow is back. That is the trial.

## 2. "Trip didn't finish" card — REMOVED (shipped)

Austin's ruling (Dec 16 AM): the card comes out
entirely — its Resume froze navigation on #74, and he
re-enters destinations by hand.

What shipped:
- The card can never appear: the Modal, its render
  block, the resumeOffer / lastCrashNote state, the
  mount-effect block that computed the offer, and the
  handlers (dismissResumeOffer / acceptResumeOffer /
  resumeTrip) are all deleted, along with the card's
  styles and the now-unused imports (Modal,
  clearNavSession / loadNavSession / resumableNavSession,
  errorMessage). The bundle check confirms the card's
  strings are absent.
- What was NOT touched: the saved-trip record keeps
  being written during trips (saveNavSession) and
  marked clean in stopNav; the heartbeat + session-life
  abnormal-end detection in the same mount effect still
  records every unclean exit into diagnostics — the
  "Last error" the card quoted came from those records,
  and the records stay. Previous Addresses (a separate
  store) is untouched and remains his manual re-entry
  path. The app opens clean after any exit.
PROVEN: code + gates + bundle absence check. This item
has no road-test question beyond "the card never shows
up again," which any launch after an unclean exit
confirms.

## 3. Voice — foreground/background lifecycle — ATTEMPTED (road test decides; ENDURANCE is the bar)

Austin's acceptance bar, in his words (Dec 16, 12:29 PM
CT): "Those voices keep going away. They'll come back
but then they'll go away. Gotta work on getting those
voices back and staying back." A recovery that works
briefly and dies again counts as STILL FAILING.

The #74 evidence: (a) the voice spoke a work-zone alert
fine, Austin left the app and came back quickly, and
the sound was dead; closing everything (a process
restart) restored it; (b) the More picker failed its
cold load twice in one day (7:06 AM ET and 12:29 PM CT:
"Voices loading…" → "Voices didn't load").

The audit:
- On a background→foreground round trip the app did
  NOTHING for the voice engine. The native patch
  (#69/#73) rebuilds only when a call exposes the corpse
  (a voices throw, a speak ERROR); speak()'s watchdog
  rebuilds only after an utterance is swallowed. A TTS
  service connection dropped by the system while the app
  sat backgrounded therefore stayed dead until the next
  prompt tripped over it — and that prompt was lost.
- The cold-start failures share a second, quieter hole:
  a zombie engine can answer getVoices with an EMPTY
  list without throwing (state claims READY, the service
  is gone). Every real Android TTS engine has at least
  one voice, so empty means corpse — but through #74 an
  empty answer triggered NO rebuild anywhere: the
  picker's 8-try backoff chain and the watchdog's probe
  all re-asked the same dead engine and got the same
  empty answer, which is how the failure recurred across
  sessions instead of healing in the first one.

What shipped:
- Native (expo-speech patch, extended — #69/#73
  foundations untouched): in getVoices, a READY-state
  answer of zero voices now takes the throw path —
  resetEngineLocked(), the promise queues on the fresh
  engine, rebuild starts. No loop is possible: the
  queued promise is settled by the fresh engine's init
  drain, which reads the private helper directly and
  never re-enters the branch.
- JS (map.tsx): revalidateVoiceEngine — a bounded (8 s)
  getAvailableVoicesAsync probe through the watchdog's
  own path, run ONCE at the Map screen's first mount
  (trigger 'launch' — the cold-start window) and on
  EVERY AppState return to 'active' (trigger
  'foreground'). An empty first answer waits ~1.2 s and
  asks once more, so the probe reads the rebuilt
  engine's answer, not the corpse's. Outcomes stamp the
  voice-recovery record distinctly:
  'watchdog-probe · foreground · voices-back-N' (or
  'launch · …') when the health record showed failures
  or the voice-problem banner was up — a real recovery,
  which also clears the failure streak and the banner;
  '… · still-dead' / '… · probe-failed' when the engine
  does not answer. A healthy engine with a clean record
  stamps nothing on the recovery line (the probe count
  still lands in voice health) so the line stays
  meaningful; every probe also leaves a 'voice-probe'
  flight-recorder crumb. Throttled (15 s) and never
  stacked; skipped entirely when voice is off.
- The More picker needed no new code of its own: its
  existing retry chain now asks an engine whose empty
  answers rebuild instead of echoing, and the launch
  probe warms/validates the engine before he gets
  there. Its reload tap remains a real recovery attempt
  through the same path.
PROVEN: code + gates + the patch diff + bundle
literals. UNPROVEN: everything on the road — and the
bar is endurance (see the road-test asks).

## 4. Major truck stops ranked first — ATTEMPTED (road test decides)

Austin's report (Dec 16, 9:32 AM, Adairsville GA): the
Stops tab showed mostly QuikTrips; the majors weren't
surfacing. The diagnosis (bug log, verified against
data/truckStops.json): the data was never the gap —
2,137 major-chain stops are bundled (Love's 796, Pilot
567, Petro 453, Flying J 250, TA 71; near his position:
Love's 6.2 mi, TA 7.2, Pilot 7.3, Flying J 15.6, Petro
20.1). The tab sorted strictly nearest-first across all
7,592 stops, and QuikTrip/Kwik Trip alone account for
2,130 records — the first screen near a town is
convenience stops and nameless entries by construction.

What shipped (Stops tab, browse mode — no search text,
location known):
- A pinned group, "Major truck stops — nearest first":
  the nearest stops whose chain is a major full-service
  chain (Love's, Pilot, Flying J, Petro, TA, plus Sapp
  Bros, AMBEST and Town Pump where the data carries
  them), within 60 mi, capped at 10, in distance order.
- Below it, "All stops — nearest first": every other
  stop in the same distance order as before (the pinned
  ones are not repeated). The close QuikTrip still shows
  at its true distance — nothing is hidden, the majors
  just stop being buried. Majors beyond the pinned cap
  keep their distance place in the main list.
- Searching keeps the plain distance order (a specific
  ask is never re-ranked), and the no-location list is
  unchanged. The count line reads "majors first, then
  nearest" while grouped.
- Generic names: 1,846 records are named just "Truck
  stop" in the source data. Where the record itself
  carries a city (27 of them), the card now surfaces it
  — "Truck stop — City, ST". The other 1,819 carry no
  city, interstate, exit or phone in their records, so
  there is nothing truthful to surface; no brand or
  place was invented for them. The dataset itself is
  untouched (same 7,592 records, same coordinates).
- The map's stop surfacing is spatial (markers + the
  proximity prompt card, which already badges the chain
  since #32), not a ranked list, so it is unchanged.
PROVEN: code + gates + the dataset counts above.
UNPROVEN: whether the pinned digest is what he wants
at a glance on the road — group size (10) and reach
(60 mi) are the two knobs his verdict tunes.

## Road-test asks (Austin)

1. RESUME trial: during nav, grab or pinch the map —
   the RESUME button should be up ONLY while you're
   holding the camera. Tap it: follow should snap back
   NOW, at your pinch zoom, and the button should be
   GONE the instant follow is back. Also try hands-off:
   the ~4 s auto-return should still fire on its own
   and take the button with it. If the button EVER
   lingers after follow is back, that's the trial
   failing — flag it and it comes out. Diagnostics
   proof (More → Diagnostics → Show): "Last follow
   event" reads "heal · resume-tap" after a tap, or
   "heal · auto-return" after a hands-off return.
2. The card: after any trip where the app closed on
   you, reopen it — NO "Trip didn't finish" card, ever.
   The app should just open clean; your destination is
   in Previous Addresses if you want it back.
3. Voice — ENDURANCE is the test, not one recovery:
   use the app-switch move that killed it on #74 (hop
   out, come right back) and keep driving. The voice
   should either never die or come back on its own and
   STAY back through the trip — prompts at turns, work
   zones, weigh stations. A voice that returns for one
   prompt and dies again is still failing. If it dies
   and stays dead, grab More → Diagnostics → Show while
   it's dead: "Last voice recovery" should show a
   'foreground · …' line from your last app return —
   'voices-back-N' means the probe rebuilt it (and it
   died again after), 'still-dead' means the rebuild
   itself failed.
4. Stops: open the Stops tab where you are — the first
   block should be the nearest majors (Love's / Pilot /
   Flying J / Petro / TA) with distances, then every
   stop nearest-first under it, QuikTrips included.
