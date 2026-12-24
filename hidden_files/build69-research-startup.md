# Build #69 — Research: App Startup Sequence (READ-ONLY)

Scope: `app/(tabs)/map.tsx` (23,006 lines; `MapScreen` starts L2520),
`app/(tabs)/more.tsx` (1,739 lines), `app/_layout.tsx`,
`constants/firstLaunch.ts` (58), `constants/navSession.ts` (119),
`constants/diagnostics.ts` (331).
All line numbers verified against the files on 2026-12-15. No files were edited for this research (except this report).

Driver complaint being mapped: *"in the beginning when I open up the map it's trying to
find anything and everything and then it will face north — fix all those in the beginning
glitches and make it work perfect from the get go."*

**Headline finding:** there is **no continuous location watch at parked startup, no
heading/bearing is ever seeded at startup, and no voice probe runs at Map mount.**
Parked startup is: both map displays initially render the whole USA, then a single
one-shot, accuracy-unchecked last-known/Balanced fix flies the camera there at a clamped
wide zoom, with bearing untouched (so the map necessarily faces north). Everything else —
continuous fixes, heading, follow camera, TTS warm-up — only starts inside `startNav()`
or, for the trip watch, only if a persisted IFTA trip was already running.

---

## 0. Before MapScreen: root layout

`app/_layout.tsx`:

- L5, L8: imports `installGlobalErrorRecorder` and, for side effect, `@/constants/navBackground`
  — *"importing this module DEFINES the background location task at bundle top level."*
- L14–16: `unstable_settings.initialRouteName = '(tabs)'` — cold starts land on the Map tab.
- L36 (root `useEffect(..., [])`): `installGlobalErrorRecorder();` + PiP-mode subscription.
  This is the only app-lifetime startup work outside MapScreen.

Sub-component effects at map.tsx L1938, L2077/L2080, L2151 (wave / Pac-Man chomp /
smoke-puff animation loops) belong to marker sub-components declared **before**
`MapScreen` (L2520), not to MapScreen itself; they do not touch camera, location, or voices.

---

## 1. Mount-time effects in map.tsx, in execution order

React runs a component's effects in declaration order after first render;
`useFocusEffect` callbacks also fire on first focus. The list below is MapScreen
declaration order. "Mount" = runs on first render (including `[dep]` effects, which
always run once on mount).

### 1a. Ref-mirror / gated effects that run first (no direct camera move)

| Lines | Trigger / deps | What it does; visible state it can change |
|---|---|---|
| 2669 | `useEffect(..., [routeSettings])` | `routeSettingsRef.current = routeSettings`. No visible change alone, but `routeSettings` drives `googleDisplayActive` (L2684–2686, see §3). |
| 2687–2689 | `useEffect(..., [googleDisplayActive])` | `googleDisplayRef.current = googleDisplayActive`. Display **switch** itself remounts a whole map (see §3). |
| 2941 | `useEffect(..., [cleanHidden])` | `cleanHiddenRef.current = cleanHidden`. Chrome only. |
| 3105–~3154 | `useEffect(..., [navIndex, routeSettings?.cleanMap, stepsOpen])` | Clean-map checker: early-returns unless navigating + cleanMap on + steps closed; otherwise 1 s interval, hides chrome after `CLEAN_MAP_HIDE_MS` of no interaction (`setCleanHiddenState(true); setCleanHidden(true)`). Cannot fire at parked startup (navIndex is null). |
| 3156–3159 | `useEffect(() => subscribeSatelliteStatus(...), [])` | `setSatUsed(used)` — SAT readout chip only. |
| 3820–3823 | `useEffect(..., [cleanHidden])` | `setTimeout(measureStripAnchor, 60)` — strip anchor measurement 60 ms after mount. Layout/chrome, not camera. |
| 4161 | `useEffect(..., [navIndex])` | `setPipArmed(navIndex !== null)`. No camera change. |
| 4172–~4197 | `useEffect(..., [navOptions.truckMake, routeSettings])` | First run only records `prevTruckMakeRef` and returns; later marker changes may `persistRouteSettings({...routeLineStyle: 'dots'/'solid'})`. No startup camera effect. |

### 1b. Focus effects (fire on first focus, in declaration order)

| Lines | Trigger | What it does |
|---|---|---|
| 4199–4211 | `useFocusEffect` | `activateKeepAwakeAsync('hammerlane-map')`; deactivates on blur. |
| 4213–4225 | `useFocusEffect` | `mapFocusedRef.current = true; cleanLastTouchRef.current = Date.now()` (re-stamped on blur). Gates the clean-map hide. |
| 4245–4265 | `useFocusEffect`, Android only | Registers `BackHandler` → `exitAppCleanly()`. |
| 10675–10727 | `useFocusEffect` (**declared much later** — see hazard H7) | Re-loads navOptions, theme, POI layers, trip log, home; consumes route-home request and `takePendingNav()` — a pending nav **calls `clearRoute()` + `flyTo(place…)`** (L10713). Also the second, duplicate load of most settings (see 1d). |

### 1c. Mount-only and nav-gated effects in the keep-awake / guardian block

| Lines | Trigger / deps | What it does |
|---|---|---|
| 4267–4275 | `useEffect(..., [])` | `registerCleanExitHandler(() => { if (navIndexRef.current !== null \|\| routeDestRef.current) clearRoute(); })`. Teardown registration only. |
| 4276–4286 | `useEffect(..., [navIndex])` | Nav keep-awake on/off. |
| 4307–4357 | `useEffect(..., [navIndex])` — **the guardian** | Early-returns if `navIndex === null`, so **at parked startup it does nothing and no heartbeat is written**. When nav starts: immediate `reassert()` (keep-awake + chrome-flag self-heal `setCleanHidden(cleanHiddenRef.current); setSharedStopCardUp(stopCardUpRef.current)`), immediate `writeNavHeartbeat(true, heartbeatCtx())`, then 30 s keep-awake/chrome interval and 60 s heartbeat interval, plus AppState-'active' reassert. `heartbeatCtx()` (L4326–4340) reads `getVoiceHealth()`, `sessionStartRef` (L2936, `useRef(Date.now())` — the state-baseline seed for session age), clean/stop-card flags. |
| 4359–4363 | `useEffect(..., [windowWidth, windowHeight])` | If navigating (ref check), re-assert nav keep-awake — the Activity-recreation fast path. |
| 4370–4373 | `useEffect(..., [])` | 60 s clock: `setInterval(() => setClockTick(n => n+1), 60000)` — re-evaluates sun-based day/night (`nightActive`, L8442ff, computed from `myPos ?? INITIAL_CENTER`). Can flip the map style day↔night on a tick, not the camera. |
| 4378–4380 | `useEffect(..., [windowWidth, windowHeight])` | `windowDimsRef.current = {w, h}` for the motion-tick watchdog. |

### 1d. The session-restore / first-launch mount effect — L4427–4482, `useEffect(..., [])`

```ts
void runFirstLaunchAudit();
void (async () => {
  const [session, lastErr, heartbeat] = await Promise.all([
    loadNavSession(), loadLastDiagnosticError(), readNavHeartbeat(),
  ]);
  …
  const resumable = resumableNavSession(session);
  if (resumable && resumable.stepIdx < resumable.steps.length - 1) {
    setResumeOffer(resumable);
  }
  if (lastErr && Date.now() - lastErr.at < 24*60*60*1000) setLastCrashNote(lastErr);
  if (heartbeat && heartbeat.navActive && Date.now() - heartbeat.at > 3*60*1000) {
    … void recordDiagnosticError('session', new Error(note.message));
    if (!lastErr || lastErr.at < heartbeat.at) setLastCrashNote(note);
    void writeNavHeartbeat(false);
  }
})();
```

- Visible state: **only** `resumeOffer` / `lastCrashNote` state → the resume card
  (rendered L17960–17989, only when `resumeOffer && navIndex === null`).
  It does **not** auto-restore or move the camera; restoration happens only on the
  driver's RESUME tap → `resumeTrip(session)` (L4490–4540), which calls
  `applyRouteOption(...)`, `setActiveRoute(...)`, then `startNav().then(() => setNavIndex(idx))`.
- `runFirstLaunchAudit()` is fire-and-forget and races the other loads (see §5).

### 1e. Remaining mount effects before the data-load block

| Lines | Trigger / deps | What it does |
|---|---|---|
| 4541–4553 | `useEffect(..., [])`, Android | PiP-mode subscription: on change `setInPip(...)`, `setSharedInPip(pip)`, and clears `lastCamRef.current = null` (forces follow camera to re-apply). Chrome/layout + camera-memory. |
| 4555–4628 | `useEffect(..., [navIndex])`, Android | PiP/freeform poll: immediate `tick()` + 350 ms interval, but only while navigating. On entering mini-window: `pipOverviewRef.current = false; setPipOverview(false); lastCamRef.current = null` — *"clearing lastCam forces the camera driver to re-apply a fresh follow shot."* |
| 4630–4656 | `useEffect(..., [])` | Assigns `fitPipOverviewRef.current` (whole-route `camFitBounds(..., allowDuringNav: true)`). Assignment only; not called at startup (build #27 retired calling it on PiP entry). |
| 4658–4663 | `useEffect(..., [])` | `loadHome().then(h => { homePlaceRef.current = h; setHomePlace(h); })`. Home state only. |
| 4695–4703 | `useEffect(..., [])` | Cleanup-only: aborts `ExpoSpeechRecognitionModule` on unmount. (Speech-recognition event hooks at L4667–4693 are subscriptions, not effects.) |
| 5468–5477, 5479–5488, 5495–5544 | `useEffect(..., [navigatingNow])` | Weigh-status, fuel-price, and 511-incident refresh loops (immediate call + 10 min interval) — all early-return unless navigating. Network/marker churn only during nav. |
| 5546, 5548 | `useEffect(..., [])` | Store subscriptions: `subscribeFuelPrices`, `subscribeAvoidAreas` → tick state. |
| 5549–5555 | `useEffect(..., [])` | `void loadAvoidAreas(); void refreshFuelPrices();` — *"One price pull at launch too."* Network at launch, no camera. |

### 1f. THE big AsyncStorage load block — L8279–8341, `useEffect(..., [])`

```ts
loadTripLog().then((log) => { if (log.current) { setTrip(log.current); void startTripWatch(); } });
AsyncStorage.getItem(SAVED_PLACES_KEY).then(raw => raw && setSavedPlaces(JSON.parse(raw)));
loadRecentAddresses().then(list => { recentAddressesRef.current = list; setRecentAddresses(list); });
AsyncStorage.getItem(TRUCK_PROFILE_KEY).then(raw => raw && setTruck({...DEFAULT_TRUCK, ...JSON.parse(raw)}));
loadNavOptions().then((opts) => { navOptionsRef.current = opts; setNavOptions(opts); });   // L8300
loadThemeSettings().then(applyLoadedThemeSettings);                                          // L8304
loadOdometer().then(total => { odoShownRef.current = total; setOdoMi(total); });
loadHazards().then(list => { hazardsRef.current = list; setHazards(list); });
loadRouteSettings().then(setRouteSettings);                                                  // L8313
loadPoiLayers().then(setPoiLayers);
loadCheckIns().then(map => { …; if (dest && routeCoordsRef.current.length > 1) resolveCheckInRef.current(dest); });
loadEntranceSuppressions().then(keys => { … });
```

- **No ordering/awaiting between these loads** — each `.then` lands whenever storage
  returns it. Visible state each can change: trip pill (+ starting the trip watch, §2),
  saved places / recents (markers + lists), truck profile, **navOptions** (voice on/off,
  voiceId, night mode, radar, hazards, route color, truck make → marker/route-line),
  **theme settings** (see below), odometer, hazards (markers), **routeSettings**
  (cleanMap, mapDisplay → which map renders, googleTraffic, routeLineStyle),
  POI layers (which POI categories load/draw), check-ins, entrance suppressions.
- **Theme starting view** — `applyLoadedThemeSettings` is defined at L2961–2969
  (state declared L2948–2960):

```ts
const themeMapAppliedRef = useRef<string | null>(null);
function applyLoadedThemeSettings(ts: ThemeSettings) {
  setThemeSettings(ts);
  if (themeMapAppliedRef.current === ts.activeTheme) return;
  themeMapAppliedRef.current = ts.activeTheme;
  const mt = ts.profiles[ts.activeTheme]?.mapType;
  if (mt) setMapType(mt);
}
```

  Comment (L2953–2960): *"a theme may name the map view it starts in (the four design
  themes open on satellite…)… when the ACTIVE THEME has changed since the last load, its
  starting view is applied — and never again until the theme changes."* `setMapType`
  changes the **base style / satellite-vs-standard rendering** of both displays
  (MapLibre `mapStyle={activeMapStyle}` L16576; Google `googleMapType` L16290–16296).
  It does not move center/zoom/bearing — but it is a full map-style reload arriving
  asynchronously after first paint. It is called from **three** places: L8304 (mount),
  L10685 (focus effect), and More-tab writes; the `themeMapAppliedRef` guard is per-process,
  so the first of the racing loads wins.

### 1g. Voice loading at Map mount — THERE IS NONE

- The only `Speech.getAvailableVoicesAsync()` in map.tsx is **L8164, inside
  `startNav()`** (function starts L8050), i.e. it runs at **nav start, not at app/Map startup**:

```ts
// Build #57 (item 3): warm the speech engine NOW, at nav start …
void Speech.getAvailableVoicesAsync()
  .then((voices) => recordVoiceProbe(voices.length))
  .catch(() => {});
```

  Enclosing context: after foreground-permission check (L8108), after
  `startBackgroundLocation(handleNavFix)` / foreground-watch fallback (L8142ff),
  before the nav-session persist block (L8168ff). Its result only does
  `recordVoiceProbe(voices.length)` → `constants/diagnostics` voice-health
  (`voicesCount`). It does **not** populate any picker, does not retry, and swallows
  rejection (`.catch(() => {})` — note: a rejection does not even record a failure).
- Map's own `speak()` (defined ~L4744) reads `navOptionsRef.current.voice/voiceId`
  and calls `Speech.speak` directly; there is no Map-side voice-list state at all.
- The actual voice **lineup** loading (named voices Patty/Sandy/Hadley/Henry, retry
  budget, settled check) lives entirely in **more.tsx** (§4) and only runs when the
  More screen mounts/focuses. **Speculation, labelled as such:** this split is
  consistent with the observed "voices healthy at first launch, then die in-session"
  pattern only in that Map never re-probes or re-validates voices after nav start —
  the code contains no in-session voice re-load trigger in map.tsx to map further.

### 1h. State-baseline seeding at startup (initial values, not effects)

- L1837: `const INITIAL_CENTER = { latitude: 39.5, longitude: -98.35 };` (middle of USA)
- L2936: `sessionStartRef = useRef(Date.now())` — session-age baseline for heartbeat ctx.
- L2945: `myPos = useState<Coord | null>(null)`; L3062/L3737: `navFollow` state and
  `navFollowRef` both start **true**; L3267–3268: `northLock`/`northLockRef` start false;
  L3782: `navHeadingRef = useRef<number | null>(null)` — **heading starts null, nothing seeds it**;
  L3517: `badgePosRef = null`; L3601ff: `lastCamRef = null`; L3926: `prevFixRef = null`;
  L3160ff: `mapHeading` state starts **0** (north). `startNav()` re-seeds badge/zoom
  from `prevFixRef ?? myPos` at L8084–8106 (see §3), and `stopNav`/`clearRoute`
  reset heading anchor etc. (L5183ff, L5245ff) — but a cold open has no seed at all.

---

## 2. The location pipeline's first seconds

### 2a. There are exactly three location entry points; only one fires at a plain open

1. **Startup one-shot centering** — L8346–8391 (see §3). The only location call at a
   normal parked open.
2. **Trip watch** — `startTripWatch()` L8211–8258: foreground permission, then
   `Location.watchPositionAsync({accuracy: High, distanceInterval: 10, timeInterval: 1000}, …)`.
   Started at startup **only** if the L8279 load finds `log.current` (a persisted,
   still-open IFTA trip), or by `toggleTrip()`. Its callback does elevation,
   state-line crossing, trip-log/odometer fixes, weather — it does **not** set the
   follow camera, heading, or `badgePos` (it does feed `addFix`/`addOdometerFix`).
   Note: it never calls `setMyPos` — the comment at L8514–8515 is explicit:
   *"myPos is only populated while live navigation is running."*
3. **Nav watch** — inside `startNav()` L8108–8162: foreground permission; then
   `startBackgroundLocation(handleNavFix)` (background/foreground-service task,
   `constants/navBackground.ts`); only if that returns false, a foreground
   `Location.watchPositionAsync({accuracy: High, distanceInterval: 10, timeInterval: 1000}, pos => handleNavFix(pos))`.

**No other `watchPositionAsync` / `getCurrentPositionAsync` runs on mount.**
`resolvePoiFocus()` (L8521–8548) and `locateMe()` (L10422ff) also fetch fixes, but
only on driver taps / POI use.

### 2b. The startup one-shot fix — accuracy handling

L8352–8382 (full excerpt in §3): `getLastKnownPositionAsync({})` first; if null,
`getCurrentPositionAsync({accuracy: Location.Accuracy.Balanced})` raced against a
10 s timeout. **No accuracy value is read, no age check on the last-known fix, no
accuracy threshold, no second confirming fix.** Whatever coordinates come back are
accepted, `setMyPos(coord)` is set, and the camera flies there. A stale or
cell-grade last-known fix therefore centers the map wherever that fix says, at
whatever time it was recorded. *(This is code fact; whether Austin's phone actually
returns a stale fix on his opens is device behaviour — speculation.)*

### 2c. The nav pipeline's first fixes — `handleNavFix` (L6263ff)

- **Dedupe first:** L6266–6268 — fixes with `timestamp <= lastFixTsRef.current` are
  dropped (background + foreground sources share the handler).
- **Breadcrumb:** L6271–6290 — if navigating with a session record, persists
  stepIdx/lastFixAt on step change or every ~30 s.
- **Hard nav gate:** L6292–6294 — `if (idx === null || !steps.length) return;`
  **Every fix that arrives before nav is fully live is discarded after the
  breadcrumb check** — no position, heading, or camera seeding happens from it.
- First live fix (nav index set): `setMyPos(...)`, `noteElevation(...)`,
  `glideBadgeTo({lat,lng}, Date.now(), pos.coords.speed)` (L6296–6302),
  speed-limit + weather refreshes, `prevFixRef.current = {…}`.
- **Badge snap:** `glideBadgeTo` (L5410–5442): if there is no badge position yet
  (`!from`) **or** the jump is > 0.5 mi, the badge **snaps instantly** to the fix
  (`badgePosRef.current = target; pushDisplayPos(target, now)`) and
  `startMotionTick()` starts. Otherwise the badge glides exponentially.
- **Heading seeding — the #68 ladder, L6308–6410:** `hdg = pos.coords.heading`,
  `spdMphFix` from `pos.coords.speed`.
  - Accuracy gate (L6335): `headingFixUsable = accFix === null || accFix <= 50` —
    a fix coarser than ~50 m **never touches heading at all** (its position still
    moves the badge/myPos — the gate is heading-only).
  - `spdMphFix > 5`: GPS course leads — `applyCourse()`: if `navHeadingRef.current`
    is null it is **set directly to this first course sample** (L6346–6348,
    unsmoothed); otherwise shortest-arc smoothing ×0.4, and the displacement
    anchor is reset to this fix.
  - 3–5 mph marginal band: course leads only if it agrees with displacement
    within 60°, else displacement leads (×0.5 smoothing).
  - ≤3 mph / no course: heading follows **displacement** — only after ~10 m of net
    movement from `headingAnchorRef` (L3342–3359, seeded on first usable fix);
    a parked truck's heading simply **holds at whatever it was — at cold nav
    start, null**.
  - Result mirrored to state (`setNavCourseDeg`) only on ≥2° change (L6412ff).
- **State-line baseline:** `noteStateLineCrossing` (L6213ff) — first fix sets
  `navStateRef` silently; #68 confirmation (≥0.15 mi travel or 20 s) required
  before any change announces; fixes with accuracy > 250 m are ignored entirely there.
- **What re-runs when position first becomes non-null:** there is **no effect with
  `myPos` in its deps anywhere in map.tsx** (grep-verified). `myPos` becoming non-null
  only affects render-time derivations: `nightPos = myPos ?? INITIAL_CENTER` (L8442,
  day/night), `poiFocus()` (L8506ff), marker render gates (`displayPos ?? myPos`),
  and distance labels. Nothing re-centers, re-zooms, or re-aims the camera in
  reaction to `myPos` itself — all camera motion flows through the startup flyTo,
  taps, or the motion tick.

### 2d. The motion tick / follow driver (starts only via glide/startNav)

- `startMotionTick()` L5443–5466: idempotent; `setInterval(..., 50)` →
  `motionTick` (L5622ff): dead-reckons the badge along `navHeadingRef` at the fix's
  speed (capped 2.5 s / 0.25 mi), glides the badge, calls `driveFollowCamera(now)`
  **every other tick (~100 ms)**, and a ~1 s truck-in-frame watchdog.
- `driveFollowCamera(now)` L5707ff: returns immediately unless
  `navIndexRef.current !== null && navFollowRef.current && badgePosRef.current`
  (L5711–5713). So **before nav, the follow camera does not exist** — there is no
  parked "settle on the truck, facing up" behaviour in code today.

---

## 3. Competing early camera writers (first ~60 s of a session)

Camera primitives: `camJumpTo` L2770ff, `camFlyTo` L2800ff, `camFitBounds` L2845ff
(all translate MapLibre `cameraRef` ↔ Google `googleMapRef.setCamera/animateCamera/
fitToCoordinates`), and the plain wrapper `flyTo(lat, lng, delta = 0.08)` L10409–10415
(`camFlyTo({center, zoom: deltaToZoom(delta), duration: 800})`).

### 3a. The initial camera props — both displays start on the whole USA, bearing 0

- **Google display** (rendered when `googleDisplayActive`, L16282–16291):

```tsx
<GoogleMapDisplay mapRef={googleMapRef}
  initialRegion={{ latitude: INITIAL_CENTER.latitude,   // 39.5
                   longitude: INITIAL_CENTER.longitude, // -98.35
                   latitudeDelta: 16, longitudeDelta: 16 }} … />
```

- **MapLibre display** (L16573ff, camera child L16597–16604):

```tsx
<MLCamera ref={cameraRef} maxZoom={22}
  initialViewState={{ center: [INITIAL_CENTER.longitude, INITIAL_CENTER.latitude],
                      zoom: 3.5 }} />
```

  Neither prop carries a bearing/heading — **both displays are born north-up at a
  continental zoom.** Also, `googleDisplayActive` itself (L2684–2686) depends on
  `routeSettings?.mapDisplay === 'google' && googleMapsKeyPresent`, and
  `routeSettings` is **null until the L8313 async load lands** — so a driver whose
  saved display is Google **first renders the MapLibre map, then the whole map
  component swaps** when routeSettings arrives (hazard H2).

### 3b. Ordered list of early camera writers

1. **Startup centering flyTo — L8346–8391, `useEffect(..., [])`** (the dominant one):

```ts
if (startupCenteredRef.current) return;
startupCenteredRef.current = true;
let live = true;
void (async () => {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (!live || status !== 'granted') return;
  let position = await Location.getLastKnownPositionAsync({});
  if (!position) { position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      /* 10 s timeout */ ]); }
  if (!live || !position?.coords) return;
  if (navIndexRef.current !== null || routeCoordsRef.current.length > 1 ||
      searchResultRef.current) return;               // "never hijack" stand-down
  setMyPos(coord); noteElevation(position.coords.altitude);
  flyTo(coord.latitude, coord.longitude, 0.6);        // L8382
})();
return () => { live = false; };
```

   - Zoom math: `deltaToZoom(0.6) = log2(360/0.6) − 1 ≈ 8.23`, then `camFlyTo`'s
     `clampZoom` (L2758ff) raises it to the **floor of 9**. Duration 800 ms.
   - **No bearing argument** — `camFlyTo` is called with center+zoom only, so the
     camera keeps whatever bearing the map was born with: **0, north-up.** This is
     the literal code path behind "then it will face north."
   - The stand-down check runs **after** the async fix resolves, against refs that
     the racing loads (§1f) and the focus effect (§1b, pending-nav) may have changed
     in the meantime — and conversely it can beat them (H1/H7).
   - One-shot only: `startupCenteredRef` (L8341) is set **before** the async work,
     so a slow/failed first attempt is never retried this session.

2. **Theme starting-view application — L2961–2969 via L8304 / L10685.**
   Not a center/zoom/bearing writer, but an asynchronous **map-style swap**
   (standard ↔ satellite/terrain) landing whenever `loadThemeSettings()` resolves —
   a visible full-style reload in the first seconds, racing writer #1's flyTo.

3. **Display swap (routeSettings load) — L2684–2689 + render L16282.**
   When `loadRouteSettings()` (L8313) resolves with `mapDisplay: 'google'`, the
   MapLibre map unmounts and `GoogleMapDisplay` mounts fresh — with its own
   `initialRegion` = whole-USA (3a). If the startup flyTo (writer #1) already landed
   on the MapLibre camera, **the swap discards it** and the new display starts at
   INITIAL_CENTER again; nothing re-applies the centering (writer #1 is one-shot).

4. **Focus-effect pending-nav / route-home — L10675–10727.**
   On first focus: `takePendingNav()` with coordinates does `clearRoute()` then
   `flyTo(place.latitude, place.longitude)` (default delta 0.08 → zoom ≈ 11.1,
   800 ms, no bearing). `routeHome()` (from a consumed route-home request) plans a
   route, whose plan path fits/frames the route. Either can override writer #1
   depending on which async chain resolves last.

5. **Resume offer → RESUME tap → `startNav()` camera seeding — L4490ff, L8050–8106.**
   Not automatic (needs the tap), but it is the session-restore camera path:
   `setFollow(true)`, `navZoomTargetRef.current = 15; camZoomRef.current = 15;
   lastCamRef.current = null`, badge seeded from `prevFixRef ?? myPos`,
   `startMotionTick()`, and an immediate `driveFollowCamera(Date.now())` (L8105–8106).
   Until the first nav fix arrives, `driveFollowCamera` aims along
   `navHeadingRef.current`, which is **null at cold start** — in that case
   `bearingTarget` is null and the driver commands **no bearing** (L5752–5769),
   i.e. the map stays north-up until a usable course/displacement exists (§2c).

6. **`locateMe()` — L10422–10475 (driver tap only).** Parked: permission +
   `getCurrentPositionAsync({})` (no accuracy specified) → `camFlyTo` at
   `LOCATE_ME_ZOOM` (18.5), 800 ms, no bearing. Navigating: sets manual zoom 18.5,
   clears `lastCamRef`, calls `driveFollowCamera` directly.

7. **Follow driver + its watchdogs — L5707ff, active only during nav.**
   Within the first minute of a *nav* session this is the highest-frequency camera
   writer (~every 100 ms via the 50 ms motion tick): center = ahead-shifted badge
   position, zoom eased toward the staged/manual target (≤0.08/tick), bearing eased
   toward course / north-latch 0 / manual mode (≤9° per ~100 ms tick, L5746–5769).
   Two self-heal paths inside it can force re-application by clearing `lastCamRef`:
   the bearing watchdog (L5839–5877: map's real bearing >threshold off the commanded
   course on 2 straight checks) and the Google camera-reality check (L5878–5925).
   Plus `checkTruckInFrame` (~1 s watchdog, L5927ff) which can recenter / bump
   marker epoch if the truck leaves the safe zone.

8. **Region-change settle handlers — L8811ff (MapLibre) / L8925ff (Google).**
   Not writers by themselves, but in the first seconds they *react* to writers
   1–4: they update `mapHeading` state/ref, `viewBounds` (→ debounced viewport POI
   load at 800 ms, L8737ff, and facility-label load at 900 ms), and — during nav —
   `noteNavZoomGesture` can adopt a settle as manual zoom / arm the manual
   'north' bearing mode (L4038–4130). At parked startup they are the mechanism by
   which the startup flyTo triggers the first wave of POI/label fetching for the
   new viewport — part of the visible "trying to find anything and everything" churn.

9. **POI GPS-load flyTo — L8702 (`loadOsmCategory`).** Only with `opts.fly` set
   (explicit category picks): `flyTo(focus.latitude, focus.longitude, 0.6)`.
   Not a mount path, listed for completeness.

**Not camera writers at startup (checked):** the guardian (30 s, nav-only, chrome/
keep-awake only), the clean-map checker (chrome only), radar/weather/weigh/fuel/
incident loops (data only), `fitPipOverviewRef` (never called at startup).

---

## 4. more.tsx diagnostics UI — where new records surface

There is **no standalone "Diagnostics" section** in more.tsx. All diagnostics render
inside the **Navigation settings section, directly under the Test voice row**.
To surface a new record "in the same UI pattern," add state + a focus-load + a
`<Text style={styles.voiceTestText}>` block in exactly these places:

### 4a. Imports and state

- Imports, L31–42 (`@/constants/diagnostics`): `getVoiceHealth, loadErrorHistory,
  loadLastDiagnosticError, loadVoiceHealth, recordDiagnosticError, recordVoiceFailure,
  recordVoiceProbe, recordVoiceSuccess, type DiagnosticError, type VoiceHealth`.
- State: L263 `voiceHealth`, L264 `lastError`, L296 `errorHistory`
  (all `useState`, initially `null` / `[]`); L262 `voiceTestMsg`.
- Style: L1518–1524 `voiceTestText` — *"the Test voice result / diagnostics readout
  under the button — small, muted, wraps as long as it needs"* (12 pt, muted, marginTop 4).

### 4b. Loaders — the focus effect, L640–658

```ts
useFocusEffect(useCallback(() => {
  refresh();                                    // navOptions, tripLog, home, poiLayers, themeSettings
  if (!voiceSettledRef.current) void loadVoices();
  void loadVoiceHealth().then(setVoiceHealth);          // L652
  void loadLastDiagnosticError().then(setLastError);    // L653
  void loadErrorHistory().then(setErrorHistory);        // L656
}, [refresh, loadVoices]));
```

Diagnostics are **only refreshed on More-screen focus** — there is no live
subscription in more.tsx (the `subscribeDiagnosticError` / `subscribeVoiceHealth`
listeners exported by diagnostics.ts are not used here). A record written while
the driver sits on More does not appear until he leaves and returns.
(`refresh()` itself is L302–311, also run once on mount by L632–634 `useEffect`.)

### 4c. Render blocks — L969–1018 (all inside the Voice area of Navigation settings)

| Lines | Renders | Source getter / state |
|---|---|---|
| 969–989 | "Test voice / Speak sample" row → `runVoiceTest()` (L660–708: probes `Speech.getAvailableVoicesAsync()` L669, `recordVoiceProbe`, speaks a sample, `recordVoiceSuccess/Failure`, re-reads `getVoiceHealth()`). | diagnostics `recordVoiceProbe/Success/Failure`, `getVoiceHealth()` |
| 990–1000 | Voice health line, only if `voicesCount !== null \|\| totalFailures > 0`: `Engine voices: {voicesCount ?? '—'} · Speak failures: {totalFailures}` + ` · Last: {lastError}` if set. **Not rendered:** `consecutiveFailures`, `lastErrorAt`, `lastSuccessAt`, `lastDuckGranted` — they exist in the record but have no UI. | state `voiceHealth` ← `loadVoiceHealth()` |
| 1001–1005 | Last error line, if any: `Last app error ({lastError.source}): {lastError.message}`. **This is where the first-launch audit (§5) and the abnormal-shutdown/heartbeat note surface** — both are written via `recordDiagnosticError('first-launch' / 'session', …)` into the same last-error + history records. No timestamp is shown. | state `lastError` ← `loadLastDiagnosticError()` |
| 1006–1018 | History line, only if `errorHistory.length > 1`: `Recent errors ({n}): {source} — {message}{(fatal)} · …` joined for all (max 5) entries. No timestamps, no stack, no appVersion shown. | state `errorHistory` ← `loadErrorHistory()` |

### 4d. Voice-health *writing* in more.tsx (the voice lineup loader)

- `loadVoices` callback L342–~630: `Speech.getAvailableVoicesAsync()` (L342),
  4-slot pick logic, settled check (all four named voices present), retry budget
  `VOICE_LOAD_MAX_ATTEMPT = 8` with backoff `min(1500 * 2^attempt, 30000)` (~90 s,
  L336–340). On late settle (attempt ≥ 2) it writes
  `recordDiagnosticError('voices', …"Voice lineup settled after N tries…")` (L549ff);
  on budget-exhausted rejection it sets `voiceLoadFailed` (tap-to-reload row in the
  Voice section) and `recordDiagnosticError('voices', e)` — and deliberately does
  **not** mark the load settled, so the focus effect re-asks. The saved-voice
  repoint (L580ff) runs only on a settled/budget-exhausted load.
- So: **Map mount never loads voices; More focus is the only lineup loader in the
  app**, and the Map's in-nav probe (L8164) is the only other `getAvailableVoicesAsync`
  call besides Test voice (more.tsx L669).

---

## 5. constants/firstLaunch.ts and constants/navSession.ts — what they record today

### 5a. `constants/firstLaunch.ts` (58 lines)

- Key: `geopro.firstLaunchEpoch.v1` (L26). `FIRST_LAUNCH_EPOCH = 65` (L34) —
  *"Bump once per shipped build"* (manual step; if a build ships without bumping,
  that build's first launch records nothing).
- `runFirstLaunchAudit()` (L37–58): if stored epoch ≠ 65, loads Home (`loadHome()`)
  and nav options (`loadNavOptions()`) in parallel, builds one line —
  `First launch of build 65 · saved Home present|no saved Home · voice selection saved ({voiceId})|no voice selection saved|nav options FAILED to load` —
  writes it via `recordDiagnosticError('first-launch', new Error(line))` (so it lands
  in the diagnostics last-error + 5-entry history, §4c), then stores epoch 65.
  All errors swallowed (`catch {}`).
- **Records only:** build number (hard-coded), Home presence (boolean), saved
  voiceId presence/value, nav-options load success. **Does not record:** theme,
  routeSettings/display choice, POI layers, truck profile, saved places, recents,
  location permission state, or anything about camera/heading/first fix.
- Called from exactly one place: map.tsx L4432, fire-and-forget inside the §1d
  mount effect — it races `loadNavSession`/`loadLastDiagnosticError` in the same
  effect, so on a first launch the audit's own write can become the "last error"
  the same effect (or More) displays, and can push a real prior error down the
  5-entry history.

### 5b. `constants/navSession.ts` (119 lines)

- Key: `geopro.navSession.v1` (L54). Record (`NavSession`, L29–44): `version: 1`,
  dest name/lat/lng, route coords (downsampled to ≤2,000 points, L59–71), steps
  (instruction, miles, lat/lng, type, streetNames, lanes, maneuver), `stepIdx`,
  route miles/minutes, `startedAt`, `lastFixAt`, `cleanExit`.
- Writers: `saveNavSession` (L73–77) — called at nav start (map.tsx L8168ff block)
  and on the ~30 s/step-change breadcrumb in `handleNavFix` (L6271ff);
  `clearNavSession` (L102–106) — on clean end / resume-card dismiss.
- Readers: `loadNavSession` (L79–100, validates version/coords/steps/dest);
  `resumableNavSession(session, now)` (L111–119): resumable iff `!cleanExit` and
  `now − lastFixAt ≤ NAV_SESSION_MAX_AGE_MS` (6 h, L55). Map additionally requires
  `stepIdx < steps.length − 1` before offering (L4441).
- **Records nothing about startup itself:** no first-fix time/accuracy, no camera
  state, no heading, no voice state. A resumed session restores route + step only;
  position/heading/camera are rebuilt from live fixes after the RESUME tap (§3b #5).

### 5c. (Context) `constants/diagnostics.ts` — the store both modules write into

- Last error: `geopro.lastError.v1`; history: `geopro.errorHistory.v1`, newest-first,
  **capped at 5** (`ERROR_HISTORY_MAX`, L57); per-source+message writes throttled
  to 1/min unless fatal (L156–160). Record: message (≤500 chars), at, source,
  fatal?, stack (≤1,200), appVersion.
- Voice health: `geopro.voiceHealth.v1` — `consecutiveFailures, totalFailures,
  lastError, lastErrorAt, lastSuccessAt, voicesCount, lastDuckGranted` (L36–44),
  written by `recordVoiceFailure/Success/Probe` (L296–331), read by
  `getVoiceHealth()` (in-memory) / `loadVoiceHealth()` (storage).
- Nav heartbeat: `geopro.navHeartbeat.v1` — `{at, navActive, ctx?}` (L199–215);
  `writeNavHeartbeat` throttles active stamps to ≥30 s apart, inactive stamp always
  lands (L224–238). Written only by the nav guardian / stopNav / the §1d detection —
  **never at parked startup**, so a process that dies before any nav leaves no
  heartbeat evidence.
- Getters available for new UI: `getLastDiagnosticError()`, `getErrorHistory()`,
  `getVoiceHealth()`, `readNavHeartbeat()`, plus subscribe variants
  (`subscribeDiagnosticError`, `subscribeVoiceHealth`) that more.tsx does not use.

---

## 6. Startup-order hazards (grounded; speculation labelled)

**H1 — The startup camera is commanded from a single, accuracy-blind, possibly stale
fix, and never corrected.** L8346–8391 accepts `getLastKnownPositionAsync({})` with
no age/accuracy check (fallback: one Balanced fix, 10 s race), then flies there and
stops — `startupCenteredRef` is set before the async work, so there is no retry and
no later re-centering effect (no `myPos`-dep effect exists, §2c). If that fix is
stale/coarse, the map opens in the wrong place and stays there until the driver taps
locate-me or starts nav.

**H2 — The map the startup flyTo lands on may not be the map that survives.**
`routeSettings` starts null, so the MapLibre display renders first; when
`loadRouteSettings()` resolves (L8313) with `mapDisplay: 'google'`,
`googleDisplayActive` (L2684) swaps in `GoogleMapDisplay`, which mounts at its own
whole-USA `initialRegion` (L16285–16291). A startup flyTo that already completed on
MapLibre is discarded, and the one-shot centering (H1) never re-runs. Same class:
the theme starting-view style swap (L2961–2969) lands whenever its load resolves.

**H3 — "Faces north" at open is structural, not a glitch in one effect.** Both
initial camera props omit bearing (L16285–16291; L16600–16603), `mapHeading` starts
at 0, `navHeadingRef` starts null (L3782), and the startup flyTo passes no bearing
(L8382). No code path seeds a heading before nav's first usable fix (§2c), and the
follow driver commands no bearing while heading is null (L5752–5769). A parked or
just-opened map **cannot** face the truck's direction in current code — north is
the only possible outcome until nav + motion + a >5 mph course (or ~10 m of
displacement) exist.

**H4 — Heading engages late by construction, and the first course sample is taken
raw.** The heading ladder (L6335–6410) ignores fixes coarser than 50 m entirely,
requires >5 mph for course-led heading (3–5 mph needs displacement agreement;
below that, ~10 m of net displacement), and `handleNavFix` discards every fix
until nav index/steps exist (L6292–6294). When the gate finally opens, the first
course is assigned unsmoothed (`navHeadingRef.current = hdg`, L6347). Early-session
heading lag + a possible first-sample jump are both expected behaviour of this code.

**H5 — No voice warm-up at app/Map startup; the only Map-side probe is at nav
start and is single-shot with a swallowed failure path.** L8164–8166:
one `getAvailableVoicesAsync()`, result only counted via `recordVoiceProbe`,
rejection caught with `() => {}` (not even a failure record). The retrying lineup
loader exists only in more.tsx (L342ff) and runs only when More mounts/focuses.
If the TTS engine is cold or latches at Map-open time, nothing in the Map screen
re-asks during the session. *(Whether this is the mechanism of the reported
in-session voice death is **speculation** — the code shows the absence of a
recovery path, not the engine's failure.)*

**H6 — A dozen uncoordinated async loads race in the first seconds, each landing
as its own re-render / map churn.** The L8279–8341 block fires 12+ independent
loads with no awaiting or batching; the focus effect (L10675ff) loads most of the
same stores **again**. Their landings change, in arbitrary order: which map
display renders (H2), the base style (theme), navOptions (night mode flips
`nightActive` → style; radar/hazards toggles add layers), POI layers (→ viewport/
corridor POI fetches), saved places/hazards (markers), and the trip watch.
Combined with the region-change handlers firing POI (800 ms debounce) and
facility-label (900 ms) loads off the startup flyTo's own region changes
(L8737ff/L8777ff), this is the code-level substance of *"trying to find anything
and everything"* in the first seconds. *(That this fully explains the driver's
perception is an interpretation, labelled as such; the churn itself is code fact.)*

**H7 — The focus effect that can fly the camera is declared ~6,000 lines after
the mount effects, and races them.** L10675–10727 runs on first focus: a pending
nav does `clearRoute()` + `flyTo(place…)` (L10713); a route-home request starts a
plan. Whether writer #1 (§3b) or this wins depends on async resolution order
(permission + GPS vs storage reads), not on any explicit priority — the startup
effect's stand-down check (L8372–8379) tests `searchResultRef`, which this focus
effect is what sets for a pending nav, so the ordering of those two resolutions
decides whether the centering is skipped or overwritten.

**H8 — Guardian/heartbeat evidence starts only with nav; a startup death leaves
almost nothing.** The guardian effect early-returns at `navIndex === null`
(L4308), and `writeNavHeartbeat` is never called at parked startup, so the §1d
abnormal-end detection (heartbeat active + >3 min stale) can only ever describe
trips, not failed opens. The first-launch audit (§5a) is the only startup record,
and it is epoch-gated by a hand-bumped constant (currently 65) and shares the
5-slot error history with everything else — a chatty first minute can evict it
before the driver ever opens More.

**H9 — The resume path rebuilds the camera from null heading + a stored step,
through the same late-heading ladder.** `resumeTrip` (L4490ff) → `startNav()`
seeds zoom 15 and badge from `prevFixRef ?? myPos` — both null/stale at cold
start (`prevFixRef` is per-process, L3926; `myPos` is whatever the startup
one-shot set, possibly the H1 fix) — then `driveFollowCamera` runs immediately
with heading null (no bearing commanded, H3) until live fixes pass the H4 gates.
A resumed trip's first seconds therefore re-run the entire startup instability
inside nav, plus the off-route reroute if the truck moved off the stored line.

**H10 — Two different "first fix" definitions coexist and disagree.**
Startup centering trusts any last-known/Balanced fix (no accuracy gate, §2b);
the state-line ledger ignores fixes >250 m (L6220); the heading ladder ignores
fixes >50 m for heading but accepts them for position (L6335); `startNav`'s
watches request High accuracy with 10 m / 1 s intervals (L8142ff). The same
physical first fix can thus be simultaneously good enough to move the camera,
too coarse to aim the truck, and too coarse to place the state — with no single
"first accurate fix" moment anywhere in the code for startup to settle on.
*(This is the central structural gap for Build #69 item 3: there is no
startup-settle state — no flag that says "first accurate fix received, camera
settled" — for any of these paths to coordinate around.)*
