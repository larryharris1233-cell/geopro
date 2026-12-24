# Build #55 — feature checklist (per app_build_feature_verification)

Austin's asks (Dec 10–11, 2026 field reports, approved Dec 11):
1. Shields: the badge must be the road the route is ON — interstate wins on concurrent corridors (US-41 shown on I-75 near Lenox GA); at least 2 shields of the current road visible, all road classes, skip-nearest placement, ~8.5-mi lookahead.
2. Swap PiP and the 9-dot grid buttons (PiP behavior LOCKED since #51 — only the button moves).
3. Chevrons: one fixed size, even distance-based spacing, Stockbridge GA look (sparse, large, white, dark outline). Kill the Perry carpet, the High Falls clusters, the I-675 giant fanning arrows.
4. Top status bar: reserve the top inset — the app must not cover the phone's time/battery/signal (SmartTruckRoute is the model).
5. Turn-banner veer arrow beside the distance, driven by the actual maneuver.
6. Lane guidance at interchanges/multi-lane turns (SmartTruckRoute model) — firm must-have.
7. Truck marker snap-to-route on tight loop ramps (I-285/Loop Rd infield cut).
8. Live traffic colors not visible — investigate and fix.
9. Weigh stations on Firestore: 5-mi notice states OPEN/CLOSED from reports only (NEVER default OPEN; unknown = UNAVAILABLE); report prompt 0.5 mi PAST the station; seed the 32 stations; rules file shipped.
10. Verify the four voices (Google Maps / Woman / Man 1 / Man 2) are present and wired.

## Items and proof

### 1. Shields
- `roadShieldForStretch(steps, idx)` in map.tsx: identity of the run between real maneuvers; an interstate anywhere in the stretch wins for the whole stretch. Used by the head badge AND `segKeyAt` (continuity), ladder 1–8 mi unchanged, skip-nearest unchanged.
- Google steps now carry `streetNames` extracted from the instruction text (`roadNamesInInstruction` in googleRouting.ts) + the `maneuver` enum — before #55 Google steps carried NO street names at all, so Google-planned shields had nothing to read.
- PROOF (code): extraction harness (real functions pulled from source, transpiled) — 10 shield/road-name cases PASS: corridor steps naming only US-41 resolve I-75 forward AND backward in the stretch; a real turn ends the stretch (US-41 after the turn); a pure US-41 stretch stays US-41.
- PROOF (field): UNPROVEN — needs Austin's nav screenshot on a concurrent corridor (I-75/US-41 in south GA) showing I-75 shields, ≥2 in view.

### 2. PiP ↔ dot-grid swap
- Banner mode: PiP top = bannerBottom + 248; rail toggle top = bannerBottom + 8. Parked: PiP = spacing.md + 244; rail = spacing.md + 304. Rail scroll maxHeight formula updated to the rail's new top. No other PiP code touched (grep-verified: the Android PiP module, pipState, and the PiP banner are unchanged).
- PROOF (field): UNPROVEN — needs nav screenshots (standard + satellite) showing PiP at the bottom slot and the grid at the top, and PiP itself still entering/exiting as in #51.

### 3. Chevrons
- Root cause: the Google display derived spacing/size from `viewSpanM`, which only settles on region-change-complete — during follow it froze stale (stale-small = Perry carpet; stale-huge = I-675 fanning arrows).
- Fix: map.tsx computes spacing/size from the LIVE follow zoom (`camZoomRef`, same source as pelletRadiusMeters) with the component's own proportions (spacing = span × 0.22 clamp [300, 120000]; size = spacing × 0.16 clamp [40, 12000]) and passes them as props; the component's viewSpanM math remains only as the parked-browsing fallback. `buildRouteChevrons` itself was already distance-based and is unchanged. Chevron zIndex 5 → 6 so they ride above the new traffic segments.
- The pink line in the I-675 shot: cause UNPROVEN (candidates: the Pac-Man pellet braid color #FFB897 or a picked neon) — no speculative change, per standing practice.
- PROOF (field): UNPROVEN — needs nav screenshots at cruise zoom near Perry/High Falls/I-675: sparse, large, evenly spaced chevrons.

### 4. Status bar
- `topInset = max(insets.top, Android StatusBar.currentHeight)` in map.tsx; bannerTop and the two other top-anchored offsets (top-left stack, dash alert float) derive from it; an opaque strip (surface color, zIndex 80, pointerEvents none, hidden in PiP) paints the reserved band over the map's top edge. CockpitDash already applied the inset internally.
- PROOF (field): UNPROVEN — needs a screenshot showing the phone clock/battery fully visible above the app UI.

### 5. Veer arrow
- In the banner's distance column under the TO TURN/STRAIGHT label: `return-up-forward` (right) / `return-up-back` (left) / `arrow-up` (straight), from `maneuverDir(turnNextStep)`. `thenArrowName` now consults the Google maneuver enum FIRST (the enum names the side when the text doesn't — "Take exit 227" + RAMP_ON_RIGHT), so the veer arrow, the Then chip, and the lane strip all read the same direction.
- PROOF (code): harness — maneuverDir-dependent lane cases pass for enum-only steps. PROOF (field): UNPROVEN — needs a screenshot approaching a right exit (exit 238A case) showing the right-veer arrow beside the distance.

### 6. Lane guidance
- LIMITATION (documented): the Google Routes REST API returns NO per-lane data — navigationInstruction carries maneuver + text only; lane guidance exists only in Google's Navigation SDK, which this app does not use. Valhalla's real lanes (build #24) still win when present.
- `synthesizeLanesForStep(step, onInterstate)`: exit → exit-side lane lit with the slight-turn glyph (4 lanes interstate / 3 otherwise); turn → turn-side lane lit (3 lanes, sharp = 2); fork → route's half lit through; merge/roundabout/u-turn/unknown → NO strip (never guessed). Strip window widened 0.6 → 1.0 mi (lane changes need the earlier picture).
- PROOF (code): harness — 8 lane cases PASS (ramp right/left, turn right, fork left, merge = none, unnamed = none, Valhalla type-21 exit). PROOF (field): UNPROVEN — needs a screenshot inside 1 mi of an interstate exit showing the strip with the exit lane lit.

### 7. Marker snap-to-route
- `badgeSnapRef` + a 4th `glideBadgeTo` param: when the nav watcher's accepted projection puts the truck within 0.05 mi of the line, the badge target becomes the ON-ROUTE point at the accepted along-position and the motion tick dead-reckons ALONG the route (coordAtAlong) instead of along the smoothed GPS course (the course vector is what chorded across the loop infield). Any raw glide (off-route, rejected projection, no route) clears the snap. Stop/reset clears it too.
- PROOF (field): UNPROVEN — needs a drive (or screen recording) through the I-285/Loop Rd loop or any tight cloverleaf: the marker must stay on the ramp pavement through the whole loop.

### 8. Live traffic
- Root cause: the basemap traffic layer WAS on (showsTraffic, default true) but colors only surrounding roads; the app's opaque route line covers traffic on the driver's own road ahead.
- Fix: googleRouting.ts now requests `routes.travelAdvisory.speedReadingIntervals` (field mask) and parses them onto the route; map.tsx maps them onto the drawn (remaining) line; the Google display paints SLOW #FB8C00 / TRAFFIC_JAM #E53935 polylines over the core line (zIndex 5, chevrons raised to 6); the MapLibre display gets the same segments as a `routeTraffic` GeoJSON line layer. No intervals from Google = plain line, never painted guesses.
- PROOF (field): UNPROVEN — needs a nav screenshot on a congested stretch showing amber/red on the route ahead.

### 9. Weigh stations / Firestore
- `constants/weighStatus.ts`: Firestore REST client keyed by `extra.firestoreApiKey` (EAS env EXPO_PUBLIC_FIRESTORE_API_KEY, all environments, Sensitive — verified present, length 39). Status = newest driver report, fresh 3 h, then UNAVAILABLE. Statuses refresh at nav start + every 10 min in nav, and on Weigh-tab focus. Reports post from the map prompt and the Weigh tab.
- `firestore.rules` (in repo): stations public read / no client write; reports public read + create-only with shape validation (stationId, status open|closed, reportedAt within −10/+5 min, source 'driver'); everything else denied. NOTE: reports are publicly READABLE (a deliberate, necessary deviation from "create-only" — drivers must read each other's reports or the feature cannot work).
- Map: the 5-mi notice speaks/shows the status when known ("— open" / "— closed"; card shows status + report age); unknown shows "status unavailable". Post-pass prompt: station along-positions recorded in the approach band (on-route only, offMi ≤ 0.3); at truckAlong − stationAlong ≥ 0.5 mi the prompt card appears in the top-left stack with big OPEN / CLOSED buttons + dismiss, spoken question, 45-s auto-dismiss, once per station per trip.
- Weigh tab rewritten: no more `status[id] ?? true` — UNAVAILABLE gray pill by default, age text, Report open/closed buttons, filters count only known statuses.
- Seeding/rules deployment: BLOCKED from this environment — the (default) database still has deny-all default rules (verified: REST read with the API key → 403 PERMISSION_DENIED) and no OAuth credential for the owning account is available here, so neither the rules publish nor the seed could run. Seed payload (32 stations, status UNAVAILABLE) + REST seed script prepared for the parent agent's signed-in browser path: /tmp/firestore_seed/batchWrite.json, /tmp/firestore_seed/seed_via_rest.py. Until rules publish + seed lands, the app degrades honestly: every station reads UNAVAILABLE and reports queue only locally in-session (postWeighReport no-ops without backend acceptance — it still updates the local cache).
- PROOF (field): UNPROVEN — after rules+seed land, needs a drive past a bundled station: 5-mi notice with status, prompt 0.5 mi past, report visible on the Weigh tab.

### 10. Voices
- Verified present and wired in code: more.tsx builds the four slots (Google Maps / Woman / Man 1 / Man 2, strict gender rules, female tested before male); the picker renders them; speak() passes navOptions.voiceId.
- Defect found + fixed: the one-shot mount effect swallowed errors and an empty first getAvailableVoicesAsync (cold TTS engine) left NO pills until remount. The load is now a callback with 2 retries and a focus re-run while the lineup is empty.
- PROOF (field): UNPROVEN — needs Austin to open Settings on his phone and confirm the four pills show.

## Gates
- tsc: CLEAN. Lint: 0 errors, 4 warnings — identical to the #54 baseline (all pre-existing, unrelated lines).
- Address suite (suite54): current tree and stashed #54 baseline produce the IDENTICAL result — 6 failures (cases 4a/4b/4c Lake City FL pin 0.124 mi from the suite's expected point; 6a picker instead of pin; 6b/6c not found for 1625 Olive St, St Louis) on BOTH. These are live-Google-data variances that pre-date #55; NO regression introduced. (The Lake City case also remains the documented Google-first exception from #54.)
- Logic harness: 18/18 PASS (shields, road names, lanes).
- EAS: exactly ONE build — ID **0e4a6eaf-f227-4e7c-8bd8-c98390449d1f**, profile preview, platform android. Verified the #54 way: `eas build:view` → **FINISHED**; artifact range GET → **HTTP 206 + PK header**; in-APK app.config → hereApiKey 43, googleGeocodeKey 39, **firestoreApiKey 39** (production-env flip at submit, eas.json reverted after). EAS plan usage could not be read from the CLI in this environment; exactly one build was submitted, per Austin's rule the same single-build pattern as #54.
- APK: https://expo.dev/artifacts/eas/g1r5bU7t24Lh6fUdIhGNh5VfJElW9wqKrHiYpm45sgQ.apk

## Field proof still owed (Austin's on-road test)
Shields on the I-75/US-41 corridor · PiP/grid positions + PiP behavior in both map views · chevron look at cruise zoom (Perry / High Falls / I-675) · status-bar strip visible · veer arrow at a right exit · lane strip inside 1 mi of an exit · marker through the I-285/Loop Rd loop · traffic colors on a congested stretch · weigh flow end-to-end (after Firestore rules+seed land) · four voice pills in Settings.
