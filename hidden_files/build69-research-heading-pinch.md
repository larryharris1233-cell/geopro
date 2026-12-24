# Build #69 Research — Heading Arbitration & Nav Pinch Zoom

Read-only code map of `app/(tabs)/map.tsx` (23,006 lines), `components/GoogleMapDisplay.tsx`,
and `constants/diagnostics.ts`. All line numbers are for map.tsx unless prefixed.
No files were edited except this report.

---

## 1. The follow-camera driver — every camera writer

### 1a. The single shim layer (all native camera calls funnel through here)

| Lines | Function | MapLibre (`cameraRef`, L2554) | Google (`googleMapRef`, ~L2718) |
|---|---|---|---|
| 2770–2799 | `camJumpTo({center, zoom?, bearing?})` | `cameraRef.current?.jumpTo({center:[lng,lat], zoom, bearing})` | `googleMapRef.current?.setCamera({center, zoom, heading: bearing, pitch: 0})` (L2783) |
| 2800–2840 | `camFlyTo({center?, zoom?, bearing?, duration?})` | `cameraRef.current?.flyTo(...)` (L2832) | `googleMapRef.current?.animateCamera({... heading: bearing ...}, {duration})` (L2814) |
| 2841–2885 | `camFitBounds(bounds, opts?)` | `cameraRef.current?.fitBounds(bounds, opts)` (L2881) | `googleMapRef.current?.fitToCoordinates([SW, NE], {edgePadding, animated})` (L2864) |

Guards in the shim: `validCenter` (L2759), `clampZoom` = **9–20** (L2763, floor lowered
10→9 in #65). `camFitBounds` **refuses during nav** (`navIndexRef.current !== null &&
!opts?.allowDuringNav` → return, L2850) — the PiP overview is the only exception.
A throw in any shim is caught and recorded via `recordDiagnosticError('camJumpTo'|'camFlyTo'|'camFitBounds', e)`.
**If `bearing` is `undefined`, both natives receive NO bearing/heading key at all** —
the native camera keeps whatever bearing it already has. This matters for §2/§3.

Display selection: `googleDisplayActive = routeSettings?.mapDisplay === 'google' &&
googleMapsKeyPresent` (L2706–2710), mirrored to `googleDisplayRef` by an effect
(L2711–2713). The two displays are mutually exclusive in JSX (§1d).

### 1b. THE follow driver — `driveFollowCamera(now)` — L5707–5827

The only recurring nav camera writer. Cadence and gating:

- Driven by the motion tick: `startMotionTick()` (L5445–5465) installs a **50 ms
  `setInterval`** (`badgeTimerRef`) calling `motionTick(now)`; `motionTick`
  (L5620–5699) increments `tick.camTicks` and calls `driveFollowCamera(now)` on
  **every 2nd tick → ~100 ms cadence** (L5685). The interval is started by
  `glideBadgeTo` (on each GPS fix) and by `startNav`; it is never stopped except in
  `stopNav` (L5243, `clearInterval(badgeTimerRef)`).
- Early-outs (L5711–5715): `pipOverviewRef.current` true → return;
  `navIndexRef.current === null || !navFollowRef.current` → return; no
  `badgePosRef.current` → return.
- **Zoom commanded** (L5720–5733): target `zt` =
  `manualZoomRef.current ?? (dashModeRef ? min(17, navZoomTargetRef + 0.8) :
  navZoomTargetRef.current)`; `camZoomRef.current` eases toward `zt` by
  **≤0.08 per call** and the eased `z` is what gets commanded.
- **Bearing commanded** (L5734–5777): see §2 — `bearingTarget` precedence
  manual-`free` → manual-`north` → north latch → `navHeadingRef`; eased through
  `camBearingRef` at **≤9° per call (~100 ms)**.
- **Skip gate** (L5778–5797): if last commanded shot moved <1 m, Δheading <0.5°,
  Δzoom <0.01 and <2 s old → return without commanding (parked keep-alive ≤2 s).
- **Center** (L5821–5825): `camJumpTo({ center: aheadCenter(p.lat, p.lng, z, h),
  zoom: z, ...(bearingOut !== null ? { bearing: bearingOut } : {}) })` where
  **`h` is the raw `navHeadingRef.current`, NOT `bearingOut`** — see §2, this is
  load-bearing for failure (A).
- On Google only (L5805–5812): the driver also **stamps `mapHeadingRef.current =
  bearingOut`** (and `setMapHeading`) — Google region events carry no bearing, so
  the watchdog's bearing tripwire on that display compares course against the
  driver's own commanded value (the #65 "camera reality" check in §1c exists
  precisely because of this).

### 1c. Secondary / forced writers (all via the shim)

| Lines | Writer | Trigger | Bearing | Cadence |
|---|---|---|---|---|
| 5854–5871, 5899–5917 (in `checkTruckInFrame`, L5829+) | watchdog bearing tripwire | ~1 s from motion tick (L5688–5691: `now - watchdogRef.lastCheck >= 1000`). If course vs `mapHeadingRef` differ >25° for **2 straight checks**, and NOT north-latched and manual mode `=== 'none'`: `lastCamRef.current = null; driveFollowCamera(now)` | live course `h` | ≤1 Hz, streak-gated |
| 5928–5977 (same fn) | watchdog Google "camera reality" check | Google only, mode `'none'`, `camBearingRef !== null`: `await googleMapRef.getCamera()`; real heading >20° off commanded for 2 straight checks → re-stamp `mapHeadingRef` from reality, clear `lastCamRef`, `driveFollowCamera(now)` | live course | ≤1 Hz, streak-gated |
| 5979–6035 (same fn) | watchdog safe-zone recenter | truck projected outside safe zone (`x∉[0.05w,0.95w]` or `y∉[0.26h, floorY]`): `lastCamRef=null; driveFollowCamera(now)`; if still out (`badStreak>=2`, >5 s since last bump) also `setMarkerEpoch(e+1)` (marker remount) | live course | ≤1 Hz |
| 3960, 3976, 3984–3988 | `toggleNorthLock()` (§2) | compass/N tap, freehand only (in follow-nav it just clears `lastCamRef` and lets the driver apply it) | **0**, or restore `preNorthBearingRef` | one-shot `camFlyTo`, 300 ms |
| 4636–4655 | `fitPipOverviewRef.current` | assigned in an effect; **no longer called on PiP entry since #27** (dormant) | none (fit) | — |
| 9771–9780 | plan-route preview fit | `planRoute` success, only when `navIndexRef.current === null` | none (fit, 800 ms) | per plan |
| 10338–10346 | `selectRouteOption` fit | picking a route option (pre-nav; shim blocks it during nav anyway) | none (fit, 800 ms) | per tap |
| 10409–10416 | `flyTo(lat, lng, delta=0.08)` | POI picks / saved-place flies (pre-nav paths) | none — **zoom only**, `deltaToZoom(delta)`, 800 ms | per tap |
| 10418–10475 | `locateMe()` | target button. **During nav:** does NOT fly — sets `manualZoomRef = LOCATE_ME_ZOOM (18.5, L1820)`, `camZoomRef = 18.5`, `lastCamRef = null`, `setFollow(true)`, `driveFollowCamera(Date.now())` (L10431–10442). Parked: `camFlyTo({center, zoom: 18.5, duration: 800})` (L10457) | none (driver's bearing) | per tap |
| 8050–8107 | `startNav()` | route start / `resumeTrip`: seeds `navZoomTargetRef = 15`, `camZoomRef = 15`, `lastCamRef = null` (L8082–8084), starts motion tick, calls `driveFollowCamera(Date.now())` once immediately (L8106) | whatever driver computes (§3) | one-shot + tick |
| 4612, 4548–4560 | PiP poll effect (350 ms interval, deps `[navIndex]`) | on PiP enter/exit: `pipOverviewRef = false`, `lastCamRef = null` → next driver tick re-applies a fresh follow shot for the resized window | driver's | per PiP change |

There are **no other** `animateCamera`/`setCamera`/`jumpTo`/`flyTo`/`fitBounds`
call sites in the file — the grep for the native methods returns only the shim
(L2783, 2791, 2814, 2832, 2864, 2881) plus `cameraRef` declaration (L2554) and the
`<MLCamera ref={cameraRef}>` JSX (L16598).

### 1d. The two displays (JSX)

- **Google** — L16288–16590 approx: `<GoogleMapDisplay … onRegionChange=
  {handleGoogleRegionChange} onRegionChangeComplete={handleGoogleRegionChangeComplete}
  …>` (wiring at **L16300–16301**), rendered only when `googleDisplayActive`.
  Inside `components/GoogleMapDisplay.tsx`: `<MapView provider={PROVIDER_GOOGLE}
  initialRegion={initialRegion} showsUserLocation={false} …>` (L872, L897) —
  `initialRegion` is the whole-US region passed at map.tsx L16292–16297
  (delta 16, **no heading → bearing 0 on mount**). No `followsUserLocation`.
  `onMapReady` (map.tsx L16455–16458) bumps `routeLineEpoch` + `markerEpoch` only.
- **MapLibre** — L16592+: `<MapView ref={mapRef} … onRegionIsChanging=
  {handleRegionIsChanging} onRegionDidChange={handleRegionDidChange}>` with
  `<MLCamera ref={cameraRef} maxZoom={22} initialViewState={{center:
  INITIAL_CENTER, zoom: 3.5}}>` (L16597–16604) — **no `bearing` in
  initialViewState → bearing 0 on mount**.

---

## 2. Heading computation

### 2a. `navHeadingRef` — declaration and the #68 ladder

- Declared L3782: `useRef<number | null>(null)` — "Null until the first rolling fix
  gives us one." Reset to `null` only in `stopNav` (L5183).
- Written **only** in `handleNavFix` (the GPS fix handler, ~1 Hz from the
  foreground watch `timeInterval: 1000, distanceInterval: 10`, L8140s, or the
  background-location feed; deduped by fix timestamp at the top of the handler).
  The #68 ladder is at **L6329–6410**:
  - **(a) Accuracy gate (L6361–6363):** `accFix = pos.coords.accuracy`;
    `headingFixUsable = accFix === null || accFix <= 50` (metres). If not usable,
    the fix **touches heading not at all** — no course, no displacement, and the
    anchor is not advanced.
  - Displacement candidate (L6365–6372): `dispNow = bearingDeg(headingAnchorRef,
    fix)` once the fix is **≥10 m** (`10 / 1609.34` mi) from `headingAnchorRef`
    (the #65 anchor, declared ~L3410s; anchor advances only inside
    `applyCourse`/`applyDisplacement`).
  - `applyCourse` (L6373–6383): shortest-arc smoothing `prevH + dh * 0.4`;
    stamps `navCourseUpdatedAtRef = Date.now()`; re-anchors.
  - `applyDisplacement` (L6384–6394): same but factor **0.5**.
  - **(c) Course leads (L6395):** `hdg != null && hdg >= 0 && spdMph > 5` →
    `applyCourse()` — unchanged interstate case.
  - **(b) Marginal band (L6396–6410):** `spdMph > 3 && spdMph <= 5` (i.e. the
    3–5 mph band): if displacement exists and disagrees with course by **>60°** →
    `applyDisplacement(dispNow)` (course sample dropped); else `applyCourse()`.
  - **Below the gate (L6411–6433, #65):** heading follows displacement only
    (≥10 m from anchor); a parked truck never accumulates 10 m, so its heading
    holds. If no anchor yet, the anchor is set and heading stays as-is (possibly
    still `null`).
- Mirror to state: L6436–6445, `setNavCourseDeg` throttled to ≥2° changes
  (heading readout chip / marker).
- Dead-reckoning in `motionTick` also consumes `navHeadingRef` (L5640–5670):
  aim point carried along the course (or along the route when `badgeSnapRef`
  is stamped) — it does not write the heading.

### 2b. The marker facing ladder (render-time, L15565–15610)

`courseLive = navCourseDeg !== null && (speedMph > 3 || Date.now() -
navCourseUpdatedAtRef.current < 6000)` (L15578–15581). `facingBearingDeg`:

1. course live + route bearing present: if |course − routeBearing| > 60° →
   **course**, else **route bearing** (L15582–15587);
2. course live, no route bearing → course (L15588);
3. **#68 addition (L15590–15601):** course stale/parked → `navCourseDeg` (the
   truck's own last real heading) outranks the route line;
4. no course at all → `navRouteBearingDeg`; 5. neither → `0` (upright).

`truckScreenDeg = facingBearingDeg − mapHeading + truckArtForwardOffsetDeg(...)`
(L15605–15607). Google marker rotation uses the same ladder in screen space
(L16440–16455); MapLibre passes `screenDeg={Math.round(truckScreenDeg)}` to
`NavTruckMarker` (L16663). Route bearing itself is computed in the nav loop at
L7060–7130+ from the **drawn line's head geometry** (point 0.06 mi along
`remainingCoordsRef`), smoothed like the course, only on accepted projections.

### 2c. The north-up latch (compass/N, Builds #27/#30)

- State: `northLock` / `northLockRef` / `preNorthBearingRef` declared
  **L3267–3269**. UI: compass button L17700–17734 (`northLock &&
  styles.compassLocked` lit ring, L17715).
- `toggleNorthLock()` **L3944–3992**: if latched but map rotated >3° off north →
  re-snap to north (driver in follow-nav, `camFlyTo({bearing: 0, duration: 300})`
  freehand) and stay latched; if unlatched → save `preNorthBearingRef =
  mapHeadingRef.current`, latch on; if latched and map at north → unlatch and
  restore the saved bearing (freehand `camFlyTo`; in follow-nav the driver
  simply resumes course-up).
- Cleared **only** by `toggleNorthLock` and `stopNav` (L5208–5209).
  **`startNav` does NOT clear it, and neither RESUME path does (§3).**

### 2d. Everything that can command bearing = 0 (north-up)

In `driveFollowCamera` the bearing target is a single precedence chain
(**L5752–5758**):

```ts
const bearingTarget =
  manualBearingModeRef.current === 'free'  ? null
  : manualBearingModeRef.current === 'north' ? 0
  : northLockRef.current                     ? 0
  : h;                                        // navHeadingRef.current
```

So exactly three bearing-0 sources, plus two "no bearing commanded" states:

1. **`manualBearingModeRef.current === 'north'`** — the #64 one-time zoom-out
   snap. Declared L3587 (`'none' | 'north' | 'free'`). Armed in exactly one
   place: `noteNavZoomGesture` L4096–4102 — `delta > 0.06 && mode === 'none'
   && settledZoom < camZoomRef.current` (a zoom-OUT settle). Released to
   `'free'` only by a later rotated gesture settle (MapLibre L8862–8867:
   gesture settle >10° off north; Google L9109–9117: `isGesture` settle >10°
   off north with `northHeldBeforeSettle`), or reset to `'none'` by
   `resumeAutoZoom` (L4138) / `stopNav` (L5168). **In `'free'` the driver
   commands NO bearing at all** (L5760–5777: `camBearingRef` just tracks
   `mapHeadingRef`).
2. **`northLockRef.current`** — §2c.
3. **`h === 0` literally** — a smoothed course of exactly 0 (true-north travel);
   not a fault path.
4. **No-bearing states (native bearing persists):** `bearingTarget === null`
   happens when mode is `'free'`, **or when `h === null`** (no usable heading
   yet — the chain falls through to `h`). In both cases `camJumpTo` is called
   **without a `bearing` key** (L5821–5825), so the map keeps whatever bearing
   the native view already has — on a freshly mounted display that is **0**
   (§1d). Also, `driveFollowCamera` does nothing at all while
   `navFollowRef.current === false` (grab pause, §3).
5. One-shot `camFlyTo({bearing: 0})` in `toggleNorthLock` (L3960, L3976) —
   freehand only.

### 2e. `aheadCenter` — why north-up puts the truck on the LEFT EDGE

`aheadCenter(lat, lng, zoom, heading)` L3858–3933: returns `[lng, lat]`
unshifted if `heading === null`; otherwise shifts the camera centre **ahead
along `heading`** by a strip-measured amount (target: marker centre at
`stripTopY − 10 − halfExtent(48|31)`, clamped to `[0, 0.38 × mapH]`; #46
fallback `windowHeight * 0.275`; dash-mode branch L3888–3892).
`driveFollowCamera` calls it with **`h` (raw course), never with
`bearingOut`** (L5822). Consequence, by construction: whenever bearing 0 is
commanded (latch or manual-`north`) while the truck travels with an
eastward component, the centre is shifted east along the course and the
truck renders **west/left of centre at mid-height** — not low-centre.
The low-centre framing only exists when the shift direction and the map's
up direction coincide, i.e. heading-up. This matches failure (A)'s
"north-up + truck riding the left edge" exactly, with no extra bug needed
to explain the framing.

### 2f. Async / delayed things that can flip bearing ~a minute in

An exhaustive grep of `setTimeout`/`setInterval` in the file found **no timer
that commands a camera bearing directly**. The delayed/asynchronous bearing
influences that exist:

- **Guardian effect (L4290s–4350):** deps `[navIndex]`; 30 s interval
  re-asserts keep-awake + chrome flags only; 60 s heartbeat interval
  (L4343–4346) — no camera calls.
- **Clock effect (L4371):** 60 s `setClockTick` re-render (day/night
  re-evaluation → possible `mapStyle`/`customMapStyle` change on the native
  views). No JS camera call; any bearing effect would be native-side
  (speculation — not in this code).
- **`routeSettings` load → display switch:** `googleDisplayActive` flips when
  the persisted settings state lands; the other display then mounts fresh at
  bearing 0 (§1d) and `googleDisplayRef` flips with it (effect L2711–2713).
  Timing is whenever the async load resolves — not fixed at ~60 s.
- **First usable fix after (re)start:** while every fix is accuracy-gated
  (>50 m) or sub-gate with <10 m displacement, `navHeadingRef` stays `null`
  and the driver commands no bearing (§2d.4); the first fix that passes the
  gate at >5 mph sets the course and the eased bearing (≤9°/100 ms ⇒ a full
  swing takes ≤4 s) — the flip, when it comes, is fast; the *wait* before it
  is unbounded.
- **Settle-handler side effects:** any region settle can call
  `noteNavZoomGesture`, which can arm manual-`north` (§2d.1) or release it
  to `'free'` — asynchronously relative to the driver's own commands (§4).
- **Watchdog (1 Hz):** can force `driveFollowCamera` (§1c) but stands down
  under the latch and in any manual bearing mode, so it cannot by itself
  exit a north state.
- `measureStripAnchor` re-measure 60 ms after `cleanHidden` flips (L3820–3823;
  clean-map hide engages after 20 s quiet, L3102–3130) — changes the
  ahead-shift/framing, **not** the bearing.

---

## 3. RESUME — both of them

There are two unrelated RESUME controls. The road-test report does not say
which was tapped; they behave very differently.

### 3a. `resumeAutoZoom()` — the "⟲ RESUME / auto zoom" button

- Definition **L4132–4139**. Button rendered only while `manualZoomOn`
  (L19540–19554, `onPress={resumeAutoZoom}`).
- It sets exactly two things:
  ```ts
  manualZoomRef.current = null;
  setManualZoomOn(false);
  manualBearingModeRef.current = 'none';   // re-arms the one-time north snap
  ```
- It does **NOT**: clear `northLockRef` (§2c — a latched north-up survives
  RESUME indefinitely); clear `lastCamRef` or `camBearingRef` (the swing back
  to course-up is the driver's ≤9°/100 ms ease from wherever `camBearingRef`
  sits); touch `camZoomRef`/`navZoomTargetRef` (zoom eases back at
  ≤0.08/100 ms from the held level to the staged target); set follow
  (`navFollowRef` untouched — if a grab pause was in effect, RESUME does not
  re-lock follow).
- What can override it afterward: the very next region settle. RESUME's
  zoom ease-out is a stream of driver `setCamera`/`jumpTo` commands, each
  producing settles; the #68 flag-free safety nets (§4) adopt any settle
  disagreeing with `camZoomRef` by >0.06 as a fresh pinch — re-entering
  manual zoom and, on a zoom-out ease, **re-arming manual-`north`** (see
  Hypothesis A). Also `noteNavMapGrabbed`'s 5 s auto-follow timer
  (L4145–4155) and any genuine gesture.

### 3b. `resumeTrip(session)` — the trip-resume card after a process death

- Definition **L4490–4541**; card JSX L17960–17990 (`onPress={() =>
  resumeTrip(resumeOffer)}`). Offer produced by the mount effect
  L4424–4482 from `loadNavSession()` when a stored session is resumable and
  not on its final step.
- It reinstalls route/dest refs, calls `applyRouteOption(...)` +
  `setActiveRoute(...)`, then `void startNav().then(() => { if (idx > 0)
  setNavIndex(idx); })`.
- **`startNav` (L8050–8107) resets:** `navZoomTargetRef = 15`,
  `camZoomRef = 15`, `lastCamRef = null`, marker/route-line epochs +1,
  `setFollow(true)`, motion tick started, one immediate `driveFollowCamera`.
- **`startNav`/`resumeTrip` do NOT reset:** `northLockRef` (survives if it
  was somehow latched — though a process death resets all refs, so after a
  relaunch it starts `false`), `manualZoomRef`, `manualBearingModeRef`,
  `camBearingRef`, **`navHeadingRef`** (fresh process ⇒ `null`; same-session
  `stopNav` ⇒ `null`, L5183).
- Consequence for a relaunched resume: until the first accuracy-passing
  rolling fix, the driver commands **no bearing at all** (§2d.4) and the
  freshly mounted native map sits at its initial bearing **0** — north-up by
  omission, not by command. `aheadCenter` is also unshifted while `h` is
  null (truck dead-centre), so this path alone does **not** explain the
  left-edge framing (§2e) — that requires an actively commanded bearing 0
  with a live course.

---

## 4. Pinch settle handlers, zoom lifecycle, and re-commanders

### 4a. `noteNavZoomGesture(settledZoom)` — the adoption sink, L4042–4128

Guard: `navIndexRef.current === null` → return. Then:

1. `lastPinchSettleRef.current = Date.now()` (the #66 tail window stamp).
2. `delta = |settledZoom − camZoomRef.current|`; **`delta <= 0.02` → return**
   (already where the driver holds it).
3. Otherwise (#66 rule): `manualZoomRef.current = settledZoom` — **any**
   adopted settle becomes the held manual zoom; `setManualZoomOn(true)`
   (RESUME offered).
4. North-snap arming: `delta > 0.06 && manualBearingModeRef === 'none' &&
   settledZoom < camZoomRef.current` → `manualBearingModeRef = 'north'`
   (L4096–4102).
5. Cancels any pending grab-pause timer, `navFollowRef = true`,
   `setFollow(true)` — follow stays ON at his zoom.
6. **Adoption:** `camZoomRef.current = settledZoom; lastCamRef.current =
   null` (L4126–4127) — the driver re-applies at exactly his zoom next tick
   instead of easing toward it (the #64 runaway fix).

### 4b. `manualZoomRef` / `camZoomRef` lifecycle

- Declared: `camZoomRef = useRef(15)` L3572; `manualZoomRef = useRef(null)`
  L3576 (+ state mirror `manualZoomOn` L3577, RESUME visibility only).
- `camZoomRef` writers: driver ease (L5728–5732, ≤0.08/tick toward target);
  `noteNavZoomGesture` adoption (L4126); `startNav` =15 (L8083); `stopNav`
  =15 (L5249); `locateMe` during nav =18.5 (L10439). Readers besides the
  driver: shield-window math (L6571), chevron/POI geometry (L15229–15236,
  L15327), and every settle handler's disagreement test.
- `manualZoomRef` writers: `noteNavZoomGesture` (adopt); `locateMe` during
  nav =18.5 (L10437); cleared by `resumeAutoZoom` (L4133) and `stopNav`
  (L5163). **Nothing else clears it** — in particular `handleNavFix`'s staged
  zoom logic never touches it; it only writes `navZoomTargetRef`, which the
  driver ignores while a manual zoom is held (L5721–5727).

### 4c. MapLibre settle — `handleRegionDidChange` L8845–8925 (changing: `handleRegionIsChanging` L8810–8843)

- `handleRegionIsChanging`: feeds `mapHeadingRef`/`setMapHeading` from
  `regionBearing(ne)` continuously; if `ne.userInteraction` →
  `noteNavMapGrabbed()` (follow off + 5 s re-lock timer), `mlGestureRef =
  true`, `cancelHoldPin()`.
- `handleRegionDidChange` adoption chain (after bounds/POI bookkeeping):
  1. **`mlGestureRef`** (a flagged gesture just settled): first the
     north-release check (mode `'north'` + settle bearing >10° off north →
     `'free'`, L8862–8867), then `noteNavZoomGesture(regionZoom(ne) ??
     deltaToZoom(bounds.north − bounds.south))` (L8871).
  2. **Tail branch** (L8877–8891): no gesture flag, but `manualZoomRef !==
     null && Date.now() − lastPinchSettleRef < 900` → adopt again (the
     pinch's deceleration tail; adoption re-stamps the window).
  3. **#68 safety net** (L8893–8910): no flag, no tail, but nav live and
     `|regionZoom ?? deltaToZoom(span) − camZoomRef| > 0.06` → adopt.
  - Note the zoom source: `regionZoom(ne)` (payload's exact zoom) with the
    **bounds-span `deltaToZoom` approximation as fallback** — approximation
    error lands directly in the >0.06 / ≤0.02 tests when the payload zoom
    is absent.

### 4d. Google settle — `handleGoogleRegionChange` L8934–8963 / `…Complete` L8965–9125 (wired L16300–16301)

- `handleGoogleRegionChange(region, details)` (streaming):
  - `details?.isGesture` → `noteNavMapGrabbed(); cancelHoldPin()`.
  - **#68 suspicion branch** (L8945–8962): else, if nav live and
    `|deltaToZoom(region.latitudeDelta) − camZoomRef| > 0.2` →
    `pinchSuspectedAtRef = Date.now()` and, if following,
    `noteNavMapGrabbed()` (follow suspended + 5 s timer). Threshold is
    priced off the **approximate** `deltaToZoom`, and 0.2 is 2.5× the
    driver's max ease step (0.08).
- `handleGoogleRegionChangeComplete(region, details)` (settle):
  1. Captures `northHeldBeforeSettle` (L8975).
  2. `isGesture` → grab note + hold cancel.
  3. **`await googleMapRef.getCamera()`** → exact `camZoom` / `camHeading`
     (L8990–9002). This await yields while the follow driver keeps ticking
     at ~10 Hz — the camera can move between the settle event and this read.
  4. Adoption chain (L9020–9055), first match wins:
     a. `(details?.isGesture || Date.now() − pinchSuspectedAtRef < 3000)`
        → `noteNavZoomGesture(camZoom ?? deltaToZoom(latitudeDelta))`;
     b. tail: `manualZoomRef !== null && now − lastPinchSettleRef < 900`
        → adopt;
     c. **#68 safety net:** nav live and `|(camZoom ?? deltaToZoom) −
        camZoomRef| > 0.06` → adopt.
  5. **Drift tripwire** (L9076–9090): nav live + following + `manualZoomRef
     === null` and settled zoom (from `longitudeDelta`, yet another
     conversion) >1.5 levels off `camZoomRef` → `lastCamRef = null` (driver
     forcibly re-applies its zoom next tick). Deliberate manual zooms are
     exempt — but only if adoption actually set `manualZoomRef`.
  6. Heading stamp (L9095–9125): `mapHeadingRef = camHeading`; north-release
     to `'free'` if `isGesture && northHeldBeforeSettle && mode==='north'`
     and heading >10° off north.
- Why the flag is unreliable (documented in-code, L9009–9026): react-native-maps
  Android keeps ONE `cameraMoveReason` slot; the driver's own `setCamera`
  calls (REASON_DEVELOPER_ANIMATION, ~10 Hz) overwrite the gesture's
  REASON_GESTURE before the settle, so a real pinch can arrive with
  `isGesture=false` for its entire life.

### 4e. Everything that can re-command the auto zoom after a settle

1. **`driveFollowCamera` itself** (L5720–5733): if `manualZoomRef` is null
   (adoption missed or was cleared), it eases `camZoomRef` toward
   `navZoomTargetRef` at ≤0.08/~100 ms — **a full zoom level in ~1.25 s** —
   the visible "snap back". This is the only zoom re-commander; everything
   below just feeds its target or clears its skip gate.
2. **Staged zoom logic in `handleNavFix`** (per GPS fix, ~1 Hz),
   L7744–7852: recomputes `cruiseZoomRef` from speed via
   `zoomForLookahead` (≥55 mph → 4.5 mi lookahead; 35–55 → 3.0; <35 → 1.6)
   and, when `opts.zoom`, writes `navZoomTargetRef` = staged target:
   boost **+1.0 ≤5 mi, +2.2 ≤1 mi, +3.2 ≤0.5 mi, +3.8 ≤0.25 mi** to the next
   REAL maneuver, capped 17.5, further capped by the visibility floor
   (`distReal ≤ 2.5` → target ≤ zoom framing turn + 0.4 mi, or + 0.35 mi
   inside 0.5 mi) (L7800–7840). Off the approach it writes
   `navZoomTargetRef = cruiseZ` (L7839–7840); on step auto-advance it
   resets `navZoomTargetRef = cruiseZoomRef` (L7852). **It never checks
   `manualZoomRef`** — it keeps retargeting every fix, harmless while the
   manual hold exists, instantly effective the moment it doesn't.
3. **Drift tripwire** (§4d.5): clears `lastCamRef` so the driver re-applies
   even inside its skip gate — fires precisely when adoption failed
   (`manualZoomRef === null`) and the settle is >1.5 levels off.
4. **`checkTruckInFrame`** (§1c): clears `lastCamRef` + calls the driver on
   bearing/projection failures — re-applies zoom along with bearing.
5. **`locateMe`** during nav (§1c): an explicit 18.5 takeover.
6. `resumeAutoZoom` (§3a): by design — hands zoom back to (2)'s target via
   (1)'s ease.

Free-drive pinch holds because none of (1)–(4) exist outside nav:
`noteNavZoomGesture` and the suspicion branch are nav-gated, and there is
no driver easing against the native camera.

---

## 5. Diagnostics plumbing — where a "heading capture" record fits

### 5a. The heartbeat context string (map.tsx L4322–4346)

Inside the guardian effect (deps `[navIndex]`, L4305+), `heartbeatCtx()`
(L4326–4340) builds a compact human-readable string:

```ts
const vh = getVoiceHealth();
const upMin = Math.round((Date.now() - sessionStartRef.current) / 60000);
return `session ${upMin}m; voice failures ${vh.consecutiveFailures}` +
  (vh.lastError ? ` (last: ${vh.lastError.slice(0, 80)})` : '') +
  `; cleanMap ${cleanHiddenRef.current ? 'hidden' : 'shown'}` +
  `; stopCard shared ${getStopCardUp() ? 'up' : 'down'} / local ${stopCardUpRef.current ? 'up' : 'down'}`;
```

Stamped via `writeNavHeartbeat(true, heartbeatCtx())` immediately on nav
start (L4341) and every **60 s** (interval L4343–4346; `writeNavHeartbeat`
additionally throttles active stamps to ≥30 s). `stopNav` stamps
`writeNavHeartbeat(false)` (L5160). On the next launch, the mount effect
(L4455–4477) treats a heartbeat still `navActive` and >3 min stale as an
abnormal end and folds `heartbeat.ctx` into a `recordDiagnosticError('session',
…)` note.

**A heading capture rides this string with no plumbing changes:** extend
`heartbeatCtx()` to append e.g. `hdg gps=${pos.coords.heading} smooth=
${navHeadingRef.current} route=${routeBearingRef.current} target=
${bearingTarget-equivalent} applied=${camBearingRef.current} map=
${mapHeadingRef.current} mode=${manualBearingModeRef.current} northLock=
${northLockRef.current} follow=${navFollowRef.current} camZ=
${camZoomRef.current} manZ=${manualZoomRef.current}` — all of those refs are
in scope at L4326. Caveat: 60 s cadence + the string only surfaces if the
process dies abnormally; a *live* flip that recovers leaves no trace here.

### 5b. `constants/diagnostics.ts` exports (331 lines)

- `recordDiagnosticError(source, error, fatal=false)` (L185–215):
  builds `DiagnosticError {message ≤500 chars, at, source, fatal?, stack
  ≤1200?, appVersion}`; **throttled per `source:message` to one write per
  60 s** (unless fatal); keeps `lastError` + `errorHistory` (newest first,
  cap 5) in memory, notifies subscribers, persists to AsyncStorage keys
  `geopro.lastError.v1` / `geopro.errorHistory.v1`.
- `getLastDiagnosticError()` / `subscribeDiagnosticError(fn)` (L117–124);
  `loadLastDiagnosticError()` (L126); `getErrorHistory()` /
  `loadErrorHistory()` (L142–160).
- `writeNavHeartbeat(navActive, ctx?)` / `readNavHeartbeat()` (L244–275)
  — `NavHeartbeat {at, navActive, ctx?}`, key `geopro.navHeartbeat.v1`.
- Voice health: `getVoiceHealth` / `subscribeVoiceHealth` / `loadVoiceHealth`
  / `recordVoiceFailure|Success|Probe` (L285–331); `installGlobalErrorRecorder()`
  (L277).
- **For a heading capture:** the natural fit is a *new* record type modelled
  on `NavHeartbeat` (own AsyncStorage key, e.g. `geopro.headingCapture.v1`,
  a `writeHeadingCapture({...})` with its own throttle), **not**
  `recordDiagnosticError` — a flip is not an error, and the error path's
  60 s per-message throttle + 5-entry history would swallow a repeating
  flip pattern. Alternatively, stamping the inputs into `heartbeatCtx`
  (§5a) is zero-new-storage but only survives abnormal ends.

### 5c. How More reads diagnostics (`app/(tabs)/more.tsx`)

- Imports (L32–42): `getVoiceHealth, loadErrorHistory, loadLastDiagnosticError,
  loadVoiceHealth, recordDiagnosticError, … type DiagnosticError` from
  `@/constants/diagnostics`.
- State: `voiceHealth` (L263), `lastError` (L264), `errorHistory` (L296).
- Refresh is **focus-driven only**: `useFocusEffect` (L640–658) calls
  `loadVoiceHealth().then(setVoiceHealth)`,
  `loadLastDiagnosticError().then(setLastError)`,
  `loadErrorHistory().then(setErrorHistory)` on every focus. More does
  **not** subscribe (`subscribeDiagnosticError`/`subscribeVoiceHealth` are
  unused there) — a record written while More is open won't appear until
  refocus.
- Rendering: the diagnostics readout lives **inside the Navigation section,
  under the Test voice row** (L990–1017): voice-health line, then
  `Last app error ({source}): {message}`, then `Recent errors (n): …`
  (history joined with ` · `). There is no dedicated diagnostics section
  and no heartbeat display in More — the heartbeat `ctx` reaches More only
  indirectly, folded into the `'session'` error note (§5a) after an
  abnormal end.
- **Integration point for a heading capture:** add state + a focus-time
  `loadHeadingCapture().then(...)` beside L652–656 and one more
  `<Text style={styles.voiceTestText}>` line beside L1001–1017 — same
  pattern, no new section needed.

---

## Hypotheses

### (A) Intermittent north-up after RESUME, self-flipping to heading-up ~1 min later

**Best-supported mechanism for the north-up + left-edge state (grounded):**
bearing 0 was being *actively commanded* by `driveFollowCamera`, from one of
the two latch-type sources in the L5752–5758 precedence chain, while
`aheadCenter` shifted the centre along the live course (§2e) — that
combination produces exactly "north-up, truck on the left edge, not
low-centre". The two candidate sources, in order of fit:

1. **Manual-`north` re-armed by #68's own safety net during RESUME's
   ease-out.** `resumeAutoZoom` (§3a) sets `manualBearingModeRef = 'none'`
   and lets the driver ease the zoom back to the staged target. Every
   driver command generates region settles; the #68 flag-free nets
   (MapLibre L8893–8910; Google L9020–9055 branch c) adopt **any** settle
   disagreeing with `camZoomRef` by >0.06 as a pinch. On Google the
   comparison zoom is read via `await getCamera()` while the driver keeps
   easing at 0.08/100 ms, so a mid-ease read can easily sit >0.06 from the
   by-then-advanced `camZoomRef`; on MapLibre the fallback zoom is the
   `deltaToZoom` span approximation. If the adopted settle reads as a
   zoom-OUT (the normal RESUME case: he was pinched IN, auto zoom is
   wider), `noteNavZoomGesture` L4096–4102 arms `'north'` — bearing
   eases to 0 at ≤9°/100 ms and **holds**, and the RESUME button
   reappears (manual zoom re-adopted), all with no driver input.
2. **`northLockRef` latched and never cleared by RESUME.** Neither RESUME
   path touches it (§3); if the compass latch was on, RESUME hands back
   zoom only and the map stays north-up until the compass is tapped or
   the trip ends. This explains persistence but not the self-flip.

**The self-flip ~1 min later is NOT explained by either source alone
(grounded negative):** in the code as read, the only exits from a
commanded bearing 0 are the compass toggle, `stopNav`, `resumeAutoZoom`
(mode only), and the settle-handler north→`'free'` releases — and
`'free'` makes the driver *stop commanding bearing entirely*, which
leaves the map at north, not swinging course-up. No timer in the file
commands bearing (§2f). Therefore the observed flip implies the 0-source
**stopped being the target because the precedence chain above it
changed**, or the 0 was never commanded at all:

- *Speculation, consistent with the code:* the flip was the **first
  usable heading arriving** — i.e. the state before the flip was the
  no-bearing state of §2d.4 (`navHeadingRef === null` after
  `resumeTrip`/`startNav`, native map sitting at its initial bearing 0),
  prolonged by #68's new 50 m accuracy gate while GPS re-acquired after
  the relaunch/resume; when a ≤50 m, >5 mph fix landed, `applyCourse`
  set the course and the driver eased course-up within seconds. This
  explains the ~1 min delay and the no-input flip cleanly, but predicts
  the truck dead-centre (unshifted `aheadCenter`) before the flip —
  which conflicts with the reported left edge, unless the left-edge
  framing came from a *partial* state (course set for the shift but a
  latch source still winning the bearing — i.e. mechanism 1 or 2 for
  the framing, with the flip then requiring a settle the code would
  attribute to a gesture: e.g. a late tail/safety-net settle releasing
  `'north'`→`'free'` on MapLibre requires a flagged gesture, so this
  leg remains **unproven**).
- *Also unproven:* a display switch (§2f, `routeSettings` landing and
  remounting the other display) or a native style reload from the 60 s
  clock tick — both are timing-compatible with "~a minute" and neither
  is observable in JS state. A heading capture (§5) stamped at 60 s
  heartbeat cadence — or better, on every bearing-target *change* —
  is what would separate these.

**Net for (A):** the arbitration has three independent bearing-0 /
no-bearing sources feeding one precedence chain, RESUME clears only
one of them, and #68 added settle paths that can re-arm the strongest
one (`'north'`) from the driver's own post-RESUME camera traffic. That
instability — not a single stuck flag — is the grounded finding.

### (B) Nav pinch snap-back despite #68

**Best-supported mechanism (grounded):** adoption is a race the driver
can win. While navigating, the driver re-commands the camera every
~100 ms (§1b). For a pinch to hold, a settle handler must (i) detect it
and (ii) call `noteNavZoomGesture` with a zoom that still disagrees
with `camZoomRef` by >0.02 at the moment of the call. #68's detection
has three holes, each sufficient:

1. **Suspicion threshold vs. ease step (Google streaming):** the
   suspicion branch needs `|deltaToZoom(latitudeDelta) − camZoomRef|
   > 0.2` (L8955) using the *approximate* delta conversion, while the
   driver eases in ≤0.08 steps and re-centres continuously; a pinch
   fought in real time can stream for a long while under the 0.2
   disagreement line, so follow is never suspended and
   `pinchSuspectedAtRef` is never stamped.
2. **The settle read is stale by construction (Google complete):**
   `getCamera()` is awaited (L8990) while the driver keeps ticking;
   by the time `camZoom` is compared in the safety-net branch
   (L9049–9052), the driver may already have dragged the native camera
   back within 0.06 of `camZoomRef` — adoption then either doesn't
   fire or fires with `delta <= 0.02` inside `noteNavZoomGesture`
   (L4075) and returns without setting `manualZoomRef`.
3. **MapLibre flag dependence:** branch 1 requires `mlGestureRef`,
   set only when the is-changing payload carries `userInteraction`;
   branch 2 (tail) requires a manual zoom *already* held; branch 3
   compares against `camZoomRef` using `regionZoom ?? deltaToZoom(span)`
   — the same approximation error can mask a real >0.06 disagreement.

When adoption misses, **nothing else needs to go wrong**: `manualZoomRef`
stays null, `handleNavFix` keeps writing the staged `navZoomTargetRef`
every fix (L7744–7852, never manual-aware), the drift tripwire (L9076–9090)
actively clears `lastCamRef` for settles >1.5 levels off, and the driver
eases back at 0.08/100 ms — the reported snap-back. Free-drive pinch
holds because the driver, the staged target, and the tripwire are all
nav-only. *Speculation:* which of holes 1–3 fired on the I-22 test
can't be separated from code alone; a capture stamped inside
`noteNavZoomGesture` (and at each settle branch's decision) would.
