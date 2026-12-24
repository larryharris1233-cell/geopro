# Build #89 — Checklist

**EAS build:** c9a2ccef-2f49-4990-825d-98adf5dd20cb — FINISHED (one build only)
**APK:** https://expo.dev/artifacts/eas/YkX3secjcTcoEZppd21ukm5kW9Pai9Jvt9U4BK7fsak.apk — 284,094,755 B, range GET 206 + PK verified; chime 2A + horn H3 hash-verified inside.
**Gates:** tsc 0 · lint 0 errors (4 pre-existing warnings) · suite 52 PASS + 3 known Lake City (4a/4b/4c).
**Epoch:** 88 → 89. All items ATTEMPTED, not proven — road test decides.

## The five items
- [x] 1. POI top strip — pop-up retired at the announcement path (voice unchanged); strip of ≤6 brand-badge/icon tiles under the turn banner, 25-mi window, tap routes via routeToPoiNow; down whenever an alert card is up; stack drops +56 under it; cleared on stopNav.
- [x] 2. CB voice set — `cbTalk` style flag over the picked voice (NOT a fifth voice; speak()/engine untouched), More → Navigation toggle with spoken sample, **default ON**. All six lines verbatim: overspeed / arrival (+H3 horn kept) / Smokey / Breaker breaker / Hammer down (single-utterance prepend) / Keep the shiny side up (post-stopNav, genuine End buttons only). No bear in the air.
- [x] 3. Bobtail/single-unit constant size — `constantSize89`: tier pinned 'regular', factor 1.0, near-turn shrink retired for bobtails + rigids; trailer rigs exactly as #88.
- [x] 4. One-minute auto-Resume — 60 s untouched timer on pinch-hold only, re-armed by every touch, exits via the Resume path ('auto-return'), re-arms at 5 s rather than fight an alert card; grab/pan 4 s path and all other pinch/Resume mechanics untouched.
- [x] 5. Measured light anchors — all vehicles measured (30 detected pairs / 24 silhouette fallbacks; every rear on a real light bar); TRUCK/RIGID/BOBTAIL_LIGHT_ANCHORS tables consumed in all branches; frame-corner constants gone everywhere; Ram bobtail ratio measured 0.8875 (was generic 0.66); Google overlay key now carries the zoom tier (navLightsKey) on both the map.tsx and GoogleMapDisplay sides; Pac-Man dotless; wrecker light-bar flash untouched.

## Standing checks
- [x] #85–#88 headline sanity (approach shield, single-duck audio focus, banner EXIT + shields, brand badges, trailer 1.5× + framing, one-clock facing, fifth-wheel anchor, chime 2A, horn H3, banner-to-top, EIA auto-fetch, construction callout, stop-aware reroute gate) — code-presence verified.
- [x] geopro-proto untouched.
- [x] GitHub backup: master force-updated **f321957 → fce7a82** via API script (backup89_fast.py — run 1 of the stock script verified/uploaded all blobs then hit a GitHub 422 timeout at the tree step; the fast pass skipped the re-check, chunked the tree at 40 with retries); ref read back: master == fce7a82, remote tree b7ad90a == local HEAD tree. main untouched.

## Road-test verdicts owed
- [ ] Strip: readable at a glance, tiles match the places, tap routes correctly; strip never covers the banner/card.
- [ ] CB: all six lines heard in the picked voice; arrival line + horn together; farewell only on real End.
- [ ] Bobtail/rigid size: constant through zoom-in, zoom-out, and turns.
- [ ] Auto-Resume: pinch away, hands off — follow returns at ~60 s; touching resets it; no fight with a stop/alert card.
- [ ] Lights: hazards/signals/brakes/night markers blink on the real lights on BOTH displays, every vehicle tried; zoomed-out spread gone.
- [ ] #88 leftovers still owed: reroute loop through a full turn with zoom ON; radio return after app sounds; trailer tail lights visible.
