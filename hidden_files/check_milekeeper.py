#!/usr/bin/env python3
"""MILE KEEPER step census.

Source mode (no args):
- the lamp/truck-asset tree is byte-identical to the
  pre-change manifest (Clean Sweep layers untouched);
- the three screens exist and the More tab routes to all
  three;
- the nav store carries the fix-listener feed and the
  brand announcement reader of settings.announceBrands;
- the boot layout wires initMileKeeper before the engine;
- the brand screen derives its list from stopBrands()
  (data-derived), never a hand-typed brand list.

APK mode (arg = apk path):
- baked config read from inside (package / slug / name);
- every source truck asset matched inside by pixel hash
  (the showcase step's method) — lamps included, so the
  in-APK lamp census equals the Clean Sweep census;
- the JS bundle carries the new screens' strings and the
  persistence key.
"""
import hashlib
import io
import os
import subprocess
import sys
import zipfile

from PIL import Image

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


def source_checks():
    # --- lamp tree unchanged vs the pre-change manifest ---
    out = subprocess.run(
        ["find", "assets/trucks", "-type", "f"],
        cwd=ROOT, capture_output=True, text=True,
    ).stdout.split()
    out = subprocess.run(
        ["md5sum"] + sorted(out), cwd=ROOT, capture_output=True, text=True,
    ).stdout
    pre = read("hidden_files/lamp-manifest-pre-milekeeper.txt")
    expect("truck asset tree byte-identical to pre-change manifest",
           out.strip() == pre.strip())

    # --- screens exist + More routes ---
    for rel in ("app/mile-keeper.tsx", "app/ifta.tsx", "app/truck-brands.tsx"):
        expect(f"{rel} exists", os.path.exists(os.path.join(ROOT, rel)))
    more = read("app/(tabs)/more.tsx")
    for route in ("/mile-keeper", "/ifta", "/truck-brands"):
        expect(f"More routes to {route}", f"router.push('{route}')" in more)

    # --- nav store mechanisms ---
    nav = read("constants/navStore.ts")
    expect("fix listener registry", "export function addNavFixListener" in nav)
    expect("fix path notifies listeners", "notifyFixListeners(pos)" in nav)
    expect("brand announcements read settings.announceBrands",
           "function announceBrandStops" in nav
           and "s.announceBrands[ahead.stop.chain]" in nav)
    expect("brand announced set resets per route",
           nav.count("announcedBrandStops = new Set") >= 3)

    # --- store + boot wiring ---
    mk = read("constants/mileKeeper.ts")
    expect("persistence key", "geopro-fresh/milekeeper/v1" in mk)
    layout = read("app/_layout.tsx")
    expect("boot wires initMileKeeper before engine start",
           layout.index("initMileKeeper()") < layout.index("startNavEngine()"))

    # --- brand list is data-derived ---
    poi = read("constants/poiData.ts")
    expect("stopBrands derives from TRUCK_STOPS",
           "export function stopBrands" in poi and "s.chain" in poi)
    brands_screen = read("app/truck-brands.tsx")
    expect("brand screen consumes stopBrands()", "stopBrands()" in brands_screen)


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
    # The standing unreferenced set (googleflash census):
    # no code requires these, so Metro never bundles them.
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
        for needle in (b"Mile Keeper", b"Delete Both Trackers",
                       b"Export IFTA Report", b"Truck Stops by Brand",
                       b"geopro-fresh/milekeeper/v1", b"Announce at 10 miles"):
            expect(f"bundle carries {needle.decode()}", needle in bundle)


if __name__ == "__main__":
    if len(sys.argv) > 1:
        apk_checks(sys.argv[1])
    else:
        source_checks()
    print("RESULT:", "PASS" if not fails else f"FAIL ({len(fails)})")
    sys.exit(1 if fails else 0)
