# Build #90 — Report

**EAS build:** cec212f2-e364-443a-afc1-b88d1487da54 — FINISHED (exactly ONE build registered from this dispatch — build:list shows it directly on top of #89's c9a2ccef; submit via hidden_files/submit_build90.py, preview profile, Android APK. Tooling note: the submit script's JSON parse of the eas-cli submit output failed after the build had already registered, so the run was finished by polling that same build ID — no second submit was ever made.)
**APK:** https://expo.dev/artifacts/eas/9O28EvfKYn-NKtyq6XkLaQF-a1-wKSp-m6HSXwjZ6Dk.apk
**APK verified:** live range GET **HTTP 206 Partial Content** + **PK header**; full download **284,096,803 bytes**, valid zip (2,946 entries); chime 2A (md5 f241e04f78b1f4c0cc9a5ffee76c90bf) and arrival horn H3 (md5 b85b13207aaa5a2279e97765bb225306) both found by content hash inside the APK (res/yV.wav / res/KY.wav — same resource names as #89).
**Gates:** tsc **0 errors** · lint **0 errors, 4 pre-existing warnings** (no-require-imports at map.tsx:400, two exhaustive-deps, one unused var — all in regions this build didn't touch; same count as #89) · address pin suite **52 PASS + exactly the 3 known Lake City FL failures (4a/4b/4c)** — baseline held (log: geopro hidden_files/suite90-run.log).
**Epoch:** FIRST_LAUNCH_EPOCH 89 → 90.
Everything below ships **ATTEMPTED, not proven** — Austin's road test decides.

---

## Item 1 — Classic amber lights (replaces the drawn-dot treatment)

Austin's Dec 19 sequence: rejected the big frame-corner dots → asked for better amber lights → picked the CLASSIC study (small amber marker row across the cab, small ambers at the lower corners, red+amber tail bar, all ON the truck). #90 implements that style on the #89 measured anchors:

- **Removed:** the `LightDots` component and the `signalDot` / `brakeDot` / `sideDotAmber` / `sideDotRed` styles — the 14 dp amber/red circles and 8 dp side dots are gone from every branch; no drawn circle survives anywhere in the marker.
- **New treatment** (components in `app/(tabs)/map.tsx`, riding the same scale groups and the same #89 anchor tables — `TRUCK_LIGHT_ANCHORS` / `RIGID_LIGHT_ANCHORS` / `BOBTAIL_LIGHT_ANCHORS`):
  - `ClassicLamp` — one lamp: a 7×4 dp rounded bar (the shape of a real clearance/marker light), warm amber `#FFB020` or tail red `#FF2A1E`, thin darker rim, soft glow (shadowOpacity 0.55, radius 3).
  - `CabLightRow` — **five** amber lamps interpolated evenly across the cab's measured front anchor pair: the classic five-light clearance row from his picked study. Drawn in the hazard state.
  - `CornerLamps` — one amber lamp per anchor point; the turn signal draws the signaling side's front + rear corner lamps (screen phase, unchanged triggers). Bobtails gain the rear corner lamp — through #89 a bobtail signal drew the front pair only.
  - `TailBarLights` — at each rear anchor, a cluster of a RED lamp (inboard) + an AMBER lamp (outboard): the study's tail bar. Hazards light the whole bar on the hazard blink; **brakes light the red lamps only** (`redOnly`), steady, as before.
  - `SideLamps` — the night side runs restyled to matching 5×3 dp lamps (amber forward runs, red rear runs), same measured points.
- **Coverage:** all three marker branches — articulated (cab row on the cab layer; tail bar on the last trailer piece, incl. the doubles' second trailer), bobtail, rigid — and both displays (the Google lights overlay renders this same element; MapLibre draws it natively). Behavior triggers/phases are byte-for-byte the #89 ones (hazard state/phase, signal side/phase, brake state, night flag). **Pac-Man stays lightless. The wrecker's own measured light-bar flash is untouched.**
- **Geometry proof:** `hidden_files/build90/classic-lights-sim90.png` renders the shipped math (anchor tables + lamp sizes + row interpolation + tail-bar cluster offsets) over the real art for the teal-flatbed rig, the Cascadia bobtail, and the wrecker, old #89 dots beside the new classic treatment — the row lands across the cabs' top edges and the tail-bar clusters land on the arts' own rear light bars.

## Item 2 — Trucks rendering cut off

**What Austin's screenshot actually shows** (Dec 19, 5:28 PM, build #89; pixel-audited for this build): the Google display's articulated pair for the teal Peterbilt rig. The visible fragment pixel-matches the **cab piece bitmap** (`teal-flatbed-cab@3x.png`: roof, rear window, stack tops — the piece's canvas ends right there). The **trailer piece bitmap is absent from the frame entirely** — a full-screen scan finds none of the flatbed's steel-beam or yellow-strap pixels anywhere, above or below the cab. Meanwhile the child-view lights overlay (zIndex 11, tracksViewChanges) kept drawing the trailer's ground shadow, night side markers and rear lights down the bare map — exactly the floating dots "where the body should be" from his report. His words named the bobtail; the pick in the shot is the teal rig, and the missing half is its trailer. The failure class is the same for any rig whose trailer marker drops.

**Ruled out, with evidence:**
- **Art file content** — a numeric audit of all **400** base marker files plus every density set the phone actually draws (full-rig singles, cab pieces, trailer pieces, trailer2, bobtail sets, rigid singles — regular/small/tiny) and every MapLibre master found **no empty, missing, or truncated file**; alpha bounding boxes sit inside their canvases throughout (`hidden_files/build90/art-audit90.json`). Contact sheets visually confirm every vehicle whole: `build90/bobtail-contact-before.png` (13 bobtails, Google + master) and `build90/fullrig-contact-before.png` (all 17 makes, Google bitmap + top master).
- **The computed art-box crop (MapLibre)** — the bobtail branch's art box comes from `BOBTAIL_STACKS` ratios; every ratio matches its master's measured aspect (worst case within 0.02), and the rendered Image contain-fits the whole master inside the 92×150 frame regardless — the MapLibre marker cannot crop a truck. The Google bobtail/rigid singles are plain bitmap markers of whole files.
- **Overlay/marker sizing** — tiers, factors, and anchors all check out in code (and #89's tier-key fix closed the stale-snapshot spread); the overlay in the shot is registered to the rig that *should* be there — it is drawing on a trailer that never rendered.

**The cause:** the trailer and second-trailer markers were the **only nav markers on the Google display with no redraw coverage**. Every other marker on that display — the single nav marker and (through the shared ref) the cab, the search pin, the destination family, the route shields — sits in the `useMarkerRedraws` family that re-applies the icon at 250/750/1500/3000 ms after mount and after every image change: the codebase's own insurance, built across #50/#54/#61, for this display's icon pipeline dropping markers ("an unrefreshed swap is how the truck ends up stale or effectively missing" — the #54 note). The trailer pieces carry the largest bitmaps on the display (the #88 1.5×-baked canvases) and nothing ever re-applied them: an icon that missed its first native render stayed missing for the whole session, while its cab (covered) and its overlay lights (a live child view) rendered on.

**The fix** (`components/GoogleMapDisplay.tsx` only — no art, geometry, anchors, or marker keys changed):
- `navTrailerRef` / `navTrailer2Ref` added and attached to the trailer / second-trailer markers.
- Both join `useMarkerRedraws`, keyed on each piece's own image identity (`${navMarkerKey}-trailer:${trailerImage}` / `-trailer2:${trailer2Image}`), so the mount and any later image change re-arm the same 250–3000 ms redraw burst the cab has always had.

## Regression sanity (#85–#89 headlines, code-presence verified in the final tree)

Approach shield + `reroute-shield` crumb ✓ · single-duck audio focus + expo-audio `duckOthers` at startup ✓ · banner EXIT box + Interstate/US shields ✓ · drawn brand badges ✓ · MARKER_SCALE_88 = 1.5 + trailer framing ✓ · bobtail/single-unit constant size (`constantSize89`) ✓ · one-clock facing / fifth-wheel anchor references intact ✓ · POI top strip ✓ · CB voice set (`cbTalk`) ✓ · 1-minute auto-Resume (`armPinchReturn89` / 'auto-return') ✓ — and the pinch/Resume code is untouched by this build's diff · EIA auto-fetch ✓ · construction hazard label ✓ · #85 stop gate ✓ · chime 2A + horn H3 (hash check lands with the APK verification below) · geopro-proto untouched ✓.

## Backup

Local commit **8e8a7be** on master. GitHub backup via the API fast pass (hidden_files/backup90_fast.py; the stock script's sequential blob-existence loop was still crawling after ~9 minutes and was stopped — the fast pass diffed local HEAD against the remote tree, uploaded the 22 missing blobs, built the tree incrementally in chunks of 40 with retries on the timeout-422): **master force-updated fce7a82 → a9487c4**; readback confirms master == a9487c4 and remote tree 3bb005d == local HEAD tree. `main` untouched.

## Missed / carried to #91

**Nothing from the two items is unimplemented.** Open items are road-test questions, carried in the checklist: (1) the classic lamps are small by design (7×4 dp pre-scale) — if any state reads too dim/small at road zoom on either display, the lamp size/glow gets one tuning pass with Austin's verdict as the guide; (2) the trailer-redraw fix is the codebase's proven insurance pattern applied to the two markers that lacked it, but only Austin's phone can prove the trailer now survives every session — if a cab-only (or trailer-only) shot recurs, the next suspect is the overlay's own snapshot, not the bitmaps; (3) hazard blink now shows the cab row + tail bar — if Austin wants the corner ambers to ALSO blink in hazards (the study shows corner ambers lit), that's a one-line addition per branch.
