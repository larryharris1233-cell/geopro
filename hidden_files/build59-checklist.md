# Build #59 — checklist (Dec 12, 2026)

**Build:** ID **0e4c817c-cfa2-420b-954c-404182a9d84e**, profile preview,
platform android. ONE EAS submission, FINISHED on the first try
(submitted 17:33:59 UTC, finished 17:56:48 UTC).
Verified from the EAS build RECORD (`eas build:view --json`):
status **FINISHED**; artifact range GET → **HTTP 206 + PK header**
(50 4b 03 04); APK **164,800,981 bytes**; in-APK app.config →
hereApiKey 43, googleGeocodeKey 39, firestoreApiKey 39
(production-env flip at submit, eas.json reverted after). The JS
bundle inside the APK contains the #59 chevron slot keys
(`hlc-chev-`) and the item-5 `Navigate to` labels.
**APK:** https://expo.dev/artifacts/eas/Qg0vXlGEtigrhx389GZeGvW7Lk9Ueo12lJKZhCUITEc.apk

**EAS cost check (before submitting):** build:list for the
Dec 7, 2026 – Jan 7, 2027 cycle showed 11 builds before this one
(≈$11 at the ~$1-per-build rate; the cycle's included credit is
$45 on the $19 Starter plan). #59 is build 12 — no overage risk;
submitted without stopping.

**Gates (all before building):**
- `npx tsc --noEmit` — CLEAN (run again after the item-5
  addition; clean both times).
- `npx expo lint` — **0 errors** (4 warnings, all pre-existing
  categories; re-run after item 5, unchanged).
- Address suite (run_suite59_full.py → test_geocode_suite54.js)
  — **3 failures, exactly cases 4a/4b/4c** (Lake City FL, the
  documented Google-first exception), identical to the
  #56/#57/#58 baseline; no new failures. All source checks PASS
  (D1 chomp, B1 offsets, F1 strip, H2 weigh dataset 36, ARCH
  Google-first, C1, G1, B2).

## Per-item proof (code)

1. **Header gap.** `styles.searchBar` in app/(tabs)/map.tsx:
   top offset `spacing.md + 12` → **`spacing.md + 20`** (+8 dp of
   air between the "Hammer Lane Co" header and the address/search
   box). The suggestion dropdown hangs off the same box, so
   `suggestBox` top +8 (76 → 84) and `suggestBoxTall` +8
   (104 → 112) keep it glued under the box. Nothing else at the
   top of the screen moved.
2. **Chevrons — EXACTLY 3, guaranteed by construction.**
   ROOT CAUSE of the #58 field failure (Austin's Dec 12 shots:
   ~7 arrowheads stacked in one spot on I-55; 15+ carpeting the
   route on I-40, including road already driven): the placement
   math was never the leak — #58's `buildRouteChevrons` capped
   at 4 and both render passes sliced to 4, so a single render
   could not draw more than 4 positions. The leak was the
   RENDER path: every chevron was a keyed Polyline whose key
   carried its quantized position, so the whole set
   unmounted/remounted on every ~111 m slide (≈ every 6 s at
   highway speed) and on every zoom-glide spacing change — and
   on this react-native-maps Android build, keyed Polyline
   removals under that churn intermittently never reach the
   native map. The orphaned polylines stay on the road forever,
   one stale set stacked on the next (the I-55 stack's regular
   small offsets are successive sets one bucket apart; the
   I-40 carpet is hours of accumulation). FIX
   (components/GoogleMapDisplay.tsx): the chevrons now render
   in **three permanent slots** — `hlc-chev-0/1/2`, edge + face
   Polyline each — whose keys never change for the life of the
   MapView. The components never unmount while the route is
   up; only their `coordinates` update in place, the same
   update pattern the route line itself rides every GPS tick
   (and the one that demonstrably works on his phone). A slot
   with no chevron this pass (short remaining route,
   final-approach suppression) collapses to a zero-length
   triple at the route's first point — mounted but invisible.
   Duplication is impossible by construction: the tree can
   never hold more than 3 chevrons. The placement walk keeps
   #58's separation test (candidate checked against EVERY
   placed chevron at a full spacing, so fold-backs can't stack
   two slots on one screen spot) with **MAX_CHEVRONS 4 → 3**
   and the window derived from the cap.
3. **Interstate shields — EXACTLY 2, current interstate only.**
   Two defects in #57's scheme, both fixed in the nav watcher
   (app/(tabs)/map.tsx). (a) PLACEMENT: the badges sat at
   fixed 1.0 / 4.0 mi — at the #58 cruise framing the visible
   road ahead runs ~2–4.5 mi, so the 4.0 mi badge was
   off-screen (Austin's I-55 shot shows NO app shield at all —
   the "61"/"312" badges in it are the Google basemap's own
   shields on other roads, which no app code can remove) and a
   turn push-in could push both badges out of the frame.
   Placement is now VIEW-relative: the window is priced from
   the same live zoom source as the chevron geometry
   (camZoomRef; fallback = the #58 speed-tier lookahead × 0.8;
   clamped 0.9–6 mi), the badges ride at ~30% and ~68% of that
   window, and a window change > 0.25 mi re-triggers the pass
   so the badges follow zoom glides. (b) IDENTITY: badges now
   draw ONLY when the stretch identity
   (roadShieldForStretch) is an interstate — Austin's word:
   "for the interstates just show the interstate that I'm on."
   US / state / county badges (the #30/#31 treatment) no
   longer draw at all. Each candidate still walks back toward
   the truck (×1 / 0.85 / 0.7 / 0.55 / 0.4) until segKeyAt
   verifies it is on THIS interstate, so a badge never lands
   past the exit where the route leaves it; if the interstate
   ends inside the window the walk-back parks the badge just
   before the end instead of dropping it, and the two
   placements are kept ≥ 0.3 mi apart. The badge art is
   unchanged — the proper red-crown-over-blue interstate
   shield (googleShieldBadge / shieldBadgeInterstate).
   HONEST LIMIT: the basemap's own printed shields (Google's
   tiles) are not the app's and can't be suppressed per-road;
   the app's two badges are the ones this item governs.
4. **Bottom bar swap.** In the nav strip (app/(tabs)/map.tsx):
   the compass stat that owned the strip's left end since
   Build #19 is removed from its fixed slot, and the Build #40
   tap-to-cycle trip tab moves from the far right to the FAR
   LEFT in its place ("put the estimated time of delivery
   right there"). The compass becomes the tab's FOURTH page —
   cycle is now miles → time → arrive → **compass** (four
   dots); the compass page shows the cardinal + degrees
   (`NW` / `308° HDG`, honest `—`/`HDG` before the first
   rolling fix, exactly as the old stat did) and counts as
   always having data so it never falls back away. The pick
   persists as before: `'compass'` joined the StripReadout
   type and the load sanitizer in constants/routeSettings.ts.
   Speed and the centered LIMIT badge keep their spots; the
   tab's divider/padding flipped to its new left-end home
   (tripBox borderRightWidth / paddingRight). Long-press
   spoken trip summary unchanged.
5. **Tap-to-navigate on popup cards — SHIPPED in #59** (added
   by Austin Dec 12 ~11:25 AM CT, mid-build, and included).
   The title area (name + subtitle — the part he reads, e.g.
   "Maverik — Truck stop & fuel · 1.2 mi") of all three map
   popup cards is now a navigate button that routes AND
   starts navigation straight to the place, using the exact
   start-now call each card's own Start route button already
   made (`truckRouteTo(lat, lng, name, true)`; the address
   card's version also passes its verified label info):
   - POI card (selectedPoi) — closes the card, starts nav.
   - Truck-stop card (selected) — closes the card, starts
     nav. (This card had no start-now button before; its
     "Truck route" plan-only button is unchanged.)
   - Address/search card (searchResult) — mirrors its Start
     route button exactly.
   Each title Pressable carries `Navigate to <name>` as its
   accessibility label; the cards' other buttons (close,
   expand, Truck route, Add stop, Ground view) keep their own
   jobs — nested pressables take their own taps.

## NOT verifiable in code (field-proof list for Austin)

- Chevrons: exactly 3 white arrows at all times, spread up
  the road — never a stack, never a carpet, including after
  long cruise stretches and through turn zooms; gone inside
  the final approach (< 0.35 mi) as before.
- Shields: exactly two red-and-blue shields of the interstate
  he is on (I-55 on I-55, I-40 on I-40), both on screen at
  cruise AND during turn push-ins; none past the exit where
  the route leaves the interstate.
- Header: a visible little gap between "Hammer Lane Co" and
  the address box; the suggestion list still drops right
  under the box while typing.
- Bottom bar: trip tab at the far left (miles/time/arrive),
  tap cycles to the compass page (cardinal + HDG) and back;
  speed and LIMIT where they were.
- Cards: tapping a truck-stop / POI / address card's name
  starts navigation to it; the card buttons still work.
- No regression: full-maneuver voice calls, banner text,
  PiP, themes (Pac-Man + ghosts, test builds only), closer
  cruise view and turn zooms from #58.
