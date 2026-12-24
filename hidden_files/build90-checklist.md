# Build #90 — Checklist

**EAS build:** cec212f2-e364-443a-afc1-b88d1487da54 — FINISHED (exactly ONE build registered; build:list confirms it sits directly on top of #89's c9a2ccef).
**APK:** https://expo.dev/artifacts/eas/9O28EvfKYn-NKtyq6XkLaQF-a1-wKSp-m6HSXwjZ6Dk.apk — 284,096,803 B, range GET 206 + PK verified; chime 2A + horn H3 hash-verified inside (res/yV.wav / res/KY.wav).
**Gates:** tsc 0 · lint 0 errors (4 pre-existing warnings) · suite 52 PASS + 3 known Lake City (4a/4b/4c) — log: geopro hidden_files/suite90-run.log.
**Epoch:** 89 → 90. All items ATTEMPTED, not proven — road test decides.

## The two items
- [x] 1. CLASSIC AMBER LIGHTS — the #86–#89 drawn circles (14 dp LightDots + their signal/brake/side siblings and styles) are REMOVED as the visual treatment. In their place, small classic marker lamps (7x4 dp rounded bars, warm amber / tail red, soft glow) at the #89 measured anchors, via new components in map.tsx (ClassicLamp / CabLightRow / CornerLamps / TailBarLights / SideLamps):
  - hazards = the cab's FIVE-lamp amber clearance row across its measured front pair + the tail bar (red inboard + amber outboard cluster at each rear anchor), one blink;
  - turn signal = that side's front + rear corner lamps (bobtails included — through #89 a bobtail signal drew the front pair only);
  - brakes = the tail bar's RED lamps only, steady;
  - night side runs = tiny 5x3 dp classic lamps, amber forward / red rear.
  All three branches (articulated incl. doubles' second trailer, bobtail, rigid), both displays (the Google overlay draws the same element). Pac-Man stays lightless. The wrecker's own measured light-bar flash is untouched. Geometry proof: hidden_files/build90/classic-lights-sim90.png (old dots vs classic on teal rig / Cascadia bobtail / wrecker).
- [x] 2. TRUCKS RENDERING CUT OFF — diagnosed across all vehicles (evidence below); the Google split-marker trailer path fixed:
  - ART IS WHOLE EVERYWHERE: numeric audit of all 400 base marker files + every @3x set the phone draws (full-rig, cab, trailer, trailer2, bobtail, rigid singles) and every MapLibre master — no empty, missing, or truncated file (hidden_files/build90/art-audit90.json); contact sheets visually verified (build90/bobtail-contact-before.png, build90/fullrig-contact-before.png); bobtail art-box ratios in BOBTAIL_STACKS match their masters' aspects, so the MapLibre art box is not cropping anything either (the MapLibre marker contain-fits the whole master by construction).
  - THE FAILURE IS THE GOOGLE TRAILER MARKER: Austin's Dec 19, 5:28 PM shot is the Google display's articulated pair — pixel-matched to the teal-flatbed CAB piece bitmap (roof + rear window + stack tops, hard cut at the piece's bottom edge); the trailer piece bitmap is absent from the frame entirely (no steel-beam/strap pixels anywhere on screen), while the child-view lights overlay kept drawing the trailer's shadow, side markers and rear lights down the bare map — the "dots floating where the body should be" he reported. (His pick in that shot was the teal rig; the missing half is the trailer.)
  - WHY: the trailer and second-trailer markers were the ONLY nav markers on the Google display with no redraw coverage — every other marker (single nav marker + cab via the shared nav ref, search, destination, shields) sits in the useMarkerRedraws family that re-applies the icon at 250/750/1500/3000 ms after mount or image change, the codebase's own insurance (since #50/#54) for this display's icon pipeline dropping markers. A trailer icon that missed its first native render had no path back and stayed missing all session.
  - FIX (components/GoogleMapDisplay.tsx): navTrailerRef / navTrailer2Ref added; both trailer markers carry refs and sit in useMarkerRedraws keyed on their own image identity, so mount and any image change re-arm the redraw burst, exactly like the cab's. No art, geometry, anchors, or marker keys changed.

## Standing checks
- [x] #85–#89 headline sanity (approach shield, single-duck audio focus + duckOthers, banner EXIT box + shields, brand badges, trailer 1.5× constant + framing, bobtail constant size, one-clock facing, fifth-wheel anchor, POI top strip, CB voice set, EIA auto-fetch, construction callout, stop-aware reroute, 1-min auto-Resume) — code-presence verified in the final tree.
- [x] Pinch/follow/Resume mechanics untouched (incl. #89 auto-Resume) — the diff touches light rendering, the two trailer markers' refs/redraws, and the epoch only.
- [x] geopro-proto untouched.
- [x] GitHub backup: master force-updated **fce7a82 → a9487c4** via the API fast pass (backup90_fast.py — the stock script's sequential blob check was still crawling after ~9 min and was stopped; the fast pass diffed against the remote tree, uploaded the 22 missing blobs, built the tree in chunks of 40 with retries); ref read back: master == a9487c4, remote tree 3bb005d == local HEAD tree. main untouched.

## Road-test verdicts owed
- [ ] Classic lights: hazards show the five-lamp row + tail bar ON the truck, signals blink the corner lamps on the correct side, brakes light the tail-bar reds — on BOTH displays, several vehicles incl. a bobtail and the doubles.
- [ ] Wholeness: teal Peterbilt rig (and any rig) renders cab AND trailer on the Google display, repeatedly, incl. at night; no more cab-only shots.
- [ ] #89 leftovers still owed: POI strip tap-to-route, CB lines in the picked voice, bobtail constant size through zooms, auto-Resume at ~60 s.
- [ ] #88 leftovers still owed: reroute loop through a full turn with zoom ON; radio return after app sounds.
