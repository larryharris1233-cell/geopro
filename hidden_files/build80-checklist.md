# Build #80 checklist — Hammer Lane Co (GeoPro)

Austin's go: the #80 recap was delivered in chat Dec 17,
2026, ~7:37 PM CT (6 items); Austin said "Start next
build" at 7:38 PM CT. Item 7 (Arkansas speed limits)
joined the build the same evening from the road — see
item 7 below.

Standing language for every item below: each change is
ATTEMPTED, not proven. Austin's road test decides. Nothing
here is called "fixed" or "verified" — the gates at the
bottom are code gates (types, lint, the address suite),
not behavior proof.

TWO EAS BUILDS EXIST FOR EPOCH 80 — install the second:
- 00ca3923-6f0f-48d2-83cd-9b714fa71926 (submitted Dec 17,
  8:10 PM CT, from the items 1–6 working tree before
  item 7 was written; gitCommitHash 88f9bce). Its APK was
  content-checked: side callouts, lane tiers and the SAT
  seed are in; the Arkansas item 7 code is NOT. Do not
  install this one.
- 13ce6bee-6f07-4ba3-9c73-e2307d0d6f99 (submitted after
  item 7 was committed; gitCommitHash 964cd83) — all 7
  items. This is THE Build #80 APK (bottom of this file).

## Item 1 — TURN CARD FULL WIDTH, THEN LINE WRITTEN OUT

Austin (Dec 17, 2026, 4:59–5:12 PM CT, from the #79 road
test on I-57 S): the big shield + direction read well, but
the card squeezed its text ("Continue straight" clipped,
the Then pill wrapped vertically). His rulings: turn card
FULL WIDTH and shorter, shield + number stay, the FULL
next-move description in readable text UNDER the shield,
the cramped Then pill goes.
What changed: the turn card runs edge-to-edge at a shorter
height; the Then chip is removed and the next move is
written out as a full line under the shield; maneuver
text is shrink-to-fit so nothing clips.

## Item 2 — ZOOM WORDS ROOT-CAUSE (not another ceiling)

#79's zoom ceiling 18 did NOT kill the "Zoom Level Not
Supported" words — they still showed on satellite and on
the regular dark map during the Dec 17 evening road test.
Root cause found this build: the words come from the
RainViewer radar tiles — the public radar imagery stops
at zoom 7, and tile requests past that drew the notice
(the badge PNG was fetched at z8–z17 and verified).
What changed: the MapLibre radar source gets maxzoom 7,
and the Google UrlTile is gated to zoom <=7.5 with
maximumZ 7. The camera ceiling STAYS 18 (no close-in zoom
traded away). FREEZE HELD: pinch-hold mechanics, follow
and Resume are untouched.

## Item 3 — VOICE RESTART DEBUG (failure reason, not just failure)

#79 road test, Dec 17, 7:01 PM CT (US 67 near Poplar
Bluff MO): the voice banner was up again, and diagnostics
read "Last voice recovery: engine-restart · foreground ·
restart-failed · 7:02:04 PM" — NEW information: the
self-restart now FIRES, but the native restart itself
fails, and #79 recorded no reason.
What changed: the native restart is rebuilt for
diagnosability — delayed 600 ms recreation, a dedicated
pending-restart slot that rejects with coded reasons
(TTS_INIT_FAILED / TTS_INIT_TIMEOUT / TTS_NO_VOICES), one
alternate-engine retry, and a getTtsDiagnostics snapshot;
the JS stamps carry the reason at all five recovery
sites, so the next failure says WHY in More →
diagnostics. The bar is unchanged and unmet until Austin's
road test shows voices back AND staying back.

## Item 4 — SAT COUNT STAYS VISIBLE

#79 road test: the SAT count got squeezed out of the
top-left stack when the WEIGH chip showed (the render
code was still there — the chip appeared only when a
constellation-change event fired). What changed: the SAT
count is seeded from the native getSatelliteUsedCount on
mount and on foreground, so the chip no longer waits on
a constellation-change event. The smaller WEIGH ON/OFF
chip size Austin liked (Dec 17, 5:05 PM CT) is kept
exactly as it was.

## Item 5 — POI SIDE CALLOUTS ("on the right" / "on your side")

Austin's new idea, Dec 17, 2026, 5:17 PM CT: stops and
POIs should say which side they're on — "Flying J, 5
miles, on the right"; weigh stations get "on your side" /
"on the other side."
What changed: projectOntoRouteSigned + sideOfRoute
compute the signed cross-track of the POI against the
route line; truck stops and OSM POIs announce "on the
right" / "on the left," weigh stations "on your side" /
"on the other side," spoken and on the cards. A near-zero
or ambiguous offset says nothing rather than guess (the
weigh dataset carries no side field — the side is
computed, never stored or invented).

## Item 6 — LANE HIGHLIGHT, OUR OWN BUILD (HERE as idea only)

Austin, Dec 17, 2026, 5:47–5:50 PM CT: use HERE as the
idea only — never their data, code, or branding — and
"highlight which lane to be in for our next turns."
What changed (constants/osmLanes): tier 1 is real
OpenStreetMap turn:lanes data fetched via Overpass, with
a bearing-aligned way pick; each step is stamped with its
lanesSource tier (valhalla / osm / model) so the strip
never presents a modeled lane count as measured data.
Where OSM has no lane data, the highlight falls back to
the maneuver-based model — labeled as the model tier,
never dressed up as real lane data.

## Item 7 — ARKANSAS TRUCK SPEED-LIMIT RECHECK

Austin, Dec 17, 2026, 8:24 PM CT (I-57 South near Walnut
Ridge/Minturn AR, running 70): "I think I'm at a 70 — we
need to do a recheck on all the speed limits for trucks
currently in Arkansas right now." The chip read LIMIT 60;
the Arkansas interstate truck limit is 70. Logged in
road-test-bugs.md.
Investigation (documented in the code comments): OSM
carries NO maxspeed tag on I-57's Arkansas ways at all —
all 25 I-57 / I-57;US-412 motorway ways in the NE Arkansas
corridor are untagged, the trace edge at his GPS spot
returns no speed_limit, and the 30 m Overpass fallback
finds zero tagged ways — so a lone 60 cross-street tag at
an interchange won the modal vote with a count of one and
became the freeway's "limit."
What changed (app/(tabs)/map.tsx, commit 964cd83):
- STATE_INTERSTATE_TRUCK_DEFAULT_MPH {AR: 70}: the
  statutory interstate truck limit fills ONLY a data
  vacuum — the truck positively on an interstate and
  neither source carrying any posted value. A posted
  value ALWAYS wins, so a posted 65 urban stretch still
  reads 65. (Ark. Code §27-51-201; the same 70 the AR
  cap already enforces when a value exists.)
- interstateOnly filter in fetchOsmMaxspeedMph: on an
  interstate, only the freeway's own motorway segments
  vote — cross-street and frontage tags (and motorway_link
  ramps) can no longer outvote an untagged mainline.
The #79 confirm-before-replace anti-flap is otherwise
untouched. Whether Arkansas interstates now read 70 on
the road is the road test's call.

## Epoch

- constants/firstLaunch.ts — FIRST_LAUNCH_EPOCH 79 → 80.

## HARD FREEZE — untouched, as ordered

Pinch zoom, follow, and Resume mechanics: no edits.
Item 2 changed tile-source zoom gates only; the camera
ceiling stays 18 and no camera mechanics moved. Language
pick stays VOICE-ONLY (screen text always English).

## Gates

- tsc: clean (0 errors).
- lint: 0 errors (4 warnings, pre-existing style only).
- address-pin suite (suite54 via run_suite80_full.py):
  52 PASS / exactly the 3 known Lake City FL baseline
  failures (4a dist=0.178 mi, 4b dist=0.178 mi,
  4c dist=0.141 mi) — no new failures. Gates re-run on
  the final tree (with item 7) Dec 17, 2026 evening.
- Local source commits: 07e35a5 (items 1–6) and 964cd83
  (item 7).
- GitHub backup: snapshot commit
  e6e36f4c0db053e2ba1bf3af787ec64909765880 on master
  (force-updated from bf242b3, readback verified —
  remote tree a8b4a8e == local HEAD tree a8b4a8e at
  964cd83; main untouched). Method: backup_build80.py
  (per-blob ensure + incremental chunked tree build,
  the #78/#79 pattern). Note: the first backup run was
  interrupted by a runtime restart before the ref
  update; the remote ref was confirmed still at bf242b3
  before the re-run, which completed and read back OK.
- EAS build: 13ce6bee-6f07-4ba3-9c73-e2307d0d6f99,
  FINISHED (gitCommitHash 964cd83 — includes item 7).
  APK (URL taken ONLY from `eas build:view --json`):
  https://expo.dev/artifacts/eas/MzRxWgZX8orQPQUpS9oIizpEJx9EAuZ0HAfsTdVSIFs.apk
  — verified: range GET HTTP 206, PK header, 203,040,689
  bytes.
- Submit note: the scripted submit (submit_build80.py)
  failed twice for local environment reasons — /tmp is
  a 512 MB tmpfs (ENOSPC on the project tarball), and a
  TMPDIR inside the repo breaks EAS's shallow clone
  (EINVAL). The successful submit ran eas build directly
  with TMPDIR on the home filesystem (~/.tmp-eas).
