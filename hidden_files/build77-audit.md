# GeoPro Build #77 — Read-Only Code Audit

Date: 2026-12-16. Scope: read-only, no files edited (except this report).
Main file: `app/(tabs)/map.tsx` (24,912 lines; `more.tsx` 2,146 lines).
All line refs are to that snapshot, as audited at ~23:05 EST.
NOTE: the working tree was modified concurrently during the audit
(Build #77 work landing in the same tree — by 23:09 EST `map.tsx` had
grown to 25,005 lines and `more.tsx` to 2,205, shifting lines after
~map.tsx:5850 by up to +93 and after the `more.tsx` insertion points
by up to +59). Refs below are exact for the pre-#77 snapshot named
above, which is the code this audit was asked to describe.
Excerpts are shortened.

---

## SECTION 1 — OFF-ROUTE / REROUTE

### Where it lives

All in `handleNavFix` in `app/(tabs)/map.tsx:9365-9552`, gated at
`map.tsx:9378`:

```ts
if (opts.reroute && routeDestRef.current && !reroutingRef.current) {
  const route = getActiveRoute();
  const acc = pos.coords.accuracy ?? 0;
  if (route && route.coords.length > 1 && acc <= 160) { … }
}
```

- `opts.reroute` is `navOptionsRef.current.reroute` (the More-tab
  "Auto reroute" NavOption; see §4a). `reroutingRef` is the in-flight latch.
- Distance is **to the route line**, not to vertices:
  `projectOntoRoute(route, lat, lng)` at `map.tsx:9428`, implemented in
  `constants/activeRoute.ts:161-228` (coarse sampled-vertex pass, then a
  fine point-to-segment pass returning `{ alongMi, offMi }`).
- Fix cadence feeding it: `Location.watchPositionAsync` /
  background task at ~1 fix/sec — `map.tsx:9677-9683`
  (`timeInterval: 1000, distanceInterval: 10`) and
  `constants/navBackground.ts:79-80` (same). So "2 consecutive fixes"
  ≈ **2 seconds** minimum, plus processing.

### Exact trip conditions (any one sets `shouldTrip = true`)

| # | Signal | Condition | Streak | Lines |
|---|--------|-----------|--------|-------|
| 1 | Plain distance | `offMi > 0.07` mi (≈369 ft) | ≥2 fixes (`offRouteStreakRef`) | `map.tsx:9435-9440` |
| 2a | Divergence (fast) | `offMi > 0.04` AND course vs route bearing differ `> 55°` | ≥2 fixes (`offRouteFastStreakRef`, shared with 2b) | `map.tsx:9461-9475` |
| 2b | Progress reversal (fast) | `offMi > 0.04` AND `proj.alongMi < prevAlong − 0.004` mi | ≥2 fixes (same shared streak) | `map.tsx:9466-9475` |
| 3a | Wrong-way course (on-line) | speed ≥8 mph AND `offMi ≤ 0.04` AND course vs route bearing differ `> 60°` | ≥2 fixes (`wrongWayStreakRef`) | `map.tsx:9506-9524` |
| 3b | On-line reversal | speed ≥8 mph AND `offMi ≤ 0.04` AND `alongMi` decreasing by `> 0.004` mi/fix | ≥2 fixes (same streak) | `map.tsx:9514-9524` |
| 4 | Passed maneuver | distance-to-next-step `d` had `minD < 0.15` mi, then rises on ≥2 consecutive fixes (`d > lastD + 0.005` each) AND now `d > minD + 0.08` mi | rises ≥2 (no streak ref; `maneuverTrackRef`) | `map.tsx:9526-9542` |

Refs declared at `map.tsx:3473` (`offRouteStreakRef`),
`3476-3477` (`offRouteFastStreakRef`, `offRoutePrevAlongRef`),
`3486-3487` area (`wrongWayStreakRef`, `onLinePrevAlongRef`).

### Existing hysteresis / guards — and what is NOT there

- **Streak reset is all-or-nothing:** a single fix that fails a signal's
  condition zeroes that streak (`map.tsx:9438-9439`, `9473-9474`,
  `9522-9523`). There is no decay / no time-based persistence.
- **Accuracy gate:** the whole block is skipped when
  `pos.coords.accuracy > 160` (`map.tsx:9381`; value as written in code).
- **Cooldown:** trip only fires if
  `Date.now() - lastRerouteRef.current > 12000` — 12 s between reroutes
  (`map.tsx:9543-9550`). Note: if `shouldTrip` is true during the
  cooldown, nothing is queued; the streaks simply keep counting and it
  fires on the first fix after 12 s while a signal still holds.
- **Step advance runs first:** if `d < 0.03` mi to the next step point,
  the step advances and the fix returns before the off-route block
  (`map.tsx:9357-9364`).
- **No maneuver-proximity tolerance:** none of signals 1, 2a, 2b, 3a, 3b
  is suppressed or widened near a maneuver point, an exit, or a ramp.
  The only maneuver-aware signal is #4, and it *adds* trips near a
  maneuver rather than tolerating deviation there. On a cloverleaf /
  exit ramp the route line curves away from the mainline while the
  truck is still on the correct path geometry for several seconds —
  signals 1/2a can reach 2 fixes (≈2 s) inside that window.
- **No interstate vs surface-street distinction in this block:** no
  road-class, speed, or route-step-type check anywhere in
  `map.tsx:9378-9552`. The same 0.07 / 0.04 mi lines apply on I-65 and
  on a surface street. (Road-class awareness exists elsewhere — e.g.
  `interstateKeys()` at `map.tsx:1063`, used for shields and the IL
  speed cap — but the reroute block does not use it.)

### Where the reroute request fires

`tripReroute()` at `map.tsx:9382-9426`:

```ts
if (!retryActive) speak('Rerouting');                       // :9398
void planRoute(lat, lng, dest.latitude, dest.longitude, true) // :9404, isReroute=true
```

It resets all four streak/track refs, stamps `lastRerouteRef`, sets
`reroutingRef = true`. On a `'busy'` failure it keeps the old route and
retries quietly via `scheduleRouteRetry(…, true)` (`map.tsx:9407-9416`);
a rejection clears the latch and logs `recordDiagnosticError('reroute', e)`
(`map.tsx:9422-9425`).

### Camera on reroute (Build #76)

Two places:

1. `exitNavManualControl(cause)` — cause union at `map.tsx:4934`:
   `'heal' | 'auto-return' | 'resume-tap' | 'reroute'`. For
   `'reroute'` (and `'heal'`) it does the full hand-back:
   `manualZoomRef.current = null` at `map.tsx:4954-4963`, clears the
   pinch hold / auto-return timer, re-engages follow (`setFollow(true)`),
   and stamps the follow event as `'heal · reroute'`
   (`map.tsx:4982-4999`, `recordFollowEvent('heal', cause)`).
2. `finishPlan(…, isReroute)` at `map.tsx:11537-11592`: when
   `isReroute` and nav was live (`navIndexRef.current !== null`):
   `setNavIndex(0)`; if a manual session is live,
   `exitNavManualControl('reroute')` (`:11574`); else if a baseline
   zoom survives, it is cleared (`:11575-11585`); then it seeds the
   camera exactly like `startNav` — `navZoomTargetRef.current = 15;
   camZoomRef.current = 15; lastCamRef.current = null;` (`:11587-11589`)
   — and calls `driveFollowCamera(Date.now())` (`:11590`).

### Smallest safe change that adds patience

In `map.tsx:9543-9552` only (the final trip gate), plus one new ref
next to `offRouteStreakRef` at `map.tsx:3473`:

1. Add a sustained-time gate: record when `shouldTrip` first became
   true (`offRouteSinceRef`); fire only when it has held continuously
   for e.g. **≥5 s** (any fix with `shouldTrip == false` clears it).
   This converts every 2-fix (≈2 s) signal into a 5 s sustained signal
   without touching any threshold, and subsumes the existing 12 s
   cooldown check at the same site.
2. Maneuver/ramp tolerance at the same gate: skip the time-gate
   *start* (i.e. do not trip on signals 1/2a/2b) while the truck is
   within **0.3 mi of the next maneuver point** — the distance already
   computed in this handler as `d` (to `steps[idx+1]`, `map.tsx:7924-7925`)
   / `distReal` (`map.tsx:7933-7935`) — unless signal 3a/3b (wrong-way,
   ≥8 mph) or signal 4 (passed maneuver, which is itself
   maneuver-relative) is the one that tripped. Wrong-way and
   passed-maneuver behaviour is unchanged; only the off-line distance
   signals gain patience exactly where exit/ramp geometry bends the
   line away from the driven path.

No other call site needs to change: `tripReroute`, `planRoute`, and the
#76 camera reset all stay as-is.

---

## SECTION 2 — SPEED LIMIT CHIP

### Data source (not Google Routes, not HERE)

The LIMIT value is **not** in any routing response. It comes from a
separate per-fix lookup, `refreshSpeedLimit(lat, lng, now)` at
`map.tsx:7505`, called from `handleNavFix` on every nav fix at
`map.tsx:7783` (`void refreshSpeedLimit(lat, lng, Date.now())`):

1. **Primary: Valhalla `trace_attributes`** (OSM `maxspeed` on the
   map-matched edge). URL constant `VALHALLA_TRACE_URL =
   'https://valhalla1.openstreetmap.de/trace_attributes'` at
   `map.tsx:1819`. Request at `map.tsx:7537-7550`:
   `shape: [trailingPoint, currentPoint]`, `costing: 'auto'`,
   `shape_match: 'map_snap'`, attributes `['edge.speed_limit',
   'edge.names']`. The value taken is the **last edge's** limit:
   ```ts
   const raw = edges.length ? edges[edges.length - 1]?.speed_limit : null; // :7551
   limit = typeof raw === 'number' && raw > 0 ? Math.round(raw) : null;    // :7552
   ```
   The same response's `edge.names` also sets the "On …" matched-road
   label and the interstate flag (`map.tsx:7554-7575`).
2. **Fallback: OSM Overpass `maxspeed` / `maxspeed:hgv`** —
   `fetchOsmMaxspeedMph` at `map.tsx:2507-2593`, used only when the
   trace returned `null` (`map.tsx:7599-7608`). It queries ways within
   **30 m** of the fix and takes the **modal** (most common) parseable
   value per tag family (`map.tsx:2559-2585`); an `maxspeed:hgv` modal
   wins outright and sets `fromHgv`.
3. **Truck caps applied on top** (both sources, unless `fromHgv`):
   `truckLimitForState` at `map.tsx:2445-2453` against
   `TRUCK_LIMIT_CAPS` at `map.tsx:2435-2443` — includes **`IN: 65`**.
   Then the Illinois six-county cap `truckLimitForIlCounty`
   (`map.tsx:2470-2478`, applied `map.tsx:7626-7635`). Caps only ever
   lower the value.
4. Display: state `speedLimitMph` (`map.tsx:3336-3337`), rendered in
   the badge at `map.tsx:21448-21462` (`{speedLimitMph !== null ?
   speedLimitMph : '—'}`), and consumed by the overspeed prompt via
   `speedLimitRef.current` at `map.tsx:7905-7922`.

### When it updates

- Throttle at the top of `refreshSpeedLimit` (`map.tsx:7506-7515`):
  a lookup is skipped if the last lookup was **<20 s ago AND the truck
  has moved <0.05 mi** since it. `speedCheckRef` is stamped *before*
  the fetch, so a failed/slow lookup also starts the 20 s clock.
- On a non-null result: `speedLimitGoodRef.current = {lat, lng}`,
  `speedLimitRef.current = limit`, `setSpeedLimitMph(limit)`
  (`map.tsx:7637-7640`).
- On a null result (trace empty/failed **and** Overpass empty):
  **hold-last-known** — the old value stays if the truck is still
  within **0.75 mi** of where it was read (`map.tsx:7641-7656`);
  past 0.75 mi it is cleared to `null` / "—" (`map.tsx:7657-7660`).
- Cleared on nav/route reset at `map.tsx:6557-6559`.

### Why it can stay stale at 65 after exiting to a surface street (Whitestown Pkwy, IN)

65 is exactly the Indiana truck cap (`IN: 65`, `map.tsx:2439`), so any
source value ≥65 displays as 65 in Indiana. Three code paths can keep
it there after the exit, in order of reach:

1. **Hold-last-known (0.75 mi):** if the surface-street lookups return
   null (no `speed_limit` on the trace-matched edge and no parseable
   `maxspeed` within 30 m — common for a parkway segment), the I-65
   value (70 → capped 65) is deliberately held for up to 0.75 mi of
   travel past the exit (`map.tsx:7641-7660`).
2. **Trace map-snap to the wrong edge:** the request snaps a 2-point
   shape (previous fix + current fix) with `shape_match: 'map_snap'`
   and takes the **last** edge (`map.tsx:7537-7552`). On the ramp /
   frontage geometry just off I-65 the snapped edge can still be the
   interstate (or the ramp inheriting its limit), returning 70 → cap 65
   as a *fresh* non-null result — which also re-stamps
   `speedLimitGoodRef` at the new position (`map.tsx:7638`), restarting
   the 0.75 mi hold from there.
3. **Overpass modal vote (fallback only):** within the 30 m circle,
   interstate/ramp ways carrying `maxspeed=70` can outvote the parkway
   way; the modal winner is then capped to 65 (`map.tsx:2559-2585`).

There is no route-step / maneuver awareness in this path: exiting the
interstate (a step change in `handleNavFix`) does not invalidate
`speedLimitGoodRef`, and the matched-road name changing
(`matchedRoadRef`, `map.tsx:7561-7575`) does not clear the held limit
either — only distance (>0.75 mi with null results) does.

### Smallest fix (if the cause is in our code)

In `refreshSpeedLimit`, invalidate the hold when the matched road
changes: when the trace response's `matchedName` differs from
`matchedRoadRef.current.name`, clear `speedLimitGoodRef.current`
before the hold check at `map.tsx:7641` (one comparison at the
existing matched-name assignment, `map.tsx:7561-7568`). The badge then
blanks to "—" on the new road instead of holding the interstate's 65,
and re-fills from the new road's own trace/Overpass value. (Fixing
cause 2 — the snap picking the interstate edge — is upstream Valhalla
behaviour; the in-code mitigation is the same invalidation, since a
snap back to the interstate name and the parkway name will alternate
rather than silently re-stamp the hold.)

---

## SECTION 3 — REST AREAS

### (a) Data model

**No bundled rest-area dataset exists.** Bundled data files in `data/`:

| File | Shape | Count | Rest areas? |
|------|-------|-------|-------------|
| `data/truckStops.json` | top-level array of stop records (keys: amenities, chain, city, exit, id, interstate, latitude, longitude, name, phone, state) | 7,583 | No — truck stops only |
| `data/weighStations.json` | top-level array (id, interstate, latitude, longitude, mileMarker, name, state) | 274 | No |
| `data/mileMarkers.json` | top-level array (route, mile, latitude, longitude) | 3,276 | No |
| `data/trafficCams.json` | `{ cameras: […], incidentFeeds: […] }` | 5,674 cameras | No |
| `data/caseysCatScales.json` | `{ _comment, locations: […] }` | 27 | No |

Rest areas exist **only** as a live-OSM POI category in
`constants/poi.ts`:

- `PoiCategory` union includes `'rest'` — `constants/poi.ts:52`.
- Category meta: `{ key: 'rest', label: 'Rest areas', icon: 'bed',
  color: '#4ADE80', source: 'osm' }` — `constants/poi.ts:97`.
  Default layer state is **off**: `rest: false` in
  `DEFAULT_POI_LAYERS` — `constants/poi.ts:134`. Layer prefs persist
  under key `'geopro.poiLayers.v1'` (`constants/poi.ts:149-166`).
- Overpass query (the only rest-area source), `constants/poi.ts:199-203`:
  ```ts
  case 'rest':
    return [
      `node["highway"="rest_area"]${f}`,
      `way["highway"="rest_area"]${f}`,
    ];
  ```
  Note: `highway=services` (the other common OSM tagging for US
  interstate rest areas) is **not** queried anywhere.
- Fallback display name `'Rest area'` — `constants/poi.ts:327`
  (`FALLBACK_NAMES`), used when the OSM element has no `name` tag
  (`elementsToPois`, `constants/poi.ts:~446-450`).
- In `map.tsx` the category also appears in the POI picker list:
  `{ category: 'rest', label: 'Rest Areas' }` at `map.tsx:1865`, and
  the alert-card kind union includes `'rest'` at `map.tsx:3162` and
  `map.tsx:6108` (see §3b).

Loading into the in-memory cache `osmPoisRef` (`map.tsx:3021`) happens
only via the three OSM load paths in `constants/poi.ts`
(`fetchOsmPois` radius, `fetchOsmPoisBbox` viewport,
`fetchOsmPoisAlongRoute` corridor) driven from `map.tsx`:

- toggle/pick ON: `togglePoiCategory` `map.tsx:10961-10984` /
  `pickPoiCategory` `map.tsx:10993-11030` (radius + viewport + corridor);
- route planned: effect at `map.tsx:12358-12368` — for every enabled
  OSM category, `loadOsmCorridor(meta.key)`;
- viewport settle: `scheduleViewportPoiLoad` `map.tsx:10417-10435`
  (debounced 800 ms, skips if `boundsTooWide` — span >3.2° — or the
  area is already recorded covered);
- corridor loader: `loadOsmCorridor` `map.tsx:10922-10942` — samples
  every 25 mi (`sampleAlongRoute(route, 25, 40)`), radius 25,000 m per
  sample, and is **keyed once per route signature per category**
  (`corridorKeyRef`, `map.tsx:10925-10926, 10937`); a failed load does
  not set the key but also is not retried by anything in the nav loop.

### (b) Alert path

The 5-mile POI alert pipeline is inside `handleNavFix`,
`map.tsx:8740-8990` area, under `if (activeRoute && truckAlongMi !== null)`:

- Projection band helper `aheadDelta` at `map.tsx:8745-8756`: a POI
  counts only if straight-line distance ≤6 mi, projected
  `offMi ≤ ALONG_ROUTE_TOLERANCE_MI` (= 3 mi,
  `constants/activeRoute.ts:122`), and along-route delta in
  **(0.1, 5] mi**.
- **Bundled truck stops** are iterated unconditionally (no layer
  check): `for (const stop of truckStops)` at `map.tsx:8787`, text
  `Truck stop in 5 miles — ${stop.name}`, with a big card
  `kind: 'stop'`.
- **OSM categories** are iterated at `map.tsx:8842-8845`:
  ```ts
  const layers = poiLayersRef.current;
  if (layers) {
    for (const meta of POI_CATEGORIES) {
      if (meta.source !== 'osm' || !layers[meta.key]) continue;
  ```
  `cameras` and `incidents` are then explicitly skipped
  (`map.tsx:8851-8852`). Every other enabled OSM category — including
  **`rest`** — builds a candidate from `osmPoisRef.current[meta.key]`
  (`map.tsx:8863`). Rest (and fuel) candidates carry the big card:
  `kind: 'rest'`, title `poi.name || 'Rest area'`, detail
  `Rest area · 5 miles ahead` / `${delta.toFixed(1)} miles ahead`
  (`map.tsx:8905-8925` area; fuel/rest card branch). Spoken noun:
  `poiSpokenNoun('rest') → 'Rest area'` at `map.tsx:6611-6613`, so the
  spoken text is `Rest area in 5 miles — <name>.`
- Winner selection: candidates are sorted by delta; only the nearest
  is announced, and only if ≥12 s since the last POI announcement
  (`lastPoiAnnounceRef`, `map.tsx:8945-8949`). Voice + card fire
  together at `map.tsx:8965-8990`:
  ```ts
  speak(`${candidates[0].text}.`, { stopFirst: false });   // :8965
  showWeighAlert(candidates[0].shortText ? … : `📍 ${candidates[0].text}`,
                 candidates[0].badge ?? null, candidates[0].card ?? null, …); // :8971+
  ```
  Non-winners are **not** marked announced (Build #54 fix) and stay
  eligible on later fixes.
- `showWeighAlert` itself is at `map.tsx:6104-6185+`; its card
  priority table gives `rest: 1` (same as stop/fuel; weigh = 2,
  bridge = 3) at `map.tsx:6130-6136`, and a truck-stop card on screen
  (<9 s old) suppresses a rest **card** — but not its voice, which has
  already fired (`map.tsx:6148-6160`).

**Other categories that produce spoken/card alerts while navigating,
for contrast:**

- Weigh stations: their own loop at `map.tsx:8260-8360` area —
  bundled data, **straight-line distance** (`dWs <= 5` → speak
  `Weigh station in 5 miles…` + big `kind: 'weigh'` card via
  `showWeighAlert` at `map.tsx:8301`; `dWs <= 2` → 2-mile repeat at
  `map.tsx:8334-8342`). **No layer check at all** — the weigh layer
  toggle does not gate these alerts.
- Bundled truck stops: as above, **no layer check**.
- Hazards (if `navOptions.hazards`): 5 mi / 1 mi speak + banner,
  `map.tsx:9000-9035` area.
- Low bridges: 5 mi / 1 mi speak + big `kind: 'bridge'` card,
  `map.tsx:9040-9090` area.
- Route vias / stops: pass-through announcement, `map.tsx:9111`.

**Does the rest-area layer toggle gate alerts or only display?**
Both. The same `poiLayers` prefs feed (i) the loaders (only enabled
categories are fetched — §3a), (ii) map display, and (iii) the alert
loop's `!layers[meta.key]` skip at `map.tsx:8845`. With the layer ON,
rest is fully eligible for alerts; with it OFF, no rest POIs are even
loaded. This is the opposite of weigh/stops, whose alerts ignore
their toggles.

### The exact gap behind "layer ON, I-65 in Indiana, no card and no voice"

The alert loop itself is correctly wired for rest — **if** a rest POI
is present in `osmPoisRef.current['rest']`, in band, it will speak and
card. The gap is upstream, in data supply, and it is structural:

1. Rest is the only alerting category with **no bundled dataset**
   (§3a). Weigh and truck-stop alerts iterate bundled arrays that are
   always in memory; rest alerts iterate a cache that a live Overpass
   request had to succeed to fill.
2. Nothing in the nav/alert loop ever loads or retries rest data.
   `handleNavFix` only *reads* `osmPoisRef.current[meta.key] ?? []`
   (`map.tsx:8863`). If the corridor fetch for the route failed,
   timed out (Overpass: 30 s server / 45 s per-endpoint client in
   `constants/poi.ts` `postOverpass`), or returned zero for the I-65
   segment, `applyOsmResult` (`map.tsx:10320-10326`) records a
   `poiError` (surfaced only in the POI picker UI) and the category
   stays empty for the whole trip — the corridor effect
   (`map.tsx:12358-12368`) re-runs only when `routeCoords/routeInfo`
   change, and the viewport loader only fires on region settle and
   skips areas already marked covered.
3. Tagging coverage compounds it (data coverage, noted separately):
   the query matches only `highway=rest_area` nodes/ways
   (`constants/poi.ts:199-203`); a rest area tagged `highway=services`
   or only as a named way with different tagging never enters the
   cache at all, even on a successful fetch.

Result: layer ON satisfies the `map.tsx:8845` gate, but the candidate
list is empty, so neither `speak(…)` (`map.tsx:8965`) nor
`showWeighAlert(…)` (`map.tsx:8971`) is ever reached for that rest
area — no card, no voice, and no in-app indication why.

### Smallest fix (code, data coverage aside)

Make the alert path self-healing for enabled OSM categories instead of
read-only: in the POI alert block (`map.tsx:8842-8845`), when an
enabled category's cache is empty (or has no POI within ~25 mi ahead)
and its corridor key is unset, fire the existing
`loadOsmCorridor(meta.key)` (throttled, e.g. once per minute per
category). One call site, reusing the existing loader/token/merge
machinery (`map.tsx:10922-10942`, `10315-10340`). This closes the
"one failed fetch = silent for the whole trip" gap; adding
`highway=services` to the `rest` statements in
`constants/poi.ts:199-203` is the separate one-line data-coverage fix.

---

## SECTION 4 — LANGUAGE (voice-only language pick)

### (a) Storage pattern — `constants/navOptions.ts`

- Interface `NavOptions`: `constants/navOptions.ts:6-41`. Voice fields:
  ```ts
  voice: boolean;          // :7
  voiceId: string | null;  // :8
  …
  voiceVolume: number;     // :20 (0.1–1.0, More-tab slider)
  reroute: boolean;        // :21
  ```
- Defaults: `DEFAULT_NAV_OPTIONS` at `constants/navOptions.ts:46-…`
  (`voice: true` :47, `voiceId: null` :48, `voiceVolume: 1.0` :50).
- Key: `export const NAV_OPTIONS_KEY = 'geopro.navOptions.v1';` —
  `constants/navOptions.ts:44`.
- Load: `loadNavOptions()` at `constants/navOptions.ts:505-571` —
  `AsyncStorage.getItem(NAV_OPTIONS_KEY)`, `JSON.parse` as
  `Partial<NavOptions>`, merged `{ ...DEFAULT_NAV_OPTIONS, ...stored }`
  (:510), then per-field migrations/validation (route color, night
  mode, truck make). A new field therefore needs: the interface line,
  a default, and (if it needs validation, like `nightMode` at
  :~540-546) a whitelist check in the merge.
- Save: `saveNavOptions(opts)` at `constants/navOptions.ts:573-577` —
  `AsyncStorage.setItem(NAV_OPTIONS_KEY, JSON.stringify(opts))`.
- Consumers: `map.tsx` keeps a mirror `navOptionsRef`
  (`map.tsx:3440` area, initialised to `DEFAULT_NAV_OPTIONS`) and
  `speak()` reads `voice` / `voiceVolume` / `voiceId` from it
  (`map.tsx:5714, 5722-5725, 5898`). More tab holds it in state and
  writes via `update()` (see §4d). A new `addressLanguage: string`
  field (BCP-47 tag, default `'en-US'`) following this pattern is read
  in `map.tsx` exactly the same way, via `navOptionsRef.current`.

### (b) Mic address entry — speech recognition call sites

There is exactly **one** recognition start site in the app:

- `startVoiceSearch()` in `map.tsx:15627-15657`; the start call at
  `map.tsx:15648-15653`:
  ```ts
  ExpoSpeechRecognitionModule.start({
    lang: 'en-US',          // :15649 — hard-coded today
    interimResults: true,
    continuous: false,
    maxAlternatives: 1,
  });
  ```
  Preceded by availability + permission checks
  (`map.tsx:15635-15645`). Import at `map.tsx:13-15`
  (`expo-speech-recognition`).
- Result/error events: `useSpeechRecognitionEvent('result', …)` at
  `map.tsx:5631-5639` (final transcript → `setQuery(text)` +
  `searchByTextRef.current(text)`), `'error'` at `map.tsx:5640-5654`,
  `'start'/'end'` at `map.tsx:5629-5630`. No other file calls
  `ExpoSpeechRecognitionModule.start` (searched `app/`, `constants/`).
- Smallest change for the language pick: `lang:
  navOptionsRef.current.addressLanguage ?? 'en-US'` at
  `map.tsx:15649`. The geocode/search downstream is language-agnostic
  (it consumes the transcript string).

### (c) Spoken text composition — what is translatable and what is not

Speech engine entry: `speak(text, opts?)` at `map.tsx:5713`; it calls
`Speech.speak(text, { voice: voiceId, volume, … })` at
`map.tsx:5854-5856` — **no `language` option is passed today**, so the
utterance language is whatever the selected voice is. The More-tab
picker only offers English voices (pools filtered `isUs` / `isEn` at
`more.tsx:530-536`), so a non-English pick must either pass
`language: <pick>` here (letting the engine use its voice for that
language) or relax that picker filter — flagged as a decision point,
not resolved by this audit.

**App-composed templates (translatable — string literals built in
`map.tsx`):**

| Template | Composition site | Call site(s) |
|----------|------------------|--------------|
| Turn ladder distance lead-ins | `` `In two miles, ${speechLead}.` `` / `In one mile, …` / `In half a mile, …` / final `` `${capitalizeFirst(speechText)}.` `` | `map.tsx:9170-9182` |
| At-the-turn "now" phrases | `maneuverNowPhrase()` — `'You have arrived.'`, `'Continue forward.'`, `` `${phrase} now.` `` — `map.tsx:1671-1677`; short phrases from `maneuverShortPhrase()` `map.tsx:1581-1617` (`'turn left'`, `'take the exit on the right'`, `'arrive at your destination'`, …) | spoken in `setNavIndex` at `map.tsx:6439` |
| Continue / banner-tap | `` `Continue straight. ${distPart}${…}` `` and `` `${distPart}${…} Then, ${…}` `` in `speakTurnBanner` | `map.tsx:17375-17386` |
| Reroute | `'Rerouting'`; `'Rerouted around a low bridge.'`; `'Routed around your avoid area.'`; `'Destination moved. New route.'` | `map.tsx:9398`; `11431`; `12244`; `16043` |
| Truck-stop / POI alerts | `` `Truck stop in 5 miles — ${stop.name}` `` (candidate build) and `` `${poiSpokenNoun(key)} in 5 miles${name ? ` — ${name}` : ''}` `` — nouns in `poiSpokenNoun()` | candidates `map.tsx:8805` area / `8885`; spoken `map.tsx:8965`; nouns `map.tsx:6611-6640` |
| Weigh-station alerts | `` `Weigh station in 5 miles${spokenStatus}.` `` (status suffixes `' — open' / ' — closed' / ' — status unavailable'`), `'Weigh station in 2 miles.'`, `` `Did you pass the ${ws.name} weigh station open or closed?` `` | `map.tsx:8298`; `8334`; `8739` |
| Hazard warnings | `` `${label}, in 5 miles.` `` / `` `${label}, in 1 mile.` `` (labels from `HAZARD_LABELS`) | `map.tsx:9017, 9025` |
| Low-bridge warnings | `` `Low bridge ahead. Clearance ${b.label}, in 5 miles.` `` / `` `Urgent: low bridge in 1 mile. Clearance ${b.label}.` `` | `map.tsx:9048, 9068` |
| Overspeed | `` `You're ${n} over the speed limit. Limit is ${limitNow}.` `` | `map.tsx:7915-7918` |
| Other composed | `` `Weather alert: ${event}.` `` (`6674`); `` `Welcome to ${stateName(abbr)}.` `` (`7739`); `` `Stop ${n}. ${next.name}.` `` (`9110`); `` `Reported: ${…}.` `` (`7486`) | as listed |

**Raw routing-engine instruction text (stays English unless the
engine is asked for another language):**

The maneuver body inside the turn prompts is **not** app-composed.
`fullManeuverSpeech(steps, realIdx)` (`map.tsx:1654-1667`) builds the
ladder text from `speechInstructionText(step)` (`map.tsx:1633-1637`),
which returns `step.instruction` verbatim (only stripping
"(signs for …)" parentheticals), falling back to
`maneuverShortPhrase(step)` only when the step has no instruction.
`step.instruction` originates from the routing engine:

- Google: `step.navigationInstruction?.instructions` —
  `constants/googleRouting.ts:447-449` (field mask at :160);
- HERE: `action?.instruction` — `constants/hereRouting.ts:304`
  (`return=…,instructions` at :220);
- Valhalla: `m.instruction` — `map.tsx:12024-12026`.

None of the three fetchers passes a language/locale parameter today
(no `language` argument in `googleRouting.ts`, `hereRouting.ts`, or
the Valhalla request in `map.tsx`). The same raw text is also what
`speakTurnBanner` speaks (`instructionForDisplay(turnNextStep.instruction)`,
`map.tsx:17376-17385`) and what a manual step tap speaks
(`map.tsx:6448`). So under a voice-only language pick: the lead-ins,
"Then,", arrive/continue phrases, and every alert template above can
be translated in-app, while the maneuver sentence itself ("Take exit
43 onto …") remains English engine text — mixed-language prompts —
unless a language is also passed to the routing requests.

### (d) More tab voice settings UI — `app/(tabs)/more.tsx`

- Section: `<Text style={styles.sectionTitle}>Navigation</Text>` at
  `more.tsx:1125`, card opens at `more.tsx:1126`.
- **Voice picker row: `more.tsx:1129-1169`** — label `Voice` (:1130),
  ON/OFF pill (:1131-1140), then one pill per entry of `voiceChoices`:
  ```tsx
  {voiceChoices.map((choice) => (                       // :1141
    <Pressable key={choice.id}
      onPress={() => { update({ voice: true, voiceId: choice.id });
                       Speech.speak('In two miles, turn right.', { voice: choice.id, … }); }}
      style={[styles.pill, options.voiceId === choice.id && styles.pillOn]}>
      <Text …>{choice.label}</Text>
    </Pressable>))}
  ```
  An "Address language" row in the same style goes directly under
  this row — i.e. after `more.tsx:1169`, before the
  voices-didn't-load row at `more.tsx:1176-1204`. Following rows for
  reference: Voice volume slider `more.tsx:1211-1238`, Test voice
  `more.tsx:1246-1260`.
- Selection storage: `update(patch: Partial<NavOptions>)` at
  `more.tsx:982-987` — merges into state and calls
  `saveNavOptions(next)` (§4a). The picker writes
  `update({ voice: true, voiceId: choice.id })` (`more.tsx:1145`);
  an address-language row would write
  `update({ addressLanguage: '<tag>' })` identically.
- Voice loading: `loadVoices` (`useCallback`) at `more.tsx:455-…`;
  the engine call is bounded by a 10 s race at `more.tsx:468-476`:
  ```ts
  const voices = await Promise.race([
    Speech.getAvailableVoicesAsync(),   // :469
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('getVoices timed out…')), …)),
  ]);
  ```
  It then filters to the four named slots (Patty/Sandy/Hadley/Henry
  pattern; pools `isUs`/`isEn` at `more.tsx:530-536`) and calls
  `setVoiceChoices(picks)` (`more.tsx:677`). It is invoked on screen
  focus until settled (`more.tsx:881-892`), and the reload row calls
  `loadVoices(0)` (`more.tsx:1196`). A saved `voiceId` that is no
  longer in the picks is re-pointed to `picks[0].id` and re-saved at
  `more.tsx:767-774`. `runVoiceTest` also calls
  `Speech.getAvailableVoicesAsync()` at `more.tsx:918`.
  Options state itself loads via `loadNavOptions().then(setOptions)`
  in `refresh` at `more.tsx:414-415`.

### (e) Address search screen mic button — `map.tsx`

- Handler: `startVoiceSearch()` at `map.tsx:15627` (see §4b).
- Button UI: **`map.tsx:19167-19185`**, inside the search bar row,
  immediately after the `TextInput` (`map.tsx:19151-19165`,
  placeholder switches to `'Listening… say a place'` when listening):
  ```tsx
  <Pressable onPress={() => void startVoiceSearch()}          // :19167-19168
    accessibilityLabel={listening ? 'Stop listening'
                                  : 'Search by voice — tap and say a place'}
    style={({pressed}) => [styles.micButton, listening && styles.micButtonOn, …]}>
    <Ionicons name={listening ? 'mic' : 'mic-outline'} size={24} … />  // :19180-19184
  </Pressable>
  ```
  The Search (magnifier) button follows at `map.tsx:19186-19196`.
  Styles: `micButton` `map.tsx:24378`, `micButtonOn` `map.tsx:24388`.
  A language pill therefore sits in this row between the `TextInput`
  end (`:19165`) and the mic `Pressable` (`:19167`) — or between mic
  and search if the row's flex layout is preserved — reading its
  value from the same `navOptions` state that drives §4a.
  (`listening` state is declared at `map.tsx:3196`.)
