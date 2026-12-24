# Build #88 — Report

**EAS build:** 073e1e84-3d68-4507-9e55-21279084c34a — FINISHED
**APK:** https://expo.dev/artifacts/eas/eF5ns4ybmbE44y0QEtdNKkRo8eVoHAiIJxhth68nYRo.apk
**APK verified:** range GET HTTP 206 + PK header + Content-Range total **284,082,123 bytes**; chime 2A (md5 f241e04f…) and arrival horn H3 (md5 b85b1320…) found by content hash inside the APK; PNG census inside the APK shows the 1.5x trailer sets (138×225) shipped and Pac-Man at original size (48×62).
**Gates:** tsc 0 errors · lint 0 errors (4 pre-existing warnings) · address suite **52 PASS + exactly the 3 known Lake City FL failures (4a/4b/4c)** — baseline held (run twice on the final code; log: hidden_files/suite88-run.log).
**Epoch:** FIRST_LAUNCH_EPOCH 87 → 88.
Everything below ships **ATTEMPTED, not proven** — Austin's road test decides.

Submission note: two earlier submit attempts were killed mid-upload (before EAS registered anything) so Austin's 12:10 PM bobtail refinement and 12:14 PM trailer-only correction could be folded in; `build:list` verified after each kill that the newest build was still #87. Exactly ONE build (#88, above) was ever registered from this dispatch. One refinement arrived after even that submission — see the end of this report.

---

## Item 1 (HEADLINE) — turn auto-zoom loses position → reroute loop

### Diagnosis (written before the fix)

Austin's #87 report (Dec 19, 11:46 AM CT): *"When I turn, it does auto zoom, it loses position, and it says rerouting. Then it will find itself, then it will zoom in again and lose where it's at and say rerouting again."*

Code findings, in order of importance:

1. **The reroute detector never reads the camera.** The off-route block in `handleNavFix` judges the raw GPS fix only: `projectOntoRoute(route, lat, lng)`, the course (`navHeadingRef`), and the smoothed route bearing at the projection (`routeBearingRef`). Zoom state appears nowhere in it. The zoom is not the trigger — it is the loop's metronome (see 4).
2. **The detector's evidence is worst exactly inside the zoom's window.** The staged boosts run inside 5 mi of a maneuver, the deep stages inside 0.5 mi — the same stretch where ramps and loop ramps are chorded polylines whose segment bearings swing against the 0.4-smoothed route bearing, interchange multipath inflates fix error, and turn traffic crawls. The #77 near-maneuver window (0.4 mi) suppressed the *fast* signals there and doubled the passed-maneuver bars, but **the #65 wrong-way pair — wrong-way course (>60° off the route bearing while ON the line) and on-line reversal (along-position decreasing) — carried NO near-maneuver suppression at all.** On a curving ramp both lie: the smoothed bearing lags the chords (course reads >60° off while he drives the ramp exactly right), and where a loop ramp passes within 0.04 mi of the road it rejoins, the projection's along-position genuinely decreases. Two fixes of either = reroute. #85's stop gate covers parked-at-a-stop; it does nothing mid-turn.
3. **The snap drops at crawl speed in the same window.** The marker snap's rolling gate required ≥3 mph; queued turn traffic rolls at 1–3 mph for whole seconds, so the snap disengaged precisely while turning and the badge rode the raw fix (multipath error and all) — the visible "loses position."
4. **Why it loops:** a trip fires → `planRoute` installs a fresh route whose first maneuver is immediately at hand → distance-to-maneuver collapses back into the staged window → the zoom pushes in again → still inside the interchange, the same lying evidence trips again. The 12 s cooldown was the only spacer, and every reroute swapped the steps under the banner mid-turn — *"I don't even see my turn anymore."*

### The fix

- **The approach shield** (detector, `handleNavFix`): keyed to **route geometry, never camera state** — inside 0.5 mi of the next maneuver, and for 45 s after any reroute installs, every signal is held to a gross-and-sustained standard:
  - plain distance: trips only on a sustained excursion (≥5 fixes, ≥6 s, accuracy ≤80 m, >0.07 mi off) or a gross one (>0.25 mi × 2 fixes — beyond any ramp's geometry; the #77 window's gross bar was 0.12);
  - the #63 fast signals (divergence / progress-reversal) are suppressed (they were already suppressed inside 0.4 mi; now the whole shield);
  - **the #65 wrong-way pair is suppressed outright inside the shield** (streak resets) — outside the shield both stand exactly as #65 built them;
  - the passed-maneuver test's doubled bars (4 rises + 0.15 mi) extend from the 0.4 mi window to the whole shield.
  A genuine miss still trips promptly: blow the turn and the step index advances (or off-distance grows past 0.25 mi), the shield lifts, and the ordinary rules resume with streaks at zero. When the shield holds evidence that would otherwise build toward a trip, a throttled `reroute-shield` crumb is recorded, so a road test can *see* the shield working instead of only seeing the absence of the bug.
- **Snap kept through the turn:** inside the near-turn window (≤0.35 mi) the snap's rolling gate relaxes 3 mph → 1 mph. The #68 stationary protection stands (a stopped truck still shows where it sits); outside the window the gate is unchanged.
- **Structural isolation, as directed:** the zoom writes only `navZoomTargetRef`; the rerouter reads no camera state; and inside the zoom's own window the rerouter now runs on its strictest standard. A turn zoom has no path to a reroute.

**Outcome bar for the road test:** through a full turn with "Zoom on turns" ON — banner/turn stays up the whole time, no "Rerouting," position never drops. (The workaround given to Austin for #87 — zoom on turns OFF — is no longer needed if this holds.)

## Item 2 — audio focus fix (the radio never came back)

Implemented per the #87 report's spec:
- **Native** (`HammerlaneVoiceModule.requestDuck`): a held `AudioFocusRequest` is now **re-requested as-is**; a new one is built only when none is held. Never two live requests, so the single `abandonAudioFocusRequest` on utterance end releases the one and only request and Android hands focus back to what was playing — not to our own leaked request. The #58 listener's re-assert now re-asserts that same object, coherently.
- **JS** (`speak()` in map.tsx): the outer catch now releases the duck whenever the failed call still owns the speech sequence (a hoisted `duckSeq88` makes the seq visible to the catch). Every terminal path now releases: onDone/onStopped/onError-exhausted (`releaseIfCurrent`), the watchdog (`failOut`), the native-engine poll (completion/supersede), nav end, and this catch.
- **Startup** (`app/_layout.tsx`): `setAudioModeAsync({ interruptionMode: 'duckOthers' })` is now set explicitly at app startup (through #87 the app never called it; the installed expo-audio's default is `mixWithOthers`). Best-effort, never blocks startup.
Target behavior: the truck radio returns on its own within ~1 s of the app sound ending. Main app only; the Proto is untouched.

## Item 3 — banner signs (cab-GPS style)

When the banner's maneuver is inside 25 mi (the banner's own straight-run threshold — at 180 mi an EXIT box would read as "exit now"):
- **EXIT box:** the exit number parsed from the maneuver's own instruction text (`Take exit 82B…` — the only place the number exists; no number in the text, no box, never guessed), drawn as a green guide-sign box with a white rim, EXIT over the number.
- **Highway shield beside the words:** the road the maneuver puts him ON — the first numbered road at/after the maneuver step whose shield differs from the road he's on (exit off I-44 onto US-65 shows US-65, not the I-44 he's leaving); if no different road appears and the maneuver is an exit, the current road's shield (the exit's own highway). Interstate → the existing single-SVG `InterstateShield` at 1.4x; US route → new `components/USShield` (white shield, black rule under the crown, black numerals — our own drawing, same one-vector discipline); state route → the app's established white badge face. County roads get no banner shield.
- The #87 banner-to-top cover band is untouched and composes with the new cluster (the signs sit inside the banner row, between the distance block and the maneuver text). Our words stay exactly as they were: "On {current road}" + the maneuver text. The #81 Then-row/parenthetical removals stand.

## Item 4 — drawn brand badges for truck-stop POIs

New `components/BrandBadge`: one react-native-svg element per chain — brand colors, a wordmark-style name treatment, and the brand's signature detail where it has one (Love's red heart, Petro's green stripe, QuikTrip's ringed QT). Our own drawings evoking the signs; no logo files. All 16 chains in `CHAIN_BADGES` got faces (Pilot, Flying J, Love's, TA, Petro, QuikTrip, Kwik Trip, Casey's, Buc-ee's, Maverik, Sapp Bros, AMBEST, Bosselman, Town Pump, Speedway, Road Ranger). `renderBrandBadge` prefers the drawn face everywhere badges render — both map displays' POI markers (bundled stops + OSM fuel) and the truck-stop alert card. Independents and unbranded stops keep the navy TS letter badge; a brand is still only shown when the data's chain field or the stop's own name names it.

## Item 5 — marker size (as corrected by Austin, Dec 19, 12:14 PM CT) + framing

Scope as finally ruled: **the 1.5x applies ONLY to truck+trailer combinations.** (The build first went out for submission with an all-vehicles 1.5x; Austin's 12:10 PM bobtail refinement and 12:14 PM correction arrived while it uploaded, the submission was killed before registering, and the scope below is what shipped. One further refinement arrived after the corrected submission — see the end.)

- **Trailer rigs** (the 13 articulated makes, trailer attached): constant **1.5x at every zoom** — tier pinned to 'regular', near-turn shrink retired for rigs, MapLibre spin factor a constant 1.5 around the fifth-wheel pivot; the Google regular-tier bitmap sets for those makes were regenerated at 1.5x in place (249 files, `hidden_files/gen_markers_huge88.py`; fractional anchors unchanged, so registration is exact). The doubles' dolly ground-step scales by the same 1.5 so the second trailer doesn't sit inside the first. Marker stage grew 292 → 436 dp to contain the bigger sweep around the pivot.
- **Bobtails and single-unit vehicles** (tour bus, Class A RV, dump truck, wrecker) and Pac-Man: **untouched** — original bitmap files byte-for-byte (verified: exactly 249 files differ from #87, all trailer-rig sets, zero others), original #83 zoom tiers and #78 near-turn shrink, original framing budget.
- **Framing (trailer rigs):** `aheadCenter` now prices the follow target off the rig's TRUE below-fifth-wheel extent from its articulation data — fifth wheel to the rearmost piece (doubles' second trailer included) × display scale × 1.5 — instead of the old 88 dp half-diagonal that left ~185–195 dp of trailer hanging below the anchor and under the bottom bar. The pre-measurement fallback prices off the same extent. Framing only: no follow/Resume mechanics touched. Non-trailer picks keep the exact #87 budget (88 / Pac-Man 31).
- **Tail lights (Austin's emphasis, 12:14 PM):** verified in the artwork itself — every trailer set in the lineup (all 13 makes + the doubles' trailer2 + BIG families) already draws a full rear light bar / tail lamps at the trailer's rear (checked visually, contact sheet of all 20 trailer files). No art surgery was needed; what hid them on the road was the small tier size and the rear running under the bottom bar — both fixed above for trailer rigs. The #86/#87 brake/signal LightDots overlay rides on top as before, now at the 1.5 factor so it stays registered on the bigger rig.

## Sanity check — #85–#87 headline items

All present, no regressions found: stop-aware reroute gate (#85, `stopGateHeld` — and it composes with the new shield: the gate still stands detection down entirely at a stop), EIA auto-fetch (`constants/eiaPrices.ts`), "Road construction ahead" (`constants/trafficIncidents.ts`), one-clock facing (#87, `snapLive87` in the camera driver), fifth-wheel anchor (stage geometry + `fwCoord` = tracked point), chime 2A + arrival horn H3 (hash-verified in this APK, above), banner-to-top cover (`bannerCoverUp87`), Google-display realism overlay (`navLightsElement87`). Pinch/follow/Resume untouched; `geopro-proto` untouched.

## NOT in this build — the 12:40 PM refinement (leads #89)

Austin's refinement of Dec 19, 12:40 PM CT (a bobtail caught rendering smaller at a wide zoom on #87) arrived **after** this build was submitted (upload completed ~12:37 PM; the build was already registered). It is **not** in #88. Spec for #89, ready to implement (code-only, no asset changes — bobtail/single-unit bitmaps already ship at their original sizes):

- Bobtails and single-unit vehicles keep their current size (1.0x regular) but hold it **constant at every zoom**: pin their tier to 'regular' as well (retire the #83 zoom tiers for them too), `markerTierFactor` = 1 for non-trailer picks.
- Trailer rigs unchanged (constant 1.5x, already in #88).
- Open sub-question to confirm with Austin: whether the #78 near-turn shrink (0.7 inside 0.3 mi — distance-triggered, not zoom-triggered, and his own turn-visibility ruling) should also retire for bobtails/single-units under "nothing changes size anymore," or stay. In #88 as shipped, non-trailer picks keep both the zoom tiers and the shrink, exactly as #87.
