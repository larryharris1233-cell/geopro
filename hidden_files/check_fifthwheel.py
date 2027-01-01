#!/usr/bin/env python3
"""FIFTH WHEEL step census.

Source mode (no args):
- the lamp tree (assets/trucks/lamps/**) is byte-identical
  to the pre-change manifest — Clean Sweep layers untouched;
  picker + Pac-Man arts byte-identical too;
- the 32 driving arts differ from git HEAD ONLY by the
  defringe: alpha may change solely where the old alpha was
  a <=12 speck, and RGB may change solely in the
  semi-transparent band or the outer 2 px solid rim;
- the fifth-wheel wiring is present: the trailer model +
  banner ramp in constants/geo, the kingpin table in
  constants/vehicles, the two-unit TruckMarker + trailer
  bearing + ramp in the map screen, keep-awake in the root
  layout;
- the turn bell is GONE (no playTurnBell anywhere, no
  turnChime setting, no "Bell at the turn" row) while the
  signal click and the arrival horn remain.

APK mode (arg = apk path):
- baked config read from inside (package / slug / name);
- every source truck asset matched inside by pixel hash —
  lamps included, so the in-APK lamp census equals the
  Clean Sweep census, and the defringed arts match their
  new pixels;
- the JS bundle no longer carries "Bell at the turn" and
  still carries the horn row + Mile Keeper strings.
"""
import hashlib
import io
import os
import subprocess
import sys
import zipfile

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
fails = []


def expect(label, cond, detail=""):
    if cond:
        print(f"OK {label}")
    else:
        fails.append(f"{label} {detail}")
        print(f"FAIL {label} {detail}")


def read(rel):
    with open(os.path.join(ROOT, rel)) as f:
        return f.read()


def md5_bytes(data: bytes) -> str:
    return hashlib.md5(data).hexdigest()


def source_checks():
    # --- manifest census ---
    manifest = {}
    for line in read("hidden_files/fifthwheel_work/trucks-md5-before.txt").splitlines():
        parts = line.split()
        if len(parts) == 2:
            manifest[parts[1].lstrip("./")] = parts[0]
    lamp_bad, other_bad, arts = [], [], []
    for rel, want in sorted(manifest.items()):
        path = os.path.join(ROOT, rel)
        if not os.path.exists(path):
            lamp_bad.append(rel + " MISSING")
            continue
        now = md5_bytes(open(path, "rb").read())
        if "/lamps/" in rel:
            if now != want:
                lamp_bad.append(rel)
        elif os.path.basename(rel).startswith(("top-", "bobtail-")):
            arts.append(rel)
        else:
            if now != want:
                other_bad.append(rel)
    expect("lamp tree byte-identical to pre-change manifest (229 files)",
           not lamp_bad, str(lamp_bad[:5]))
    expect("picker + Pac-Man arts byte-identical", not other_bad, str(other_bad))
    expect("32 driving arts present for defringe census", len(arts) == 32,
           f"got {len(arts)}")

    # --- defringe discipline vs git HEAD ---
    for rel in arts:
        old = subprocess.run(
            ["git", "show", f"HEAD:{rel}"], cwd=ROOT, capture_output=True
        ).stdout
        if not old:
            expect(f"{rel} git HEAD copy", False, "missing")
            continue
        a_old = np.array(Image.open(io.BytesIO(old)).convert("RGBA")).astype(int)
        a_new = np.array(
            Image.open(os.path.join(ROOT, rel)).convert("RGBA")
        ).astype(int)
        if a_old.shape != a_new.shape:
            expect(f"{rel} shape unchanged", False, f"{a_old.shape} -> {a_new.shape}")
            continue
        alpha_old = a_old[..., 3]
        alpha_new = a_new[..., 3]
        alpha_diff = alpha_old != alpha_new
        ok_alpha = not alpha_diff.any() or (
            (alpha_old[alpha_diff] <= 12) & (alpha_new[alpha_diff] == 0)
        ).all()
        solid = alpha_old >= 250
        dist_in = ndimage.distance_transform_edt(solid)
        band = (alpha_old > 0) & (~solid)
        allowed = band | (solid & (dist_in <= 2))
        rgb_diff = (np.abs(a_old[..., :3] - a_new[..., :3]).max(axis=-1) > 0)
        ok_rgb = not (rgb_diff & ~allowed).any()
        expect(f"{rel} defringe-only changes", bool(ok_alpha and ok_rgb),
               f"alpha_ok={ok_alpha} rgb_ok={ok_rgb}")

    # --- feature wiring ---
    geo = read("constants/geo.ts")
    expect("geo carries the trailer model",
           "stepTrailerModel" in geo and "TrailerState" in geo)
    expect("geo carries the banner ramp",
           "bannerArrowOpacity" in geo and "BANNER_ARROW_FULL_MI" in geo)
    veh = read("constants/vehicles.ts")
    expect("vehicles carries the kingpin table",
           "TRUCK_KINGPIN_FRAC" in veh and "truckKingpinFrac" in veh)
    maptsx = read("app/(tabs)/map.tsx")
    expect("map steps the trailer + passes trailerBearing",
           "stepTrailerModel(" in maptsx and "trailerBearing={display.trailerBearing}" in maptsx)
    expect("map renders the two-unit split",
           "trailerBoxLeft" in maptsx and "rigImage" in maptsx)
    expect("banner arrow uses the ramp, no blink props",
           "bannerArrowOpacity(m.distanceMi)" in maptsx and "blinkWindow" not in maptsx)
    expect("camera pulls back with articulation",
           "articulationDeg" in maptsx and "(artic - 6) / 50" in maptsx)
    expect("tail blink rides the chase's outer lamp",
           "idx === seqLamps.length - 1" in maptsx)
    layout = read("app/_layout.tsx")
    expect("root layout holds the screen awake",
           "useKeepAwake" in layout and "expo-keep-awake" in layout)
    nav = read("constants/navStore.ts")
    snd = read("constants/sounds.ts")
    expect("turn bell call + player removed",
           "playTurnBell" not in nav and "playTurnBell" not in snd
           and "cue-bell" not in snd)
    expect("signal click + arrival horn remain",
           "playSignalClick" in snd and "playArrivalHorn" in snd)
    st = read("constants/settings.ts")
    more = read("app/(tabs)/more.tsx")
    expect("turnChime setting + More row removed",
           "turnChime:" not in st and "turnChime" not in more
           and "Bell at the turn" not in more)


def sig(data: bytes):
    im = Image.open(io.BytesIO(data)).convert("RGBA")
    px = bytearray(im.tobytes())
    for i in range(0, len(px), 4):
        if px[i + 3] == 0:
            px[i] = px[i + 1] = px[i + 2] = 0
    return (im.size, hashlib.sha256(bytes(px)).hexdigest())


def apk_checks(path):
    z = zipfile.ZipFile(path)
    names = z.namelist()
    cfg_name = next((n for n in names if n.endswith("app.config")), None)
    expect("baked app.config present", cfg_name is not None)
    if cfg_name:
        cfg = z.read(cfg_name).decode("utf-8", "replace")
        for needle in ("com.geopro.app.fresh", "geopro-fresh", "Hammer Lane Fresh"):
            expect(f"baked config carries {needle}", needle in cfg)

    apk_sigs = {}
    for n in names:
        if n.lower().endswith(".png"):
            try:
                apk_sigs.setdefault(sig(z.read(n)), []).append(n)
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
    base = os.path.join(ROOT, "assets/trucks")
    for dirpath, _, files in os.walk(base):
        for f in sorted(files):
            if not f.endswith(".png"):
                continue
            total += 1
            s = sig(open(os.path.join(dirpath, f), "rb").read())
            if s in apk_sigs:
                matched += 1
            else:
                misses.append(os.path.relpath(os.path.join(dirpath, f), ROOT))
    expect(f"truck assets matched in APK {matched}/{total}",
           set(misses) == UNREFERENCED, f"misses={misses}")

    bundle_name = next(
        (n for n in names if n.endswith(".bundle") or n.endswith(".hbc")), None)
    expect("JS bundle present", bundle_name is not None)
    if bundle_name:
        bundle = z.read(bundle_name)
        expect("bundle no longer carries the bell row",
               b"Bell at the turn" not in bundle)
        for needle in (b"Horn when you arrive", b"Mile Keeper",
                       b"geopro-fresh/milekeeper/v1"):
            expect(f"bundle carries {needle.decode()}", needle in bundle)


if __name__ == "__main__":
    if len(sys.argv) > 1:
        apk_checks(sys.argv[1])
    else:
        source_checks()
    print("RESULT:", "PASS" if not fails else f"FAIL ({len(fails)})")
    sys.exit(1 if fails else 0)
