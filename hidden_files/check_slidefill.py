#!/usr/bin/env python3
"""SLIDE + FRAME FILL build checker (Dec 27, 2026) — the
slide step's own gate, modeled on check_precise.py /
check_narrow.py.

SOURCE mode (default) proves, from the shipped files:
  GEOMETRY — constants/vehicles.ts carries the final
    per-rig TRUCK_SLIDE_FRAC values (the measured least
    slides, the last 4 past the old cap on Austin's
    call); TRUCK_GAP_FRAC stays zero; truckKingpinFrac
    returns base + slide (the ONE moved pin the marker
    and the follow model share); truckTrailerPinFrac
    returns the trailer's own landmark (base table).
  SWEEP — from the SHIPPED split layers (cab layers now
    carry the frame fill): drawn overlap at 0 deg and
    across the whole driving range (+-35 deg, 0.5 deg
    steps, direct method about the MOVED pin) is ZERO
    for all 14 rigs. Zero-range and the dead-90 residual
    are printed per rig, whatever they are.
  FILL CENSUS vs git HEAD (the pre-fill layers) — the
    cab layer is original ∪ fill: every HEAD-solid cab
    pixel survives with identical RGBA; the fill count
    per rig matches slidefill_work/fill.json; the fill
    covers NO lamp pixel (either split lamp layer, file
    coords); the ONLY changed truck assets are the 14
    cab layers — trailer layers, lamp layers and
    sources, unsplit art, bobtails and the Wrecker are
    byte-identical to HEAD. The lamp partition census
    (split lamp layers still partition each lamp source
    exactly) is re-run for the record.
  BRANDS — app/truck-brands.tsx renders no stop counts
    (no .count, no "stops" line); poiData.stopBrands
    sorts A-Z by label (localeCompare).
  IFTA — mileMath exports clearQuarter, mileKeeper
    exports clearQuarterAction, app/ifta.tsx wires the
    delete behind an Alert confirm (the behavior itself
    is proven by tests/milekeeper.test.ts).
  SCOPE — changed files limited to this build's set;
    constants/geo.ts and constants/signalDisplay.ts
    untouched.

APK mode (--apk <path>): baked config read from inside
the APK; every assets/trucks PNG matched by decoded-
RGBA signature (the 7 standing unreferenced assets
absent, as before); the bundle still carries the
opening line.

Run: python3 hidden_files/check_slidefill.py [--apk p]
"""
import hashlib
import io
import json
import os
import re
import subprocess
import sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
HF = Path(os.path.expanduser("~/workspace/goals/geopro-trucker-app/hidden_files"))
WORK = HF / "slidefill_work"
EXT = json.loads((HF / "precise_work/extension.json").read_text())
FILL = json.loads((WORK / "fill.json").read_text())
RIGS = list(EXT.keys())

FINAL_SLIDE = {
    "cascadia": 116, "volvo-red": 100, "teal-flatbed": 184,
    "log-truck": 261, "green-tanker": 108, "car-hauler": 208,
    "purple-bulk": 168, "blue-doubles": 108, "volvo-bw": 68,
    "ram-hotshot": 215, "pete-livestock": 293, "pete-grain": 148,
    "volvo-van": 96, "white-car-hauler": 248,
}

FAIL = []


def check(name, cond):
    print(("PASS " if cond else "FAIL ") + name)
    if not cond:
        FAIL.append(name)


def rgba(path):
    return np.array(Image.open(path).convert("RGBA"))


def head_bytes(rel):
    return subprocess.run(["git", "show", f"HEAD:{rel}"],
                          cwd=ROOT, capture_output=True).stdout


def head_rgba(rel):
    return np.array(Image.open(io.BytesIO(head_bytes(rel))).convert("RGBA"))


def window(mask, cx, cy, half):
    h, w = mask.shape
    out = np.zeros((2 * half, 2 * half), dtype=np.uint8)
    x0, x1 = max(0, cx - half), min(w, cx + half)
    y0, y1 = max(0, cy - half), min(h, cy + half)
    out[y0 - cy + half:y1 - cy + half, x0 - cx + half:x1 - cx + half] = mask[y0:y1, x0:x1]
    return out


def rotate_mask(win, a):
    return np.array(Image.fromarray(win, "L").rotate(
        a, resample=Image.BILINEAR, center=None)) >= 128


def shifted(mask, dy):
    out = np.zeros_like(mask)
    out[dy:] = mask[: mask.shape[0] - dy]
    return out


def source_checks():
    veh = (ROOT / "constants/vehicles.ts").read_text()

    # ---------- geometry tables ----------
    slide_sec = veh.split("export const TRUCK_SLIDE_FRAC")[1].split("};")[0]
    got = {m: float(v) for m, v in
           re.findall(r"'?([\w-]+)'?:\s*(0\.\d+),", slide_sec)}
    check("TRUCK_SLIDE_FRAC covers all 14 rigs", set(got) == set(RIGS))
    for m in RIGS:
        h = EXT[m]["art_size"][1]
        want = FINAL_SLIDE[m]
        check(f"slide {m}: {want}px", abs(got.get(m, -1) * h - want) < 0.6)
    gap_sec = veh.split("TRUCK_GAP_FRAC")[1].split("};")[0]
    gaps = [float(v) for v in re.findall(r":\s*(0(?:\.\d+)?)\s*[,}]", gap_sec)]
    check("TRUCK_GAP_FRAC stays zero", all(g == 0 for g in gaps))
    kp_body = veh.split("export function truckKingpinFrac")[1].split("}")[0]
    check("truckKingpinFrac returns base + slide",
          "TRUCK_KINGPIN_FRAC[make]" in kp_body and "TRUCK_SLIDE_FRAC[make]" in kp_body)
    tp_body = veh.split("export function truckTrailerPinFrac")[1].split("}")[0]
    check("truckTrailerPinFrac returns the trailer landmark",
          "return TRUCK_KINGPIN_FRAC[make] ?? null" in tp_body)

    # ---------- shipped-file sweep (fill included) ----------
    print("--- sweep from shipped files (direct, moved pin) ---")
    for m in RIGS:
        w, h = EXT[m]["art_size"]
        pin_x, pin_y = w // 2, EXT[m]["kingpin_row"]
        s = FINAL_SLIDE[m]
        cab_m = (rgba(ROOT / f"assets/trucks/split/top-{m}-cab.png")[:, :, 3] >= 128)
        trl_m = (rgba(ROOT / f"assets/trucks/split/top-{m}-trailer.png")[:, :, 3] >= 128)
        half = int(max(760, pin_y + s + 120))
        cw = window((cab_m.astype(np.uint8)) * 255, pin_x, pin_y + s, half) >= 128
        tw = window((shifted((trl_m.astype(np.uint8)) * 255, s)), pin_x, pin_y + s, half)
        worst = 0
        zr = 35.0
        a = -35.0
        while a <= 35.0:
            worst = max(worst, int(np.sum(cw & rotate_mask(tw, a))))
            a += 0.5
        a = 35.5
        while a <= 90.0:
            if int(np.sum(cw & rotate_mask(tw, a))) > 0 or int(np.sum(cw & rotate_mask(tw, -a))) > 0:
                break
            zr = a
            a += 0.5
        r90 = max(int(np.sum(cw & rotate_mask(tw, 90.0))),
                  int(np.sum(cw & rotate_mask(tw, -90.0))))
        print(f"   {m}: slide={s} worst35={worst} zero±{zr} resid90={r90}")
        check(f"sweep {m}: zero through the driving range", worst == 0)

    # ---------- fill census vs HEAD ----------
    print("--- fill census vs git HEAD ---")
    changed_assets = set()
    base = ROOT / "assets/trucks"
    for p in sorted(base.rglob("*.png")):
        rel = str(p.relative_to(ROOT))
        if hashlib.sha256(p.read_bytes()).hexdigest() != hashlib.sha256(head_bytes(rel)).hexdigest():
            changed_assets.add(rel)
    want_changed = {f"assets/trucks/split/top-{m}-cab.png" for m in RIGS}
    check("only the 14 cab layers changed in assets/trucks",
          changed_assets == want_changed)
    if changed_assets != want_changed:
        print("   changed:", sorted(changed_assets))
    for m in RIGS:
        new = rgba(ROOT / f"assets/trucks/split/top-{m}-cab.png")
        old = head_rgba(f"assets/trucks/split/top-{m}-cab.png")
        old_solid = old[:, :, 3] >= 128
        new_solid = new[:, :, 3] >= 128
        fill = new_solid & ~old_solid
        check(f"fill {m}: originals preserved",
              bool((new[old_solid] == old[old_solid]).all()))
        check(f"fill {m}: count matches fill.json ({FILL[m]['fillPx']})",
              int(fill.sum()) == FILL[m]["fillPx"])
        lc = rgba(ROOT / f"assets/trucks/lamps/split/lamp-top-{m}-cab.png")[:, :, 3] >= 128
        lt = rgba(ROOT / f"assets/trucks/lamps/split/lamp-top-{m}-trailer.png")[:, :, 3] >= 128
        check(f"fill {m}: covers no lamp pixel", int((fill & (lc | lt)).sum()) == 0)
        # lamp partition census (inherited, re-run)
        src = rgba(ROOT / f"assets/trucks/lamps/lamp-top-{m}.png")
        ss = src[:, :, 3] >= 128
        check(f"lamps {m}: split layers disjoint", int((lc & lt).sum()) == 0)
        check(f"lamps {m}: union == source", bool((ss == (lc | lt)).all()))
        ok = True
        for layer, lm in ((ROOT / f"assets/trucks/lamps/split/lamp-top-{m}-cab.png", lc),
                          (ROOT / f"assets/trucks/lamps/split/lamp-top-{m}-trailer.png", lt)):
            la = rgba(layer)
            ok = ok and bool((la[lm] == src[lm]).all())
        check(f"lamps {m}: RGBA preserved", ok)

    # ---------- brands ----------
    brands_screen = (ROOT / "app/truck-brands.tsx").read_text()
    check("brand screen renders no counts",
          "b.count" not in brands_screen and "toLocaleString" not in brands_screen
          and "styles.count" not in brands_screen)
    poi = (ROOT / "constants/poiData.ts").read_text()
    sb = poi.split("export function stopBrands")[1][:1200]
    check("stopBrands sorts A-Z by label", "localeCompare" in sb and "b.count - a.count" not in sb)

    # ---------- IFTA ----------
    mm = (ROOT / "constants/mileMath.ts").read_text()
    mk = (ROOT / "constants/mileKeeper.ts").read_text()
    ifta = (ROOT / "app/ifta.tsx").read_text()
    check("mileMath exports clearQuarter", "export function clearQuarter" in mm)
    check("mileKeeper exports clearQuarterAction", "export function clearQuarterAction" in mk)
    check("IFTA screen wires delete + confirm",
          "clearQuarterAction" in ifta and "Delete This Quarter" in ifta
          and "Alert.alert" in ifta)

    # ---------- scope ----------
    diff = subprocess.run(["git", "diff", "--name-only", "HEAD"],
                          cwd=ROOT, capture_output=True, text=True).stdout.splitlines()
    untracked = subprocess.run(["git", "status", "--porcelain"],
                               cwd=ROOT, capture_output=True, text=True).stdout
    changed = set(diff)
    for line in untracked.splitlines():
        if line.startswith("?? "):
            changed.add(line[3:].strip().rstrip("/"))
    allowed = {
        "constants/vehicles.ts", "constants/poiData.ts",
        "constants/mileMath.ts", "constants/mileKeeper.ts",
        "app/(tabs)/map.tsx", "app/truck-brands.tsx", "app/ifta.tsx",
        "tests/milekeeper.test.ts", "tests/brands.test.ts",
        "assets", "hidden_files",
    }
    extra = {c for c in changed
             if c not in allowed and not c.startswith("assets/")
             and not c.startswith("hidden_files/")}
    check(f"changed files limited to the intended set (extra: {sorted(extra)})", not extra)
    check("constants/geo.ts untouched", "constants/geo.ts" not in changed)
    check("constants/signalDisplay.ts untouched", "constants/signalDisplay.ts" not in changed)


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
    bundle_name = next((n for n in names if n.endswith(".bundle") or n.endswith(".hbc")), None)
    check("JS bundle present", bundle_name is not None)
    if bundle_name:
        bundle = z.read(bundle_name)

        def carries(s):
            return s.encode() in bundle or s.encode("utf-16-le") in bundle

        check("bundle carries the opening line", carries("Drive safe. Let's roll."))
        check("bundle carries the IFTA delete label", carries("Delete This Quarter"))


def main():
    if "--apk" in sys.argv:
        apk_checks(sys.argv[sys.argv.index("--apk") + 1])
    else:
        source_checks()
    if FAIL:
        print(f"\n{len(FAIL)} FAILURES")
        sys.exit(1)
    print("\nALL CHECKS PASSED")


if __name__ == "__main__":
    main()
