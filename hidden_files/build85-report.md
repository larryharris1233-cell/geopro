# Build #85 — Report

**Status: built, download link verified, all fixes
ATTEMPTED and UNPROVEN until Austin's road test.** Nothing
below is claimed fixed — the road test decides, as always.

Full approved build: Austin approved the recap Dec 19,
2026, 6:11–6:13 AM CT (all items + the 896 name repairs)
and said Start. Twelve items, listed in the checklist.

- EAS build: `fca12f91-5420-4ed9-b6af-a5db94fbbf81`,
  FINISHED (status read via `eas build:view --json`, per
  the #55 lesson — never the poller).
- APK (URL taken ONLY from `eas build:view --json`):
  https://expo.dev/artifacts/eas/uNHfRXvXzyHvNOYuLlucbC9n-gWl6bwNKVxgmINhyUo.apk
  — verified: curl -L range GET HTTP 206, PK zip header,
  **270,918,995 bytes** (Content-Length, matched by the
  full download's on-disk size during the config check).
- Exactly ONE EAS build was run for #85, as ordered.
  Included credits are exhausted; the submit output noted
  48 builds beyond included credits this period, $3.00 in
  additional usage so far — this build ran at
  pay-as-you-go rates.
- EIA key check: the built APK's baked app config carries
  `extra.eiaApiKey` — present, 40 characters. The value
  was never printed, logged, or recorded anywhere.
- Gates: tsc clean (0 errors); lint 0 errors / 35
  warnings (pre-existing unused-disable-directive set, no
  new errors); address suite (suite54 via
  run_suite85_full.py, live keys loaded the established
  way): **52 PASS / exactly the 3 known Lake City FL
  baseline failures** (4a 0.178 mi, 4b 0.178 mi, 4c
  0.141 mi — identical to #80–#84), no new failures.
- Local commits: `c10f6a4` (items 2+3 data), `3137ed9`
  (items 1+5+6+7+9, map.tsx), `918ea89` (item 8),
  `ce1434a` (item 4), `37085a1` (items 12+6), `d43ce46`
  (item 11), `186319f` (epoch 85), plus tooling and this
  report/checklist, plus the backup-record commit.
- GitHub backup (larryharris1233-cell/geopro): `master`
  force-updated ONLY (`main` untouched) to snapshot
  commit `4e2e85c`, read back and verified — remote tree
  `fef38d7` == local HEAD tree at backup time. (Two
  runs: the first backed up HEAD `34d7a16` as `16aac3f`;
  a second run followed after the item-5 constants file
  was committed — see the note in item 5. The shipped
  APK was verified by bundle inspection to contain all
  #85 markers, item 5 included: EAS uploaded the working
  tree.)
- Frozen, untouched: pinch zoom / follow / Resume
  mechanics (turn auto-zoom as shipped in #83 is the only
  zoom change and was verified present, not modified),
  themes (Hammer Lane + Pac-Man only), the geopro-proto
  project. The Report pop-up 3-second auto-dismiss was
  WITHDRAWN by Austin and was NOT built.
  FIRST_LAUNCH_EPOCH 84 → 85.

## Per-item results

1. **Joplin reroute fix — DONE in code, ATTEMPTED.**
   Three layers, all in app/(tabs)/map.tsx:
   (a) THE STOP GATE: on every nav fix, a standstill
   (speed <2 mph) sustained 10 s within 0.25 mi of a
   bundled truck stop pin — or 25 s while >0.07 mi off
   the route line anywhere — suppresses reroute
   detection outright and resets every off-route
   streak, so a parked truck is never "off route." One
   fix over 8 mph releases the gate instantly. The
   pause is spoken/shown ONCE per stop ("Stopped.
   Rerouting is paused until you are rolling again."),
   never on a loop.
   (b) ORIGIN HEADING: the Valhalla origin location now
   carries the truck's live course (heading ± 60°
   tolerance) when one is known, so a plan computed
   from inside a lot knows which way the truck faces.
   Google/HERE request builders have no heading field;
   they are covered by layer (c).
   (c) FIRST-MANEUVER GUARD in finishPlan (the shared
   adoption point, dip-guard precedent): for reroutes
   whose origin is off-network (near a bundled stop or
   >0.07 mi off the current line), a plan opening with
   a left turn / U-turn within 0.06 mi of the origin is
   rejected — a clean alternate is promoted when one
   exists, otherwise the old route stays and the
   failure is classified 'busy' so the quiet-retry
   chain re-plans once he's rolling on the real road.
   Honest limit: the app cannot read turn-restriction
   data, so the guard treats EVERY immediate left/U
   out of an off-network start as suspect — a legal
   left out of a lot will also be held until he's
   rolling. That trade is deliberate and is Austin's
   road test to judge.
2. **Sweep data ships — DONE.** data/truckStops.json
   and data/restAreas.json as updated by the Dec 18–19
   sweep are in the tree and bundled (both are imported
   by the app; counts at commit: 8,133 stops pre-repair,
   2,629 rest areas; stops 8,132 after item 3).
3. **896 name repairs — DONE.** Script
   hidden_files/repair_names85.py applied the sweep's
   shadowed list: **856 repairs applied, 0 skipped**
   (896 shadowed entries → 856 unique bundled targets;
   duplicate targets took the closest named element).
   The generic unnamed node at the Joplin QuikTrip site
   (6601 E 32nd St) was retired — the named QuikTrip
   record stands there. Manual records (Workman's TA,
   Joplin QuikTrip) intact. 1,282 records remain generic
   "Truck stop" — no named element exists near them, so
   they stay honest rather than invented. Log:
   hidden_files/name-repairs85-log.json; pre-repair
   backup: hidden_files/truckStops.pre-namerepair85.json.
4. **Fuel EIA auto-fetch — DONE in code, ATTEMPTED**
   (first live fetch happens on the phone). New
   constants/eiaPrices.ts: on Fuel-tab open it fetches
   EIA's Weekly Retail On-Highway Diesel Prices (US
   national + PADD 1–5 + California) with the
   EIA_API_KEY baked via app.config.js extra (key
   verified present in the built APK; value never
   recorded). Cache on the phone; fallback chain = live
   fetch → last saved fetch → bundled snapshot (the old
   Oct 5, 2026 numbers, still wearing their week). The
   EIA week date shows on the Regional averages card
   and in the hero line; the About note says plainly
   which kind of data is on screen. Rocky Mountain row
   overflow fixed (name flexes/shrinks, price never
   shrinks).
5. **Traffic wording — DONE in code, IN THE APK.**
   constants/trafficIncidents.ts `incidentLeadIn()`:
   work-zone / construction / road work / resurfacing /
   paving / bridge work / lane closure events announce
   "Road construction ahead"; everything else keeps
   "Traffic incident ahead." The map announcement uses
   it for both speech and display.
6. **Scroll health — DONE in code, ATTEMPTED** (feel
   is a road-test call). My Truck and Route settings
   panels: bodies now scroll inside the capped panel
   (headers fixed) — through #84 their lower rows ran
   off-screen unreachable. POI picker: the tile grid
   scrolls. Places-on-map list: flexShrink so the
   Reload button stays inside the panel. More tab:
   removeClippedSubviews on the tab ScrollView +
   resizeMethod="resize" on the picker/logo images
   (decode-time scaling instead of 16 full-size bitmaps
   in the render tree).
7. **"Clear all from map" dead — root cause found,
   fixed by item 6.** The handler (clearAllPoiCategories)
   was verified correct in code — it clears every layer
   and saves. The button sat BELOW the unscrollable
   15-category grid, pushed behind the bottom tab bar:
   visible half-cut in screenshots, untappable. The
   grid now scrolls and the button sits fixed beneath
   it, always reachable. ATTEMPTED.
8. **Places load failures (Blue Beacon / Truck
   Dealers) — diagnosed live, fix ATTEMPTED.** Live
   tests the morning of Dec 19 with the app's exact
   queries at Joplin (40 km): the two failing categories
   run the heaviest queries in the set — Blue Beacon
   regex-scanned EVERY node/way/relation in the radius
   (one run took 107 s on overpass-api.de, far past the
   app's 45 s per-endpoint abort), Truck Dealers
   regex-tested every shop of any kind; meanwhile
   overpass-api.de was answering instant 502 "at
   capacity" and the kumi.systems mirror returned an
   HTML database-error page. Fixes in constants/poi.ts:
   Blue Beacon anchored to amenity=car_wash (a Blue
   Beacon IS a truck wash in OSM; the brand must still
   match), Dealers' brand scan anchored to
   shop=car|truck, postOverpass retries a capacity
   answer (429/502/503) once after 5 s on the same
   endpoint, and a third fallback endpoint
   (overpass.private.coffee) joins the list. Evidence
   the anchor works: the optimized dealers query
   completed and returned the two real Joplin dealers
   (Neosho Freightliner; Rush Truck Centers – Joplin);
   the optimized Blue Beacon query drew an instant
   capacity 502 on that attempt — server-side, which is
   what the new retry is for. Whether the categories
   load reliably on the phone is the road test's call.
9. **Map-button overlap — DONE in code, ATTEMPTED.**
   The top-left stack (zIndex 16) overlapped the rail
   menu's Map/Satellite/Terrain row: its frame ate taps
   and its Elev/SAT text printed over the "Map" pill.
   The stack container is now pointerEvents="box-none",
   the Elev/SAT readouts are pointerEvents="none", and
   both readouts hide while the rail is open. The WEIGH
   chip and alert-dock buttons keep their taps.
10. **#83 fixes verified present, NOT redone — DONE.**
    TA→"T A" (plus QT/BP) spelling inside speak()
    (map.tsx, commit e801da2); weigh "on your side / on
    the other side" (poiSideSpoken, used by the weigh
    announcement); turn auto-zoom staging + interchange
    pin-window (commit dea61d6) — all ancestors of HEAD
    and intact in this tree.
11. **Dump truck art — DONE, AI re-draw DISCLOSED.**
    The top-down master (assets/trucks/top-dump-truck.png)
    and picker picture (assets/trucks/picker-dump-truck.png)
    were AI-edited to fill the bed with heaped rock and
    dirt, then transparency was restored with an
    edge-connected white key (the key_livestock83
    pattern) and the Google density marker sets
    recomposed at the standard sizes. These are
    re-draws, not pixel-exact edits of the originals.
    Originals backed up as hidden_files/pre85-*.png;
    preview composites eyeballed PASS (load reads
    clearly at marker scale).
12. **Picker lineup — DONE in code.** Black & white
    Volvo REMOVED from the picker (its art stays in the
    tree/tables); stored picks of it migrate to the
    Freightliner Cascadia via RETIRED_MAKE_SUCCESSORS
    (the #83 RV pattern). The black Class A RV (red/
    white swoosh) is BACK, placed directly before the
    tour bus; single-unit, no bobtail chip; a stored
    RV pick from before #83 is live again. Lineup
    stays 16 shown.

## NOT in this build (by order)
- Google Proto work (separate recap still owed).
- The Report pop-up 3-second auto-dismiss — asked for
  and WITHDRAWN by Austin Dec 19; not built.
- Any change to pinch zoom, follow, or Resume.
