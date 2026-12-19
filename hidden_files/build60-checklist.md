# Build #60 — checklist (Dec 12, 2026)

**Build:** ID **f0044a53-dd19-4a08-bc75-525df3dc40e2**, profile preview,
platform android. ONE EAS submission (a first submit attempt failed
client-side before any build was created — the build message exceeded
EAS's 1024-character limit; the message was shortened and the single
real submission followed). Final status/APK verification from the EAS
build RECORD (`eas build:view --json`) — see the verification block at
the end of this file.
**APK:** https://expo.dev/artifacts/eas/Ox62qKcYGUqFZWp2shR2czWqErp0IIcht-MwoiT3yVU.apk

**EAS cost check (before submitting):** build:list for the
Dec 7, 2026 – Jan 7, 2027 cycle showed 12 builds before this one
(≈$12 at the ~$1-per-build rate against the cycle's $45 included
credit on the $19 Starter plan — the count includes the two ERRORED
#57 submissions). #60 is build 13 — no overage risk; submitted
without stopping.

**Gates (all before building):**
- `npx tsc --noEmit` — CLEAN.
- `npx expo lint` — **0 errors** (4 warnings, the same pre-existing
  categories as #59: require-import at map.tsx:302, two
  exhaustive-deps, one unused 'geocodeAddress').
- Address suite (run_suite60_full.py → test_geocode_suite54.js)
  — **3 failures, exactly cases 4a/4b/4c** (Lake City FL, the
  documented Google-first exception), identical to the
  #56/#57/#58/#59 baseline; 52 PASS lines, all source checks PASS
  (D1 chomp, F1 strip, B1 offsets, B2, C1, G1 alert dock, ARCH
  Google-first, H2 weigh dataset 36).

## Per-item proof (code)

1. **BOTTOM BAR v2.** constants/routeSettings.ts: `RouteSettings`
   gains `stripReadoutRight: StripReadout` (default `'arrive'`,
   sanitizer mirrors the left card's). app/(tabs)/map.tsx: the
   #59 single-tab IIFE is replaced by `renderStripCard(side)` —
   one Pressable per end of the strip, same four-page cycle
   (miles → time → arrive → compass, four dots), each card
   persisting its own pick (`stripReadout` left /
   `stripReadoutRight` right), long-press on either speaks the
   trip summary as before. The speed stat and the LIMIT badge
   now ride together in the new `stripMiddle` cluster between
   the two cards; with both cards at tripBox flex 2 the badge
   lands in the middle of the whole bar. The right card mirrors
   the left's divider treatment via `stripTabRight` (divider +
   padding flipped to its left edge). This supersedes #59's
   bottom-bar layout, per Austin's Dec 12 ~1:50 PM ruling.
2. **Every POI one-push-to-route.**
   (a) Ahead-notice dock: `showWeighAlert` gains an optional
   target (latitude/longitude/name). The POI heads-up winner
   passes its candidate coordinates (bundled stops and OSM POIs
   both carry them) with the card title / spot name as the route
   label; both weigh-station alerts (5 mi and 2 mi) pass the
   station's coordinates and name. `renderAlertDock` renders a
   Pressable with a "Tap to route there ›" hint line whenever a
   target is present; the tap (`routeToAlertTarget`) clears the
   prompt and makes the same start-now call as the popup cards
   (`truckRouteTo(lat, lng, name, true)`). Non-place prompts
   (weather, hazards, low bridges, speed, state welcomes) pass
   no target and stay plain readouts — a low bridge is not a
   destination.
   (b) Map markers: both displays. Google props
   (onStopPress/onWeighPress/onPoiPress) and the MapLibre badge
   Pressables for stops / weigh stations / OSM POIs now call
   `routeToPoiNow(lat, lng, name)` — clears any open card and
   starts navigation straight to the place. The #59 popup cards
   and their explicit buttons (Truck route / Add stop / Start
   route / title tap) are untouched. Facility name labels stay
   pointerEvents-none readouts (labels, not POIs).
3. **Blue Beacon.** constants/poi.ts: new `'bluebeacon'`
   category — label "Blue Beacon truck wash", `car-wash` glyph,
   OSM source, layer default OFF (like the other opt-in layers;
   it appears in the map's Places panel, the rail POI picker,
   and More's POI switches automatically via POI_CATEGORIES).
   Overpass statements match the brand the CAT Scale way:
   `brand` / `name` / `operator` ~ "Blue Beacon" — never a
   generic car-wash scan. FALLBACK_NAMES entry "Blue Beacon
   Truck Wash"; poiSpokenNoun returns "Blue Beacon truck wash"
   so the 5-mile heads-up speaks it, and the heads-up target
   plumbing (item 2a) makes its dock tappable like every POI.
4. **Weigh toggle visibility.** NO station data added or
   changed (Austin's ruling: the Tennessee adds are OUT — his
   switch was off). The weigh layer switch now shows its state
   on the map at all times: a `⚖️ WEIGH ON/OFF` chip in the
   top-left stack (green-edged dark pill when ON, solid alarm
   red with white text when OFF), one tap flips the same
   `togglePoiCategory('weigh')` switch the POI panel and More
   use. The stack's render gate now includes `poiLayers !==
   null` so the stack — which never fades in clean-map mode —
   is up whenever the prefs are loaded. The cockpit dash gains
   a matching weigh cell in its bottom bar (ON/OFF, red when
   OFF, tap to flip; new CockpitDash props weighOn /
   onToggleWeigh).
   HONEST NOTE: the weigh ANNOUNCEMENTS were never gated on
   this layer in code (the nav loop iterates the bundled
   dataset directly) — the chip surfaces the switch Austin
   found, in the state he left it; it does not change what
   announces.
5. **Shield art.** Root cause: the interstate face was TWO
   pieces — the blue badge View plus a separate thin red band
   child (`shieldBand`) — and the Google display's shield
   markers are static snapshots (tracksViewChanges={false}).
   One slot's snapshot caught the badge before its band child
   drew; a snapshot is never retaken, so that slot rode the
   whole stretch as a plain blue box with "40" while the other
   slot showed the full shield. The face is now ONE view at
   both render sites (googleShieldBadge + the MapLibre
   marker): the red crown is the badge's own top border
   (borderTopWidth 6, borderTopColor #C8102E) over the blue
   body (#003F87) with the white outline on the other sides —
   crown and body draw in a single pass, so there is no
   separable piece for a snapshot to lose. `shieldBand` style
   retired. Shield placement/identity logic (#59) unchanged.

## NOT verifiable in code (field-proof list for Austin)

- Bottom bar: two cards, one at each end; tapping either one
  cycles ITS pages only (miles/time/arrive/compass) and the
  pick survives an app restart; speed + LIMIT sit in the
  middle; both cards readable at his system font size.
- POI pushes: when a "Gas station · 5 miles ahead" / truck
  stop / weigh dock pops up, it shows "Tap to route there" and
  one tap starts navigation to that place; tapping a POI icon
  on the map routes straight there; popup cards still open
  from their other paths with working buttons.
- Blue Beacon: layer toggles on in Places; washes appear where
  OSM has them tagged (coverage follows OSM tagging — sparse
  spots are a data limit, not a bug).
- Weigh chip: visible on the map at all times, red OFF /
  green ON, tap flips it and the POI panel + More switches
  agree; dash bottom bar shows the same state.
- Shields: BOTH interstate markers render the full red-crown
  shield at all times, including right after the route starts
  and after long cruise stretches.
- No regression: full-maneuver voice calls, banner text, PiP,
  themes, #59 chevrons (exactly 3), tap-to-navigate cards.

## Verification (from the build record)

Verified from the EAS build RECORD (`eas build:view --json` via
verify_build60.py): status **FINISHED** on the single submission;
artifact range GET → **HTTP 206 + PK header** (50 4b 03 04);
APK **164,802,777 bytes**; in-APK app.config → hereApiKey 43,
googleGeocodeKey 39, firestoreApiKey 39 (production-env flip at
submit, eas.json reverted after). The JS bundle inside the APK
contains the #60 strings: 'Tap to route there ›' and 'WEIGH'
(found in the Hermes UTF-16 string table), 'Blue Beacon truck
wash', 'Blue Beacon Truck Wash', 'stripReadoutRight',
'bluebeacon', 'weighChipOff', 'stripMiddle', 'Route to weigh
station', 'Route to truck stop', the strip cards' 'card
showing' labels, and the #59 'hlc-chev-' slot keys (no
regression). Note: the range GET was done with curl -L —
Python urllib drew a 403 from the artifact CDN on the redirect
target; the record's URL itself is verified good.
Local commits f143742 (code) + bd2fb42 (checklist/scripts).
GitHub backup: snapshot commit 9083fff, master ref
force-updated 83a1d45 → 9083fff and read back — remote tree
3ee0d90 verified equal to the local HEAD tree at that point
(the stock api_push_backup.py ref write failed 422 'not a
fast forward' as documented; hidden_files/backup_build60_ref.py
did the force-update + read-back). A final docs commit follows
and is re-backed-up the same way.
