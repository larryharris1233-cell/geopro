# Build #62 — checklist (Dec 13, 2026)

**Build:** ID **47fa9f16-a5aa-4da7-9884-5ebfc1a8e60e**, profile preview,
platform android. ONE EAS submission, FINISHED on the first try
(build message kept short — the #60 lesson). Final status/APK
verification from the EAS build RECORD (`eas build:view --json`)
— see the verification block at the end of this file.
**APK:** https://expo.dev/artifacts/eas/GxPzRBQOD_U1srRehMqcx2KP_Vd8w2lm7JISci_n5ic.apk

**EAS cost check (before submitting):** the Dec 7, 2026 –
Jan 7, 2027 cycle stood at 14 builds after #61 (≈$14 at the
~$1-per-build rate against the cycle's $45 included credit on
the $19 Starter plan). #62 is build 15 — no overage risk;
submitted without stopping.

**Gates (all before building):**
- `npx tsc --noEmit` — CLEAN.
- `npx expo lint` — **0 errors** (4 warnings, the same
  pre-existing categories as #59–#61: require-import at
  map.tsx:304, two exhaustive-deps, one unused
  'geocodeAddress'). One new lint error appeared during the
  build (react-hooks/set-state-in-effect in the first draft
  of the theme map-view application) and was fixed by routing
  theme loads through `applyLoadedThemeSettings` before the
  final lint run.
- Address suite (run_suite62_full.py → test_geocode_suite54.js)
  — **3 failures, exactly cases 4a/4b/4c** (Lake City FL, the
  documented Google-first exception), identical to the
  #56–#61 baseline; all source checks PASS (D1 chomp, F1 strip,
  B1 offsets, B2, C1, G1 alert dock, ARCH Google-first, H2
  weigh dataset 36). Full output: suite62-full-output.txt.

## Per-item proof (code)

1. **GPS badge logo.** Generated from the canonical trimmed
   badge (`~/workspace/user/files/hammer-lane-gps-badge-trimmed.png`,
   843×857) with PIL: `assets/images/icon.png` (1024², badge at
   92% on black), `splash-icon.png` (84%), `android-icon-foreground.png`
   (66% safe zone), `android-icon-background.png` (solid black),
   `android-icon-monochrome.png` (white silhouette on
   transparent), `favicon.png`. `assets/brand/hlc-logo.png`
   REPLACED with the trimmed badge itself — that one file feeds
   the tab header (`app/(tabs)/_layout.tsx`), the More header,
   and `components/CockpitDash.tsx`; `app/+not-found.tsx` uses
   icon.png. app.json: adaptiveIcon + splash plugin + legacy
   splash `backgroundColor` all `#000000` so the badge's black
   field blends edge-to-edge. The gold light-streak logo no
   longer appears anywhere (its only asset file was
   hlc-logo.png, now the badge).
2. **CAT Scale markers — Casey's truck stops ONLY.** Research
   (full note: `~/workspace/goals/geopro-trucker-app/hidden_files/caseys-truck-stops-research.md`):
   CAT Scale Company's official location list (catscale.com
   exl.php, pulled Dec 13, 2026) holds 2,364 scale records;
   filtering the host truck stop to Casey's gives **27
   locations**. OpenStreetMap cross-check (Overpass): 19 of
   the 27 independently confirmed with operator "Casey's
   General Store"; **10 near-misses REJECTED** — a Casey's
   sits near a scale hosted by a different chain (Love's
   Atkinson IL, TA Council Bluffs IA, Pilot Higginsville MO,
   ONE9 Kearney NE, Road Ranger Dixon IL, TA Express Perry OK,
   Kwik Star nr Fort Dodge IA, Beck's Oil Geneseo IL, +2) and
   those get NO marker. Truck-stop directories (AllStays,
   TruxSpot, Truck Parking Club) corroborate truck parking /
   diesel lanes at the listed travel centers. The 27 ship in
   `data/caseysCatScales.json` (name, CAT Scale #, address,
   city/state/zip, lat/lng from CAT Scale's own list).
   `constants/poi.ts`: the three fetch functions answer the
   'catscale' category from the bundle (radius / bbox /
   corridor filters over the 27); `osmStatements('catscale')`
   returns null so no Overpass scan can ever run for it again;
   the category meta keeps `source: 'osm'` so every existing
   loader, badge, and panel works untouched; the picker label
   now reads "CAT Scales (Casey's)".
3. **Open on location.** New one-shot mount effect in map.tsx:
   requests foreground permission, takes last-known position
   else a live fix raced against a 10 s timeout (mirroring
   resolvePoiFocus), and — only if no search result, no route,
   and no nav session owns the map — calls setMyPos +
   flyTo(lat, lng, 0.6° delta ≈ regional zoom). Guarded by a
   ref so it fires once; the whole-US INITIAL_CENTER remains
   only as the no-fix fallback.
4. **Nine-dots menu on top + three map views.** Parked mode:
   the rail toggle takes the TOP slot of the right column
   (spacing.md + 68, was + 304); locate / compass / night /
   PiP shift one slot down (+ 128 / + 196 / + 248 / + 300);
   banner mode already had the toggle on top
   (bannerBottom + 8) and is unchanged; the pop-up's
   ScrollView clamp updated to the new top. The pop-up is
   top-anchored and stacks downward in both modes. Menu order
   is now: [nav instruction card + Dash/Steps/End while
   navigating], **Map / Satellite / Terrain as three pills
   visible at once** (current one filled orange, tap switches
   without closing the menu), **Route**, **Saved**, **My
   Truck**, then Trip, Odometer, Reset odometer, Places, POI
   in their previous relative order — nothing deleted.
   Terrain is a real third map type: `mapType` state is now
   'standard' | 'satellite' | 'terrain' ('hybrid' retired as
   a state value; satellite still maps to the hybrid stack).
   MapLibre gets TERRAIN_STYLE (OpenTopoMap raster + the same
   neon roads overlay); the Google display passes 'terrain'
   through to react-native-maps (prop type extended in
   GoogleMapDisplay.tsx); the attribution line has a terrain
   branch (© OpenTopoMap).
5. **Four themes.** `constants/themeSettings.ts` gains
   ThemeIds 'command' | 'allmap' | 'stealth' | 'sunset' and
   three look-only profile fields: `accentColor`,
   `mapType` (the view the theme starts in), `minimalChrome`.
   Factory profiles from the design mockups — Command Panel:
   gold truck, route #FF4D8D, charcoal banner, textScale 1.25,
   accent #E8762D, satellite; Almost All Map: gold, #FF4D8D,
   translucent banner rgba(10,10,12,0.72), accent #FF8A3D,
   satellite, minimalChrome TRUE; Stealth Lime: gold, route +
   accent #B6FF2E, near-black banner, textScale 1.25,
   satellite; Desert Sunset: gold, route #F6A83B, rust banner
   rgba(94,32,18,0.95), accent #FFB35C, satellite. Map-screen
   consumption: accent colors the turn-banner distance numeral
   + label and the PiP banner distance; minimalChrome slims
   the turn banner and makes the bottom strip cards
   translucent; a theme's starting map view applies via
   `applyLoadedThemeSettings` when the ACTIVE THEME changes
   (never on same-theme reloads — the driver's own nine-dots
   pick is his). More: the theme cards iterate THEMES so all
   six themes (Hammer Lane, the four new, Pac-Man) appear with
   preview swatch + blurb; a new Accent color swatch row
   (ACCENT_COLORS) writes into the active theme like the
   banner-color row. HARD RULES honored: themes touch looks
   only — no routing/voice/alert code paths read theme state;
   camera framing is not a theme piece, so the truck marker
   stays DOWN toward the bottom in every theme (G's mockup
   shows it high — not implemented); B's high zoomed-out view
   is the camera's existing cruise behavior, unchanged.

## Field proof owed (Austin's road test)

- App icon / splash / headers show the GPS badge on his phone.
- CAT Scale layer ON near a verified Casey's (e.g. the I-35 /
  I-80 Iowa travel centers) shows a marker; CAT Scales at
  Pilot/Love's/TA show NONE.
- Cold open: map lands on his location at regional zoom.
- Nine-dots: button at the top of the column; menu opens at
  the top with Map/Satellite/Terrain side by side, then
  Route, Saved, My Truck; Terrain actually renders terrain.
- Each theme: looks change, routing/voice/alerts identical;
  truck rides low in G; B is wall-to-wall satellite with slim
  chrome; accent color picker in More changes the banner
  numerals and sticks inside the theme.
- No regression: #59–#61 items (shields, chevrons, bottom
  bar v2, WEIGH chip, voice names, PiP).

## Verification (from the build record)

Verified from the EAS build RECORD (`eas build:view --json`
via verify_build62.py): status **FINISHED** on the single
submission; artifact range GET (curl -L) → **HTTP 206 + PK
header**; APK **166,223,433 bytes**; in-APK app.config →
hereApiKey 43, googleGeocodeKey 39, firestoreApiKey 39
(production-env flip at submit, eas.json reverted after).
The JS bundle inside the APK contains the #62 strings:
'Command Panel', 'Almost All Map', 'Stealth Lime',
'Desert Sunset', 'Cozad' (Casey's data), 'caseys-catscale-'
(POI id prefix), 'OpenTopoMap', 'Terrain', plus #61's 'Patty'
(no regression).
LOGO proof inside the APK (pixel comparison — release
resource shrinking renames/re-encodes assets, so byte hashes
do not survive; the first verify draft's md5 check failed
for exactly that reason and was replaced): the 1024×1024
res PNG is **pixel-identical (RMS 0.00)** to the generated
icon.png; the 843×857 res PNG is **pixel-identical (RMS
0.00)** to the badge hlc-logo.png; launcher webp density
variants match icon.png and the adaptive foreground matches
android-icon-foreground.png (RMS ≈1.4–5.2, webp noise); the
splash drawable (1152×1152) carries the badge centered on
black — confirmed visually from the extracted image.
Local commit 8485486 (code) + c349339 (checklist + scripts).
GitHub backup: api_push_backup.py uploaded the tree (remote
tree 3723830 == local HEAD tree c349339) and its ref write
failed 422 'not a fast forward' as documented;
hidden_files/backup_build62_ref.py force-updated ONLY the
master ref e5d1499 → 3e0e8e3 and read it back — remote tree
3723830 verified equal to the local HEAD tree. A final docs
commit (this record line) follows and is re-backed-up the
same way.
