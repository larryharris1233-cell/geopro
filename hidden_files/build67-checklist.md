# Build #67 checklist — Hammer Lane Co truck GPS app (GeoPro)

Austin's go (voice call, Dec 14, 2026 ~9:15 PM CT): "Let's put everything that
we talked about into the next build and go ahead and start the next build."
All 11 items below are his approvals from Dec 14 (Trucker Path four, SmartTruckRoute
picks, Street View, fuel price on the 5-mile card) — nothing added beyond them.

EAS build: f9e0d6ca-b7a8-4714-a4d7-a1c956466ac9 · cycle build 21 of the
Dec 7, 2026 – Jan 7, 2027 Starter cycle · APK
https://expo.dev/artifacts/eas/JBre9eevATPTdUICYoeBgrT2e2RFSgZfrPVsdAmXnaA.apk
· 167,748,217 bytes (range GET 206 + PK verified; URL taken from the EAS
build record only). Submitted 2026-12-15T05:41Z, finished 06:04Z.
In-APK checks: baked keys 43/39/39 as expected; every #67 feature string
found in the bundle; camera data proven by host counts (AL 640 / GA 1,280
/ Austin 823 image URLs in the bundle) + IL/IA coordinate float64 pairs;
mile-marker data proven by the I-29 MM 0 float64 coordinate pair (Hermes
stores JSON numbers as binary doubles, so the data checks scan for the
float constants rather than text).

Gates: tsc clean · lint 0 errors (3 warnings, same as #66 baseline) ·
address suite 52 passes, failures exactly the 3 Lake City FL baseline
(4a/4b/4c). NOTE: the suite's H2 dataset assertion was updated 36 → 270
weigh stations to match item 4's intentional expansion (the two station
spot-checks in it — White Springs FL + Mount Juliet TN — are unchanged
and pass).

## Item 1 — Street View at destination — SHIPPED, lights up after Austin's API enable
- Destination card carries the Street View row exactly like the approved
  mockup (thumbnail + capture date + OPEN STREET VIEW), full-screen viewer
  with 45° look-around steps and the Google attribution. The row also
  appears on truck-stop and POI cards. Mapillary ground view stays as the
  always-available fallback.
- The row renders ONLY when Google actually has imagery at the spot
  (metadata check first) — never a dead button.
- BLOCKER (Austin's step, ~2 minutes): every Google key baked into the
  app answers the Street View endpoint "This API is not activated on your
  API project." Austin must, in Google Cloud Console on the app's project:
  (1) enable the **Street View Static API**; (2) if the key he uses is
  API-restricted, add that API to the key's restrictions — OR create a
  Street View key and save it as the `GOOGLE_STREETVIEW_API_KEY` EAS
  variable. The app prefers that dedicated variable and falls back to the
  existing geocoding key, so NO further build is needed once it's on.

## Item 2 — Fuel price on the 5-mile truck-stop alert card — SHIPPED (local-first; sharing waits on rules publish)
- Truck-stop cards (map + Stops tab + Fuel tab lines) carry a
  "Report diesel price" action; the 5-mile alert card shows
  "⛽ Diesel $X.XX · reported Xh ago" when a report ≤72 h old exists —
  and shows NOTHING when none does. No price is ever invented.
- Reports flow through a new Firestore `fuelReports` collection shaped
  exactly like the weigh-station flow, behind a source module
  (constants/fuelPrices.ts) so a licensed price feed can replace the
  source later without touching the cards.
- Austin's steps for cross-driver sharing: (1) publish the updated
  Firestore rules (the geopro/firestore.rules copy now includes the
  fuelReports match — paste in console or re-run deploy_fs.py, which
  republishes rules first); until then prices still save and show on
  the reporting phone itself. (2) Run
  ~/workspace/trucker-app/firestore-seed/deploy_seed67.py to seed the
  234 new weigh stations (same owner-run pattern as Dec 11).

## Item 3 — Traffic cameras + DOT 511 — SHIPPED with honest, corridor-first coverage
- **5,674 traffic cameras** bundled from state DOTs' own published
  feeds; EVERY camera's image URL was individually probed live on
  Dec 14, 2026 and only HTTP-200 image responses were kept (failed
  URLs were dropped, per-state counts in
  hidden_files/trafficcams67-notes.md): IL 1,600 (IDOT ArcGIS,
  CC BY-SA), GA 1,280 (GDOT ArcGIS), IA 1,095 (Iowa DOT), TX 823
  (City of Austin open data, CC0), AL 640 (ALGO Traffic), KY 236
  (KYTC). "Traffic cameras" is a map layer (off by default); tap a
  camera marker → the card shows the camera's current still,
  auto-refreshing every 30 s, labeled as a still. Cameras are never
  announced by the 5-mile POI loop.
- States NOT covered, on the record: MO (MoDOT stills feed is empty;
  HLS video only), IN (documented CARS feed needs credentials),
  AR — **excluded on ARDOT's terms**, which explicitly prohibit
  third-party app use of IDrive Arkansas (needs written permission),
  and everywhere else whose DOT publishes no keyless camera layer.
  Austin's own most-driven states (MO/AR/KS/OK/TX-statewide) are
  largely NOT in the camera set — that's the honest state of public
  DOT data tonight, not a gap we papered over.
- 511 incidents (load while navigating, refresh every 10 min, draw
  as markers, on-route ≤25 mi ahead announced once): Iowa + Illinois
  ArcGIS incident feeds (crashes/closures), plus WZDx work-zone /
  closure feeds for MO, IN, KS, KY, MS, GA and Omaha-only NE —
  work zones are labeled work zones, never dressed up as crashes.
  MoDOT's own traveler-events feed (incidents + closures) is in too.
- Two deliberate exclusions: Arkansas incidents (same ARDOT terms as
  the cameras), and Tennessee's TDOT Smartway events feed — it
  verified open, but Austin's standing "skip Tennessee" ruling
  (Dec 12, 2026) is not stretched to a new data type without his
  say-so; the endpoint is documented in the research notes for a
  one-line enable whenever he wants it. Absence of a feed is never
  shown as "all clear."

## Item 4 — Nationwide weigh-station fill-in — SHIPPED
- Bundled set 36 → **270 stations** (234 added) from states' officially
  published coordinate-bearing lists: TX 46, IL 24, MO 20, FL 19, NM 18,
  KY 17, MN 14, OK 13, WI 13, AZ 12, CO 11, IA 11, IN 8, UT 8.
  Provenance per station in hidden_files/weighstations67-notes.md.
- **Tennessee: ZERO added** (Austin's Dec 12 ruling held). The 4 TN
  stations already in the file predate the ruling (Build #57, FHWA NTAD)
  and were not removed; the Firestore seed excludes TN entirely.
- Honest gaps: states whose published lists carry no coordinates
  (KS, NE, AR, GA, AL, MS, LA, OH, SD, ND, WY) were skipped — no
  coordinates invented. 42 added records have no interstate tag and 95
  no mile marker because the sources publish none. Six official points
  sit 1.75–17 mi from an existing bundled record and BOTH were kept
  (0.5-mi dedupe rule) — worst case Richmond IN (the INDOT point is
  ~17 mi from bundled ws-005, which looks misplaced) — flagged for
  Austin's review, not silently "fixed."
- "Last reported …" line: weigh cards (map + Weigh tab) now show the
  newest driver report EVER seen for a station ("last reported 5 h ago")
  on top of the live OPEN/CLOSED status; it never drives a status.
- Firestore seed for the 234 new stations is generated
  (firestore-seed/batchWrite67.json + deploy_seed67.py) — Austin runs
  it like the Dec 11 seed.

## Item 5 — Route choices — SHIPPED (was mostly there; now comparable at a glance)
- The pre-nav route card already presented Google's alternatives with
  time / distance / tolls and tap-to-pick (Build #54). #67 adds the
  comparison deltas to each chip: "· fastest", "· +N min" (vs the
  fastest), "· shortest" — so the trade-off reads without mental math.
  Toll flags remain engine-reported only (Google reports none; Valhalla
  does); a toll is never invented.

## Item 6 — Richer place cards — SHIPPED (DEF: no source, not shown)
- Truck-stop / POI cards gain a Google Places line: ★ rating (count),
  open-now, and today's hours ("★ 4.3 (212) · Open now · Open 24 hours"),
  cached 7 days, fail-silent — the line appears only with verified data.
  Existing amenity chips (showers, parking, food, wifi, diesel) remain.
- DEF is NOT shown: no per-stop DEF source exists in our data and none
  was invented.
- Caveat: the Places endpoint could not be probe-verified from here
  (requests timed out); the module is fail-silent by design, so worst
  case the line simply doesn't appear until the endpoint answers.

## Item 7 — Lane guidance — SHIPPED as the strongest honest version; still synthesized, never measured
- Austin's starred item. What our sources actually provide: the Google
  Routes REST API returns NO per-lane data (per-lane guidance exists
  only inside Google's Navigation SDK, which this app doesn't use), and
  react-native-maps supplies none. Measured Valhalla lane data still
  wins whenever a route carries it (unchanged).
- What #67 strengthens in the synthesized strip: KEEP_LEFT / KEEP_RIGHT
  maneuvers — the most common interstate steps — previously showed NO
  strip at all and now get the exit-style model; TURN_SLIGHT_LEFT/RIGHT
  join the strip; the strip appears up to **2.0 mi** out on interstates
  (1.0 mi elsewhere); a "RIGHT LANE" / "LEFT LANE" label states the side
  plainly when all route lanes sit in one half.
- Plain limit, unchanged and stated on purpose: lane COUNTS in the
  strip are a model built from the maneuver + road class. The side and
  direction are always the maneuver's own; the count is never a
  measurement of the road.

## Item 8 — Mile markers — SHIPPED, coverage stated plainly
- **3,276 markers** bundled (state DOT milepost layers + OSM milestone
  nodes, coordinates always from the source) and merged with the live
  OSM lookup — a bundled marker is dropped when a live one already sits
  at the same mile, so posts never double-draw. Layer stays off by
  default, like before.
- Strong: I-80 the full 10-state run (2,896 mi); I-70, I-55, I-35,
  I-44, I-29, I-49 (IA/MO/AR) and US-71 near-complete in the corridor
  states.
- Weak, honestly: **I-40 has only 60 markers** — AZ's official layer
  plus fragments. The official milepost layers for OK / TX / NM are
  paywalled or broken, and OSM milestone mapping on I-40 is sparse.
  Off-interstate coverage remains whatever OSM has mapped live.

## Item 9 — Permanent avoid areas — SHIPPED
- Save from the destination card ("Never route me here — avoid this
  area") or the long-press pin card ("🚫 Avoid this area"); 1-mile
  radius; persisted across sessions; listed and removable in
  More → Avoid areas.
- Honest mechanics: Google's Routes API has NO avoid-area parameter,
  so steering happens over the returned options — when a fresh plan's
  picked route crosses an avoid area and a clean alternative exists,
  the app switches to it and says so; when every option crosses it,
  the route card carries the warning. A route the driver picks
  manually afterwards is never overridden.

## Item 10 — State-border spoken alert — SHIPPED, now also free-driving
- The "Welcome to {state}" spoken + banner alert previously fired only
  inside turn-by-turn navigation. #67 shares one crossing ledger
  between navigation and the free-driving trip watch, so crossing a
  state line announces with no route set too — once per crossing,
  never twice, and the first fix after launch baselines silently.

## Item 11 — National truck-stop refresh completion — SHIPPED as a partial sweep (honest count)
- The #66 resume ran again: **33 of 60 tiles fetched, 1,093 stops
  added (6,499 → 7,592), ZERO removed** (verified by id diff against
  the pre-merge file). Biggest hole closed: New York +318 (the
  I-90/I-87/I-81 corridor), TX +139, OH +51, PA +41, ME +37.
- The run's process died in a service restart at tile ~50/60; the
  merge was then run from the on-disk checkpoint, so everything
  fetched is in. **27 tiles remain unfetched** — Overpass returned
  502 / 429 / closed connections all night (both public endpoints).
  Failed tiles are never checkpointed, so the next
  `refresh_truckstops66.py resume` retries exactly those 27.
  Scoped follow-up, same as #66's: finish the sweep when Overpass
  is healthy.
- Guardrails verified after the merge: Casey's CAT Scale file
  untouched (27 verified hosts), #64 truck-capability fuel split
  untouched, nothing bundled removed.

## Regression guardrails — held
- All #66 fixes untouched in behavior: tab-bar focus rule, pinch settle
  adoption, voice retry + reload row, banner speaker repeat, alertCardUp
  suppression (cameras/incidents explicitly excluded from the generic
  5-mile announcement loop so nothing double-speaks).
- #65 rulings intact: WEIGH chip top-left with OPEN face, back-button
  exits the app, OFF means OFF. Truck stays low in frame in all themes.
  Casey's pruning (37) and the #64 truck-capability fuel split untouched;
  the refresh merge removes nothing bundled.

## Austin's three follow-ups (all his-side, none block using the build)
1. Enable the **Street View Static API** in Google Cloud Console (item 1).
2. Publish the updated **Firestore rules** so fuel prices share across
   drivers (item 2).
3. Run **deploy_seed67.py** to seed the 234 new weigh stations (item 4).

## Backup
GitHub backup done after the checklist commit: local HEAD f9d9278,
tree 8fa1004; snapshot commit 02a5a87; backup branch `master`
force-updated 2749a59 → 02a5a87 and read back — remote tree ==
local tree. `main` untouched.
