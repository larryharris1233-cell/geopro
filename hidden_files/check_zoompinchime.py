#!/usr/bin/env python3
"""ZOOM + PUSH-AND-HOLD + CHIME build checker (Dec 27, 2026)
— modeled on check_natural.py.

Austin approved the recap and said "Start" (Dec 27, 2026,
6:58 PM CT). Exactly three items:

  1. CLOSER ZOOM — both displays' caps up (MapLibre
     Camera maxZoom 18 -> 20, Google maxZoomLevel 20),
     the shared command-stream clamp 17.8 -> 19.8 (the
     standing 0.2 margin under the display cap). Truck
     art NOT resized.
  2. PUSH-AND-HOLD — the old app's hold-to-route at his
     corrected timing: native long-press (~500 ms)
     starts a composed hold, a ~500 ms timer completes
     it (~1 s total), a drag/pinch during the composed
     half cancels it; the card asks "Navigate here" /
     "Pin this spot". Navigate goes through the existing
     planTrip. Pins PERSIST (AsyncStorage
     geopro-fresh/savedpins/v1, loaded at boot) until he
     routes to one (consumes it) or removes it. Pinch /
     Resume logic untouched.
  3. TURN CHIME #21 — the signal CLICK is removed
     entirely (calls, player, bundled wavs); the spoken
     at-turn instruction is followed, on its own
     completion, by chime #21 exactly once (his pick:
     the classic ding-dong). Signal LIGHTS unchanged.

SOURCE mode (default) proves, from the shipped files:
the zoom values on both displays + the clamp; the
long-press wiring on both displays into the one
startHold handler; the 500 ms composed timer; the card
strings; planTrip as the route entry; the pin store +
boot load; the pinch bookkeeping lines VERBATIM (the
frozen logic); the click's total absence; the chime
file byte-identical to Austin's approved sample; the
hands-off census (assets/trucks byte-for-byte vs HEAD;
geo.ts / signalDisplay.ts / vehicles.ts untouched;
changed files limited to the intended set).

APK mode (--apk <path>) proves, from inside the APK:
the baked config is this app; the truck-asset census
matches the Natural build's (334/341, the standing 7
unreferenced absent); the bundle carries the opening
line and the new card strings; the chime wav is
bundled byte-for-byte; the removed blinker wavs are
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
GOALS = Path("/home/hatch/workspace/goals/geopro-trucker-app/hidden_files")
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
    voice_src = read("constants/voice.ts")
    sounds_src = read("constants/sounds.ts")
    layout_src = read("app/_layout.tsx")

    print("== CLOSER ZOOM ==")
    check("MapLibre Camera maxZoom is 20", "maxZoom={20}" in map_src)
    check("MapLibre Camera maxZoom 18 gone", "maxZoom={18}" not in map_src)
    check("command-stream clamp is 19.8", "Math.min(19.8, zoom)" in map_src)
    check("old 17.8 clamp gone", "Math.min(17.8" not in map_src)
    check("Google maxZoomLevel is 20", "maxZoomLevel={20}" in google_src)
    check("zoom floor unchanged (11.5)", "Math.max(11.5, Math.min(19.8, zoom))" in map_src)

    print("== PUSH-AND-HOLD ==")
    check("MapLibre onLongPress wired to startHold",
          "onLongPress={(e) =>" in map_src and "e.nativeEvent.lngLat[1]" in map_src)
    check("Google display receives onLongPress={startHold}",
          "onLongPress={startHold}" in map_src)
    check("GoogleMapView MapView onLongPress feeds the prop",
          "onLongPress={(e) =>" in google_src and "e.nativeEvent.coordinate.latitude" in google_src)
    check("composed hold timer is 500 ms", "}, 500);" in map_src)
    check("hold hint chip string", "Keep holding…" in map_src)
    check("card asks Navigate here", "Navigate here" in map_src)
    check("card asks Pin this spot", "Pin this spot" in map_src)
    check("pin card offers Route to pin", "Route to pin" in map_src)
    check("pin card offers Remove pin", "Remove pin" in map_src)
    check("Navigate goes through planTrip (hold- id)",
          "void planTrip({" in map_src and "`hold-${coord.latitude.toFixed(6)}" in map_src)
    check("pressed spot marker on MapLibre", "styles.holdDot" in map_src)
    check("saved pin markers on MapLibre", "savedPins.map((p)" in map_src)
    check("pressed spot marker on Google", "pendingCoord ? (" in google_src)
    check("saved pin markers on Google with onPress",
          "savedPins.map((p)" in google_src and "onPress={() => onPinPress(p)}" in google_src)
    check("drag cancels a composing hold (40 m gate)",
          "haversineM(gestureCenter, composing.center) > 40" in map_src)

    print("== PIN PERSISTENCE ==")
    pins_src = read("constants/savedPins.ts")
    pinmath_src = read("constants/pinMath.ts")
    check("pin store key", "geopro-fresh/savedpins/v1" in pins_src)
    check("pin store loads/adds/removes/renames",
          all(s in pins_src for s in ("loadSavedPins", "addSavedPin", "removeSavedPin", "renameSavedPin")))
    check("pin store writes through AsyncStorage", "AsyncStorage.setItem" in pins_src)
    check("pins load at boot", "await loadSavedPins();" in layout_src)
    check("pinMath is pure (no AsyncStorage / react imports)",
          "async-storage" not in pinmath_src and "from 'react'" not in pinmath_src
          and "import" not in pinmath_src)
    check("routing to a pin consumes it",
          "removeSavedPin(pin.id);\n    navigateToCoord(" in map_src)
    check("reverse geocode upgrades pin names", "reverseGeocode(coord)" in map_src
          and "renameSavedPin(pin.id, r.name, r.detail)" in map_src)

    print("== PINCH / RESUME FROZEN (verbatim lines) ==")
    check("pinch hold line verbatim",
          "userZoomRef.current = { zoom: vs.zoom, until: Date.now() + 60000 };" in map_src)
    check("pinch threshold line verbatim",
          "if (Math.abs(vs.zoom - cmd.zoom) > 0.2) {" in map_src)
    check("Resume clears the hold as before",
          "userZoomRef.current = null;\n            setFollowing(true);" in map_src)

    print("== TURN CHIME #21 / CLICK REMOVED ==")
    check("playSignalClick gone from sounds.ts", "playSignalClick" not in sounds_src)
    check("playSignalClick gone from map.tsx", "playSignalClick" not in map_src)
    check("blinker players gone from sounds.ts",
          "blinkerTick" not in sounds_src and "blinkerTock" not in sounds_src)
    check("blinker-tick.wav deleted", not (ROOT / "assets/turn-cues/blinker-tick.wav").exists())
    check("blinker-tock.wav deleted", not (ROOT / "assets/turn-cues/blinker-tock.wav").exists())
    check("playTurnChime in sounds.ts", "export function playTurnChime()" in sounds_src)
    check("chime asset required by sounds.ts", "cue-turn-chime-21.wav" in sounds_src)
    chime_in_tree = ROOT / "assets/turn-cues/cue-turn-chime-21.wav"
    check("chime asset present in tree", chime_in_tree.exists())
    if chime_in_tree.exists():
        check("chime asset byte-identical to Austin's approved #21",
              hashlib.sha256(chime_in_tree.read_bytes()).hexdigest()
              == hashlib.sha256(CHIME_SOURCE.read_bytes()).hexdigest())
    check("at-turn rung speaks with the chime onDone",
          "speak(m.step.instruction, { onDone: () => playTurnChime() })" in nav_src)
    check("voice.ts sequences onDone off the utterance",
          "onDone: finish, onError: finish" in voice_src)
    check("arrival horn untouched", "playArrivalHorn" in nav_src and "playArrivalHorn" in sounds_src)
    check("opening line untouched", 'speak("Drive safe. Let\'s roll.")' in nav_src)
    check("signal step machine still runs (lights unchanged)",
          "step = (step + 1) % 4;" in map_src and "setSignalStep(step);" in map_src)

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
        "app/(tabs)/map.tsx", "app/_layout.tsx", "components/GoogleMapView.tsx",
        "constants/geocode.ts", "constants/sounds.ts", "constants/voice.ts",
        "constants/navStore.ts", "constants/pinMath.ts", "constants/savedPins.ts",
        "tests/pins.test.ts",
        "assets/turn-cues/cue-turn-chime-21.wav",
        "assets/turn-cues/blinker-tick.wav", "assets/turn-cues/blinker-tock.wav",
    }
    extra = {c for c in changed
             if c not in allowed_exact and not c.startswith("hidden_files/")}
    check(f"changed files limited to the intended set (extra: {sorted(extra)})", not extra)
    for f in ("constants/geo.ts", "constants/signalDisplay.ts", "constants/vehicles.ts",
              "constants/settings.ts", "constants/mileKeeper.ts", "constants/mileMath.ts"):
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

    # The chime rides in the APK byte-for-byte; the
    # removed blinker wavs are nowhere in it.
    chime_bytes = (ROOT / "assets/turn-cues/cue-turn-chime-21.wav").read_bytes()
    # The blinker bytes come from the PRE-BUILD base
    # (a6aeb8a, the Natural commit): this step's own
    # commit already deleted them, so HEAD has no copy
    # to compare against. (First run of this checker
    # read HEAD, got 0 bytes, and failed both checks
    # spuriously — the direct rescan against a6aeb8a's
    # 7,100-byte wavs found neither anywhere in the APK.)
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
        check("bundle carries Route to pin", carries("Route to pin"))
        check("bundle carries the pin store key", carries("geopro-fresh/savedpins/v1"))
        check("bundle carries the IFTA delete label", carries("Delete This Quarter"))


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
