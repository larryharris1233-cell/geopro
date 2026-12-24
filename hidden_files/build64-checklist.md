# Build #64 checklist (started Dec 14, 2026, Austin's go ~2:46 PM CT)

Items 1–4 are Austin's field reports on Build #63 from the
Dec 14 afternoon Tulsa road test (road-test-bugs.md, 2:31–2:48 PM
entries); items 5–6 arrived by voice call at ~3:07–3:14 PM the
same afternoon, also from #63 in the field. Changes are in
app/(tabs)/map.tsx (items 1–6) and constants/poi.ts (item 5);
nothing from #63 was regressed (its manual-zoom hold, RESUME
button, alert dock position, swipe-dismiss and chip placement
are untouched except where an item below says otherwise).

## Items
- [x] 1. Pinch zoom runaway (2:31 PM video): the native map
      already sat at his settled zoom — what kept moving was the
      follow driver, which held the PRE-gesture zoom in
      camZoomRef and eased toward his level ≤0.08/tick,
      replaying the pinch as a seconds-long animated zoom after
      his fingers lifted. Fix in noteNavZoomGesture: on capture,
      camZoomRef adopts the settled zoom and lastCamRef clears,
      so the driver's next tick re-applies at exactly his zoom
      and holds (dz = 0). Pinch now tracks his fingers 1:1
      (follow is paused during the gesture, as before) and stops
      dead where his fingers left it; the #63 hold + RESUME
      behavior rides on top unchanged. Both displays share this
      driver (Google setCamera / MapLibre jumpTo), and both
      maps' cameras are uncontrolled, so the driver was the only
      app-side zoom source.
- [x] 2. Truck-stop alert brings up the right-side icons
      (2:33 PM + 2:43 PM screenshots): showWeighAlert unhides
      the clean-map chrome, so the cluster appeared WITH the
      card. Fix: a stopCardUp gate (weighAlertCard.kind ===
      'stop') now holds the whole right-side cluster down for
      the life of the card — RailFab (nine-dots) via a
      display:'none' style line, and the compass, night,
      locate and PiP Pressables via !stopCardUp in their
      render gates. The alert state is exactly the no-alert
      state plus the card; the cluster returns when the card
      routes (tap), is swiped away, or expires — all three
      clear weighAlertCard. The bottom trip bar and the Report
      button are NOT gated (both are present in Austin's
      no-alert screenshot and stay as they are).
- [x] 3. WEIGH chip shows station status (2:46 PM): a per-fix
      evaluation in handleNavFix (right after the approach
      announcement loop) names the NEXT station ahead — the
      nearest on-route station still in front of the truck
      (projectOntoRoute, 0.3-mi on-route tolerance, along-delta
      > 0.05 mi); with no route projection to judge by, the
      nearest station inside the same 5-mile band the
      announcements use stands in. When that station's live
      Firestore status (getWeighStatus — newest report inside
      the standing 3-hour freshness window) is OPEN, the chip
      turns red (new weighChipOpen face: solid #E0243B, white
      ring) and its label reads "⚖️ OPEN". Closed/unavailable
      keep the plain WEIGH ON face; the OFF layer keeps WEIGH
      OFF and never shows OPEN (render gate requires the layer
      on). Chip position and tap behavior unchanged from #63.
      State resets in stopNav with the rest of the trip state.
- [x] 4. Zoom-out snaps north — ONCE (2:47 PM, refined
      2:48 PM): a manual-bearing state machine
      (manualBearingModeRef: 'none' | 'north' | 'free').
      ENTERING manual control with a zoom-OUT (noteNavZoomGesture,
      manual was null + settled zoom below the camera's) arms
      'north': driveFollowCamera targets bearing 0 and holds
      it. The applied bearing now EASES toward its target
      (camBearingRef, ≤9° per ~100 ms tick), so the snap — and
      the swing back to course-up on RESUME — glides instead of
      jumping; ordinary course changes are far slower than the
      cap, so heading-up follow is untouched. A later deliberate
      rotation releases the hold to 'free': the MapLibre settle
      handler and the Google getCamera settle check both flip
      'north' → 'free' when a gesture settles >10° off north,
      and the driver then stops commanding bearing entirely
      (position follow + held zoom continue). The entry gesture
      itself can never release its own snap (MapLibre checks
      before the zoom capture runs; Google captures the
      pre-settle mode before its async camera read). Further
      pinches/pans inside the session never re-snap. RESUME and
      stopNav return the mode to 'none', re-arming the one-time
      snap for the next fresh zoom-out entry. The watchdog's
      bearing tripwire stands down in 'north'/'free' (same
      rationale as its north-latch stand-down).

- [x] 5. Red teardrop pins with every layer OFF (3:07 PM,
      screenshots 150744/150827/151027): IDENTIFIED — the pins
      are the OSM "Gas stations" set (amenity=fuel via
      Overpass, constants/poi.ts category 'fuel'). Proof: the
      zoomed pin at the QuikTrip truck stop, 165th E Ave /
      E Skelly Dr, sits exactly on the building, and the
      bundled truck-stop dataset has NO record within 0.6 mi
      of that lot — only the live OSM fuel feed carries that
      point; the W Kenosha St pin matches the same feed (the
      bundle holds a coincident record there because the
      bundle itself is an OSM extract). On the Google display
      these markers' static badge snapshots carry no redraw
      protection, and this display's documented failure mode
      (#42/#50) is the native default pin showing when a
      snapshot doesn't land — the plain red teardrop face in
      the screenshots. The set is MIXED (Austin's correction,
      3:13 PM): real truck stops AND car-only stations.
      SPLIT (his criterion: truck CAPABILITY, never brand):
      elementsToPois now captures the element's own hgv=yes /
      truck=yes tags as Poi.truckCapable (constants/poi.ts),
      and osmMarkers renders a fuel pin only when the POI is
      truck-tagged OR a bundled truck stop with truck parking
      (amenities 'parking', or a verified spots count) sits
      within 0.15 mi (map.tsx). Car-only stations — the
      W Kenosha canopy class — no longer render as pins.
      Tulsa view counts (bundled data, screenshot bbox): 89
      records, 84 diesel-only mostly car-brand stations, 5
      with truck parking. The loaded fuel DATA is untouched:
      the under-map list and the 5-mile heads-ups keep their
      behavior; his complaint was the pins. RESIDUAL RISK,
      stated plainly: a truck stop whose OSM element carries
      no hgv/truck tag AND has no parking-tagged bundled
      record nearby loses its fuel pin — the Skelly QuikTrip
      is exactly that shape in the bundled data (nearest
      bundled record 0.60 mi away, diesel-only), so its pin
      survives only if its OSM element is hgv-tagged, which
      could not be verified today (public Overpass mirrors
      were at capacity). If his road test shows that pin
      gone, the fix is a bundled-data backfill for that site,
      not a code change. TOGGLE AUDIT (all layers): bundled
      weigh — gated by poiLayers.weigh, no exceptions;
      bundled stops — gated by poiLayers.stops when parked,
      with Austin's own #32 rule (Nov 20) still applying
      while navigating (on-route stops show during nav even
      with the toggle off — not rescinded; his Dec 14
      complaint was parked browsing, which is fully gated);
      every OSM category incl. fuel and catscale — gated by
      its own toggle in the osmMarkers loop; hazards — gated
      by the separate navOptions.hazards setting; facility
      name labels are building labels, not POI pins, and are
      not layer-gated (unchanged). With all Places toggles
      OFF and parked, no POI pins render.
- [x] 6. Locate button zooms right onto him (3:10 PM voice
      call): the target/crosshair button under the nine-dots.
      LOCATE_ME_ZOOM = 18.5 (the final-approach stage's
      neighborhood; its cap is 18.75). Navigating: the tap is
      an explicit camera takeover — it enters manual zoom
      control at 18.5 (manualZoomRef + RESUME offered), the
      follow driver centers on the truck and HOLDS the tight
      zoom instead of easing back to the staged zoom; bearing
      mode untouched. Parked/planned: camFlyTo flies straight
      to his exact GPS fix at 18.5 (flyTo's delta path caps
      at 17, so the call goes through camFlyTo directly).
      One tap, straight to him, either way. (Choice recorded
      per spec: the navigating tap JOINS manual control
      rather than clearing it, so the tight view sticks until
      he taps RESUME.)

## Gates
- [x] tsc clean (both code drops)
- [x] lint 0 errors (4 pre-existing warnings, same as #59–#63)
- [x] address suite: 52 passes, only the 3 known Lake City FL
      baseline failures (4a/4b/4c) — confirmed from the suite
      log on both runs (items 1–4 drop and full 6-item drop)
- [x] EAS build FINISHED; APK URL from build record; range GET 206 + PK
- [x] GitHub backup + master ref force-update + readback:
      api_push_backup.py uploaded the blobs (486 existed, 6
      new) but its single-shot tree POST timed out on GitHub
      (422 — new failure mode); hidden_files/backup_build64.py
      finished it incrementally (7 chunks over base_tree):
      remote tree d2d5ff2 == local HEAD tree (96803e9),
      snapshot commit 42447b9, master ref faa3423 → 42447b9
      force-updated and read back, remote commit tree verified
      == local tree.

## Result (Dec 14, 2026)
- FIRST submission 0a7d1537-e6cf-46eb-b54c-98a34430d6e6
  (items 1–4 only, cycle build 17) FINISHED while items 5–6
  were being added — SUPERSEDED, do not deliver.
- FULL build (items 1–6): EAS build
  27393fbc-763a-4d0f-ac6c-b78b9dc9c13e, cycle build 18 of
  Dec 7, 2026 – Jan 7, 2027 Starter. FINISHED (from the EAS
  build record via verify_build64.py). APK:
  https://expo.dev/artifacts/eas/vINe3ADJbWlGNPIo2PdZpcLpve40sqM7SwWMQxF_8yk.apk
  — 166,122,101 bytes, range GET 206 + PK verified, in-APK
  keys 43/39/39, bundle carries the #64 OPEN chip label plus
  the #61–#63 sanity strings ('Patty', 'Command Panel',
  'ts-cat-3144', 'Pin this spot').
- Code committed as 5b1294e (items 1–4) and 6602568
  (items 5–6).
- Item 1 note: zoom-out runaway REPRODUCED LIVE on #63 three
  times on Dec 14 (2:31 PM video, ~2:47 PM, ~3:13 PM voice
  call — zoom IN fine, zoom OUT keeps running after release).
- Road test still owed (field proof, not claimed here):
  pinch feel — zoom must stop dead at finger lift on both
  displays; the north snap on a first zoom-out and free
  rotation after it (incl. RESUME re-arming the snap); the
  truck-stop alert with the right-side cluster staying down
  (acceptance: side-by-side against the 2:43 PM no-alert
  screenshot — identical except the card); the chip's OPEN
  face on the approach to a station with a fresh OPEN report;
  the fuel pins — car-only stations gone, truck-capable pins
  (incl. the Skelly QuikTrip) still on the map when the Gas
  stations layer is on, and NO pins with every layer off;
  the locate button dropping straight onto him, parked and
  navigating.
