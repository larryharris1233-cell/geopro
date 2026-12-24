# Build #89 — Report

**EAS build:** c9a2ccef-2f49-4990-825d-98adf5dd20cb — FINISHED (exactly ONE build submitted from this dispatch; submit via hidden_files/submit_build89.py, preview profile, Android APK)
**APK:** https://expo.dev/artifacts/eas/YkX3secjcTcoEZppd21ukm5kW9Pai9Jvt9U4BK7fsak.apk
**APK verified:** live range GET **HTTP 206 Partial Content** + **PK header** + Content-Range total **284,094,755 bytes**; chime 2A (md5 f241e04f78b1f4c0cc9a5ffee76c90bf) and arrival horn H3 (md5 b85b13207aaa5a2279e97765bb225306) both found by content hash inside the APK (res/yV.wav / res/KY.wav). (Note: the first verify pass used urllib for the range GET and got a 403 from the signed-URL redirect chain; the curl pass above is the real result — the APK itself was never in question, the full download parsed as a valid zip with both assets inside.)
**Gates:** tsc **0 errors** · lint **0 errors, 4 pre-existing warnings** (the first lint run died on the default Node heap limit — environment, not a finding; rerun with a 4 GB heap passed clean) · address pin suite **52 PASS + exactly the 3 known Lake City FL failures (4a/4b/4c)** — baseline held (log: geopro hidden_files/suite89-run.log).
**Epoch:** FIRST_LAUNCH_EPOCH 88 → 89.
Everything below ships **ATTEMPTED, not proven** — Austin's road test decides.

---

## Item 1 — POI top strip (replaces the POI pop-up card)

- The across-screen POI pop-up is **retired at the announcement path**: when the 5-mile POI winner is picked in `handleNavFix`, the voice announcement is unchanged, but the `showWeighAlert(...)` call that raised the dock card (short text / BIG card / tap target) is gone. Weigh-station cards, low-bridge cards, and hazard banners keep the dock exactly as before — they are not POI pop-ups.
- **The strip:** computed in `handleNavFix` on a 4 s throttle from the same sources the announcements use — bundled truck stops (stops layer on), weigh stations (weigh layer on), and enabled OSM POI categories from `osmPoisRef` (cameras/incidents skipped — not destinations). Straight-line pre-filter ≤26 mi, projected onto the route, kept ahead within (0.05, 25] mi, sorted by distance, nearest **6**. State only updates when the signature (ids + distances at 0.1 mi grain) changes, so the strip doesn't flicker per fix. Cleared in `stopNav`.
- **Render:** a horizontal scroll row of 62×58 dp navy tiles directly under the turn banner (`top: bannerTop + bannerHeight + 32`), each tile showing the stop's drawn brand badge (same `renderBrandBadge` the markers use) or the category icon, with the live distance underneath (feet under 0.95 mi). **Tap a tile → `routeToPoiNow(...)`** — the #60/#63 replace-trip funnel the map markers use.
- **Card rule intact:** the strip is gated `turnBannerUp && !dashMode && !inPip && !alertCardUp` — while any alert card owns the screen the strip is down, and it returns when the card clears. The top-left stack (Elev/SAT + WEIGH chip) drops +56 dp while the strip is up so nothing slides under it.

## Item 2 — CB voice set

**Design choice (documented per the dispatch):** CB is an **announcement style, not a fifth voice**. New `NavOptions.cbTalk` flag (constants/navOptions.ts) layers Austin's CB phrasing over whichever named voice is picked (Patty/Sandy/Hadley/Henry); `speak()` and the native engine are untouched, so the voice pipeline's behavior is identical with the flag off. Toggle lives in **More → Navigation → "CB talk"** ON/OFF pill under the Voice row; turning it ON speaks a sample line in the picked voice. **Default is ON** — Austin approved the set as his wording; if he wants it opt-in instead, it's a one-line default flip. **No "bear in the air"** — no data source, not faked.

Phrasing, exactly as approved:
- **Speed warning:** "Warning, you're [N] miles over the speed limit, good buddy. Ten four." (N = actual amount over; on-screen banner unchanged).
- **Arrival:** "You have arrived at your destination, good buddy, ten four." on auto-advance into arrival steps (type 4–6), replacing the plain arrival phrase; the **H3 horn still plays** exactly as #87 built it.
- **Police:** "Smokey ahead, good buddy." at both the 5-mile and 1-mile hazard calls (the ⚠️ banner keeps the distance).
- **Other hazards:** "Breaker breaker — [label], in 5 miles." / "…, in 1 mile." (labels already end in "ahead").
- **Route start:** "Hammer down, let's roll." prepended to the first instruction as **one utterance** (a pending-ref set by `startNav` before `setNavIndex(0)` — a separate speak() would have been cut by, or cut, the first instruction).
- **Trip end:** "Keep the shiny side up." spoken **after** `stopNav()` at the two genuine End buttons only (rail End, steps-panel End) — `stopNav` calls `Speech.stop()`, so the farewell must follow it; route replacement / clearRoute teardowns that also pass through `stopNav` do **not** say it.
- Scope notes: the incident-report path and the self-report confirmation were left unchanged (not in Austin's six lines).

## Item 3 — Bobtail / single-unit constant size (the #88 miss, now in)

- New `constantSize89` in map.tsx: trailer rigs (as #88) **or** any truck pick that is a bobtail or has no articulation (rigid branch — RV, tour bus, dump truck, wrecker, and all bobtail variants).
- For those picks: zoom tier pinned to **'regular'**, tier factor **1.0**, and the near-turn shrink (`markerSmallAtTurn`) is **retired** — nothing about them changes size with zoom, per Austin's rule. Trailer rigs are untouched (MARKER_SCALE_88 = 1.5 constant, full-rig framing as #88). Pac-Man unchanged.

## Item 4 — One-minute auto-Resume

- Pinch-held map sessions now arm a **60 s** timer (`armPinchReturn89` inside the existing pinch-hold flow). Every touch re-arms it — the minute is always a full minute of *not touching*.
- On fire: if navigation is still active and the session is still pinch-held, it calls the **same exit as the Resume button** (`exitNavManualControl('auto-return')`) — the adopted zoom survives as the follow baseline, exactly as a Resume tap leaves it. If an alert card is up at fire time, it **re-arms at 5 s** instead of firing — it never fights the card flow.
- Grab/pan sessions keep the exact existing 4 s path. Pinch and Resume mechanics are otherwise byte-for-byte the frozen behavior; this timer is the only addition, per Austin's Dec 19 amendment.

## Item 5 — Measured light anchors (the yellow-dots fix)

- **Measurement:** `hidden_files/measure_lights89.py` (PIL/numpy) measured every vehicle's art: rear pairs from the centroids of the art's own red light-bar clusters; front pairs from detected amber/bright clusters where distinct, else the alpha-silhouette's own front corners (inset); side markers from silhouette edges at length fractions. A "lopsided-center distrust" rule mirrors a side when one side's detection lands in the middle 30% while the other fell back. **Result: 30 pairs detected on real light clusters, 24 silhouette fallbacks; ALL trailer rears, rigid rears, and bobtail rears sit on real light bars.** Contact sheet (`hidden_files/light-anchors89-contact.png`) visually verified — dots land on the art's lights/edges. Raw data: `hidden_files/light-anchors89.json`.
- **Tables shipped** in constants/navOptions.ts: `TRUCK_LIGHT_ANCHORS` (articulated cab fronts + trailer rears/sides, incl. blue-doubles second trailer), `RIGID_LIGHT_ANCHORS` (final 92×150 frame, contain-mapped from masters), `BOBTAIL_LIGHT_ANCHORS` (fractions of each master's alpha bbox). map.tsx's LightDots geometry now consumes these in all three branches (articulated / rigid / bobtail) — **the hardcoded frame-corner constants {20,5}/{72,5}/{72,145} survive in no branch**, bobtail art-box corners included.
- **Ram hotshot bobtail measured for real:** canvas aspect 1073×1209 = **0.8875** (`BOBTAIL_MEASURED_RATIO`), replacing the generic 0.66 estimate it floated on.
- **Google overlay zoom-tier lag closed:** map.tsx passes `navLightsKey` carrying epoch + make + **zoom tier**; `GoogleMapDisplay` accepts the prop and uses it as the lights-overlay marker's key (fallback keeps the #87 shape). A tier flip now remounts/re-snapshots the overlay in step with the rig bitmap — the stale full-size snapshot behind the Dec 19 zoomed-out dot spread has no path to recur. MapLibre draws the same measured geometry natively.
- Hazards, turn signals, brakes, and night side markers all read the measured anchors. Pac-Man stays dotless. The wrecker's own measured light-bar flash is untouched.

## Regression sanity (#85–#88 headlines, code-presence verified in the final tree)

Approach shield + `reroute-shield` crumb ✓ · expo-audio `interruptionMode: 'duckOthers'` at startup ✓ · banner EXIT box + highway shields ✓ · drawn brand badges ✓ · MARKER_SCALE_88 = 1.5 + trailer framing ✓ · one-clock facing / fifth-wheel anchor references intact ✓ · chime 2A + horn H3 assets hash-verified inside the APK ✓ · EIA auto-fetch (constants/eiaPrices.ts → api.eia.gov) ✓ · construction hazard label ✓ · #85 stop gate (stopGateSinceRef) ✓ · geopro-proto untouched ✓.

## Missed / carried to #90

**Nothing from the five items is unimplemented.** Open risks are road-test questions, not code gaps: (1) silhouette-fallback front pairs (24) are measured from the vehicle's own outline, not detected lamps — if any front pair reads wrong on the road, that vehicle's front detection gets a second pass; (2) CB default-ON is an implementation choice Austin may want flipped to opt-in; (3) the strip's 25-mile window / 6-tile cap are first-pass values.
