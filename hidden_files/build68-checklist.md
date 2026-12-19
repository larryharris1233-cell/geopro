# Build #68 checklist — Hammer Lane Co truck GPS app (GeoPro)

Austin's go: Dec 15, 2026 ~9:16 AM CT ("start") after the 5-item recap.
Scope is exactly those 5 items — four field failures from his #67 road
test the same morning (heading, nav pinch zoom, state-line welcome,
Street View) plus the Tennessee weigh stations from this morning's
merge riding along.

EAS build: 8d8cfb53-9a66-4f39-9e75-3580dc07321c · cycle build 22 of the
Dec 7, 2026 – Jan 7, 2027 Starter cycle · profile preview · Android ·
status FINISHED · APK
https://expo.dev/artifacts/eas/yPTVkPYyzvXfOwoJHWgRR5cUr2XpFO4PDUAaOh1_3JY.apk
· 167,750,353 bytes · verified: range GET HTTP 206 + PK header,
full download matches Content-Length, zip integrity OK. (URL taken
from the EAS build record only.)
Gates: tsc clean · lint 0 errors (3 warnings, same as #66/#67
baseline) · address suite 52 passes, failures exactly the 3 Lake City
FL baseline (4a/4b/4c).

## Item 1 — Truck heading: always facing up — REPEAT FAILURE, attacked at the low-speed/stationary case

This is a REPEAT: the Dec 14 #64 escalation and the #65 heading
unification both aimed at this and the interstate case is genuinely
right — Austin on #67: "it does perfect on the interstates and
highways." What kept failing is exits, side roads, and sitting still.
The #65 logic is NOT presented as fixed; three of its seams are
provably wrong for that case and are changed here:

- (a) COURSE GATE (proven in code): through #67 any fix with speed
  >3 mph fed its GPS course straight into the smoothed heading AND
  reset the displacement anchor. Android reports a heading long
  before it means anything, and a speed reading oscillating around
  3 mph at a stop or on a ramp lets single garbage course samples
  swing the camera/marker. NOW: a fix coarser than ~50 m never
  touches the heading at all; above ~5 mph the course leads exactly
  as before; in the 3–5 mph band the course only leads when it
  roughly agrees (≤60°) with his real displacement — when they
  disagree, displacement leads and the course sample is dropped.
- (b) PARKED FACING (proven in code): the marker facing ladder fell
  through to the ROUTE BEARING whenever the course wasn't "live" —
  i.e., exactly when parked. A truck sitting in a lot faced along
  the road's line, including down-route when the line's bearing at
  his projection ran against him (his Dec 15 truck-stop shot:
  marker pointing down-route while the route ran up). NOW: the
  truck's own last real heading outranks the line whenever one
  exists; the route bearing is only the no-heading-at-all fallback.
- (c) STATIONARY SNAP (proven in code): the badge snap onto the
  route line tested only distance (≤0.05 mi ≈ 80 m), so a truck
  parked in a lot within 80 m of the road was drawn ON THE STREET —
  his words: "I'm just sitting at the truck stop and it's showing
  my truck on the street." NOW: no snap below ~3 mph or on a fix
  coarser than 50 m; the badge rides his real glided position
  while stopped, and the snap engages only while rolling.
- UNPROVEN until his road test: whether the marginal-band
  arbitration fully stops the side-road "gets lost / bugs out"
  behavior. The inputs (course quality at 3–5 mph on his phone)
  can't be simulated here; the seams above are the ones the code
  proves were open. If it still wanders on side roads, the next
  step is a diagnostics capture of raw fixes through an exit
  maneuver, not another blind change.

## Item 2 — Pinch zoom while navigating stays put — root cause found in the native event path

#67 split result: free-drive pinch HOLDS (not regressed — nothing
in that path changed); navigating pinch still snapped back.

ROOT CAUSE (proven in the installed react-native-maps 1.29.11
Android source, android/src/main/java/com/rnmaps/maps/MapView.java):
the native side keeps ONE cameraMoveReason slot, overwritten by
OnCameraMoveStarted for EVERY camera move. The follow driver's own
setCamera calls (REASON_DEVELOPER_ANIMATION, ~10 Hz while driving)
overwrite the gesture's REASON_GESTURE mid-pinch, so the settle
event reports isGesture=false for a real pinch. ALL pinch adoption
in map.tsx was gated on that flag (or on a tail window that itself
required a prior adoption), so during nav his pinch was never
adopted and the driver eased the camera back to the automatic
zoom — the "glitch back to its spot."

FIX (flag-free, both displays):
- A region change whose zoom disagrees with the follow driver's
  commanded zoom by >0.2 cannot be the driver's own move (its
  settles agree to ~0.02, its easing steps are ≤0.08) — so during
  nav it now suspends the driver mid-pinch (the old isGesture
  branch's job) and stamps a pinch suspicion.
- The settle handler adopts on the flag OR a suspicion stamp
  within 3 s, and a final safety net adopts ANY nav settle that
  disagrees with the commanded zoom by >0.06 — a settle like that
  did not come from the driver, so the map stays where the hand
  left it. RESUME hands the zoom back to automatic exactly as
  before; the held zoom still outranks the staged turn zoom.
- UNPROVEN until his road test: the exact native interleaving on
  his phone can't be replayed here. The flag-poisoning mechanism
  is proven in the library source; if a pinch still snaps back,
  the disagreement net should still catch the landing — the road
  test is the proof either way.

## Item 3 — Street View — Austin's enable worked; the app's keys live in a DIFFERENT project

Tested the keys actually baked into Build #67's APK (extracted from
its embedded app.config) against the live endpoints this morning:

- The key the app uses for Street View (the geocoding key —
  GOOGLE_STREETVIEW_API_KEY is not set in EAS, so the fallback
  chain lands there) answers the Street View metadata AND static
  endpoints: REQUEST_DENIED / 403, "This API is not activated on
  your API project." The same key answers the Geocoding API fine
  (status OK), so the key is alive — its PROJECT does not have
  Street View enabled.
- Austin's Dec 15 enable on HaulPro (haulpro-510903) is REAL:
  the Firestore key — which lives in HaulPro and is restricted to
  the Firestore API — answers Street View with the *restriction*
  error ("This API key is not authorized to use this service or
  API"), not the *not-activated* error. A restricted key on a
  project without the API would have gotten the not-activated
  error first. So HaulPro has Street View on; the app's existing
  Google keys simply belong to another project.
- NO CODE CHANGE NEEDED: constants/streetView.ts + app.config.js
  already prefer a dedicated GOOGLE_STREETVIEW_API_KEY EAS
  variable over the geocoding fallback (#67 wiring, verified in
  this build's tree). Nothing is faked and the Mapillary fallback
  is untouched.

EXACT remaining step for Austin (one key, ~3 minutes):
1. Google Cloud Console → project HaulPro (haulpro-510903) →
   APIs & Services → Credentials → Create credentials → API key
   (or use the new key this morning's Maps Platform wizard
   created in HaulPro — it's already in that project).
2. Open the key → API restrictions → restrict it to
   **Street View Static API** only.
3. Save the key's value as the EAS environment variable
   **GOOGLE_STREETVIEW_API_KEY** (expo.dev → geopro → project →
   Environment variables; environments: preview AND production).
4. Tell Boss it's set — the NEXT build after that carries it and
   Street View lights up with no further code work. (Build #68
   was already submitted before any variable could exist, so
   #68's Street View still rides the old key and stays dark —
   expected, not a regression.)

## Item 4 — State-border alert accuracy — single-fix announcements removed

Austin, parked in Arkansas (35.0304,-90.8165, Forrest City side),
was told "Welcome to Tennessee."

What the code proves: the polygon lookup itself is CORRECT at his
reported spot — run offline against constants/usStates.ts, that
coordinate returns AR (as do West Memphis and Forrest City;
Memphis returns TN). The defect was the ledger: through #67, ONE
unconfirmed, accuracy-blind fix flipped the state and spoke at
once, so a single stray fix (coarse or teleported fix — the kind
phones emit at stops) announced a crossing that never happened.
Which bad fix his phone emitted can't be replayed from here; the
open door it walked through is closed:

- A candidate new state must now CONFIRM before anything is
  spoken: either ≥0.15 mi of travel with fixes still reading the
  new state (a real crossing in motion), or the new state reading
  continuously for 20 s (crossed, then stopped just past the
  line). A flip back to the current state clears the candidate
  silently.
- Fixes coarser than 250 m never feed the ledger.
- The ledger is still the single shared one (nav + free-driving),
  and the IFTA/speed-limit lookups keep using stateAbbrAt
  directly, unchanged.
- Honest delay: a real crossing now announces ~0.15 mi (or up to
  20 s at a stop) after the line instead of instantly.
- UNPROVEN until the road test: the baseline still comes from the
  session's first usable fix; if that fix itself is the stray
  one, the app can start in the wrong state silently (a later
  real "crossing" back would then announce). The accuracy gate
  shrinks this; it cannot be eliminated without a second source.

## Item 5 — Tennessee weigh stations ship — verified in tree

data/weighStations.json: 274 stations total, 8 in TN (ws-033…
ws-036 from #57 + ws-272…ws-275 from this morning's merge —
Giles I-65 MM 5, Greene I-81 MM 21, Robertson I-65 MM 119 NB/SB;
THP official scale-complex list for existence/route/MM, FHWA
NTAD coordinates — see
~/workspace/goals/geopro-trucker-app/hidden_files/tn-weigh-stations-addendum-2026-12-15.md).
The address suite's H2 assertion (274, incl. the Mount Juliet TN
spot-check) passes. NO Firestore seed was run (Austin's step;
deploy_seedTN.py is ready when he wants the live status layer to
carry them).

## Item 6 — Voice / TTS reliability — ROOT CAUSE PROVEN in the library's native source; fix deliberately NOT folded into #68

Austin's #67 evidence (Dec 15, 9:44–9:55 AM): sound glitched,
then went fully silent; close/reopen did NOT restore it; Bluetooth
ruled out (radio plays; also silent with Bluetooth off); the turn
DING (WAV chime) still plays — audio output works, only speech is
dead. More → Navigation screenshot: Voice ON, volume 100%, picker
stuck on "Voices loading…" with the tap-to-reload row up;
diagnostics: "Engine voices: 474 · Speak failures: 0 · Last app
error (voices): Call to…" — the getVoices rejection again. His
words: "every time the sound goes away also the names and the
voices in the app are not there anymore." #66's rejection-retry
fix did NOT cure it.

ROOT CAUSE (proven — read in the installed expo-speech 57.0.3
Android source, android/.../speech/SpeechModule.kt):
- The native module builds its TextToSpeech engine as a
  process-lifetime LAZY singleton and registers
  `OnActivityDestroys { textToSpeech.shutdown() }`. When Android
  destroys the activity while the process lives (activity
  reclaimed under memory pressure / the app "closing by itself"
  and being reopened into the same process — both in Austin's
  field history), the engine is shut down for good: the lazy
  instance is never rebuilt and expo-speech exposes NO re-init
  API to JS. The module's own state flag still says READY.
- From then on, every getVoices call runs `textToSpeech.voices`
  on the dead engine, which throws → the JS promise rejects with
  exactly "Unable to get voices. Please check if TTS is
  initialized correctly" (SpeechExceptions.kt) — the rejection in
  his screenshot, and why the picker never settles and the names
  vanish WITH the sound: one failure, as he said.
- And speak() keeps "succeeding" silently: speakOut() calls
  speak() on the shut-down engine, Android returns an error
  synchronously and NO utterance callback ever fires — so
  onError never reaches JS, the diagnostics honestly record
  "Speak failures: 0," and nothing is heard. The ding survives
  because it plays through expo-av, a separate audio path.
- Why #66 couldn't cure it: its retry loop re-asks getVoices on
  a backoff — correct against a slow-binding engine, useless
  against a shut-down one. Every retry rejects the same way.

WHY IT IS NOT IN THIS BUILD: the cure is a native-layer change
(patch-package on expo-speech so an activity destroy does not
orphan the engine — e.g. don't shut down on destroy, or rebuild
the lazy engine when a call lands after shutdown) PLUS a JS
utterance watchdog in the map's speak path (a speak that produces
no onStart/onDone/onError within a few seconds currently counts
as success — the watchdog makes a dead engine visible and
counted, and gives the app a defined recovery action). Both
touch the same file as items 1–2 and the native patch needs its
own verification pass; folding them in rushed, mid-build, would
put the two repeat-failure priorities (heading, pinch) at risk.
Item 6 is queued as its own build (#69) with this diagnosis as
its starting point. UNPROVEN until then: the exact event that
destroys Austin's activity in the field (memory reclaim vs. the
unexplained app shutdowns) — the patch covers both, because it
removes the orphaned-engine state itself rather than one
trigger.

## Item 7 — Clean-map chrome pop-ups recur on #67 — mechanism identified in code; fix deliberately NOT folded into #68

Austin, Dec 15 ~10:03 AM, navigating I-240 East (Memphis) at
57 MPH, NO screen touch: nine-dots, locate, compass, theme, PiP,
Report and the bottom tab bar ALL up over the nav screen.
"Everything keeps popping up like this for no reason I didn't
touch the screen." Repeat of the #65/#66 thread.

WHAT THE CODE PROVES:
- During nav, exactly four things can flip the clean state to
  SHOWN: a map tap, nav ending, the Clean-map setting being
  toggled — and the PROMPT FUNNEL. showWeighAlert (the single
  funnel every announcement passes through) un-hides the chrome
  on EVERY prompt, card or cardless — a #33 design decision
  ("never hunt for a button while a warning is up") that the
  later card rulings (#64/#66: an alert shows ONLY the alert)
  never revisited for the funnel itself.
- The re-hide then needs ~19 s of total quiet: the prompt's own
  9 s life, its expiry restamps the fade clock, then the 10 s
  fade must elapse. For the last ~10 s of every cycle the chrome
  stands with NO prompt and NO card on screen — his screenshot
  exactly (everything up, nothing explaining it). Prompts more
  frequent than ~19 s apart (a POI-dense stretch) hold it up
  indefinitely.
- Why #66's fix could not hold: the guardian re-asserts the
  SHARED tab-bar flags from the Map screen's local truth every
  30 s. There is no flag drift to heal — the local truth itself
  is being flipped, by design, upstream in the funnel. The fix
  aimed at the wrong layer.

WHAT REMAINS UNPROVEN: which specific announcement fired at
10:03 AM (the POI heads-up announcers are the candidates; no
on-device log of chrome flips exists — the nav heartbeat stamps
the clean state once a minute but not what flipped it).

THE MECHANISM FIX (queued with item 6 as its own pass, #69):
the prompt funnel stops un-hiding chrome during nav — prompts
and cards render in the always-on layer like the turn banner
already does, so a warning is fully visible WITHOUT waking the
chrome stack; the existing alertCardUp suppression then covers
the whole alert life, and the chrome returns only on a real
interaction (tap, RESUME-style touch, nav end). Plus a
source-tagged diagnostics stamp on every clean-state flip, so
any recurrence names its cause in the heartbeat instead of
being inferred. NOT folded into #68 for the same reason as
item 6: it rewires the same render/funnel code the heading and
pinch fixes live in, the build was already compiling, and a
rushed third change risks the two repeat-failure priorities.

## Regression guardrails — untouched by this build's diff

WEIGH chip top-left with OPEN face · back button exits in one
press from every tab · POI toggles OFF means OFF · alert cards
suppress chrome (card only) · truck low in frame in all themes ·
nine-dots position · #63/#66 guardian + heartbeat · #66 session
self-heal · free-drive pinch hold (item 2 changes are nav-gated
or settle-based; the free-drive path is byte-identical in
behavior). The diff touches only: the nav heading block, the
marker facing ladder, the badge snap gate, the two region-settle
handlers + Google region-change handler, and the state-line
ledger — all in app/(tabs)/map.tsx.
