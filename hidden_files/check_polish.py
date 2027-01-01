#!/usr/bin/env python3
"""PROFESSIONAL POLISH build checker (Dec 28, 2026) —
modeled on check_parkedcompass.py.

Austin approved Boss's six-item design list from his
own Dec 28, 7:25 AM screenshot (white car hauler
navigating, night style) and said "Lets do it. Start"
(9:07 AM CT). Exactly six items:

  1. RIGHT RAIL SLIM-DOWN — the trip card stacked
     "1442 / mi / left / 21 h 6 / min / arrive / 4:30 AM"
     over seven lines in a tall box. Now ONE line —
     "1,442 mi · 21 h 6 min" (formatMilesComma +
     formatDuration, middle dot) — with "Arrive 4:30 AM"
     under it. The right column widened 88 -> 176 so the
     line renders whole at full size; the speed box and
     End trip share the one card width.
  2. SPEED/LIMIT BOX — no limit known now renders NO
     LIMIT row (the box shrinks to the speed alone)
     instead of a big number over "LIMIT —". A known
     limit renders exactly as before.
  3. HEADLIGHT BEAMS — drawn length 1.12x -> 0.72x the
     rig, drawn opacity 0.85 -> 0.5, and the beam asset
     feathered (cosine-window alpha + blur; alpha max
     153 -> 118, mean 22.0 -> 16.6). Lamp positions,
     lamp logic and all truck art untouched.
  4. WEIGH CHIP — bottom 40 -> 88 so the chip clears
     the "McCurdy Lane" road-name band at the bottom of
     Austin's home map (his 7:25 AM shot: the name was
     half-buried in the chip's top edge). Same data,
     same look, same bottom-left home.
  5. BANNER GHOST — the faint red/white compass diamond
     ghosted behind the banner's Voice icon was the
     MapLibre map's OWN compass ornament (the Map
     component never passed compass={false}; Google's
     display already had showsCompass={false}). The
     ornament is now off on the MapLibre display too —
     our compass button is the only compass.
  6. END TRIP BUTTON — the endBtn style now carries the
     colBox border (1 dp, radius 12) and the Pressable
     passes theme.panelBorder, so it reads as a real
     card button instead of loose text. Same spot, same
     confirm-then-end function.

SOURCE mode proves the six items in the shipped files
plus the ParkedCompass / TrackCompass3 carry-overs
(parked hold, compass button + letter switch, trailer
path, 3 routes, zoom caps, hold + pins, chime, click
absence), the pinch lines VERBATIM, and the hands-off
census (assets/trucks byte-for-byte vs HEAD; changed
files limited to the intended set).

APK mode (--apk <path>) proves, from inside the APK:
the baked config is this app; the truck-asset census
matches the standing 334/341; the bundle carries the
opening line, the standing strings and the "Direction
Letter" label; the chime wav is bundled byte-for-byte;
the removed blinker wavs are NOWHERE in the APK.
"""
import hashlib
import io
import os
import subprocess
import sys
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path("/home/hatch/workspace/trucker-app/geopro-fresh")

FAIL = []
COUNT = [0]


def check(name, cond):
    COUNT[0] += 1
    if cond:
        print(f"  ok  {name}")
    else:
        print(f"FAIL  {name}")
        FAIL.append(name)


def read(rel):
    return (ROOT / rel).read_text()


def git_show(rev, rel):
    return subprocess.run(["git", "show", f"{rev}:{rel}"],
                          cwd=ROOT, capture_output=True).stdout


def style_block(src, name):
    i = src.index(f"  {name}: {{")
    j = src.index("},", i)
    return src[i:j]


def source_checks():
    map_src = read("app/(tabs)/map.tsx")
    more_src = read("app/(tabs)/more.tsx")
    google_src = read("components/GoogleMapView.tsx")
    nav_src = read("constants/navStore.ts")
    routing_src = read("constants/routing.ts")
    geo_src = read("constants/geo.ts")
    settings_src = read("constants/settings.ts")
    sounds_src = read("constants/sounds.ts")

    print("== POLISH 1: RIGHT RAIL SLIM-DOWN ==")
    check("geo.ts exports formatMilesComma",
          "export function formatMilesComma(miles: number): string {" in geo_src)
    check("comma comes from toLocaleString on the whole-miles figure",
          "Number(m[1]).toLocaleString('en-US')" in geo_src)
    check("trip card renders ONE line: distance-comma + middot + duration",
          "{`${formatMilesComma(nav.milesLeft)} · ${formatDuration(nav.minutesLeft)}`}" in map_src)
    check("trip line is single-line at full size (tripLine 16/900)",
          "tripLine: { fontSize: 16, fontWeight: '900' }" in map_src
          and "numberOfLines={1}" in map_src)
    check("Arrive line under it, from the same arrival clock",
          "Arrive {nav.arrivalClock}" in map_src)
    check("old seven-line stack is gone (no stacked milesLeft / left / arrive rows)",
          "{formatMiles(nav.milesLeft)}" not in map_src
          and ">left</Text>" not in map_src)
    check("right column widened to one card width (176)",
          "column: { position: 'absolute', right: 8, width: 176, gap: 6, zIndex: 18 }" in map_src)

    print("== POLISH 2: SPEED/LIMIT BOX ==")
    check("LIMIT row renders only when a limit is known",
          "nav.speedLimitMph != null ? (" in map_src
          and "LIMIT {nav.speedLimitMph}" in map_src)
    check("the dash fallback is gone from the nav rail",
          "speedLimitMph : '—'" not in map_src and "LIMIT —" not in map_src)
    check("speed number itself unchanged",
          "{Math.round(nav.speedMph)}" in map_src
          and "speedNum: { fontSize: 30, fontWeight: '900', lineHeight: 32 }" in map_src)
    check("overspeed rule unchanged",
          "nav.speedLimitMph != null && nav.speedMph > nav.speedLimitMph + 2" in map_src)

    print("== POLISH 3: HEADLIGHT BEAMS ==")
    check("beam length shortened to 0.72x the rig",
          "const beamH = night ? rigH * 0.72 : 0;" in map_src
          and "rigH * 1.12" not in map_src)
    check("beam width ratio unchanged", "const beamW = beamH * 0.4;" in map_src)
    check("beam drawn opacity dropped to 0.5", "opacity: 0.5," in map_src
          and "opacity: 0.85," not in map_src)
    beam = Image.open(ROOT / "assets/markers-nav/beam110.png").convert("RGBA")
    alpha = beam.getchannel("A")
    amax = max(alpha.getdata())
    amean = sum(alpha.getdata()) / (beam.size[0] * beam.size[1])
    check(f"beam asset feathered (alpha max {amax} <= 130, was 153)", amax <= 130)
    check(f"beam asset feathered (alpha mean {amean:.1f} < 20, was 22.0)", amean < 20)
    check("beam asset size unchanged (256x640)", beam.size == (256, 640))

    print("== POLISH 4: WEIGH CHIP vs ROAD LABEL ==")
    chip_i = map_src.index("styles.weighChip,")
    chip_block = map_src[chip_i:chip_i + 200]
    check("WEIGH chip raised to bottom 88 (clears the road-name band)",
          "bottom: 88," in chip_block)
    check("WEIGH chip data line unchanged",
          "`WEIGH ${formatMiles((navigating ? nav.weighAheadMi : idleWeighMi) as number)}`" in map_src)
    check("WEIGH chip still gated by its settings switch",
          "{settings.weighChip ? (" in map_src)

    print("== POLISH 5: BANNER GHOST (native compass ornaments off) ==")
    check("MapLibre map's own compass ornament is OFF",
          "compass={false}" in map_src)
    check("Google display's compass stays OFF",
          "showsCompass={false}" in google_src)
    check("our compass button still the only compass (one component)",
          map_src.count("function CompassButton({") == 1)

    print("== POLISH 6: END TRIP BUTTON ==")
    end_block = style_block(map_src, "endBtn")
    check("endBtn carries the card border (1 dp, radius 12)",
          "borderWidth: 1," in end_block and "borderRadius: 12," in end_block)
    check("endBtn Pressable passes the panel border color",
          "borderColor: theme.panelBorder," in map_src)
    check("end trip function unchanged (confirm-then-end, same labels)",
          "{confirmEnd ? 'Tap again to end' : 'End trip'}" in map_src
          and "if (nav.speedMph > 3 && !confirmEnd) {" in map_src
          and "endTrip();" in map_src)

    print("== PARKEDCOMPASS CARRY-OVERS ==")
    check("parked hold still exported + anchored at 0.5 m",
          "export function stepParkedHeading(" in geo_src
          and "export const PARKED_HEADING_ANCHOR_M = 0.5;" in geo_src)
    check("map.tsx still steps the hold on the picked target",
          "const ph = stepParkedHeading(parkedHeadingRef.current, pos, picked);" in map_src
          and "target = ph.headingDeg;" in map_src)
    check("compass button still in both top-left stacks",
          "compassBtnVisible ? (\n                <CompassButton" in map_src
          and "showButton ? (\n              <CompassButton" in map_src)
    check("old bottom-right button placement still absent", "bottom: 74," not in map_src)
    check("Direction Letter switch still binds + gates the letter",
          'label="Direction Letter"' in more_src
          and "settings.directionLetter ? (" in map_src
          and "showCompass={settings.directionLetter}" in map_src)
    check("settings still carries directionLetter default ON",
          "directionLetter: true," in settings_src)

    print("== TRACKCOMPASS3 CARRY-OVERS ==")
    check("trailer path model still stepped as shipped",
          "stepTrailerPath(prevPath, kingpin, trailerLenM)" in map_src
          and "export const TRAILER_PATH_SPACING_M = 0.5;" in geo_src)
    check("shapeRouteOptions still shapes three (no two-option cap)",
          "export function shapeRouteOptions(options: RouteOption[]): RouteOption[]" in routing_src
          and ".slice(0, 2)" not in nav_src)
    check("zoom caps still 20 / clamp 19.8 (both displays)",
          "maxZoom={20}" in map_src and "Math.min(19.8, zoom)" in map_src
          and "maxZoomLevel={20}" in google_src)
    check("long-press wiring intact (both displays)",
          "onLongPress={startHold}" in map_src and "onLongPress={(e) =>" in google_src)
    check("signal click still absent", "playSignalClick" not in sounds_src
          and "playSignalClick" not in map_src)
    check("chime #21 still the turn cue", "cue-turn-chime-21.wav" in sounds_src
          and "export function playTurnChime()" in sounds_src)
    check("opening line untouched", 'speak("Drive safe. Let\'s roll.")' in nav_src)

    print("== PINCH / RESUME FROZEN (verbatim lines) ==")
    check("pinch hold line verbatim",
          "userZoomRef.current = { zoom: vs.zoom, until: Date.now() + 60000 };" in map_src)
    check("pinch threshold line verbatim",
          "if (Math.abs(vs.zoom - cmd.zoom) > 0.2) {" in map_src)
    check("Resume clears the hold as before",
          "userZoomRef.current = null;\n            setFollowing(true);" in map_src)

    print("== HANDS-OFF CENSUS ==")
    truck_status = subprocess.run(
        ["git", "status", "--porcelain", "--", "assets/trucks"],
        cwd=ROOT, capture_output=True, text=True).stdout.strip()
    check("assets/trucks: zero changes vs HEAD (all rig art + lamps byte-identical)",
          truck_status == "")
    diff = subprocess.run(["git", "diff", "--name-only", "HEAD"],
                          cwd=ROOT, capture_output=True, text=True).stdout.splitlines()
    untracked = subprocess.run(["git", "status", "--porcelain"],
                               cwd=ROOT, capture_output=True, text=True).stdout
    changed = set(diff)
    for line in untracked.splitlines():
        if line.startswith("?? "):
            changed.add(line[3:].strip().rstrip("/"))
    allowed_exact = {
        "app/(tabs)/map.tsx", "constants/geo.ts", "constants/routing.ts",
        "tests/geo.test.ts", "assets/markers-nav/beam110.png",
    }
    scratch = ("polish_work", "parkedcompass_work", "trackcompass3_work")
    extra = {c for c in changed
             if c not in allowed_exact and not c.startswith("hidden_files/")
             and c not in scratch
             and not any(c.startswith(s + "/") for s in scratch)}
    check(f"changed files limited to the intended set (extra: {sorted(extra)})", not extra)
    for f in ("app/(tabs)/more.tsx", "constants/settings.ts",
              "constants/signalDisplay.ts", "constants/vehicles.ts",
              "constants/sounds.ts", "constants/voice.ts",
              "constants/savedPins.ts", "constants/pinMath.ts",
              "constants/mileKeeper.ts", "constants/mileMath.ts",
              "constants/navStore.ts", "components/GoogleMapView.tsx"):
        check(f"{f} untouched", f not in changed)


def _sig(data):
    im = Image.open(io.BytesIO(data)).convert("RGBA")
    px = bytearray(im.tobytes())
    for i in range(0, len(px), 4):
        if px[i + 3] == 0:
            px[i] = px[i + 1] = px[i + 2] = 0
    return (im.size, hashlib.sha256(bytes(px)).hexdigest())


def apk_checks(apk_path):
    z = zipfile.ZipFile(apk_path)
    names = z.namelist()
    cfg_name = next((n for n in names if n.endswith("app.config")), None)
    check("baked app.config present", cfg_name is not None)
    if cfg_name:
        cfg = z.read(cfg_name).decode("utf-8", "replace")
        for needle in ("com.geopro.app.fresh", "geopro-fresh", "Hammer Lane Fresh"):
            check(f"baked config carries {needle}", needle in cfg)
    apk_sigs = {}
    for n in names:
        if n.lower().endswith(".png"):
            try:
                apk_sigs.setdefault(_sig(z.read(n)), []).append(n)
            except Exception:
                pass
    UNREFERENCED = {
        "assets/trucks/nav-black.png", "assets/trucks/nav-blue.png",
        "assets/trucks/nav-gold.png", "assets/trucks/nav-red.png",
        "assets/trucks/nav-silver.png", "assets/trucks/nav-white.png",
        "assets/trucks/picker-volvo-bw.png",
    }
    total = matched = 0
    misses = []
    base = ROOT / "assets/trucks"
    for dirpath, _, files in os.walk(base):
        for f in sorted(files):
            if not f.endswith(".png"):
                continue
            total += 1
            s = _sig((Path(dirpath) / f).read_bytes())
            if s in apk_sigs:
                matched += 1
            else:
                misses.append(str((Path(dirpath) / f).relative_to(ROOT)))
    check(f"truck assets matched in APK {matched}/{total}", set(misses) == UNREFERENCED)
    if set(misses) != UNREFERENCED:
        print("   misses:", misses)

    chime_bytes = (ROOT / "assets/turn-cues/cue-turn-chime-21.wav").read_bytes()
    tick_bytes = git_show("a6aeb8a", "assets/turn-cues/blinker-tick.wav")
    tock_bytes = git_show("a6aeb8a", "assets/turn-cues/blinker-tock.wav")
    entries = {}
    for n in names:
        try:
            entries[n] = z.read(n)
        except Exception:
            pass
    check("chime #21 bundled byte-for-byte",
          any(v == chime_bytes for v in entries.values()))
    check("blinker-tick.wav nowhere in the APK",
          bool(tick_bytes) and all(v != tick_bytes for v in entries.values()))
    check("blinker-tock.wav nowhere in the APK",
          bool(tock_bytes) and all(v != tock_bytes for v in entries.values()))

    bundle_name = next((n for n in names if n.endswith(".bundle") or n.endswith(".hbc")), None)
    check("JS bundle present", bundle_name is not None)
    if bundle_name:
        bundle = z.read(bundle_name)

        def carries(s):
            return s.encode() in bundle or s.encode("utf-16-le") in bundle

        check("bundle carries the opening line", carries("Drive safe. Let's roll."))
        check("bundle carries Navigate here", carries("Navigate here"))
        check("bundle carries Pin this spot", carries("Pin this spot"))
        check("bundle carries the pin store key", carries("geopro-fresh/savedpins/v1"))
        check("bundle carries the IFTA delete label", carries("Delete This Quarter"))
        check("bundle carries the route sheet title", carries("Pick your route"))
        check("bundle carries the Direction Letter switch label", carries("Direction Letter"))
        check("bundle carries the Arrive line word", carries("Arrive"))


def main():
    if "--apk" in sys.argv:
        apk_checks(sys.argv[sys.argv.index("--apk") + 1])
    else:
        source_checks()
    print(f"\n{COUNT[0] - len(FAIL)}/{COUNT[0]} checks passed")
    if FAIL:
        print(f"{len(FAIL)} FAILURES")
        sys.exit(1)
    print("ALL CHECKS PASSED")


if __name__ == "__main__":
    main()
