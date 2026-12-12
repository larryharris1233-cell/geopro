# Build #56 — feature checklist (per app_build_feature_verification)

Austin's asks (Dec 11, 2026 road test of #55, approved Dec 11):
1. Voice picker EMPTY on his phone (More → Navigation: Voice ON + volume, zero pills).
2. PiP window shows the bottom tab bar; the map is squeezed into a sliver.
3. POI markers flood the map at regional zoom during nav.
4. POI category switches missing from the More menu.
5. Brand header too tall; the search/destination card sits jammed against it. Keep the #55 status-bar strip.
6. Remove the Silver Semi from the My truck picker (saved picks → Gold Semi).
7. Pac-Man dots-mode chomp: the speed chomp only drove the solid line; in dots mode the bite fired ~once per pellet (~13 s at highway speed).

## Items and proof

### 1. Voice picker fallback
- Root cause: more.tsx's four slots (Google Maps / Woman / Man 1 / Man 2) only fill from voices whose identifier/name contains "female"/"male" or matches Google's `-x-…#(female|male)_N-` pattern; Austin's phone's voices carry no readable gender labels, so all slots filtered to empty.
- Fix: the labeled slots and their strict rules are unchanged. When ZERO slots fill and the engine returned voices, the picker falls back to en-US voices (then any English, then all voices), deduped by identifier, up to 4 pills, labelled with the REAL engine name (name, else identifier; names over 22 chars shortened with an ellipsis; duplicate labels numbered). Each pill still speaks its sample on tap, and the saved-voice repoint-to-first-pick logic runs off the fallback picks too.
- PROOF (field): UNPROVEN — needs Austin to open More → Navigation on his phone and confirm pills show and samples speak.

### 2. PiP tab bar / header hidden
- Root cause (native): `windowState` in modules/hammerlane-pip read the "screen" size from `activity.resources.displayMetrics`, which in Samsung freeform/pop-up view describes the WINDOW — so window vs screen compared equal and the minimized detector in map.tsx never fired.
- Fix (native): screen size now comes from `windowManager.maximumWindowMetrics.bounds` on API R+, `defaultDisplay.getRealSize()` pre-R. PiP entry/exit, aspect, arming, and follow/overview logic untouched.
- Fix (belt-and-braces, _layout.tsx): an independent Dimensions window-vs-screen detector (window width < 85% of screen, or window height < 50% of screen — the height threshold stays low so the keyboard/adjustResize does not trip it) is OR'd into the header-hidden and tab-bar-hidden conditions alongside the shared pipState flag.
- PROOF (field): UNPROVEN — needs Austin to shrink the app mid-nav and confirm the floating window is all map (no tab bar, no header).

### 3. POI declutter
- Root cause: `declutteredMarkers` was zoom-blind — fixed 0.03 mi stack radius and no total cap at any span, so regional views drew hundreds of overlapping badges.
- Fix: the stack radius now scales with the visible span (2% of span, clamped [0.03, 2.5] mi), and wide views get a total kept-badge cap (>30 mi span → 60; >80 mi span → 36), filled in the existing priority order (weigh > stops > OSM). The selected badge stays exempt; the truck-radius rule is unchanged. viewBounds added to the memo deps.
- PROOF (field): UNPROVEN — needs a nav screenshot at regional zoom: route line readable, badges sparse.

### 4. POI switches in More
- more.tsx gains a "Places on map" section inside the Navigation card (after My truck): one row per POI_CATEGORIES entry with the existing ON/OFF pill pattern, wired to the same `loadPoiLayers`/`savePoiLayers` prefs (AsyncStorage `geopro.poiLayers.v1`) the map rail panel uses.
- map.tsx's focus effect now also reloads poiLayers, so edits made in More apply on return to the Map tab (previously it loaded them only on mount).
- PROOF (field): UNPROVEN — toggle a category OFF in More, return to the Map, confirm its badges are gone (and vice versa).

### 5. Header layout
- _layout.tsx brand lockup shrunk: logo 32→25, title 20→17, gap 8→6.
- map.tsx search bar top 16→28 (spacing.md + 12); suggestBox/suggestBoxTall shifted +12 to match; the non-nav top-left stack offset 84→96 to clear the shifted search bar.
- The #55 status-bar strip and topInset logic are untouched (Austin likes the strip).
- PROOF (field): UNPROVEN — needs a Map screenshot: smaller header, clear gap above the search/destination card, status strip still visible.

### 6. Silver Semi removed
- The silver entry is removed from TRUCK_MAKES (the picker list) only; the TruckMake type and the Google marker icon records keep their silver entries so nothing else breaks (the #51 kart-retirement precedent).
- loadNavOptions: 'silver' joins the retired-makes branch, so a saved Silver pick migrates to 'gold' (Gold Semi) instead of falling through to the red default. Austin's current pick is already Gold Semi.
- PROOF (field): UNPROVEN — confirm the picker shows White/Blue/Red/Black/Gold Semi/Pac-Man and no Silver.

### 7. Pac-Man dots-mode chomp
- Both chomp drivers fixed; chompIntervalMs and solid-line behavior unchanged.
- MapLibre (ChompMarkerImage): the free-run timer no longer stands down when dotPhase !== null; the rendered frame is `phaseClosed || timerClosed` in dots mode (bite forces closed inside phase ≥ 0.78; the speed timer chomps between pellets).
- Google display: a new free-run timer state (googlePacTimerClosed) runs in both modes; the bite stays in googlePacClosed; the icon renders closed = bite OR timer in dots mode, timer alone on the solid line.
- Parked (< 1 mph) still idles open in both modes and on both displays.
- PROOF (field): UNPROVEN — needs a dots-mode drive (or clip) at highway speed: continuous speed-paced chomping that still snaps shut on each pellet.

## Gates
- tsc: CLEAN (exit 0).
- Lint: 0 errors, 4 warnings — identical to the #55 baseline (map.tsx 272 require-import, 3640/6205 exhaustive-deps, 11012 unused geocodeAddress; line numbers shifted by the edits).
- Address suite (suite54, live keys from the #55 APK's baked config): 3 failures — cases 4a/4b/4c (Lake City FL pin 0.141–0.178 mi from the suite's expected point, the documented Google-first exception). The #55 baseline's other 3 failures (6a/6b/6c, 1625 Olive St, St Louis) PASS on this run — live Google data now resolves them. NO new failures; the failure set is a strict subset of the #55 baseline.
- Logic harness: the #55 18/18 harness was an ad-hoc extraction run with no persistent file in the repo — not re-runnable as-is; suite54 section 6 (chomp curve + helpers) passes.
- EAS: exactly ONE build — ID **652585a1-e55d-4a00-86f6-09322aca713b**, profile preview, platform android (production-env flip at submit, eas.json reverted after).
- APK: https://expo.dev/artifacts/eas/FQfpmYXdW16YyS_RAv3S_GUWI1dm9RAT8iswO3zIlLo.apk — taken from the EAS build RECORD (build:view → FINISHED); range GET → HTTP 206 + PK header (curl -L; the artifact URL 307-redirects and a bare urllib range GET 403s on the redirect, the #54 lesson); full APK 165,707,776 bytes; in-APK app.config → hereApiKey 43, googleGeocodeKey 39, firestoreApiKey 39.

## Field proof still owed (Austin's on-road test)
Voice pills present + samples speak · PiP window all map · POI density at regional zoom · More-menu POI toggle syncs to the map · header gap + status strip · picker without Silver Semi · dots-mode chomp at highway speed.
