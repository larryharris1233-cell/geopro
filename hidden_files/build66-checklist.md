# Build #66 checklist (ordered Dec 14, 2026, Austin's voice-call go ~7:42 PM CT; item 7 added in flight ~8:03 PM, narrowed ~8:14 PM)

Items 1–6 are Austin's Dec 14 evening field reports on Build
#65 (road-test-bugs.md, 6:46–7:40 PM entries), recapped in full
and green-lit on the call. Item 7 arrived mid-build (I-40
rest-area card, ~8:03 PM) and was narrowed by a paired field
confirmation ~8:14 PM (a Flying J truck-stop card stayed clean —
the bug is the non-stop card paths only). Changes are in
app/(tabs)/map.tsx, app/(tabs)/_layout.tsx, app/(tabs)/more.tsx,
constants/diagnostics.ts, data/truckStops.json, and
package.json/package-lock.json (react-native-maps). Commits:
34dbc9a (items 1–6 code + library), e612ab4 (item 7), affd4cd
(item 6 data).

## Items
- [x] 1. Session degradation / self-shutdown (TOP PRIORITY —
      #65 closed by itself ~7:09 PM on I-49; voice picker gone
      and banner speaker dead before the close; ONE restart
      cleared all three): NO root cause is claimed — the code
      does not support one. What shipped is hardening aimed at
      the two mechanisms the code DOES implicate, plus evidence:
      (a) the shared chrome flags (cleanMap / stopCard) are
      module stores that can drift from the Map screen's local
      truth and stay drifted for the session's life — the nav
      guardian's existing 30 s tick now re-asserts both from
      local truth, so a wedged flag self-heals within ~30 s;
      (b) the nav heartbeat now carries a session context
      (session age in minutes, voice consecutive-failure count
      + last voice error, clean/stopCard flag agreement), and
      the abnormal-end note folds it in — the next shutdown's
      More → diagnostics entry shows HOW the session was doing
      in its last minute, not just when it died. The #63
      hardening (keep-awake guardian, heartbeat, abnormal-end
      detection) is unchanged and still in place.
- [x] 2. Bottom tab bar vanishes on the More screen (paired
      shots 6:46 PM present / 6:48 PM gone): mechanism found in
      code — the Map screen stays mounted under the other tabs
      and its clean-map auto-hide checker kept running, flipping
      the SHARED cleanMap flag ~10 s after his last map
      interaction; the layout honored that flag globally, so
      the bar hid over More. The stopCard flag has the same
      leak shape. Fix, two layers: the tab layout now honors
      the clean/stopCard hides ONLY while the Map tab is the
      focused route (usePathname) — the bar stays on everywhere
      except the approved case (truck-stop card up while
      navigating, a Map-tab state); and the Map screen's
      auto-hide checker never engages while another tab is
      focused (focus mirror; the quiet clock re-stamps on
      blur/focus so a hide never "comes due" off-tab). PiP
      hiding stays global (PiP only ever shows the map).
- [x] 3. Voice list load (screenshot captured the app showing
      "Voice failed: Call to function 'ExpoSpeech.getVoices'
      has been rejected. → Unable to get voices…"): #65's catch
      swallowed the rejection whole (no error binding, no
      record) and marked the load SETTLED when its budget ran
      out, so focus never re-asked and the picker stayed hidden
      for the screen's life. Now: a rejected getVoices retries
      on the same footing as an unsettled lineup — 8 tries with
      a backoff (1.5 s doubling to a 30 s cap, ~90 s of
      coverage, vs #65's 6 flat 1.5 s tries); on budget
      exhaustion the failure is recorded to diagnostics, the
      load stays UNSETTLED (focus keeps re-asking), and the
      Voice row shows a "Voices didn't load — Tap to reload
      voices" row (also shown whenever the picker would render
      empty). The saved-voice repoint still runs only on a
      settled load; a failed load never touches his selection.
- [x] 4. Banner speaker repeat (dead in the degraded session,
      working after restart; automatic prompts spoke throughout):
      speakTurnBanner's silent-death path is removed — when the
      live step state can't compose an instruction, the tap now
      replays the LAST instruction the automatic path actually
      spoke (lastSpokenTextRef, stamped in speak() itself),
      which is what he asked the button for ("hear what it
      said"). The replay goes through speak(), inheriting its
      retry-on-error and failure recording, so a dead tap can
      no longer be silent in diagnostics either. The speaker
      glyph is also now its own Pressable (hitSlop 10) instead
      of only a visual hint on the banner-wide press. The exact
      degraded-session cause is not provable from code and is
      not claimed; items 1's flag self-heal covers the shared
      session-degradation thread.
- [x] 5. Pinch zoom residual drift ("zoom out it still wants
      to move; zoom in it almost stops but then it moves
      away"): two sources, one proven in code, one structural.
      (a) PROVEN: a settle in the (0.02, 0.06] band was adopted
      into camZoomRef but never entered manualZoomRef, so
      driveFollowCamera's target stayed the AUTOMATIC staged
      zoom and the driver eased the camera back toward it at
      0.08/tick — a slow creep after every small pinch. Any
      adopted settle (>0.02) is now the held manual zoom
      (RESUME bookkeeping included); only the one-time north
      snap keeps its deliberate-entry gate (delta > 0.06, first
      zoom-out while no manual bearing mode is in play — a
      small pinch first no longer disarms it). (b) The native
      maps keep easing for a few hundred ms AFTER the settle
      event (the pinch's deceleration tail), and those settles
      arrive unflagged: inside a 900 ms window after an adopted
      settle, with a manual zoom held, an unflagged settle that
      disagrees with the driver's zoom is adopted as the tail
      landing (both displays) instead of the driver fighting
      it; each tail adoption refreshes the window. The follow
      driver's own commanded settles always agree with its zoom
      (≤0.02) and pass through untouched.
- [x] 6. Map / truck-stop data refresh ("upgrade Google Maps")
      + react-native-maps evaluation:
      DATA — a completeness pass against current OpenStreetMap
      (Overpass, the project's established pattern;
      hidden_files/refresh_truckstops66.py): amenity=fuel with
      hgv/truck_fuel tags, highway=services, truck-chain
      brand/name matches, and truck/travel-plaza name matches,
      merged in the bundled record format. 246 stops ADDED
      (6,253 → 6,499); 860 candidates were already bundled.
      Arkansas went 92 → 113 (+21, incl. a Love's, two TA, a
      Petro). Corridor additions on his Dec 14 route: Love's
      Travel Stop (35.5116,-93.8225 — ~2 mi from his 7:34 PM
      position, the likely missing stop), a generic Truck stop
      (35.4064,-94.5222), and Tobo's 66 Travel Plaza
      (35.9978,-94.1985). Audit of why a stop can be present
      yet not render (for the record): toggles rule everything
      (#65), corridor badges are ahead-only within 50 route-mi
      and 3 mi of the line, the declutter caps (40 badges, one
      per 6×6 grid cell past a 25-mi span) shed the
      lowest-priority badges first, and a badge within ~420 ft
      of the truck is intentionally not drawn (it sits under
      the truck marker and returns as he drives away).
      COVERAGE HONESTY: 9 of 60 CONUS tiles were fetched before
      Overpass rate-limiting (429/502/closed connections) made
      the full sweep impractical inside this run — both
      I-49/US-71 + I-40 corridor tiles are complete, plus the
      southwest/southern-plains tiles; additions also landed in
      TN/OK/MO/KS/MS/KY/IL from those tiles' spans. The
      remaining 51 tiles are checkpointed in
      hidden_files/refresh66-progress.json — rerunning
      refresh_truckstops66.py with `resume` finishes the
      national pass without refetching. Nothing bundled was
      removed; data/caseysCatScales.json and the #63 Casey's
      pruning are untouched, and the #64 truck-capability fuel
      split is unaffected (this changes the bundled stop set
      only, not the OSM fuel-pin logic).
      LIBRARY — react-native-maps 1.27.2 → 1.29.11 INCLUDED.
      Evaluation: peer ranges are identical (react ≥18.3.1,
      RN ≥0.76 — the project runs RN 0.86.3 / React 19.2.3);
      the 1.28.0/1.29.0 changelog carries NO breaking changes
      (one iOS feature in 1.28.0, iOS Fabric support in 1.29.0,
      the rest bug fixes — incl. Android fixes this app wants:
      custom-marker clipping 1.29.5, marker container
      re-attach 1.29.10, mapType remembered 1.28.2); the 1.29
      line's New Architecture requirement is structurally met
      (RN 0.86 / SDK 57 are New-Architecture). expo-doctor flags
      it as a MINOR version mismatch only (SDK 57's bundled pin
      is 1.27.2) — the same warning class the project already
      carries for expo itself — and all gates pass with it
      (below). The bump was installed via `npx expo install
      react-native-maps@1.29.11` and the EAS native build
      compiled it clean (build FINISHED). Note the library only
      backs the Google display; the default MapLibre display is
      unaffected by it.
- [x] 7. (Added in flight) Rest-area / POI alert cards bring
      the extra chrome with them: mechanism — showWeighAlert
      un-hides the chrome so the warning can be seen, and only
      the truck-stop kind ('stop') re-suppressed the cluster
      (#64 item 2); a 'rest' card inherited the un-hide with no
      suppression. Austin's paired shots prove it (8:03 PM card
      up = nine-dots expanded, layer row, Route chip; 8:04 PM
      no card = clean), and his 8:14 PM Flying J report confirms
      the stop path was already right. Fix: alertCardUp (ANY
      weighAlertCard) now keys the in-screen suppression — the
      four right-cluster gates (compass / night / locate / PiP)
      and the rail wrap (nine-dots + its expanded menu + the
      Map/Satellite/Terrain row + the Route pill) — and a card
      going up closes the rail so the menu does not pop back
      when the card expires. The shared TAB-BAR flag stays
      stop-only (the #65 item 4 ruling; this report didn't ask
      for it on other cards).

## Gates
- [x] tsc clean (after items 1–6, and re-run clean after item 7)
- [x] lint 0 errors, 3 warnings (same warnings as #65)
- [x] address suite: 52 passes, only the 3 known Lake City FL
      baseline failures (4a/4b/4c) — run_suite66_full.py log,
      Dec 14, 2026 (run on the items 1–6 code; item 7 touches
      only map.tsx render gating, no geocoding code)
- [x] EAS build FINISHED; APK URL from the build record; range
      GET 206 + PK; in-APK keys 43/39/39; bundle carries the
      #66 strings ('Tap to reload voices', 'Repeat the last
      direction out loud', 'stopCard shared', 'Tobo') plus the
      #61–#65 sanity strings ('Patty', 'Command Panel',
      'ts-cat-3144', 'Pin this spot', chip OPEN label,
      first-launch audit strings)
- [x] GitHub backup + master ref force-update + readback:
      backup_build66.py (the #65 per-build pattern) against
      HEAD 327a694 — remote tree fa604f2 == local HEAD tree,
      snapshot commit 2749a59, master ref 1898e88 → 2749a59
      force-updated and read back, remote commit tree verified
      == local tree. (This checklist-record commit itself rides
      the next build's backup, same as #65.)

## Result (Dec 14, 2026)
- EAS build c10a4df9-0ce6-4a65-97e2-aa45b37f0ab7, cycle
  build 20 of Dec 7, 2026 – Jan 7, 2027 Starter (recounted
  from eas build:list by verify_build66.py: this build = 20).
  Submitted 2026-12-15T02:13:36Z (the first submit attempt died
  on a socket hang-up during the tarball upload — build:list
  confirmed nothing was created, then the resubmit landed;
  no duplicate). FINISHED 2026-12-15T02:36:27Z. APK:
  https://expo.dev/artifacts/eas/wnhgBBQZxnXoS4poz_o7FkXd2rLP-r3EE68sDMmzxY4.apk
  — 166,580,709 bytes, range GET 206 + PK verified.
- This is an UPDATE over his fresh #65 install (not a delete),
  so the #65 item 6 first-launch audit gets its real test on
  this install: the audit's build-epoch snapshot line should
  appear in More → diagnostics, and Home/voice should survive.
- Road test still owed (field proof, not claimed here):
  the shutdown watch — if the app closes again, the More →
  diagnostics entry should now show the session context line
  (session age, voice failures, flag agreement) with the time;
  tab bar present on More/Stops/Fuel/Weigh at all times,
  including seconds after landing and with a truck-stop card
  up on the map; voice names present on first launch, and if
  the engine rejects the list, the reload row appears instead
  of a blank picker; banner speaker tap replays the direction
  mid-route, including late in a long session; pinch holding
  EXACTLY at finger lift in both directions (small and large
  pinches); the Love's at 35.5116,-93.8225 (US-71 corridor)
  and the other corridor stops badging on approach; a
  rest-area card coming up with NOTHING else on screen, and
  the screen still clean after it expires; all #65
  field-proof items still owed (heading on side roads /
  turnarounds / reroutes, off-means-off, WEIGH chip left
  position, final-approach zoom, back-button exit, Skelly Dr
  QuikTrip pin, satellite basemap shield).
- Follow-ups scoped, NOT in this build: (a) finish the
  national truck-stop sweep — rerun
  hidden_files/refresh_truckstops66.py `resume` when Overpass
  is calm, merge, and ship the data in a later build (the
  checkpoint holds 9/60 tiles); (b) if shutdowns persist on
  #66, the new heartbeat context is the evidence to read
  before any further stability theory is entertained.
