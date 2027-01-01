#!/usr/bin/env python3
"""NATURAL build checker (Dec 27, 2026) — modeled on
check_space90.py.

Austin's call (Boss's recommendation, approved with
"Start", Dec 27, 4:00 PM CT): natural is what reads
realistic. Every space-based fix (gap, narrow,
slide + fill, space-to-90) failed his eye. All 14
trailer rigs go back to NATURAL distance with the
trailer passing BEHIND the cab, exactly as rendered
in natural_work/ (fresh-natural-report.md).

SOURCE mode (default) proves, from the shipped files:
  GEOMETRY — TRUCK_SLIDE_FRAC is all ZERO (the slide
    is removed); TRUCK_GAP_FRAC stays zero;
    truckKingpinFrac returns the BASE kingpin fraction
    and no longer reads the slide table;
    truckTrailerPinFrac returns the trailer's own
    landmark (the same base fraction). Added
    separation = 0 px on all 14 rigs.
  NO FRAME LAYER — no TRUCK_FRAME_SPLIT_IMAGES export,
    no truckFrameSplitImage anywhere in the source, no
    -frame.png require, and no top-*-frame.png file
    left in assets/trucks/split.
  DRAW ORDER — app/(tabs)/map.tsx draws the TRAILER
    unit BEFORE the CAB unit, with nothing between
    them; inside each unit the unit's own lamp layer
    rides directly over its own art (source order:
    trailer art, trailer lamps, cab art, cab lamps).
  CENSUS vs git HEAD (the Space-to-90 commit) — the
    ONLY asset change in assets/trucks is the REMOVAL
    of the 14 frame layers: nothing changed, nothing
    added. The 14 cab layers and the 14 trailer layers
    are byte-identical to the start-over state
    (git d77e015 — the state the natural renders were
    made from). Hands-off held: wrecker, dump truck,
    tour bus and RV assets byte-identical (they are
    inside the nothing-changed census). The partition
    story, stated plainly: cab ∪ trailer == the
    original unsplit art exactly, intersection empty,
    RGBA preserved (the Precise census); the lamp
    partition census is re-run for the record.
  OCCLUDED TABLE — from the SHIPPED split layers, the
    natural sweep method (window about the pin, alpha
    >= 128, BILINEAR mask rotation — the start-over /
    natural-render method): px of trailer passing
    BEHIND the cab at 0 / 35 / 60 / 90 deg on each
    rig's harder-engaging side. 0 deg must be 0 on
    every rig (straight ahead the units partition the
    art — nothing passes behind anything). The four
    focus rigs must reproduce the natural-render
    numbers exactly (they were rendered from these
    same files). The table is written to
    naturalbuild_work/occluded.json.
  BRANDS / IFTA — carried from check_space90 (the
    features this build must keep): brand screen
    renders no counts, stopBrands sorts A-Z; IFTA
    clearQuarter wired behind an Alert confirm.
  SCOPE — changed files limited to this build's set;
    constants/geo.ts and constants/signalDisplay.ts
    untouched.

APK mode (--apk <path>): baked config read from
inside the APK; every assets/trucks PNG matched by
decoded-RGBA signature (the 7 standing unreferenced
assets absent, as before — the frame layers are gone
from the source tree, so they are not part of the
walk at all); the bundle still carries the opening
line and the IFTA delete label.

Run: python3 hidden_files/check_natural.py [--apk p]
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
WORK = HF / "naturalbuild_work"
NAT = json.loads((HF / "startover_work/sweep-natural.json").read_text())
RIGS = list(NAT.keys())

# The natural renders (fresh-natural-report.md) — the
# shipped files must reproduce these exactly.
NATURAL_RENDER_OCC = {
    "white-car-hauler": {0: 0, 35: 12151, 60: 13721, 90: 18142},
    "car-hauler": {0: 0, 35: 20653, 60: 35870, 90: 64220},
    "green-tanker": {0: 0, 35: 13108, 60: 24549, 90: 42863},
    "pete-livestock": {0: 0, 35: 16091, 60: 18239, 90: 23111},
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


def occluded(make, angle):
    """Natural sweep method at slide = 0: px where the
    rotated trailer mask lands under the cab mask — the
    trailer corner passing behind the cab."""
    cab = rgba(ROOT / f"assets/trucks/split/top-{make}-cab.png")
    trl = rgba(ROOT / f"assets/trucks/split/top-{make}-trailer.png")
    pin_x, pin_y = NAT[make]["kingpin"]

    def win(m, cx, cy, half):
        hh, ww = m.shape
        out = np.zeros((2 * half, 2 * half), dtype=np.uint8)
        x0, x1 = max(0, cx - half), min(ww, cx + half)
        y0, y1 = max(0, cy - half), min(hh, cy + half)
        out[y0 - cy + half:y1 - cy + half,
            x0 - cx + half:x1 - cx + half] = m[y0:y1, x0:x1]
        return out

    cm = (cab[:, :, 3] >= 128).astype(np.uint8) * 255
    tm = (trl[:, :, 3] >= 128).astype(np.uint8) * 255
    half = 1100
    cw = win(cm, pin_x, pin_y, half) >= 128
    tw = win(tm, pin_x, pin_y, half)
    if angle == 0.0:
        rot = tw >= 128
    else:
        rot = np.array(Image.fromarray(tw, "L").rotate(
            angle, resample=Image.BILINEAR, center=None)) >= 128
    return int(np.sum(cw & rot))


def source_checks():
    veh = (ROOT / "constants/vehicles.ts").read_text()

    # ---------- geometry: natural ----------
    slide_sec = veh.split("export const TRUCK_SLIDE_FRAC")[1].split("};")[0]
    got = {m: float(v) for m, v in
           re.findall(r"'?([\w-]+)'?:\s*(0(?:\.\d+)?),", slide_sec)}
    check("TRUCK_SLIDE_FRAC covers all 14 rigs", set(got) == set(RIGS))
    check("TRUCK_SLIDE_FRAC all zero (slide removed)",
          all(v == 0 for v in got.values()))
    gap_sec = veh.split("TRUCK_GAP_FRAC")[1].split("};")[0]
    gaps = [float(v) for v in re.findall(r":\s*(0(?:\.\d+)?)\s*[,}]", gap_sec)]
    check("TRUCK_GAP_FRAC stays zero", all(g == 0 for g in gaps))
    kp_body = veh.split("export function truckKingpinFrac")[1].split("}")[0]
    check("truckKingpinFrac returns the base pin",
          "return TRUCK_KINGPIN_FRAC[make] ?? null" in kp_body)
    check("truckKingpinFrac no longer reads the slide",
          "TRUCK_SLIDE_FRAC" not in kp_body)
    tp_body = veh.split("export function truckTrailerPinFrac")[1].split("}")[0]
    check("truckTrailerPinFrac returns the trailer landmark",
          "return TRUCK_KINGPIN_FRAC[make] ?? null" in tp_body)

    # ---------- no frame layer ----------
    check("no TRUCK_FRAME_SPLIT_IMAGES export",
          "export const TRUCK_FRAME_SPLIT_IMAGES" not in veh)
    check("no truckFrameSplitImage in vehicles.ts",
          "truckFrameSplitImage" not in veh)
    map_src = (ROOT / "app/(tabs)/map.tsx").read_text()
    check("no truckFrameSplitImage in map.tsx",
          "truckFrameSplitImage" not in map_src)
    check("no splitFrame in map.tsx", "splitFrame" not in map_src)
    src_all = veh + map_src
    for d in ("app", "components", "constants"):
        for p in (ROOT / d).rglob("*.ts*"):
            src_all += p.read_text()
    check("no -frame.png referenced in source",
          "-frame.png" not in src_all)
    frame_files = list((ROOT / "assets/trucks/split").glob("top-*-frame.png"))
    check("no frame assets left on disk", frame_files == [])

    # ---------- draw order: trailer under cab ----------
    i_trailer = map_src.find("{/* TRAILER unit")
    i_cab = map_src.find("{/* CAB unit")
    i_frame = map_src.find("{/* FRAME unit")
    check("no FRAME unit in map.tsx", i_frame == -1)
    check("draw order in map.tsx: trailer < cab",
          -1 < i_trailer < i_cab)
    i_tart = map_src.find("splitArt.trailer")
    i_tlamp = map_src.find("hazardLampEl('trailer')")
    i_cart = map_src.find("splitArt.cab")
    i_clamp = map_src.find("hazardLampEl('cab')")
    check("lamp order: trailer art < trailer lamps < cab art < cab lamps",
          -1 < i_tart < i_tlamp < i_cart < i_clamp)

    # ---------- census vs HEAD: only the frame removals ----------
    print("--- census vs git HEAD (Space-to-90 commit) ---")
    base = ROOT / "assets/trucks"
    tracked = set(subprocess.run(["git", "ls-tree", "-r", "--name-only", "HEAD"],
                                 cwd=ROOT, capture_output=True, text=True).stdout.splitlines())
    tracked_trucks = {t for t in tracked if t.startswith("assets/trucks/")}
    on_disk = {str(p.relative_to(ROOT)) for p in base.rglob("*") if p.is_file()}
    changed_assets, added_assets = set(), set()
    for rel in sorted(on_disk & tracked_trucks):
        if hashlib.sha256((ROOT / rel).read_bytes()).hexdigest() != \
           hashlib.sha256(git_bytes("HEAD", rel)).hexdigest():
            changed_assets.add(rel)
    added_assets = on_disk - tracked_trucks
    removed_assets = tracked_trucks - on_disk
    want_removed = {f"assets/trucks/split/top-{m}-frame.png" for m in RIGS}
    check("no truck asset changed vs HEAD", changed_assets == set())
    if changed_assets:
        print("   changed:", sorted(changed_assets))
    check("no truck asset added vs HEAD", added_assets == set())
    if added_assets:
        print("   added:", sorted(added_assets))
    check("only the 14 frame layers removed vs HEAD",
          removed_assets == want_removed)
    if removed_assets != want_removed:
        print("   removed:", sorted(removed_assets))

    # ---------- layers byte-identical to start-over ----------
    for m in RIGS:
        for unit in ("cab", "trailer"):
            rel = f"assets/trucks/split/top-{m}-{unit}.png"
            cur = (ROOT / rel).read_bytes()
            pre = git_bytes("d77e015", rel)
            check(f"{unit} {m}: byte-identical to start-over (d77e015)",
                  hashlib.sha256(cur).hexdigest() == hashlib.sha256(pre).hexdigest())

    # ---------- partition census ----------
    for m in RIGS:
        cab = rgba(ROOT / f"assets/trucks/split/top-{m}-cab.png")
        trl = rgba(ROOT / f"assets/trucks/split/top-{m}-trailer.png")
        src = rgba(ROOT / f"assets/trucks/top-{m}.png")
        cs, ts, ss = cab[:, :, 3] >= 128, trl[:, :, 3] >= 128, src[:, :, 3] >= 128
        check(f"partition {m}: cab/trailer disjoint", int((cs & ts).sum()) == 0)
        check(f"partition {m}: union == original art", bool((ss == (cs | ts)).all()))
        ok = bool((cab[cs] == src[cs]).all()) and bool((trl[ts] == src[ts]).all())
        check(f"partition {m}: RGBA preserved", ok)
        lc = rgba(ROOT / f"assets/trucks/lamps/split/lamp-top-{m}-cab.png")[:, :, 3] >= 128
        lt = rgba(ROOT / f"assets/trucks/lamps/split/lamp-top-{m}-trailer.png")[:, :, 3] >= 128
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

    # ---------- occluded table (behind the cab) ----------
    print("--- occluded px from shipped files (natural method) ---")
    table = {}
    for m in RIGS:
        sign = 1.0 if NAT[m]["worst35Angle"] >= 0 else -1.0
        row = {}
        for ang in (0.0, 35.0, 60.0, 90.0):
            row[int(ang)] = occluded(m, sign * ang)
        table[m] = {"sign": sign, "occludedPx": row}
        print(f"   {m}: side {sign:+.0f} | 0={row[0]} 35={row[35]} "
              f"60={row[60]} 90={row[90]}")
        check(f"occluded {m}: 0 deg == 0 (straight partition)", row[0] == 0)
        if m in NATURAL_RENDER_OCC:
            for ang in (0, 35, 60, 90):
                check(f"occluded {m}: {ang} deg reproduces the natural render "
                      f"({NATURAL_RENDER_OCC[m][ang]})",
                      row[ang] == NATURAL_RENDER_OCC[m][ang])
    WORK.mkdir(parents=True, exist_ok=True)
    (WORK / "occluded.json").write_text(json.dumps(table, indent=1))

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
        source_checks()
    if FAIL:
        print(f"\n{len(FAIL)} FAILURES")
        sys.exit(1)
    print("\nALL CHECKS PASSED")


if __name__ == "__main__":
    main()
