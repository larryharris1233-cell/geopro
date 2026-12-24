# Build #63 checklist (started Dec 14, 2026, Austin's go ~1:18 PM CT)

## Diagnosis (item 1) — evidence from the code
- The ONLY exact 10-minute cycle documented in the codebase is Austin's PHONE
  screen timeout: build #30 note in map.tsx — "Austin's phone sleeps every 10
  minutes and the screen timed out mid-route." Field closes ~11:20 / 11:33 /
  11:44 CT are ~11–13 min apart, and each time he reopens the app and taps
  RESUME — the resume offer only appears at a cold app mount (#57 item 4),
  i.e. the process had died/restarted, state intact.
- The three 10-min JS timers (weigh-status Firestore refresh, NWS alert
  re-check, RainViewer radar fetch) are ALL internally try/catch-guarded —
  exonerated as direct kill causes.
- Keep-awake is the only defense against the screen sleeping, and nothing
  re-asserts it: two tags ('hammerlane-map' focus effect, 'hammerlane-nav'
  navIndex effect) set once. If the Activity is recreated (this file documents
  Samsung One UI freeform/PiP resizes recreating/perturbing the activity;
  plugins/withPip.js exists for exactly that), the window flag is lost and
  nothing restores it until focus/nav state changes. Screen then sleeps at
  10 min; Samsung battery management can kill the off-screen process;
  foreground-service protection depends on background permission, and a
  startBackgroundLocation failure was never recorded anywhere.
- The crash recorder (constants/diagnostics.ts) sees JS errors only — native
  deaths leave no trace (its own header says so), and nothing recorded how
  the previous session ended.
HARDENING SHIPPED IN #63 (no unproven cause claimed):
- [x] Keep-awake guardian: while navigating, re-assert the nav keep-awake tag
      every 30 s, on AppState 'active', and on window-dimension change.
- [x] Nav heartbeat + abnormal-end detection: heartbeat persisted every 60 s
      while navigating; clean exits already mark the session (stopNav). On
      launch, a stale heartbeat with no clean exit records a diagnostic entry
      ("previous nav session ended abnormally, last heartbeat …, age …s").
- [x] startBackgroundLocation result recorded to diagnostics at nav start
      (foreground service running or NOT — with the fallback reason).
- [x] Radar frame state only updates when the frame path actually changes
      (removes a pointless native style reload every 10 min).

## Items
- [x] 1. Shutdown hardening (above)
- [x] 2. POI tap-to-navigate fully replaces the active trip (routeToPoiNow +
      routeToAlertTarget funnel through a full trip teardown first)
- [x] 3. Casey's pruning (data: 1,506 → 28 kept; 9 verified CAT-host sites
      added back from caseysCatScales.json so Hesston/Pleasanton/Bethany all
      show) + zoom grid declutter (max 1 badge per grid cell at wide spans)
- [x] 4. WEIGH chip up: own element, centered in the strip between the
      search/banner row and the Elev line; out of the top-left stack
- [x] 5. Address labels off top + off map (nav chip pill + flag label +
      search-pin label); address text at bottom-left across from Report
- [x] 6. Finish flag: new SVG checkered flag (true black/white checker),
      bigger (52), darker — flag only, no label
- [x] 7. Fast reroute: threshold 0.12 → 0.07 mi; new divergence signal
      (off-line + course vs route bearing) and progress-reversal signal;
      cooldown 30 s → 12 s
- [x] 8. Temp/forecast: transparent text (Elev/SAT style) at the top in the
      old flag-pill slot; pill removed from the stack
- [x] 9. Turn-now bell: new two-tone ding-ding WAV, played with the turn-now
      voice prompt in setNavIndex (alongside the Style B cue)
- [x] 10. Long-press: choice card — Navigate here / 📌 Pin this spot; pin
      saves to Saved places (persists), pin markers render on both displays
- [x] 11. Shields: Google standard-map styles hide the basemap's own highway
      shield icons (the "third shield" in the Dec 14 shot is Google's own
      basemap shield between the app's two matched SVG shields). NOTE:
      satellite/hybrid takes no JSON style — Google's shield there cannot be
      removed by the app; road-test item.
- [x] 12. Truck-stop alert exclusivity: while a truck-stop card is on screen,
      other POI prompts are voice-only (visual held); cardless prompts no
      longer wipe the stop card
- [x] 13. Alert dock moves to the TOP of the top-left stack (first element,
      directly under the banner row)
- [x] 14. Manual zoom override + RESUME button; 2-mile turn-visibility cap
      on the staged zoom (next turn stays on screen until the final stretch)
- [x] 15. Swipe-to-dismiss (PanResponder) on the alert dock

## Gates
- [x] tsc clean
- [x] lint 0 errors
- [x] address suite: only the 3 known Lake City FL baseline failures
- [x] EAS build FINISHED; APK URL from build record; range GET 206 + PK
- [x] GitHub backup + master ref force-update + readback

## Result (Dec 14, 2026)
- EAS build 19617689-c783-49ac-92cf-1aca22c87849 — FINISHED (cycle build
  16 of Dec 7, 2026 – Jan 7, 2027 Starter).
- APK: https://expo.dev/artifacts/eas/5AWMLVqSpLXfU-Flrtp64XHq-xTKbE5d3IRmt8qtgWM.apk
  — 166,119,405 bytes; range GET 206 + PK verified from the build record;
  baked keys 43/39/39; bundle carries all nine #63 feature strings.
- Gates: tsc clean; lint 0 errors (4 pre-existing warnings); address
  suite 52 passes, 3 failures = Lake City FL baseline (cases 4a/4b/4c).
- Code committed as d355bee.
- Road test still owed: shutdown behavior over a full drive (More →
  diagnostics will now show the heartbeat verdict + whether the
  foreground service was on); satellite/hybrid Google shield (item 11
  limitation — Google's own shield cannot be styled off on imagery);
  manual-zoom feel + RESUME; swipe dismiss feel; pin flow end-to-end.
- GitHub backup: master ref 9e24d51 -> 44086df, remote tree be1eccd == local HEAD tree (9470acd) — verified by readback.
