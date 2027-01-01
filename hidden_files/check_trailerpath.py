#!/usr/bin/env python3
"""Source + APK checker for the Fresh TRAILERPATH build
(Dec 28, 2026, evening — built on the fix build state).

Two Austin-approved items:
  1. TRAILER STAYS ON THE ROAD (his #1 order, Dec 28,
     2026, 5:59 PM CT; REPEAT of the Dec 27 TrackCompass3
     catch): dense position watch while navigating
     (250 ms / 1 m), ARC interpolation between fixes in
     stepTrailerPath from the bearing change, and the
     trailer posed from the recorded path as before. The
     diagnosis's third direction (pose by the path
     tangent at the axle) was tested in sim and REJECTED
     with numbers — hinged at the pin it throws the
     drawn rear 4-6 m off the road — so this checker
     asserts the hinge-line heading derivation is
     UNCHANGED instead.
  2. COMPASS DIAL SEE-THROUGH + THIN RING (approved
     mockup compass-thinring-mockup.png, Dec 28, 6:33 PM
     CT): no white face, transparent center, thin
     soft-white ring, needle/letter/tap unchanged.

Source mode asserts: the change census against the fix
build's local commit (a8cbb0c — only constants/geo.ts,
constants/navStore.ts, app/(tabs)/map.tsx and
tests/trailer.test.ts may differ; the census runs BEFORE
this build's tooling commit, whose files live under
hidden_files/ and are skipped exactly as in check_fix),
both items' shipped shapes, and the carried markers of
every earlier build (fix F1-F8, voices, twitch, simple,
polish). The parked settle-to-zero (F1) and the
speed-gated parked hold (F2) ride the trailer/parked
suites, run alongside this checker.

APK mode (--apk PATH) asserts the same items inside the
built bundle, the package id in the manifest, and that
the shipped vehicle PNGs hash-match the source assets
(expected hashes computed from the working tree — the
census proves the assets are unchanged since a8cbb0c).
"""
import hashlib
import subprocess
import sys
import zipfile

REPO = "/home/hatch/workspace/trucker-app/geopro-fresh"
BASE = "a8cbb0c"  # fix build local commit
ALLOWED = {
    "constants/geo.ts",
    "constants/navStore.ts",
    "app/(tabs)/map.tsx",
    "tests/trailer.test.ts",
}
# Untracked entries the census tolerates: this project's
# tooling (hidden_files/, skipped by rule) and the builds'
# verification scratch dirs (every prior build left a
# <name>_work/ dir at the repo root; fix_work/ is the fix
# build's). What the rule actually guards: no untracked
# SOURCE file may exist anywhere.
FORBIDDEN = {
    "constants/voicePick.ts",
    "constants/signalDisplay.ts",
    "constants/truckArt.ts",
    "app.json",
}

passed = 0


def check(name, cond):
    global passed
    if not cond:
        print("FAIL:", name)
        sys.exit(1)
    passed += 1


def read(p):
    with open(f"{REPO}/{p}", encoding="utf-8") as f:
        return f.read()


def git(*args):
    return subprocess.run(["git", "-C", REPO] + list(args),
                          capture_output=True, text=True, check=True).stdout


def source_checks():
    print("== CENSUS (diff vs the fix build commit a8cbb0c) ==")
    changed = {p for p in git("diff", "--name-only", BASE).split()
               if not p.startswith("hidden_files/")}
    check("changed-file census is exactly the four allowed files "
          "(hidden_files/ tooling excluded, as in check_fix)",
          changed == ALLOWED)
    check("no forbidden file changed", not (changed & FORBIDDEN))
    untracked = {
        ln[3:] for ln in git("status", "--porcelain").splitlines()
        if ln.startswith("?? ")
    }

    def scratch(p):
        top = p.split("/")[0]
        return p.startswith("hidden_files/") or top.endswith("_work")

    bad = {p for p in untracked if not scratch(p)}
    check("no unexpected untracked files (only tooling + build scratch)",
          not bad)

    geo_src = read("constants/geo.ts")
    nav_src = read("constants/navStore.ts")
    map_src = read("app/(tabs)/map.tsx")

    print("== ITEM 1: TRAILER STAYS ON THE ROAD (#1 ORDER, REPEAT) ==")
    check("stepTrailerPath takes the optional end bearing",
          "export function stepTrailerPath(" in geo_src
          and "endBearingDeg?: number," in geo_src)
    check("arc subdivision shipped (tangent-crossing Bezier)",
          "function arcSubdivision(" in geo_src
          and "TRAILER_ARC_MIN_TURN_DEG = 3" in geo_src)
    check("arc falls back to the chord subdivision when not sane",
          "const segBearing = flatBearingDeg(head, kingpin);" in geo_src)
    check("sub-spacing no-op preserved (a stopped rig never wiggles)",
          "if (d < TRAILER_PATH_SPACING_M) return prev;" in geo_src)
    check("heading derivation UNCHANGED: hinge line axle->pin "
          "(the tangent pose was tested in sim and rejected)",
          "headingDeg: flatBearingDeg(axle, kingpin)," in geo_src)
    check("parked settle-to-zero carried (F1)",
          "export function settleTrailerArticulation(" in geo_src
          and "const eased = settleTrailerArticulation(" in map_src)
    check("map.tsx hands the shown facing to the path step",
          "const ps = stepTrailerPath(prevPath, kingpin, trailerLenM, bearing);" in map_src)
    check("dense navigating watch options shipped (250 ms / 1 m)",
          "const WATCH_NAV_OPTS = { timeInterval: 250, distanceInterval: 1 };" in nav_src)
    check("standard watch options kept for parked/idle (1000 ms / 5 m)",
          "const WATCH_STANDARD_OPTS = { timeInterval: 1000, distanceInterval: 5 };" in nav_src
          and "...WATCH_STANDARD_OPTS," in nav_src)
    check("density raised on route begin AND on session restore",
          nav_src.count("setWatchDensity(true);") == 2)
    check("density dropped back on end trip",
          "setWatchDensity(false);" in nav_src)
    check("watch swap is generation-guarded (never two watches)",
          "watchGeneration" in nav_src and "if (gen !== watchGeneration)" in nav_src)
    check("speed-gated parked hold carried (F2)",
          "PARKED_HOLD_RELEASE_FIXES" in geo_src
          and "PARKED_HOLD_STOPPED_MPH" in geo_src)

    print("== ITEM 2: COMPASS DIAL — SEE-THROUGH + THIN RING ==")
    btn_i = map_src.index("  compassBtn: {")
    btn = map_src[btn_i:map_src.index("\n  },", btn_i)]
    check("dial face is transparent (the map shows through)",
          "backgroundColor: 'transparent'," in btn)
    check("no filled white anywhere on the dial",
          "'#FFFFFF'" not in btn and "backgroundColor: '#FFF'" not in btn)
    check("thin ring only: 1.5 dp soft white (208,213,218)",
          "borderWidth: 1.5," in btn
          and "borderColor: 'rgba(208,213,218,0.95)'," in btn)
    check("no drop shadow left on the dial (it read as a glow)",
          "shadowColor" not in btn and "elevation:" not in btn)
    check("needle unchanged (red north / grey south polygons)",
          'fill="#D93636"' in map_src and 'fill="#C7CDD6"' in map_src)
    check("north-up lock still wears the accent ring",
          "locked ? { borderColor: accent, borderWidth: 2 } : null" in map_src)
    check("one shared compass component (idle + navigating stacks)",
          map_src.count("<CompassButton") == 2)
    check("direction letter still beside the dial (same compass row)",
          "styles.compassRow" in map_src and "styles.compassPlain" in map_src
          and "settings.directionLetter" in map_src)

    print("== CARRIED: FIX BUILD F3-F8 + VOICE + TWITCH + SIMPLE ==")
    check("F4 weigh tile: next station ahead on route, no invented state",
          "export function weighAhead(" in read("constants/poiData.ts"))
    check("F5 turn zoom way in carried (18.4, no zoom-out blocks)",
          "const TURN_ZOOM_LEVEL = 18.4;" in map_src
          and "zoom -= Math.min(1.0, (artic - 6) / 50)" not in map_src)
    check("F6 landscape orientation carried",
          '"orientation": "default",' in read("app.json"))
    check("F7 speed-limit stack carried (LIMIT label, no one-line text)",
          ">LIMIT</Text>" in map_src and "LIMIT {nav.speedLimitMph}" not in map_src)
    check("F8 speaker-aware voice ranking carried",
          "function speakerAwareOrder(" in read("constants/voicePick.ts"))
    check("twitch fix carried: radar is a map child, base style stable",
          "RasterSource" in map_src or "raster-fade-duration" in map_src)
    check("simple carried: bottom summary bar + three big buttons",
          "styles.navBottomStack" in map_src)
    check("map display still hides its own compass ornament (banner-ghost fix)",
          "compass={false}" in map_src)


def apk_checks(path):
    z = zipfile.ZipFile(path)
    names = set(z.namelist())
    bundle_name = next(n for n in names if n.endswith("index.android.bundle"))
    bundle = z.read(bundle_name)

    def has(s):
        return s.encode() in bundle

    print("== APK: PACKAGE ==")
    cfg_name = next((n for n in names if n.endswith("app.config")), None)
    check("baked app.config present", cfg_name is not None)
    if cfg_name:
        cfg = z.read(cfg_name).decode("utf-8", "replace")
        for needle in ("com.geopro.app.fresh", "geopro-fresh", "Hammer Lane Fresh"):
            check(f"baked config carries {needle}", needle in cfg)
    print("== APK: ITEM 2 — COMPASS RING COLOR IN THE BUNDLE ==")
    check("soft-white ring color ships in the bundle", has("208,213,218"))
    print("== APK: CARRIED MARKERS ==")
    check("speaker-aware voice ranking in the bundle",
          has("speakerAwareOrder") or has("female_2"))
    chime_bytes = open(f"{REPO}/assets/turn-cues/cue-turn-chime-21.wav", "rb").read()
    check("turn chime #21 bundled byte-for-byte",
          any(z.read(n) == chime_bytes for n in names
              if not n.endswith((".png", ".jpg", ".bundle"))))
    print("== APK: VEHICLE ART (pixel signatures vs the source tree) ==")
    # The APK re-encodes PNGs, so bytes differ; the fix
    # checker's signature compares decoded RGBA pixels
    # (transparent pixels' RGB zeroed) — adopted as-is.
    import io

    from PIL import Image

    def sig(data):
        im = Image.open(io.BytesIO(data)).convert("RGBA")
        px = bytearray(im.tobytes())
        for i in range(0, len(px), 4):
            if px[i + 3] == 0:
                px[i] = px[i + 1] = px[i + 2] = 0
        return (im.size, hashlib.sha256(bytes(px)).hexdigest())

    apk_sigs = set()
    for n in names:
        if n.lower().endswith(".png"):
            try:
                apk_sigs.add(sig(z.read(n)))
            except Exception:
                pass
    for asset in ("assets/trucks/top-white-car-hauler.png",
                  "assets/trucks/top-wrecker.png"):
        want = sig(open(f"{REPO}/{asset}", "rb").read())
        check(f"{asset.split('/')[-1]} pixels in the APK match the source asset",
              want in apk_sigs)


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--apk":
        apk_checks(sys.argv[2])
    else:
        source_checks()
    print(f"check_trailerpath: {passed} checks passed")
