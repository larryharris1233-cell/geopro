# Build #58 — checklist (Dec 11, 2026)

**Build:** ID **5edc35e1-0779-4616-946e-a48e6c45aec0**, profile preview,
platform android. ONE EAS submission, FINISHED on the first try (no
Kotlin error this time — both native edits were kept small and mirrored
existing code).
Verified from the EAS build RECORD (`eas build:view --json` via
verify_build58.py): status **FINISHED**; artifact range GET →
**HTTP 206 + PK header** (curl -L); APK **164,800,241 bytes**; in-APK
app.config → hereApiKey 43, googleGeocodeKey 39, firestoreApiKey 39
(production-env flip at submit, eas.json reverted after). The JS bundle
inside the APK references all four ghost assets (assets are stored
hashed in the APK — pacman itself has no by-name entry either — so
inclusion was proven via the bundle's asset registry, not filenames).
**APK:** https://expo.dev/artifacts/eas/Wn8gRG8990c0XD9qiaHQiHkEBbruFr4-ojwoNFKs3no.apk

**EAS cost check (before submitting):** eas-cli build:list for the
Dec 7, 2026 – Jan 7, 2027 cycle showed 10 builds before this one
(≈$10 at the Nov-cycle rate of ~$1 per medium Android build; the
overage watch read $5 of the $45 credit earlier on Dec 11). #58 is
build 11 — still far inside the $45 credit included with the $19
Starter plan. No overage risk; submitted without stopping.

**Gates (all before building):**
- `npx tsc --noEmit` — CLEAN.
- `npx expo lint` — **0 errors** (4 warnings, all pre-existing
  categories).
- Address suite (run_suite58_full.py → test_geocode_suite54.js) —
  **3 failures, exactly cases 4a/4b/4c** (Lake City FL, the documented
  Google-first exception), identical to the #56/#57 baseline; no new
  failures. All source checks PASS (D1 chomp, B1 offsets, F1 strip,
  H2 weigh dataset 36, ARCH Google-first, C1, G1, B2).

## Per-item proof (code)

1. **Chevrons — hard cap 4.** `buildRouteChevrons`
   (components/GoogleMapDisplay.tsx): MAX_CHEVRONS 5 → **4**; the
   window is now derived from the cap (4 spacings, was a separate
   ×5 literal); minimum separation is a full spacing (was 0.55×)
   and is tested against **every** placed chevron (was only the
   previous one — the fold-back-near-#1 stacking hole). Each
   chevron's key now carries its tip position quantized to
   ~0.001° (~111 m): as the remaining route trims and the set
   slides, keys change past a bucket and React **replaces** the
   native polylines instead of relying on in-place geometry
   updates — the #57 failure mechanism (positional keys under a
   trim-stable routeLineKey left the old set on the map beside the
   new one: 5 + 5 ≈ the ~10 Austin counted, near-duplicates
   stacked). Both render passes additionally `.slice(0, 4)`.
   Final-approach suppression: new `chevronsSuppressed` prop —
   map.tsx sets it when the next real maneuver is < 0.35 mi away,
   and the chevron memo returns [] (the tangled cluster that
   buried the route near the destination in the Benton shot).
2. **Voice wording — full maneuver.** The ladder (handleNavFix)
   now speaks `fullManeuverSpeech(steps, realIdx)`: the target
   step's own instruction (exit number / road name included),
   with "(signs for …)" parentheticals stripped, followed by
   ". Then, <following real maneuver's instruction>" — the same
   construction the banner-tap handler has used since #24. All
   four rungs (2 mi / 1 mi / 0.5 mi / 0.2 mi final) use it; the
   distance rungs lowercase the lead ("In one mile, take exit
   43, then turn left" — Austin's required form). The short
   phrase survives only as the fallback for a step with no
   instruction text, and as the base of the at-the-turn phrase.
   `maneuverShortPhrase` also learned the Google enum (RAMP_ON_*
   → "take the exit on the …", TURN_SLIGHT_* → "turn slightly
   …", FORK/KEEP/MERGE/ROUNDABOUT/UTURN), so a Google exit is
   never again flattened to a bare "turn right".
3. **Missed announcements — root cause found and fixed.**
   Google steps carry no Valhalla `type`, so eligibility fell to
   a text test that classified every instruction starting
   "Keep…" as NOT a maneuver — silently swallowing Google forks
   and keep-worded veers at every rung (the TN-690 slight-left).
   `isRealManeuver` now consults `step.maneuver` first: TURN_*
   (incl. SLIGHT), UTURN_*, RAMP_*, FORK_*, MERGE, ROUNDABOUT_*
   are always real; KEEP_* is real only when it veers ONTO a
   named road or is at a fork (plain stay-on keeps stay excluded
   per the Build #30 governing rule); DEPART/NAME_CHANGE never.
   The text fallback gained the same two keep exceptions. Second
   hole closed in constants/googleRouting.ts: `maneuverText`
   had no TURN_SLIGHT_LEFT/RIGHT case, so a slight-turn step
   without instruction text was DROPPED at parse — both cases
   added.
4. **Banner text.** New `splitBannerParenthetical` splits a
   trailing "(signs for …)" parenthetical off the instruction at
   the single choke point (bannerMainText derivation). The main
   banner renders the maneuver at a FIXED size (18 pt × theme
   text scale; `adjustsFontSizeToFit` removed — text is
   shortened, never shrunk) and the parenthetical on a new
   12 pt sub-line. PiP banner and CockpitDash render the
   maneuver-only text too.
5. **PiP bigger.** HammerlanePipModule.kt: aspect 10:13 →
   **10:12** (Android derives the default PiP window size from
   the aspect; there is no absolute-size API), plus
   `setExpandedAspectRatio(10:12)` on API 31+ so expanded PiP
   opens at the same larger framing. Inside Android's limits.
6. **Theme system + Pac-Man theme.** New
   constants/themeSettings.ts (house persistence pattern, key
   geopro.theme.v1): ThemeSettings { activeTheme, profiles } —
   each profile carries truckMake, voiceId (null = no voice
   preference), routeColor, bannerColor, textScale. More gains a
   **Themes** section (after Navigation): preview cards for the
   two themes, Banner color swatches (Charcoal/Midnight/Black/
   Deep Green), Banner text pills (Standard/Large), Reset to
   defaults. Applying a theme folds its profile into NavOptions
   (themeNavPatch) so every existing consumer follows; changing
   marker/voice/route color by hand writes back into the active
   profile (update() + pickTruck choke points). The Map reads
   the active profile for banner color/text scale (main + PiP
   banners) and the ghost gate. **Pac-Man**: removed from the
   standalone marker picker (filtered out of TruckPicker; the
   TRUCK_MAKES entry stays because truckMakeImage resolves art
   through it) and is now the Pac-Man THEME — its profile sets
   truckMake 'pacman' + Arcade Yellow route color (#FFEA00,
   added to ROUTE_COLORS so it survives the neon migration);
   the existing marker-change effect flips the line to dots.
   **Ghosts** (new, greenfield — none existed): art generated
   in code by hidden_files/gen_ghosts58.py (arcade silhouettes;
   Clyde orange, Inky cyan, Pinky pink, Blinky red) in
   assets/markers + markers-nav density sets, registered as
   GHOST_IMAGES / GOOGLE_GHOST_IMAGES. Placement walks the
   remaining route: Clyde 0.5 mi, Inky 1.0, Pinky 1.5, Blinky
   2.0 ahead of the truck; a ghost past the route's end isn't
   placed. Rendered on both displays (Google: bitmap markers;
   MapLibre: image markers), Pac-Man theme + live nav only,
   fixed 2 s chomp unchanged. Truck stays bottom-anchored —
   aheadCenter untouched (themes change colors/styles only;
   the pacman halfExtent 31 already existed). The A–I design
   themes were NOT built (later, per Austin).
7. **Voice mix.** loadVoices (more.tsx): the strict labelled
   slots are unchanged (gender only where the engine encodes
   it). The fallback top-up now fires whenever the lineup has
   FEWER than 4 picks (was: only when it had zero) and fills by
   **stem spread** — voices grouped by identifier stem
   (-local/-network variants of one voice = one stem),
   round-robin one per stem, en-US pools first — so the four
   picks are four genuinely different voices instead of the
   first four near-identical variants in list order (Austin's
   all-four-female set). Labels remain the engine's real names;
   no gender is guessed onto a raw code. HONEST LIMIT: expo-
   speech exposes no gender metadata (identifier/name/quality/
   language only); where an engine encodes no gender anywhere,
   no code can prove a 2F/2M split — the spread maximizes real
   variety and Austin's by-ear naming session (parked, his
   step) remains the confirmation.
8. **Crashes.** Repo/log audit: NO recorded device error exists
   anywhere in the repo or hidden_files — by design the record
   lives only in the phone's AsyncStorage (geopro.lastError.v1)
   and is visible in More → Diagnostics; nothing was available
   to read from here, stated plainly. Recorder upgraded
   (constants/diagnostics.ts): records now carry a truncated
   STACK (≤1200 chars) and the app version; a new history keeps
   the LAST 5 errors (geopro.errorHistory.v1) so a benign error
   can no longer overwrite the fatal one; More shows the
   history under the last-error line. The #57 guards (camera,
   motion tick, reroute, 40-badge cap) were re-verified in
   place. Native crashes (MapLibre/Google native code, OOM,
   OS kills) remain invisible to a JS ErrorUtils recorder —
   no crash SDK is in the app; if a shutdown recurs, the
   resume offer + the new history are the evidence path.
9. **Bluetooth audio.** HammerlaneVoiceModule.kt: (a) delayed
   focus gain is now ACCEPTED (was a hard REQUEST_FAILED for
   any momentarily busy audio path — a prompt could play
   unducked, or not at all on head units that gate nav prompts
   on focus); a DELAYED result counts as granted (abandoning
   on utterance end cancels a pending request correctly).
   (b) An OnAudioFocusChangeListener (never existed) now
   re-asserts the same request on transient loss while a
   prompt's duck is active, and drops the request on permanent
   loss so the next prompt starts clean. JS contract unchanged
   (boolean). NOT fixable in any app, stated for the record:
   if the truck's sound source is not the phone (FM/satellite
   on the head unit), the phone is not in that audio path and
   no focus call can duck it — Austin's case is Bluetooth (the
   phone IS the source), which is the path hardened here.
10. **Nav view too far out.** Cruise lookahead tiers shortened
    in handleNavFix: ≥55 mph 8.5 → **4.5 mi**, 35–55 mph
    5.0 → **3.0 mi** (also the no-speed default), reversing the
    #29–#31 widenings at Austin's direction. The under-35 town
    tier keeps #35's 1.6 mi. aheadCenter and the low truck
    anchor are untouched — a closer horizon, not a zoom onto
    the truck.
11. **Turn zooms strengthened.** The staged boosts are now
    +1.0 at ≤5 mi, +2.2 at ≤1 mi, +3.2 at ≤0.5 mi, and a new
    tightest stage **+3.8 at ≤0.25 mi** (was +0.8/+1.7/+2.8
    with nothing inside half a mile), with the total target
    capped at zoom 17.5 so the tight town cruise can't push
    past street level. Banner/lane strip are screen overlays
    and don't shrink with the map zoom.

## NOT verifiable in code (field-proof list for Austin)

- Chevron count on screen at cruise and in curves: never more
  than 4, none stacked, none near the truck bunching; gone
  inside the final approach (< 0.35 mi to the maneuver).
- "In one mile, take exit 43, then turn left" — full wording
  on every rung, and a call for EVERY maneuver type (slight
  turns, veers, forks, ramps) — specifically the US-45W →
  TN-690 slight-left that went silent on #57.
- Banner: maneuver readable at full size; "(signs for …)" on
  the small sub-line.
- PiP window visibly a notch bigger on his S928U.
- Themes: switch Hammer Lane ↔ Pac-Man in More → Themes;
  Pac-Man theme shows Pac-Man + dots + Clyde/Inky/Pinky/Blinky
  up the road; per-piece changes (route color, banner color,
  text size, truck, voice) stick per theme; Reset restores.
- Voice picker: four DISTINCT voices now (by ear); the 2F/2M
  split can only be confirmed by his ear + naming session.
- Bluetooth: GPS voice holds over the truck speakers with the
  radio playing; no silent prompts.
- Cruise view reads closer (~half the old horizon); turn
  push-in is obvious, tightest inside a quarter mile.
- No mid-nav shutdowns; if one happens, More → Diagnostics
  now holds the last 5 errors with stacks.
