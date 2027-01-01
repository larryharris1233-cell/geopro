#!/usr/bin/env python3
"""SPACE TO 90 build checker (Dec 27, 2026) — modeled on
check_slidefill.py.

Austin's spec: "just leave enough space between truck
and trailer to clear turns up to 90°", the junction
reading as the tractor's own rear (rails + fifth
wheel), the trailer sitting ON the frame.

SOURCE mode (default) proves, from the shipped files:
  GEOMETRY — constants/vehicles.ts carries the Space-
    to-90 TRUCK_SLIDE_FRAC values (the measured least
    slides that zero the FULL 0-90 deg range);
    TRUCK_GAP_FRAC stays zero; truckKingpinFrac
    returns base + slide; truckTrailerPinFrac returns
    the trailer's own landmark.
  FRAME LAYER — TRUCK_FRAME_SPLIT_IMAGES covers all 14
    rigs; app/(tabs)/map.tsx draws the FRAME unit
    BEFORE the trailer unit and the trailer BEFORE the
    cab (source order = draw order: frame, trailer,
    cab — the junction art can only be covered BY the
    trailer, never cover it).
  SWEEP — from the SHIPPED split layers: drawn overlap
    between the CAB layer and the TRAILER layer is
    ZERO through the full range (0-90 deg, 0.5 deg
    steps, both directions, direct method about the
    MOVED pin) for all 14 rigs. Junction occlusion
    (frame covered by trailer) is printed per rig —
    allowed by design, never asserted zero.
  CENSUS vs git HEAD (the slide + frame fill commit) —
    the cab layers are byte-identical to the PRE-FILL
    originals (git d77e015: the fill is OUT of the cab
    layer); the only changed truck assets are the 14
    cab layers and the only added ones the 14 frame
    layers — trailer layers, lamp layers and sources,
    unsplit art, bobtails, single units and the
    Wrecker byte-identical. The partition story, stated
    plainly: cab ∪ trailer == the original unsplit art
    exactly, intersection empty, RGBA preserved (the
    Precise census holds again); the frame layer is an
    ADDITIONAL under-layer, not part of the partition.
    The frame covers NO lamp pixel (either split lamp
    layer, file coords) and overlaps the cab solid
    only by its <=5 px rim tuck. The lamp partition
    census is re-run for the record.
  ANTI-SLAB — per frame.json, the frame's coverage of
    the open band stays under 50% per rig (the old
    fill's slab read is what Austin rejected).
  BRANDS / IFTA — carried from check_slidefill (the
    features this build must keep): brand screen
    renders no counts, stopBrands sorts A-Z; IFTA
    clearQuarter wired behind an Alert confirm.
  SCOPE — changed files limited to this build's set;
    constants/geo.ts and constants/signalDisplay.ts
    untouched.

APK mode (--apk <path>): baked config read from
inside the APK; every assets/trucks PNG matched by
decoded-RGBA signature (the 7 standing unreferenced
assets absent, as before — the 14 frame layers are
referenced now and must be present); the bundle still
carries the opening line and the IFTA delete label.

Run: python3 hidden_files/check_space90.py [--apk p]
     [--rigs a,b,c]  (sweep subset; census always full)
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
WORK = HF / "space90_work"
EXT = json.loads((HF / "precise_work/extension.json").read_text())
FRAME = json.loads((WORK / "frame.json").read_text())
RIGS = list(EXT.keys())

FINAL_SLIDE = {
    "cascadia": 136, "volvo-red": 120, "teal-flatbed": 228,
    "log-truck": 300, "green-tanker": 172, "car-hauler": 276,
    "purple-bulk": 188, "blue-doubles": 128, "volvo-bw": 104,
    "ram-hotshot": 320, "pete-livestock": 360, "pete-grain": 196,
    "volvo-van": 108, "white-car-hauler": 340,
}

FAIL = []


def check(name, cond):
    print(("PASS " if cond else "FAIL ") + name)
    if not cond:
        FAIL.append(name)


def rgba(path):
    return np.array(Image.open(path).convert("RGBA"))


def git_bytes(rev, rel):
    return subprocess.run(["git", "show", f"{rev}:{rel}"],
                          cwd=ROOT, capture_output=True).stdout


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


def source_checks(sweep_rigs):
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

    # ---------- frame layer wiring + draw order ----------
    check("TRUCK_FRAME_SPLIT_IMAGES covers all 14 rigs",
          all(f"top-{m}-frame.png" in veh for m in RIGS))
    check("truckFrameSplitImage exported",
          "export function truckFrameSplitImage" in veh)
    map_src = (ROOT / "app/(tabs)/map.tsx").read_text()
    i_frame = map_src.find("{/* FRAME unit")
    i_trailer = map_src.find("{/* TRAILER unit")
    i_cab = map_src.find("{/* CAB unit")
    check("draw order in map.tsx: frame < trailer < cab",
          -1 < i_frame < i_trailer < i_cab)
    check("marker draws splitFrame via rigImage",
          "rigImage(splitFrame, 'frame')" in map_src)

    # ---------- shipped-file sweep: ZERO through 90 ----------
    print("--- sweep from shipped files (direct, moved pin, 0-90 deg) ---")
    for m in sweep_rigs:
        w, h = EXT[m]["art_size"]
        pin_x, pin_y = w // 2, EXT[m]["kingpin_row"]
        s = FINAL_SLIDE[m]
        cab_m = (rgba(ROOT / f"assets/trucks/split/top-{m}-cab.png")[:, :, 3] >= 128)
        trl_m = (rgba(ROOT / f"assets/trucks/split/top-{m}-trailer.png")[:, :, 3] >= 128)
        frm_m = (rgba(ROOT / f"assets/trucks/split/top-{m}-frame.png")[:, :, 3] >= 128)
        half = 1150
        cw = window((cab_m.astype(np.uint8)) * 255, pin_x, pin_y + s, half) >= 128
        tw = window(shifted((trl_m.astype(np.uint8)) * 255, s), pin_x, pin_y + s, half)
        fw = window((frm_m.astype(np.uint8)) * 255, pin_x, pin_y + s, half) >= 128
        worst = 0
        worst_a = 0.0
        occ_worst = 0
        a = -90.0
        while a <= 90.0:
            rot = rotate_mask(tw, a)
            c = int(np.sum(cw & rot))
            if c > worst:
                worst, worst_a = c, a
            if abs(a % 2.0) < 1e-9:
                occ_worst = max(occ_worst, int(np.sum(fw & rot)))
            a += 0.5
        occ0 = int(np.sum(fw & (tw >= 128)))
        print(f"   {m}: slide={s} worstFullRange={worst} at {worst_a} deg | "
              f"frame occluded by trailer: at0={occ0} worst={occ_worst} "
              f"(occlusion only — frame never covers trailer, draw order)")
        check(f"sweep {m}: ZERO cab/trailer overlap 0-90 deg", worst == 0)

    # ---------- census vs HEAD + pre-fill originals ----------
    print("--- census vs git HEAD ---")
    changed_assets = set()
    added_assets = set()
    base = ROOT / "assets/trucks"
    tracked = set(subprocess.run(["git", "ls-tree", "-r", "--name-only", "HEAD"],
                                 cwd=ROOT, capture_output=True, text=True).stdout.splitlines())
    for p in sorted(base.rglob("*.png")):
        rel = str(p.relative_to(ROOT))
        if rel in tracked:
            if hashlib.sha256(p.read_bytes()).hexdigest() != \
               hashlib.sha256(git_bytes("HEAD", rel)).hexdigest():
                changed_assets.add(rel)
        else:
            added_assets.add(rel)
    want_changed = {f"assets/trucks/split/top-{m}-cab.png" for m in RIGS}
    want_added = {f"assets/trucks/split/top-{m}-frame.png" for m in RIGS}
    check("only the 14 cab layers changed in assets/trucks",
          changed_assets == want_changed)
    if changed_assets != want_changed:
        print("   changed:", sorted(changed_assets))
    check("only the 14 frame layers added in assets/trucks",
          added_assets == want_added)
    if added_assets != want_added:
        print("   added:", sorted(added_assets))
    for m in RIGS:
        cur = (ROOT / f"assets/trucks/split/top-{m}-cab.png").read_bytes()
        pre = git_bytes("d77e015", f"assets/trucks/split/top-{m}-cab.png")
        check(f"cab {m}: byte-identical to the pre-fill original",
              hashlib.sha256(cur).hexdigest() == hashlib.sha256(pre).hexdigest())
        cab = rgba(ROOT / f"assets/trucks/split/top-{m}-cab.png")
        trl = rgba(ROOT / f"assets/trucks/split/top-{m}-trailer.png")
        frm = rgba(ROOT / f"assets/trucks/split/top-{m}-frame.png")
        src = rgba(ROOT / f"assets/trucks/top-{m}.png")
        cs, ts, ss = cab[:, :, 3] >= 128, trl[:, :, 3] >= 128, src[:, :, 3] >= 128
        fs = frm[:, :, 3] >= 128
        check(f"partition {m}: cab/trailer disjoint", int((cs & ts).sum()) == 0)
        check(f"partition {m}: union == original art", bool((ss == (cs | ts)).all()))
        ok = bool((cab[cs] == src[cs]).all()) and bool((trl[ts] == src[ts]).all())
        check(f"partition {m}: RGBA preserved", ok)
        check(f"frame {m}: rim-tuck overlap with cab <= 6000 px ({int((fs & cs).sum())})",
              int((fs & cs).sum()) <= 6000)
        lc = rgba(ROOT / f"assets/trucks/lamps/split/lamp-top-{m}-cab.png")[:, :, 3] >= 128
        lt = rgba(ROOT / f"assets/trucks/lamps/split/lamp-top-{m}-trailer.png")[:, :, 3] >= 128
        check(f"frame {m}: covers no lamp pixel", int((fs & (lc | lt)).sum()) == 0)
        lsrc = rgba(ROOT / f"assets/trucks/lamps/lamp-top-{m}.png")
        lss = lsrc[:, :, 3] >= 128
        check(f"lamps {m}: split layers disjoint", int((lc & lt).sum()) == 0)
        check(f"lamps {m}: union == source", bool((lss == (lc | lt)).all()))
        ok = True
        for layer, lm in ((ROOT / f"assets/trucks/lamps/split/lamp-top-{m}-cab.png", lc),
                          (ROOT / f"assets/trucks/lamps/split/lamp-top-{m}-trailer.png", lt)):
            la = rgba(layer)
            ok = ok and bool((la[lm] == lsrc[lm]).all())
        check(f"lamps {m}: RGBA preserved", ok)
        check(f"frame {m}: open-band coverage {FRAME[m]['bandCoveragePct']}% < 50%",
              FRAME[m]["bandCoveragePct"] < 50.0)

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
        "constants/vehicles.ts", "app/(tabs)/map.tsx", "assets", "hidden_files",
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
        sweep_rigs = RIGS
        if "--rigs" in sys.argv:
            sweep_rigs = sys.argv[sys.argv.index("--rigs") + 1].split(",")
        source_checks(sweep_rigs)
    if FAIL:
        print(f"\n{len(FAIL)} FAILURES")
        sys.exit(1)
    print("\nALL CHECKS PASSED")


if __name__ == "__main__":
    main()
