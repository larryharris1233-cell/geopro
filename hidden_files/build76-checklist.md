# Build #76 checklist — Hammer Lane Co truck GPS app (GeoPro)

Approvals (Austin, Dec 16, 2026): "Go and start build 76"
(3:03 PM CT) naming gas stations, voice, and rerouting,
plus his own explicit pinch requirement from the #75 road
test (1:28 PM CT): "it needs to hold at where I'm zooming
at until I hit resume… right now I can zoom out but after
a couple seconds it goes right back without me even
hitting resume." Scope is EXACTLY four items: (1) pinch
holds until Resume — the auto-return timer no longer
fires after a pinch, (2) voice, third attempt — the
recovery pipeline's persistence and its wiring into the
picker and the banner, (3) the end-to-end auto-reroute
audit including the ETA model, (4) gas-station / truck-
stop POI name cleanup plus the unnamed-stop surfacing
tier. PRESERVED untouched: pinch gesture handling and
ZoomAdopt adoption (CONFIRMED GOOD by Austin since #72),
the #75 RESUME button behavior (it worked), the 11-truck
picker / markers / stack smoke (#72), #74's stream
discard, the diagnostics collapse, Previous Addresses,
and every dataset coordinate.

EAS build: 7c2df3fc-3393-4215-b90c-7ed9009f38aa · cycle build 30 of the Dec 7, 2026 –
Jan 7, 2027 Starter cycle (build:list count for the
cycle window: 30, newest first — #75 sits at 29, #74 at
28, consistent with their checklists) · profile preview ·
Android · status FINISHED · APK https://expo.dev/artifacts/eas/G4q2oRu2-Itteaperbe0QijhnivrVQm5VSNaiN6Fycw.apk · 187,647,162 bytes · verified
from the EAS build record only (`eas build:view --json`):
range GET HTTP 206 + PK header, Content-Range total
187,647,162 matches the full download byte-for-byte, zip
integrity OK, and the shipped JS bundle contains this
build's new literals ('pinch-hold', 'no-timer',
'reroute', 'baseline cleared', 'Unnamed truck stops',
'getVoices timed out after 10 s') plus preservation
literals ('auto-return', 'resume-tap', 'follow-discard',
'watchdog-probe', 'voices-back-', 'Last voice recovery',
'Last follow event', 'Major truck stops', 'majors first,
then nearest'). The #75-removed card's strings ('Trip
didn't finish', 'Resume to') remain ABSENT. Dataset
spot-checks in the bundle: the merged Nashville record's
id (ts-osm-n12926869129) is present; the dropped Bay ids
(ts-osm-n12926809046, ts-osm-n12926809054) and the 'Bay 1'
/ 'Truck Fuel' name strings are absent. Build record
gitCommitHash 645787e60c1f9208ec275b3d7d4c9857c8aa4d4a = the #76 code commit 645787e.

Gates: tsc clean · lint 0 errors (4 warnings — exactly
the baseline: require-import, persistRouteSettings +
startTripWatch exhaustive-deps, unused geocodeAddress;
nothing new) · address suite 52 passes, failures exactly
the 3 Lake City FL baseline (4a/4b/4c, dist 0.178/0.178/
0.141 mi — identical to #73/#74/#75).

NOTHING below is claimed fixed from the build record.
Austin's road test decides items 1–3; each entry states
what shipped, what is proven (in code / in the build),
and what remains unproven. Item 4's data counts are
proven in the dataset itself.

## 1. Pinch holds until Resume — ATTEMPTED (road test decides)

Austin's requirement, verbatim (Dec 16, 1:28 PM CT):
"it needs to hold at where I'm zooming at until I hit
resume. Because right now I can zoom out but after a
couple seconds it goes right back without me even
hitting resume." The #75 RESUME button itself worked
(appears on grab, tap returns follow, clears on
re-engage) — the failure was #74's ~4 s auto-return
timer firing after a PINCH too, dragging the camera back
and breaking the pinch ruling he confirmed on #72/#73
("I pinch in and I let go it won't move").

What shipped:
- A new session flag, pinchHoldRef. It is set ONLY at
  the two pinch doors — a settle adoption in
  noteNavZoomGesture and the flagged stream hold in
  notePinchStream — at the same pre-entry point where
  those doors already set manualEscapedRef, and cleared
  by every session exit (exitNavManualControl for all
  causes, and the stopNav / startNav / locate-me /
  Follow-button writes that clear manualControlRef).
- armNavAutoReturn now refuses to arm while the flag is
  up (clearing any timer a grab armed earlier in the
  same session before the pinch landed), and the timer
  callback re-checks the flag before firing, so no
  surviving timer can pull a pinch back either. A
  pinch-held session therefore ends ONLY on his Resume
  tap, the Follow button / locate-me, the trip's end, or
  a reroute's fresh-route reset (item 3).
- Pan/grab look-arounds are unchanged: they never set
  the flag, and their sessions keep the ~4 s auto-return
  exactly as #74/#75 shipped it. A grab that extends a
  pinch-held session does not clear the flag — once a
  pinch has adopted, the session is pinch-held until an
  exit. Pinch gesture handling, the settle gates, and
  ZoomAdopt adoption are byte-for-byte untouched.
- The distinction is stamped: every pinch adoption /
  stream-hold transition records the flight-recorder
  crumb 'pinch-hold · no-timer'. A pinch pause followed
  later by a 'heal · auto-return' follow event would
  disprove the fix on his own diagnostics trail.
PROVEN: code + gates + bundle literals. UNPROVEN: the
behavior on the road — above all that a pinch now holds
indefinitely (RESUME button up) until he taps, with no
4-second pull-back.

## 2. Voice, third attempt — ATTEMPTED (road test decides; ENDURANCE is still the bar)

Austin's bar, unchanged (Dec 16, 12:29 PM CT): "getting
those voices back and staying back." The #75 sequence
that failed: installed ~1:24 PM CT, picker LOADED and
voice worked at 1:36 PM; Austin closed the app ~2:10 PM
to restart a troubled route; on relaunch the picker
showed "Voices didn't load" and the voice-dead banner
returned mid-nav.

The audit (why #75's revalidation did not rescue it):
- The launch probe fired ONCE — one 8 s race plus a
  single 1.2 s retry. A cold Android TTS bind after a
  force-close can run far longer than that; the probe
  stamped its failure and never asked again. No trigger
  remained: AppState stays 'active', the Map screen never
  remounts. The pipeline's recorded end state was its
  FIRST failed probe.
- The picker and the probe were strangers. The picker's
  own chain (more.tsx, ~90 s budget) latched "Voices
  didn't load" when its budget ran out; a recovery that
  landed afterwards — from any path — refreshed nothing.
  The row sat until a manual reload tap or a focus
  change.
- The picker's per-attempt await had NO timeout: if the
  native init callback never fires (wedged TTS service),
  getAvailableVoicesAsync neither resolves nor rejects
  and the chain hangs silently on attempt 0 — not even
  the failure row can raise.
- Mid-nav deaths between prompts had no recovery
  attempt scheduled at all: with the app foreground the
  whole time, no AppState trigger fires, so a death was
  discovered only by sacrificing the next prompt to
  speak()'s watchdog. The banner reflected the streak at
  the last prompt, not the pipeline's current state.
- The native patch itself audited clean: the rebuild /
  queue / generation-guard machinery (#69/#73/#75) is
  sound, and every JS caller was the problem — so #76
  changes NO native code.

What shipped:
- The probe is a LOOP, not a shot (map.tsx
  revalidateVoiceEngine): an empty or failed answer
  re-probes on a bounded backoff (waits 1.2 / 3 / 6 / 10
  / 15 s between up to 6 attempts — the same order as
  the picker's budget). Every getVoices call is itself
  a native rebuild trigger, so repeated probes ARE
  repeated rebuild attempts riding out the cold bind.
  Only the FINAL outcome stamps the "Last voice
  recovery" line ('watchdog-probe · <trigger> ·
  voices-back-N' / 'still-dead' / 'probe-failed');
  intermediate misses leave 'voice-probe' crumbs only,
  so the diagnostics line always reads the pipeline's
  end state. Launch and foreground triggers unchanged;
  the loop stops early if voice is switched off.
- A third trigger, 'watchdog': while the on-map
  voice-problem banner is up, an interval revalidates
  every 30 s (the probe's in-flight guard and 15 s
  throttle keep it honest). A mid-nav death now gets a
  recovery attempt between prompts, and a success clears
  the streak and the banner the moment the engine is
  actually back — the banner tracks the pipeline, not
  the last sacrificed prompt.
- The picker follows the recovery pipeline (more.tsx):
  it subscribes to the same voice-recovery record its
  diagnostics readout shows; when a NEW 'voices-back'
  stamp lands while its failure row is up, the load
  re-runs immediately against the warm engine and the
  row clears through the ordinary success path.
  Timestamps gate the subscription so a previous
  session's persisted stamp can't retrigger anything.
- The picker's per-attempt await is bounded at 10 s: a
  wedged init now surfaces as an ordinary failed attempt
  (retried on the backoff, stamped as a detection)
  instead of a silent hang.
PROVEN: code + gates + bundle literals. UNPROVEN:
everything on the road — and the bar is endurance, not
one recovery: close-and-reopen, app-switch round trips,
and hours of prompts. A voice that returns briefly and
dies again is still failing.

## 3. Auto-reroute audit — ATTEMPTED (road test decides)

Austin (Dec 16, 2:13 PM CT): "when it rerouted it's not
really acting right. It needs to be finer tuned zoomed
in telling me which way to go… we need to check
rerouting procedures and make sure it's flawless because
that's very important to reroute." He went off-route
deliberately on I-24; the app DID reroute ("Take exit 54
for TN…", 1.9 mi to turn) but the presentation stayed
loose/wide until he closed the app and restarted the
route by hand.

The audit, end to end:
- Off-route detection: SOUND, unchanged. Four signals
  (distance >0.07 mi ×2 fixes; divergence >55°; progress
  reversal; the wrong-way pair ≥8 mph) plus the
  passed-maneuver tracker, 12 s cooldown, GPS-accuracy
  gate. It fired promptly on Dec 16 — detection was
  never the problem.
- Route request / replacement: SOUND. planRoute →
  finishPlan → applyRouteOption installs the new route;
  the turn ladder re-keys to the new steps array by
  itself; setNavIndex(0) speaks the new first
  instruction. Announcement memory is session-scoped
  (#33) and correctly survives.
- Follow state across the reroute: LEAK. A live
  manual-control session survived the replan — the
  follow driver stands down on it, so nothing reframed
  until the session ended on its own terms (with item
  1's pinch hold, potentially never).
- Camera after the reroute: THE LEAK that matches his
  report. A pinch's adopted zoom sits in manualZoomRef
  as the follow baseline, and driveFollowCamera ranks it
  above the staged target — so the approach-zoom
  tightening toward the NEW first maneuver could never
  happen; the camera cruised at his old wide pinch level
  through the maneuver. He HAD pinched earlier that
  drive (his 1:28 PM report), so the baseline was live.
  startNav clears both states; the reroute path cleared
  neither. Closing the app "fixed" it because a fresh
  start does.
- ETA model: BUG, separate from the camera. TIME LEFT
  divided the remaining miles by the truck's
  INSTANTANEOUS speed (45 mph fallback only under
  5 mph): his screenshots read 25h 35m at 12 MPH and
  17h 30m at 17 MPH for ~305 highway miles that had
  shown ~5h at speed — the ETA mirrored the speedometer
  in Nashville traffic.

What shipped:
- THE REROUTE CAMERA RESET (finishPlan, reroute
  branch): when nav is live, a successful replan now
  treats the camera exactly like a fresh route start.
  A live manual session ends through a new exit cause,
  'reroute' — a full hand-back like 'heal' (the zoom
  baseline is cleared too) that stamps its own follow
  event ('heal · reroute') and a ZoomAdopt record with
  adopted=false. With no session live, a leftover
  baseline is cleared and stamped ('reroute · baseline
  cleared'). The camera is then seeded as startNav seeds
  it (target + current zoom 15, driver memory cleared)
  and one follow shot is commanded immediately; the fix
  handler's staged program (cruise / approach cap from
  the NEW steps) owns it from the next fix. This covers
  every mid-nav replan uniformly — off-route reroutes,
  low-bridge avoids, destination moves — because they
  all land in the same finishPlan branch. Interaction
  with item 1 is deliberate: a reroute is one of the
  three sanctioned ends of a pinch hold (Resume tap,
  trip end, fresh route).
- THE ETA MODEL (handleNavFix): remaining time now
  runs on the applied route's OWN planned pace — its
  summary minutes over its summary miles, refreshed by
  applyRouteOption on every plan / pick / reroute
  (activeRouteTotalsRef; cleared in stopNav). A crawl
  now costs the minutes it actually costs as miles-left
  shrinks, instead of repricing the whole trip at crawl
  speed; the arrival clock inherits the same fix. The
  45 mph flat fallback remains only for a route with no
  usable totals (defensive — every applied route carries
  them). Honest limit: the planned pace is the whole
  route's average, so a long jam still won't inflate
  the ETA the way a live-traffic engine would — but it
  will never again read 25 hours for a 5-hour drive.
PROVEN: code + gates + bundle literals. UNPROVEN: the
post-reroute seconds on the road — the camera should
snap to the fresh-start framing and tighten on the new
maneuver, and TIME LEFT should stay sane through a
crawl.

## 4. POI name cleanup — data PROVEN; surfacing ATTEMPTED (road test decides)

Austin (Dec 16, 2:21 PM CT): "Bay three that's not even
a name of a truck stop" — with "Bay 2" and "Bay 4" cards
right behind it, all on I-24 in Nashville.

The dataset audit (data/truckStops.json, 7,592 records;
counts verified record-by-record after the edit, ZERO
coordinate changes):
- Bay class: exactly 10 records — "Bay 1"…"Bay 10", all
  one Nashville TN station (~36.1855, −86.818), each a
  separate stop. NO properly named record exists for
  that station, so the ten were MERGED into one: Bay 1's
  record kept (its id and exact coordinates), renamed
  to the dataset's own generic "Truck stop" — no brand
  fabricated. The other 9 records were dropped as the
  duplicates they are.
- Other non-name labels of the same class: "Diesel" ×2
  (both MN, both carrying chain "Kwik Trip" — renamed
  to "Kwik Trip", the name the dataset itself gives
  that chain's records), "Truck Fuel" ×1 (OH,
  Independent, no city — nothing identifies it; renamed
  "Truck stop"), "Truck Stop" ×1 (GA — capitalization
  normalized to "Truck stop" so the generic-class logic
  treats it uniformly). Total renamed: 5 records
  (including Bay 1). No pump/island/dock/lane/scale
  labels remain in the data.
- The generic class after cleanup: 1,849 records named
  "Truck stop". Of those, 27 carry a city (surfaced by
  #75's StopCard rule as "Truck stop — City, ST"); the
  rest carry no chain (all "Independent"), no interstate
  and no exit — a single record has a phone number,
  which names nothing. Every record the data can
  identify was already being surfaced by #75; there is
  nothing truthful left to surface for the rest.
- Dataset total: 7,592 → 7,583 records.

Surfacing (Stops tab, browse mode):
- The 1,822 still-unnamed generics ("Truck stop" with
  no city) are KEPT — they are real stops — but they no
  longer outrank identified stops: browse now lists the
  pinned majors (#75, unchanged), then identified stops
  nearest-first under "All stops — nearest first", then
  the unnamed ones nearest-first under their own header,
  "Unnamed truck stops — nearest first", each still
  showing its true distance. Nothing is hidden and no
  name is invented. Search keeps the pure distance
  order (a specific ask is never re-ranked), the
  no-location list is unchanged, and the identified
  QuikTrip at 2 mi still shows at its true place — only
  the bare generics moved.
- Map surfaces (markers, the 5-mile prompt card) read
  the dataset name directly, so the data cleanup fixes
  the "Bay 3" cards everywhere at once; the prompt still
  announces the genuinely nearest stop ahead, now under
  an honest name.
PROVEN: the data counts and renames (record-by-record
diff at edit time; bundle spot-checks above). UNPROVEN:
whether the unnamed tier's placement reads right on the
road — it is a presentation call his verdict tunes.

## Road-test asks (Austin)

1. Pinch hold: during nav, pinch to a zoom you like and
   LET GO. The map should HOLD there — RESUME button up,
   no pull-back at ~4 s, not at 30 s, not at all — until
   YOU tap Resume (follow snaps back at once) or the
   trip ends. Then try a plain one-finger drag look-
   around: that one should still drift back on its own
   after ~4 s, as before. Diagnostics proof (More →
   Diagnostics → Show): the trail should show
   'pinch-hold · no-timer' for the pinch, and a pinch
   pause must NEVER end in 'heal · auto-return'.
2. Voice — ENDURANCE is the test: (a) the Dec 16 killer:
   close the app fully, reopen, and go straight to More
   → Navigation — the four voices should be there, or
   arrive on their own within about a minute (the picker
   now re-asks when the recovery lands; no reload tap
   should be needed). (b) The app-switch move that
   killed it on #74: hop out, come right back, keep
   driving — prompts should keep coming. (c) If the
   banner ever shows, leave it alone: the app now
   re-checks the engine every ~30 s while it's up and
   should clear it by itself when the engine answers.
   If the voices die and STAY dead, grab More →
   Diagnostics → Show while they're dead: "Last voice
   recovery" now shows the pipeline's FINAL outcome —
   'voices-back-N' means it recovered (and died again
   after), 'still-dead' after a full retry loop means
   the rebuild itself is failing.
3. Reroute: deliberately blow a turn on a highway.
   Within seconds of the new route landing, the camera
   should jump to the fresh-start framing and tighten
   on the new maneuver as you approach it — even if you
   had pinched earlier in the trip. And in slow traffic,
   TIME LEFT should stay in the route's own hours (about
   5 h for a ~300 mi highway run), not balloon with the
   crawl.
4. Stops: near Nashville on I-24 the "Bay" cards are
   gone — that station now shows once, as "Truck stop".
   In the Stops tab, the bare "Truck stop" entries with
   no city now sit below the named stops under "Unnamed
   truck stops"; the majors still pin first, and the
   close QuikTrip still shows at its real distance.
