# Build #77 — Checklist

Austin's order: "Start #77 build" (Dec 16, 2026, 11:02 PM ET).
Scope source: ~/workspace/proactivity/build77-recap-2026-12-16.md.
FROZEN (untouched, per his 11:01 PM ET ruling): pinch zoom, follow,
Resume — no gesture / follow / auto-return / Resume code changed.

## Items

1. **Voice self-restart** — native expo-speech patch gains
   `restartEngine` (unconditional engine teardown + fresh engine,
   promise settled by the init drain) and a PENDING wedge breaker
   (engine stuck in init > 6 s is discarded on the next
   getVoices/speak). Patch regenerated:
   patches/expo-speech+57.0.3.patch (528 lines, contains
   restartEngine + discardWedgedEngineLocked). JS:
   Speech.restartEngineAsync() (src + build + d.ts).
   map.tsx: revalidateVoiceEngine escalates a failed probe to one
   restart (stamps 'engine-restart · <trigger> · voices-back-N' /
   'restart-failed'); the speak watchdog escalates the same way
   before its re-speak. more.tsx: the picker load chain, on
   exhausting its retry budget (empty answer OR rejection), spends
   one restart and reloads the chain on success — the picker names
   return on their own; the guard re-arms on any live answer.
   UNPROVEN until Austin's road test — the bar is back AND staying
   back (the Dec 16 failure died again ~3 h after a reinstall).

2. **Language pick — voice only** — new constants/speechLanguages.ts:
   8 languages (English, Spanish, Russian, Bulgarian, Italian,
   Punjabi, Polish, Ukrainian). One nav option (addressLanguage,
   default 'en', validated on load) drives: the recognizer's lang
   in startVoiceSearch, and speak() — non-English utterances are
   translated by the ordered phrase-rule table (maneuver phrases,
   distance prefixes, alert templates; street names / numbers pass
   through as-is) and spoken with the language tag + the phone's
   system voice for that language (cached voice-id match when the
   engine lists one); the picked English voice id is bypassed.
   UI: "Address language" pill row in More → Navigation under the
   voice names (tap speaks a translated sample), plus an EN/ES/…
   pill by the mic on the search bar opening the 8-language list.
   On-screen text stays English everywhere.

3. **Markers** — (a) cabs enlarged 1.15× (cab segment only,
   trailer pixels untouched) for volvo-bw / blue-doubles /
   volvo-red; their TRUCK_STACKS fractions re-measured on the
   final art (the #72 fractions sat wide of the visible tips) and
   both displays' smoke now uses the measured tips. (b) Three new
   picks wired end to end: pete-livestock, pete-grain, volvo-van
   (picker + top masters from marker-set/cut, full + smoke Google
   density sets; volvo-van has NO stacks in its art → TRUCK_STACKS
   null, no smoke set). Assets: hidden_files/gen_markers_nav77.py,
   data in build77-marker-data.json.

4. **Off-interstate guidance** — near-maneuver patience window in
   handleNavFix (within 0.4 mi of the next turn): the #63 fast
   signals (divergence / progress-reversal) are suppressed, the
   passed-maneuver test needs 4 rises and +0.15 mi (was 2 / +0.08),
   and the plain distance line needs a sustained excursion (5
   fixes spanning ≥ 6 s on fixes with accuracy ≤ 80 m) unless
   grossly off (> 0.12 mi, 2 fixes). Outside the window every
   #63/#65 rule is unchanged; wrong-way signals untouched.
   Speed limit: the Valhalla trace value is cross-checked against
   the active route — an interstate trace match while the current
   step positively names a non-interstate road is discarded to
   the OSM maxspeed fallback; and a matched-road NAME change
   retires the previous road's hold anchor so the #31 hold can't
   carry the interstate's limit onto a new road. Lane strip stays
   the synthesized model; no HERE work.

5. **Fifth-wheel articulation** — trailer heading model in the
   motion tick ((v/L)·sin(cab − trailer), L = 10 m, rolling only),
   rendered on both displays from split cab/trailer density sets
   (gen_markers_nav77.py): MapLibre marker = two pivot layers
   rotating about the fifth-wheel point inside the frame (smoke
   puffs ride the cab layer); Google display = two markers
   anchored at the fifth wheel (cab anchor bottom-center, trailer
   top-center) on the computed fifth-wheel coordinate, cab piece
   carrying the smoke swap (cab-smoke sets cut by
   gen_markers_nav77_cabsmoke.py). RV stays one rigid piece;
   Pac-Man unchanged; Blue Doubles bends at the first trailer;
   Ram Hotshot bends at its gooseneck hitch.

6. **Sweep data + rest-area alerts** — sweep NOT staged at build
   time (still running; data/ untouched) → ships current data
   (7,583 stops / 274 weigh stations), stated plainly. Rest-area
   code fixes: (a) the 'rest' Overpass query now also matches
   highway=services (the common US interstate rest-area tagging
   the rest_area-only query could never return); (b) corridor
   loads that failed at plan time are retried from the nav fix
   handler, throttled to once per 2 min per route, until they
   succeed — one Overpass outage can no longer silence a layer
   for a whole trip. The alert loop itself already spoke/card
   rest areas when data was present (audit-verified).

## Gates

- tsc: CLEAN (0 errors).
- lint: 0 errors (26 warnings, all pre-existing unused
  eslint-disable directives).
- address suite: 52 PASS / exactly the 3 known Lake City FL
  failures (4a dist=0.178, 4b dist=0.178, 4c dist=0.141) —
  run_suite77_full.py, log suite77-run.log.

## Build

- FIRST_LAUNCH_EPOCH: 76 → 77.
- Code commit: 0467ee5.
- EAS build: 6e0de9e2-222a-45e0-b989-49263e21ae69, FINISHED,
  cycle build 31 (the next build after #76's 30; build:list
  confirms no build in between). Profile preview (APK).
- APK (URL taken ONLY from `eas build:view --json`):
  https://expo.dev/artifacts/eas/PwP3l6Hou1h5xdQD1N-eS8vG-XZ_g1g6eLtgo3dzG2U.apk
  Verified by range GET: HTTP 206 + PK header +
  196,928,836 bytes total (Content-Range). (urllib's first
  attempt drew a 403 from the artifact CDN's redirect; curl
  with a browser UA verified cleanly — the file is good.)
- All six items shipped; nothing dropped. Items 1, 4, 5, 6
  are ATTEMPTED until Austin's road test rules on them —
  most of all item 1, whose bar is the voice back AND
  staying back.
