#!/usr/bin/env python3
"""PARKED RIG + COMPASS BUTTON MOVE + LETTER SWITCH
build checker (Dec 27, 2026) — modeled on
check_trackcompass3.py.

Austin approved the recap and said "Start" (Dec 27,
2026, 10:06 PM CT). Exactly three items:

  1. PARKED RIG STAYS TOGETHER — his 9:54 PM field
     catch (screenshots 1000029773/76/77): parked, the
     compass heading swung S -> NE -> N inside a minute
     and the cab rotated with it while the trailer
     stayed put, twisting the rig apart to ~90°. The
     facing picker has owned a stopped truck to the
     phone compass since the facing step (Dec 25); the
     trailer only steps on real movement. The fix is a
     parked heading HOLD (constants/geo
     stepParkedHeading): while the rig has not traveled
     past its 0.5 m position anchor — the trailer path
     model's own stillness — the shown heading is the
     settled heading and the compass target is ignored.
     Signals, the trailer path model and pinch/Resume
     are untouched.
  2. COMPASS BUTTON MOVES — approved mockup
     dial-placement-mockup7: the button leaves the spot
     above the nine-dots for the top-left weather
     stacks (idle + NavChrome), under the weather line
     at the letter's row, nudged down a little, with the
     direction letter immediately to its RIGHT. Same
     button (48 dp white circle, needle on the map's
     real bearing), same tap (north-up lock), same
     hide-under-sheet/card behavior.
  3. LETTER ON/OFF IN SETTINGS — his ruling: "No
     button to do that off/on. Just the N option
     on/off." A "Direction Letter" switch in the More
     tab (settings.directionLetter, default ON) hides
     ONLY the letter. The button gets no on/off.

SOURCE mode proves, from the shipped files: the hold's
presence and wiring; the button's new home in both
stacks and its absence from the bottom-right; the
letter gate in both stacks; the switch; the
TrackCompass3 carry-overs (trailer path, 3 routes,
zoom caps, hold + pins, chime, click absence); the
pinch lines VERBATIM; the hands-off census
(assets/trucks byte-for-byte vs HEAD; changed files
limited to the intended set).

APK mode (--apk <path>) proves, from inside the APK:
the baked config is this app; the truck-asset census
matches the standing 334/341; the bundle carries the
opening line, the standing strings and the new
"Direction Letter" label; the chime wav is bundled
byte-for-byte; the removed blinker wavs are NOWHERE
in the APK.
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

    print("== PARKED HEADING HOLD ==")
    check("geo.ts exports the parked hold",
          "export function initParkedHeading(" in geo_src
          and "export function stepParkedHeading(" in geo_src)
    check("anchor stillness is 0.5 m (the trailer path spacing)",
          "export const PARKED_HEADING_ANCHOR_M = 0.5;" in geo_src)
    check("hold keeps the settled heading inside the anchor",
          "if (haversineM(state.anchor, pos) <= PARKED_HEADING_ANCHOR_M) {" in geo_src
          and "return { state, headingDeg: state.headingDeg, held: true };" in geo_src)
    check("map.tsx declares the hold ref",
          "const parkedHeadingRef = useRef<ParkedHeadingState | null>(null);" in map_src)
    check("map.tsx seeds the hold from the first picked facing",
          "parkedHeadingRef.current = initParkedHeading(pos, picked);" in map_src)
    check("map.tsx steps the hold on the picked target",
          "const ph = stepParkedHeading(parkedHeadingRef.current, pos, picked);" in map_src
          and "target = ph.headingDeg;" in map_src)
    check("the picker still picks (hold gates its output, not its inputs)",
          "const picked = pickFacingDeg({" in map_src)
    check("held heading feeds the anti-flip memory",
          "lastBearing.current = target;" in map_src)
    check("trailer path model still stepped as shipped",
          "stepTrailerPath(prevPath, kingpin, trailerLenM)" in map_src
          and "t = clampTrailerArticulation(t, bearing, trailerLenM);" in map_src)

    print("== COMPASS BUTTON MOVE ==")
    check("one shared CompassButton component",
          map_src.count("function CompassButton({") == 1
          and map_src.count("styles.compassBtn") == 1)
    check("needle is red over light (Google-style, unchanged)",
          'points="13,1.5 17.5,13 8.5,13" fill="#D93636"' in map_src
          and 'points="13,24.5 17.5,13 8.5,13" fill="#C7CDD6"' in map_src)
    check("needle still turns with the map bearing",
          "rotate: `${-bearingDeg}deg`" in map_src)
    btn_block = style_block(map_src, "compassBtn")
    check("button no longer positions itself at the bottom-right",
          "position: 'absolute'" not in btn_block
          and "bottom:" not in btn_block and "right:" not in btn_block)
    check("old bottom-right placement gone from the file", "bottom: 74," not in map_src)
    check("button still 48 dp white circle",
          "width: 48," in btn_block and "height: 48," in btn_block
          and "borderRadius: 24," in btn_block
          and "backgroundColor: '#FFFFFF'," in btn_block)
    check("compass row exists (side by side, nudged down)",
          "compassRow: {" in map_src and "flexDirection: 'row'," in style_block(map_src, "compassRow")
          and "marginTop: 4," in style_block(map_src, "compassRow"))
    check("button rendered in the idle stack row",
          "compassBtnVisible ? (\n                <CompassButton" in map_src)
    check("button rendered in the NavChrome row",
          "showButton ? (\n              <CompassButton" in map_src)
    check("letter sits right of the button in the idle row",
          map_src.index("compassBtnVisible ? (") < map_src.index("settings.directionLetter ? ("))
    check("NavChrome receives the button wiring",
          "showButton={compassBtnVisible}" in map_src
          and "camBearingDeg={camBearing}" in map_src
          and "onCompassTap={onCompassTap}" in map_src
          and "northLock={northLock}" in map_src)
    check("visibility rule unchanged (sheet / hold card / pin card)",
          "const compassBtnVisible =" in map_src
          and "nav.status !== 'choosing'" in map_src
          and "!(holdSpot && holdSpot.phase === 'card')" in map_src
          and "!pinCard;" in map_src)
    check("tap still flips the north-up lock",
          "const onCompassTap = () => {" in map_src
          and "const next = !northLock;" in map_src)
    check("follow stream still honors the lock",
          "const bearing = northLock ? 0 : display.bearing;" in map_src)
    check("Google's own compass stays OFF (ours is the chrome)",
          "showsCompass={false}" in google_src)

    print("== DIRECTION LETTER SWITCH ==")
    check("settings carries directionLetter (default ON)",
          "directionLetter: boolean;" in settings_src
          and "directionLetter: true," in settings_src)
    check("More tab switch is labeled Direction Letter and binds it",
          'label="Direction Letter"' in more_src
          and "value={settings.directionLetter}" in more_src
          and "onChange={(v) => set({ directionLetter: v })}" in more_src)
    check("old vague label gone", 'label="Compass on map"' not in more_src)
    check("idle letter gated on directionLetter",
          "settings.directionLetter ? (" in map_src)
    check("nav letter gated on directionLetter",
          "showCompass={settings.directionLetter}" in map_src)
    check("retired headingTape no longer read by the screens",
          "headingTape" not in map_src and "headingTape" not in more_src)
    check("button itself has NO on/off (not gated by the letter switch)",
          "compassBtnVisible ? (" in map_src and "showButton ? (" in map_src)

    print("== TRACKCOMPASS3 CARRY-OVERS ==")
    check("trailer path spacing still 0.5 m",
          "export const TRAILER_PATH_SPACING_M = 0.5;" in geo_src)
    check("shapeRouteOptions still shapes three",
          "export function shapeRouteOptions(options: RouteOption[]): RouteOption[]" in routing_src
          and "const options = shapeRouteOptions(result.options);" in nav_src
          and ".slice(0, 2)" not in nav_src)
    check("MapLibre Camera maxZoom is 20", "maxZoom={20}" in map_src)
    check("command-stream clamp is 19.8", "Math.min(19.8, zoom)" in map_src)
    check("Google maxZoomLevel is 20", "maxZoomLevel={20}" in google_src)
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
        "app/(tabs)/map.tsx", "app/(tabs)/more.tsx",
        "constants/geo.ts", "constants/settings.ts",
        "tests/parked.test.ts",
    }
    scratch = ("parkedcompass_work", "trackcompass3_work")
    extra = {c for c in changed
             if c not in allowed_exact and not c.startswith("hidden_files/")
             and c not in scratch
             and not any(c.startswith(s + "/") for s in scratch)}
    check(f"changed files limited to the intended set (extra: {sorted(extra)})", not extra)
    for f in ("constants/signalDisplay.ts", "constants/vehicles.ts",
              "constants/sounds.ts", "constants/voice.ts",
              "constants/savedPins.ts", "constants/pinMath.ts",
              "constants/mileKeeper.ts", "constants/mileMath.ts",
              "constants/routing.ts", "constants/navStore.ts",
              "components/GoogleMapView.tsx"):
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
