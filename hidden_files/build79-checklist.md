# Build #79 checklist — Hammer Lane Co (GeoPro)

Austin's go: "start next build" — Dec 17, 2026, 2:43 PM CT,
plus a new item added while rolling on I-70/I-57 near
Effingham, IL (GPS 39.1157,-88.5702): the app told him he was
entering Missouri when he was nowhere near Missouri —
"the states are messed up. Tell me I'm in different states
when I'm not. So redo the state lines checks." And at
2:47 PM CT, from I-57 South near Watson IL, item 8 (the
"Then" preview) joined the build at his ask.

Standing language for every item below: each change is
ATTEMPTED, not proven. Austin's road test decides. Nothing
here is called "fixed" or "verified" — the gates at the
bottom are code gates (types, lint, the address suite), not
behavior proof.

## Item 1 — NO WORDS ON MAP (headline): zoom ceiling 18

Field evidence (Dec 17, 2026, 2:04–2:26 PM CT, Casey/Mattoon
IL): the Google Maps SDK's own "Zoom Level Not Supported"
notice tiled across BOTH satellite and the regular map
whenever the camera zoom passed the tiles' supported level.
(This build's recap corrected the #78 verdict, which had
called the lettering baked into imagery — wrong; the
correction was told to Austin plainly.) His ruling:
"Remove this words and all words. No words on map."

What changed — a CEILING only, exactly as ordered:
- app/(tabs)/map.tsx clampZoom: ceiling 20 → 18. This clamp
  rides every camera command the app issues.
- LOCATE_ME_ZOOM 18.5 → 18 (the one commanded zoom that sat
  above the new ceiling).
- components/GoogleMapDisplay.tsx: MapView gains
  maxZoomLevel={18} — a pinch on the Google display stops at
  the same wall.
- MapLibre camera: maxZoom 22 → 18, same wall on the other
  display.
18 is the level Google serves full tile coverage for
across the US road network, so the notice has no zoom left
to render at. FREEZE HELD: pinch-hold mechanics, follow and
Resume are untouched — only the ceiling moved.

## Item 2 — MILE MARKERS OUT

Austin (Dec 17, 2026, 1:59 PM ET): "Next build get rid of
mile marker. We don't want mile marker." The feature is
removed, not hidden:
- constants/poi.ts: the 'milemarkers' category is gone from
  the PoiCategory union, POI_CATEGORIES, DEFAULT_POI_LAYERS,
  the Overpass statement builder, and all three fetch paths;
  the bundled-merge helpers and the mileMarkers.json import
  are deleted.
- data/mileMarkers.json (the ~3,276-marker #67 dataset) is
  deleted from the repo.
- app/(tabs)/map.tsx: 'Mile Markers' is out of the POI
  picker. A stored layer prefs blob still carrying the old
  key is harmless (it merges over defaults that no longer
  contain it and nothing reads it).
The weigh tab's per-station "mile marker" text is station
data (where the scale sits), not this feature — untouched.

## Item 3 — THEMES CUT TO TWO

Austin (Dec 17, 2026, 2:38 PM CT, sending the theme
picker): "Remove all bit keep hammer and pacman."
constants/themeSettings.ts: ThemeId is now 'standard' |
'pacman'; THEMES and THEME_DEFAULTS carry only Hammer Lane
and Pac-Man; A · Command Panel, B · Almost All Map,
G · Stealth Lime and H · Desert Sunset are removed
entirely. A stored settings blob naming a removed theme as
active no longer passes isThemeId, so loadThemeSettings
falls back to Hammer Lane — the required default. The More
picker iterates THEMES, so it now offers exactly two. This
supersedes the old "themes A/B/G/H confirmed" ruling.

## Item 4 — BIG SHIELD ON THE TURN CARD

Austin (Dec 17, 2026, 2:40 PM CT, I-57 Effingham
interchange): "The direction is better om truck smart. Ot
shows me what next south 57. Lets make ours like that."
- The turn banner gains a shield column between the
  distance block and the instruction text: the road the
  banner's maneuver puts him on (roadShieldForStretch at
  the banner step), drawn as the InterstateShield face at
  1.5x for interstates (components/InterstateShield gained
  an optional scale prop — same single-SVG face, scaled
  width/height) or a white badge with the route label for
  US/state/county roads, with the direction word
  (NORTH/SOUTH/EAST/WEST) under it in bold.
- The direction word comes from the step's own text
  (cardinalForStep): anchored to the route number in the
  instruction or street names ("I-57 S", "Merge onto I-70
  East") so an exit number can't pose as a route number;
  full-word fallback. Screen text — always English.
- On a Continue-straight run (maneuver ≥25 mi out or folded
  behind intermediate steps) the shield names the road he
  is ON (current stretch), matching the "On …" line.
- No shield is rendered when the step data names no
  numbered road — never guessed.

## Item 5 — TRUCK STOP BRAND MARKERS

Austin (Dec 17, 2026, 2:27 PM ET, Prairie City
interchange): "Can we get truck stop images like this and
not just blue dots." Audit first: the brand-badge system
(#24) already badged stops from the dataset's `chain`
field — 5,103 of 8,128 stops. The blue dots he saw were
the gaps:
- 106 stops NAMED for a chain (Petro 38, TA 51, AMBEST 1,
  Speedway 16) but filed chain='Independent' — name never
  consulted for bundled stops.
- 'Road Ranger' (24 stops) carried a chain field with NO
  badge in CHAIN_BADGES; Speedway had no badge either.
- True independents (3,025) drew the plain blue category
  badge with a gas-pump glyph — reads as a dot at size.
What changed (all from our own dataset's name/chain data —
no competitor art, nothing scraped):
- CHAIN_BADGES gains Speedway and Road Ranger faces;
  chainBadgeForName learns both names.
- NEW stopBrandBadge(stop): chain field first (when it has
  a badge), the stop's own NAME as fallback, and a navy
  "TS" letter badge for true independents — every stop now
  wears a lettered sign face, none a plain dot.
- All three stop-face call sites (Google display badge,
  MapLibre badge, the 5-mile announcement card) resolve
  through stopBrandBadge.
Faces render at every zoom (declutter thins the count, as
before — it never changed faces), so cluster zoom keeps
brand signs.

## Item 6 — SPEED CHIP ACCURACY (anti-flap confirmation)

Austin (Dec 17, 2026, 1:57 PM CT, I-70 near Marshall IL):
"Speed limit 70 not 65 for trucks IL" — chip read LIMIT 65
while he ran 70, later read 70, then flipped back to 65 at
the I-57 interchange. Root shape: the chip's sources
(Valhalla trace, OSM maxspeed) carry segment values that
alternate stretch to stretch — segments tagged with the old
split value beside segments tagged 70 — and through #78
EVERY fresh read replaced the chip on sight, so the two
values took turns owning the number and a lone wrong read
asserted itself with full confidence. (Illinois itself has
no truck split outside the six collar counties — trucks
run the car maximum, 70 on rural interstates; that fact is
already what truckLimitForIlCounty encodes and is now
noted at the gate too.)
What changed: a fresh read that DISAGREES with the
displayed limit no longer replaces it on sight. It waits
in speedPendingRef and must CONFIRM — the same value read
again on a later refresh (≥20 s on, the lookup throttle)
at least 0.5 mi past where the disagreement first
appeared. A real limit change persists for miles and
confirms within about a minute; a one-segment wrong value
never gets its second agreeing read in place and dies in
the pending slot. The first read of a drive still applies
at once; an agreeing read clears the slot; the #77/#78
road-change retirement is untouched (this gate arbitrates
between reads on the same road context only). ATTEMPTED —
whether the flip-flop is gone on I-70 IL is the road
test's call.

## Item 7 — STATE BORDER CHECKS REDO

Austin's report is logged FIRST in
~/workspace/goals/geopro-trucker-app/hidden_files/road-test-bugs.md
("FALSE STATE LINE — 'ENTERING MISSOURI' IN CENTRAL
ILLINOIS", Dec 17, 2026, with his words and the Effingham
location), per instructions.

INVESTIGATION — what actually misfires:
(a) NOT the boundary data at his position. The pre-#79
    polygons read IL at Effingham (39.1157,-88.5702), and
    so does the Census source. A national grid diff of the
    old dataset against the Census Bureau's official
    cb_2023_us_state_500k found its errors were coastal/
    island fuzz (10 deep disagreements, all TX coast / SF
    Bay / NJ / MA) — none in the Midwest. The old data was
    still a coarse third-party simplification, so it is
    replaced (below), but it did not put Missouri in
    Illinois.
(b) THE UNGUARDED INPUT: GPS fixes themselves. Two paths
    could announce a state he was never in:
    1. A TELEPORTING fix — a stale cached or network-grade
       position landing miles from the truck with a
       plausible accuracy (the #68 gate only rejects
       >250 m accuracy). Once such a fix named a candidate
       state, #68's confirmation — travel ≥0.15 mi or 20 s
       of continued reads — is exactly what a real crossing
       also produces, and the WELCOME fired. Nothing in any
       build ever asked "could the truck physically be
       there?"
    2. The "Entering X" step-text clause (#54): the strip
       kept the clause whenever the truck's own state was
       UNKNOWN, so a moment with no polygon read let Google's
       "… / Entering Missouri" for a leg crossing ~90–150
       miles ahead through to the banner and the voice,
       spoken as if the line were here.
What changed:
- constants/usStates.ts REGENERATED from the Census
  Bureau's 2023 cartographic boundary file
  (cb_2023_us_state_500k, public domain), simplified at
  0.006° with topology preserved, coords at 4 decimals
  (693 KB, ~35k points). Grid-tested against the Census
  source: ZERO classification errors deeper than 0.05°
  from a true border; river-border city pairs verified
  (St. Louis MO vs East St. Louis IL, Memphis TN vs West
  Memphis AR, Kansas City MO vs KS, Cairo IL).
- constants/tripLog.ts: NEW distToStateBoundaryMi — miles
  from a point to a named state's nearest boundary segment.
- noteStateLineCrossing: (i) TELEPORT GUARD — a fix >3 mi
  from the last ledger fix in <2 min is quarantined and
  feeds nothing until the next fix agrees with it within
  0.5 mi; one glitch fix dies silently, a real relocation
  (two agreeing fixes) processes normally. The ledger's
  last-fix and quarantine refs reset with nav start/end,
  beside the existing state resets. (ii) DEPTH-AWARE
  CONFIRMATION — how deep the confirming fix sits inside
  the candidate state now decides the proof: DEEP
  (≥0.25 mi inside) confirms on ≥2 candidate fixes
  spanning ≥5 s and ≥0.1 mi of travel; SHALLOW (hugging
  the line, where border-parallel roads and GPS wander
  straddle) requires ≥45 s AND ≥0.3 mi of travel with
  every fix still reading the candidate. A fix reading
  the current state clears the candidate silently, as
  before. No repeat flapping: after an announcement the
  ledger holds the new state, and re-announcing the old
  one needs the same full confirmation back.
- stripPrematureStateEntry: the "Entering X" clause now
  stands only when the truck is in the named state or
  within 15 mi of its actual border (priced by
  distToStateBoundaryMi at the instructionForDisplay choke
  point), and it is stripped on POSITIVE evidence of
  prematurity — own state known and different, or a priced
  distance >15 mi to the named line. With no evidence at
  all the text still stands (never guess) — the #54 suite
  assertions on this function all still hold.

## Item 8 — "THEN" PREVIEW MUST SAY WHAT'S NEXT (Austin addition, Dec 17, 2026, 2:47 PM CT)

Austin's words (logged in road-test-bugs.md): the card
says he's on 57 and then next turn right — "What that next
turn right is, is it a different highway, a different
interstate? What is what's next? If we can have that
showing I think that might help. But keep what's on
currently and then show what's next, with the turn arrow."
- The current maneuver card is otherwise exactly as it
  was. The Then chip now reads "Then: → I-70 East" — the
  arrow it always had, plus the road the next maneuver
  puts him on, via roadLabelForStep: shield roads lead
  with their number (I-70, US-45) plus the direction word
  when the step text carries one; a named street with no
  number shows its name; a step whose data names no road
  keeps the bare arrow rather than guessing.

## Epoch

- constants/firstLaunch.ts — FIRST_LAUNCH_EPOCH 78 → 79.

## HARD FREEZE — untouched, as ordered

Pinch zoom, follow, and Resume mechanics: no edits. Item 1
moved the zoom CEILING only (clamp + native maxZoom), as
Austin ordered. Build #78's voice self-restart escalation
is untouched — voice is not a #79 item; it rides on #78's
road test. Language pick stays VOICE-ONLY: no speech/
language code changed; googleRouting still pins en-US, and
items 4/8's new screen text is English-only by
construction.

## Gates

- tsc: clean (0 errors).
- lint: 0 errors (warnings pre-existing style only).
- address-pin suite (suite54 via run_suite79_full.py):
  52 PASS / exactly the 3 known Lake City FL baseline
  failures (4a dist=0.178 mi, 4b dist=0.178 mi,
  4c dist=0.141 mi) — no new failures.
- Data counts: truckStops.json 8,128 (unchanged);
  restAreas.json 2,188 (unchanged); mileMarkers.json
  DELETED; usStates.ts regenerated (Census 2023 500k,
  0.006° simplification).
- GitHub backup: snapshot commit
  bf242b3dc02b281164154838e82bbbf59f0b6807 on master
  (force-updated from 847f5a8, readback verified — remote
  tree 454b7d1 == local HEAD tree 454b7d1; main untouched).
  Note: the stock backup script's single-shot tree POST
  failed twice server-side (502, then 422 "input too
  large — build the tree incrementally"); the backup was
  completed with an incremental per-directory tree build
  producing the IDENTICAL tree SHA. Local source commit
  e7fdc33.
- EAS build: 0367f9cc-cb88-446d-ade6-80d883a5334a,
  FINISHED. APK (URL taken ONLY from
  `eas build:view --json`):
  https://expo.dev/artifacts/eas/i_DHLPlFG6O0hlDDwgb8KnCN1nWIPna3d5zYmEEM3kk.apk
  — verified: range GET HTTP 206, PK header, 203,030,457
  bytes.
