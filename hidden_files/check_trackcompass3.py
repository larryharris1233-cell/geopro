#!/usr/bin/env python3
"""TRAILER TRACKING + COMPASS BUTTON + THREE ROUTES
build checker (Dec 27, 2026) — modeled on
check_zoompinchime.py.

Austin approved the recap and said "Start" (Dec 27,
2026, 8:31 PM CT). Exactly three items:

  1. TRAILER TRACKING — his 7:08 PM field catch on the
     Natural build: through a right turn the trailer
     came out drawn over the FIELD, off the grey road.
     The pursuit trailer step (re-seat the axle from the
     current pose toward the new pin, per fix) chords
     across tight corners — at street-corner radii at or
     under the kingpin-to-axle length its steady-state
     circle stops existing. The pose now derives from a
     RECORDED fifth-wheel path (constants/geo
     stepTrailerPath): the axle retraces the ground the
     pin traveled. Natural art/geometry, the 90 deg
     clamp, draw order, per-rig pin fractions untouched;
     the pursuit functions remain in geo.ts (the test
     suite's control drives them).
  2. COMPASS BUTTON — Google-style (his 7:59 PM
     screenshots; behavior set 8:00 PM): round white
     button, red/white needle showing the map's real
     bearing, right side above the nine-dots. Tap =
     north-up LOCK (the follow stream commands bearing
     0 until tapped again; no course-up creep). Hidden
     under the route sheet / pin card. Google's own
     compass stays off (showsCompass false) — this is
     our chrome on both displays.
  3. THREE ROUTE OPTIONS — his 8:30 PM ruling
     (supersedes the Dec 25 two-option cap): the sheet
     shows three cards every time; engines already ask
     for alternates (Google computeAlternativeRoutes,
     Valhalla alternates: 2); shapeRouteOptions ranks,
     caps at 3, and MIRRORS the second route into the
     third slot when only two distinct routes come back
     (his "show same map") — never a fabricated route.

SOURCE mode proves, from the shipped files: the path
model's presence and wiring (map.tsx steps the path,
clamp still applied, pursuit no longer called); the
compass state, lock line, tap handler, needle, Google
heading report; shapeRouteOptions + navStore's use of
it and the old cap's absence; the ZoomPinChime
carry-overs (zoom caps, hold wiring, chime, click
absence); the pinch lines VERBATIM; the hands-off
census (assets/trucks byte-for-byte vs HEAD; changed
files limited to the intended set).

APK mode (--apk <path>) proves, from inside the APK:
the baked config is this app; the truck-asset census
matches the standing 334/341; the bundle carries the
opening line and the standing strings; the chime wav
is bundled byte-for-byte; the removed blinker wavs are
NOWHERE in the APK.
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
CHIME_SOURCE = Path("/home/hatch/workspace/trucker-app/chimes/turn-chime-21-dingdong-classic.wav")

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


def source_checks():
    map_src = read("app/(tabs)/map.tsx")
    google_src = read("components/GoogleMapView.tsx")
    nav_src = read("constants/navStore.ts")
    routing_src = read("constants/routing.ts")
    geo_src = read("constants/geo.ts")

    print("== TRAILER TRACKING (path-following trailer) ==")
    check("geo.ts exports the path model",
          "export function initTrailerPathState(" in geo_src
          and "export function stepTrailerPath(" in geo_src)
    check("path spacing is 0.5 m",
          "export const TRAILER_PATH_SPACING_M = 0.5;" in geo_src)
    check("axle seated on the recorded path (arc-length walk)",
          "const target = headDist - trailerLenM;" in geo_src)
    check("pursuit model retained in geo.ts (test control)",
          "export function stepTrailerModel(" in geo_src)
    check("map.tsx steps the path model",
          "stepTrailerPath(prevPath, kingpin, trailerLenM)" in map_src)
    check("map.tsx inits the path model on re-seat",
          "initTrailerPathState(kingpin, bearing, trailerLenM)" in map_src)
    check("map.tsx no longer calls the pursuit step",
          "stepTrailerModel(" not in map_src and "initTrailerState(" not in map_src)
    check("path ref declared + cleared with the trailer state",
          "const trailerPathRef = useRef<TrailerPathState | null>(null);" in map_src
          and "trailerPathRef.current = null;" in map_src)
    check("articulation clamp still runs on the derived pose",
          "t = clampTrailerArticulation(t, bearing, trailerLenM);" in map_src)

    print("== COMPASS BUTTON ==")
    check("northLock state", "const [northLock, setNorthLock] = useState(false);" in map_src)
    check("follow stream honors the lock",
          "const bearing = northLock ? 0 : display.bearing;" in map_src)
    check("tap handler present", "const onCompassTap = () => {" in map_src)
    check("button rendered with needle rotation",
          "styles.compassBtn" in map_src and "rotate: `${-camBearing}deg`" in map_src)
    check("needle is red over light (Google-style)",
          'points="13,1.5 17.5,13 8.5,13" fill="#D93636"' in map_src
          and 'points="13,24.5 17.5,13 8.5,13" fill="#C7CDD6"' in map_src)
    check("button placement (right edge, above nine-dots)",
          "right: 10," in map_src and "bottom: 74," in map_src)
    check("gesture bearing feeds the needle (MapLibre)",
          "if (typeof vs.bearing === 'number')" in map_src
          and "setCamBearing(wrapDeg(vs.bearing));" in map_src)
    check("Google reports settled camera heading",
          "onCameraHeading(cam.heading)" in google_src
          and "onCameraHeading={(deg) => setCamBearing(wrapDeg(deg))}" in map_src)
    check("Google's own compass stays OFF (ours is the chrome)",
          "showsCompass={false}" in google_src)

    print("== THREE ROUTE OPTIONS ==")
    check("shapeRouteOptions exported from routing.ts",
          "export function shapeRouteOptions(options: RouteOption[]): RouteOption[]" in routing_src)
    check("cap is three", "const shaped = ranked.slice(0, 3);" in routing_src)
    check("mirror pads from the second route",
          "shaped.push(shaped[Math.min(1, shaped.length - 1)]);" in routing_src)
    check("navStore shapes through the helper",
          "const options = shapeRouteOptions(result.options);" in nav_src)
    check("old two-option cap gone", ".slice(0, 2)" not in nav_src)
    check("engines ask for alternates (Google)",
          "computeAlternativeRoutes: true" in routing_src)
    check("engines ask for alternates (Valhalla)",
          "alternates: 2" in routing_src)
    check("sheet renders every option row",
          "nav.routeOptions.map((opt, i) => {" in map_src)

    print("== ZOOM + HOLD + CHIME CARRY-OVERS ==")
    check("MapLibre Camera maxZoom is 20", "maxZoom={20}" in map_src)
    check("command-stream clamp is 19.8", "Math.min(19.8, zoom)" in map_src)
    check("Google maxZoomLevel is 20", "maxZoomLevel={20}" in google_src)
    check("long-press wiring intact (both displays)",
          "onLongPress={startHold}" in map_src and "onLongPress={(e) =>" in google_src)
    sounds_src = read("constants/sounds.ts")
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
        "app/(tabs)/map.tsx", "components/GoogleMapView.tsx",
        "constants/geo.ts", "constants/routing.ts", "constants/navStore.ts",
        "tests/trailer.test.ts",
    }
    extra = {c for c in changed
             if c not in allowed_exact and not c.startswith("hidden_files/")}
    check(f"changed files limited to the intended set (extra: {sorted(extra)})", not extra)
    for f in ("constants/signalDisplay.ts", "constants/vehicles.ts",
              "constants/settings.ts", "constants/mileKeeper.ts",
              "constants/mileMath.ts", "constants/sounds.ts",
              "constants/voice.ts", "constants/savedPins.ts",
              "constants/pinMath.ts"):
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
