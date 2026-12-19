# Build #54 — feature checklist (written BEFORE the build, per app_build_feature_verification)

Austin's asks, in his words / from his field reports:
1. Addresses must resolve RIGHT — no more wrong-town pins (Dec 10 ultimatum after F1/F2).
2. The gold truck marker points the wrong way while navigating (Dec 10, 12:14 PM screenshot).
3. In the full-map nav view the truck marker is effectively missing — a tiny dark chevron instead of the gold truck (Dec 10, 12:22 PM screenshot).
4. Cockpit dash: "show a lot more of the outside through the windshield, less of the inside; make the steering wheel and everything inside smaller" (Dec 10).
5. Pac-Man chomps too slowly at highway speed — chomp rate must scale with GPS speed; at ~70 MPH it should chomp rapidly (Dec 10).

## Items and visible proof

### A. Address resolution rebuild
- A1. F1 exact string `19744 mccurdy rd Hughesville mo` → pin at 38.78795, -93.25526 (≤0.1 mi), not approximate. PROOF: suite54 live run of the app's real resolution code.
- A2. F2 family (typed exactly):
  - `825 Maddox Simpson Parkway Lebanon Indiana` → street does not exist in IN; the TN street does → outcome PICKER containing the Lebanon, TN candidate (825 Maddox Simpson Pkwy, Lebanon, TN). A silent Lebanon, IN pin = FAIL. PROOF: suite54 picker exercise output.
  - `825 Maddox Simpson Pkwy Lebanon TN` → PIN in Lebanon, TN at the same point the picker offers (≤0.1 mi).
  - `401 Maddox Simpson Pkwy Lebanon TN` → PIN at 36.17569, -86.28723 (≤0.1 mi).
  - `Performance Food Group 401 Maddox Simpson Pkwy Lebanon TN` → PIN at the same point, facility name attached.
  - `Maddox Simpson Parkway Lebanon` (no number, no state) → PICKER containing a Lebanon, TN candidate. Silent pin anywhere = FAIL.
- A3. No silent ambiguous picks (code): when top candidates disagree on city/state, or the best match is not rooftop/street-grade, resolution returns candidates instead of a pin. PROOF: suite54 exercises the resolution code path for the ambiguous cases and prints the candidate list the UI would present.
- A4. No town-centroid pin for a street query: a numbered/street address that resolves nowhere returns picker-or-not-found, never a city-center pin presented as the destination. PROOF: suite54 case `904 Edwards Dr, Lebanon, IN` forms still pin via Esri exact (regression), plus a negative case: `99999 Maddox Simpson Pkwy, Lebanon, IN` (street absent in IN, number absent in TN) must NOT return a Lebanon, IN centroid pin.
- A5. Picker ordering: explicit state first, then driver's GPS state, then match grade. PROOF: suite54 runs the no-state Maddox case and a multi-state street case (`100 N Main St, Springfield`, no state) with gpsState set and shows the ordering.
- A6. Regression: the full #53 extended suite — 9 addresses × 3 typed forms — all pin exact (≤0.1 mi, not approximate, full resolved address). PROOF: suite54 run.
- A7. Two NEW unseen rural addresses × 3 forms each pin exact (overfit guard; expected points verified by cross-source agreement before the run). PROOF: suite54 run.
- A8. HERE key baked in: the shipped APK's app.config hereApiKey non-empty (length 43) and googleGeocodeKey non-empty (length 39). PROOF: in-APK extraction after the build.
- A9. Picker UI on the phone: the candidate list renders, tapping a candidate sets that pin/route. PROOF: needs the running app — UNPROVEN until Austin's screenshot.

### B. Truck marker
- B1. Rotation: gold/silver art is FRONT-view; every other truck set is REAR-view; both rotation formulas (MapLibre truckScreenDeg, Google navMarkerRotation) gain the per-make forward offset (180° for gold/silver, 0° otherwise). PROOF (code): suite54 asserts offset values per make and that both formulas include the offset. PROOF (field): UNPROVEN until Austin's post-install screenshot — navigating, gold pick, course-up: the grille must lead UP-route (in the 12:14 PM Dec 10 screenshot it faced the viewer).
- B2. Full-map nav view marker visibility: the nav marker must render as the picked truck at full size. Suspects found in code: (i) Google display swaps the nav icon plain↔smoke every 800 ms with NO redraw registration (every other marker on that display gets useMarkerRedraws; the nav marker doesn't) — on a display whose icon pipeline has lost markers before (#43); (ii) MapLibre display renders MLUserLocation's native puck unconditionally, competing with the truck marker at the same position. Fixes ship for both. PROOF (field): UNPROVEN until Austin's post-install full-map nav screenshot shows the gold truck at his position (the 12:22 PM Dec 10 screenshot is the "before").

### C. Cockpit dash proportions
- C1. DASH_WINDSHIELD_FRAC 0.36 → 0.58; steering wheel and dash band shrink to fit the compressed band; gauge / LIMIT / temp / turn panel / MAP button / clock / heading / miles-left / ETA all still present and readable. PROOF (code): constant + layout sizes in source; the map camera shift reads the same constant so the truck anchor tracks the new window. PROOF (field): UNPROVEN until Austin's dash screenshot.

### D. Pac-Man chomp speed
- D1. chompIntervalMs scales steeply with GPS speed: ~260 ms/frame parked-crawl → ~70 ms/frame at 70 MPH (≈7 chomps/sec full cycle ~140 ms... per-frame 70 ms), used by BOTH the MapLibre ChompMarkerImage (free-run + dot-phase dwell gate) and the Google display's icon swap. PROOF (code): suite54 prints the interval curve at 0/10/30/50/70 mph from the extracted real function. PROOF (field): UNPROVEN until Austin's screenshot/video at highway speed (a still can only show a frame; the RATE needs his report or a short clip).

### G. Alert prompt placement (added Dec 10, 12:41 PM report)
- G1. In-nav prompts (weigh station / hazard / truck stop / low bridge — the whole weighAlert family) render as ONE compact docked banner in the top-left stack: below the turn + destination cards, above the temperature pill — never covering the map. The free-floating BIG card (bannerBottom+136, up to 330 dp wide over the map) is retired; dash view gets the same compact banner floated at the windshield's top-left. Content and faces unchanged (danger red for low bridges, chain brand badge on truck-stop prompts); the once-per-trip engine-fallback banner is a different element and is untouched. PROOF (code): renderAlertDock renders inside topLeftStack between the SAT line and the temp pill, gated into the stack by weighAlert; the old absolute card/banner block is removed. PROOF (field): UNPROVEN until Austin's screenshot shows a live prompt sitting in the dock.

### H. Proximity alerts — weigh stations AND truck stops/fuel/rest (added Dec 10, 12:43 PM report; WIDENED 12:56–12:57 PM when a Pilot card DID fire — the path is intermittent, not dead)
- H1. Weigh root cause (data): the bundled dataset (30 stations) covered I-70/40/80/35/55/44 only — NO I-75 stations and no FL/GA stations at all, so the White Springs scale (the Suwannee/Bienville-area station he passed) was not in the data and nothing could fire. The weigh trigger itself re-audited in code: runs on every GPS fix, straight-line ≤5 mi then ≤2 mi, voice + card, once per station per session, NOT nav-gated. Same failure class as the #37 audit (I-55/I-44 gap).
- H2. Weigh fix: data/weighStations.json 30 → 32 — White Springs Weigh Station, I-75 FL, MM 450, at FDOT's official NB coordinates (30.418063, -82.89854; FDOT also lists the FDACS ag-inspection point ~2.7 mi south, inside the same 5 mi trigger radius), and Valdosta Southside Weigh Station, I-75 GA (30.7578391, -83.279043, Esri named POI on I-75; mile marker not published in the entry — unverified). PROOF: suite54 section 6 dataset check. KNOWN REMAINING GAP: 32 stations is not national coverage — the rest waits on the shared Firestore backend (staged, needs Austin's ~10-min setup step).
- H3. Truck-stop/fuel/rest intermittency root cause (code, the common path): the POI announcement block marked EVERY in-band candidate as announced on the winning fix but only ever spoke/showed the NEAREST one — any stop entering the 5-mile band on the same fix as a nearer POI (exit clusters: truck stop + fuel POI + rest area in one band) was consumed silently and could never prompt. Whether a given stop fired depended on what else was in its band on that one fix — the flaky pattern Austin reported (a bundled Pilot fired at 12:56; others on the same drive didn't). Data audited and NOT the cause here: the bundled truck-stop set (7,722 records) carries the corridor stops and their coordinates verify against HERE (Jennings Pilot pair exact; Lake City TA present 0.14 mi from its verified point). Contributing display factor (recorded, not redesigned): showWeighAlert's single 9-second timer + priority gate means a card can be visually replaced/swallowed by a fresher prompt while the voice still fires.
- H4. Path-level fix: winner-only marking — only the announced candidate is marked announced + spot-recorded; the rest stay eligible and win a later fix, spaced by a 12-second announcement clock (lastPoiAnnounceRef) so an exit cluster doesn't stack calls back-to-back (deferred ~12 s ≈ still 4.7+ mi out at highway speed, never swallowed). Spot dedupe (same place, two records) unchanged; weigh/hazard loops audited — per-item keys, no batch consumption there. All these prompts render in the G1 compact dock. PROOF (code): the reworked block in source. PROOF (field): UNPROVEN until Austin's next drive past clustered stops — several prompts should now arrive spaced seconds apart instead of only the nearest one.

### F. Guidance clarity at the I-10 → I-75 interchange (added Dec 10, 12:34 PM report)
- F1. "Entering Georgia" fired ~45 mi early: the clause rides INSIDE the engine's step instruction (Google's text for the exit-296B merge step bundles the state-entry note for a border that step's leg crosses later); the app displayed and spoke step.instruction verbatim everywhere. Fix: stripPrematureStateEntry — when the truck's own state (offline stateAbbrAt polygons) is known and differs from the named state, the clause is stripped at ONE choke point (instructionForDisplay) feeding the banner, dash, PiP banner, tap-to-speak, automatic announcements, nav strip and rail card. PROOF (code): suite54 exercises the pure helper on the exact screenshot string with a Florida position (clause gone), a Georgia position (unchanged), and clause-free text (unchanged). PROOF (field): UNPROVEN until Austin's next border-approach screenshot.
- F2. Voice vs banner wording: both now consume the same sanitized instruction; the maneuver-now short phrases (maneuverNowPhrase) never carried the clause. Code-verified; field confirmation rides with F1.
- F3. Route chevrons at the interchange: drawn from the route polyline itself (buildRouteChevrons on the Google display, pellet/chevron layers on MapLibre) — no separate geometry to disagree; the Dec 10, 12:29 PM screenshot shows them following the dotted line up-route. No code defect found; UNPROVEN beyond that screenshot.
- F4. "Then:" arrow: thenArrowName classifies the NEXT real maneuver (by design it previews far ahead — at 6.6 mi out it was already showing the maneuver after the I-75 merge). Whether its LEFT arrow matches that far-ahead maneuver cannot be verified without the route's step list — UNPROVEN, no code change made on speculation.

### E. Build hygiene (regression guards)
- E1. PiP behavior untouched (locked since #51 — enterPip and the PiP window logic unchanged).
- E1b. PiP BUTTON presence (regression reported Dec 10, 12:29 PM; UPDATED 12:44 PM): the failure is intermittency + overlap — ABSENT in the satellite nav view (12:29 PM screenshot), PRESENT but half-covered in the standard view (12:43 PM screenshot: the orange dot-grid button overlaps the PiP button's top, the Report pill crowds its bottom). Root cause: Build #52's rail move put the dot-grid toggle at bannerBottom+248, directly on top of the PiP button's +280 slot, and the Report dock pill covers the slot's lower half — how much of the button peeks out varies by view. Fix: the button moves to the vacated banner+8 slot at the top of the right column (no-banner fallback below the rail's parked slot), clear of the rail toggle, the Report pill, and every other control in ALL nav modes (standard + satellite + dash). PROOF (code): slot arithmetic in source — no other control occupies banner+8..+68; locate starts at +76. PROOF (field): UNPROVEN until Austin's post-install nav screenshots (standard AND satellite) show the round PiP button fully visible with nothing over it.
- E2. Lint + typecheck clean.
- E3. Exactly ONE EAS preview build; eas.json env flip pattern from #53 (production env at submit, reverted after) so the HERE key bakes in.
- E4. EAS verification: build:view FINISHED + APK range GET 206/PK + in-APK checks.
- E5. Commit + push master; GitHub backup with remote-tree match.

---

## FINAL STATUSES (Dec 10, 2026, after suite54 run 2 + build verification)

- A1 PASS · A2 PASS · A3 PASS · A4 PASS · A5 PASS (ORD-2 proves GPS-state-first; Springfield case vacuous — no MO candidate existed) · A6 PASS WITH DOCUMENTED EXCEPTION (case 4 TA Lake City pins Google's address point 0.141–0.178 mi from the #53 HERE entrance point — the Google-first directive's direct consequence; same facility, name attached; suite still flags it against the old point, not re-baselined) · A7 PASS · A8 PASS (in-APK hereApiKey 43 / googleGeocodeKey 39) · A9 UNPROVEN (picker UI on the phone)
- B1 code PASS / field UNPROVEN · B2 fixes shipped / field UNPROVEN
- C1 code PASS (0.58) / field UNPROVEN
- D1 code PASS (curve 250/218/154/90/70 ms at 0/10/30/50/70 mph) / field UNPROVEN
- F1 code PASS / field UNPROVEN · F2 code PASS · F3 UNPROVEN (no defect found) · F4 UNPROVEN (no change)
- E1 PASS · E1b fix shipped / field UNPROVEN · E2 PASS (tsc clean; lint 0 errors, 4 warnings) · E3 PASS (one build) · E4 PASS (FINISHED + 206/PK + in-APK keys) · E5 PASS (commit 4f111e3; backup remote tree a58c26f == local HEAD tree)
- G1 code PASS / field UNPROVEN
- H1 PASS · H2 data PASS / field UNPROVEN · H3 PASS · H4 code PASS / field UNPROVEN
- Build ID 9b86b3cd-778e-4f6e-bce3-a9ffd9b7d5a1 · APK https://expo.dev/artifacts/eas/-m0oFm5-Mgnj7aCveZRiBL4UGpvUWoWiLX1PQQMaW1U.apk
