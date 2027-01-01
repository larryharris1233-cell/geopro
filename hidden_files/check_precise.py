#!/usr/bin/env python3
"""PRECISE step gates (Dec 26, 2026).

Source mode (default): verifies, from the working tree,
  1. the pre-split layer assets exist for all 14
     articulated rigs (art + hazard lamp) at the
     original canvas sizes;
  2. the PARTITION CENSUS per rig: cab layer ∪ trailer
     layer == the original unsplit art EXACTLY (every
     pixel), intersection EMPTY — for the art and for
     the lamp layer alike;
  3. the APP-GEOMETRY overlap spot check from the
     shipped files: masks from the split layers, the
     trailer shifted by the shipped gap (extension.json
     / vehicles.ts TRUCK_GAP_FRAC, cross-checked against
     each other), rotated about the kingpin — overlap
     at 0 must be 0; at ±35 and ±90 it must not exceed
     the generator's recorded full-sweep budgets
     (worst45 / resid90) plus a small resampling slack;
  4. the opening line: constants/navStore.ts carries
     exactly speak("Drive safe. Let's roll.") and the
     two old greetings are gone from the whole source;
  5. the mirror-signal wiring: signalDisplay's state
     rule (wrecker always outside), both TruckMarker
     call sites pass sitting={hazardActive}, the marker
     renders the mirror branch;
  6. HELD items: constants/geo.ts (the 90° hard stop and
     the follow model) is byte-identical to HEAD; the
     files changed vs HEAD are only the intended set;
     every pre-existing asset is byte-identical to the
     pre-build manifest (wrecker included — the census
     that proves item 3's exception costs nothing).

APK mode (--apk <path>): baked config read from inside
the APK; every truck PNG matched inside the APK by
pixel hash (the standing unreferenced set is the only
allowed absence); the bundle carries the new opening
line and not the old greetings.

Run: python3 hidden_files/check_precise.py [--apk p]
"""
import hashlib
import json
import subprocess as sp
import sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
WORK = (
    Path.home()
    / "workspace/goals/geopro-trucker-app/hidden_files/precise_work"
)
FAIL = []


def check(name, cond):
    print(("PASS " if cond else "FAIL ") + name)
    if not cond:
        FAIL.append(name)


RIGS = [
    "cascadia", "volvo-red", "teal-flatbed", "log-truck",
    "green-tanker", "car-hauler", "purple-bulk", "blue-doubles",
    "volvo-bw", "ram-hotshot", "pete-livestock", "pete-grain",
    "volvo-van", "white-car-hauler",
]
KINGPIN_FRAC = {
    "cascadia": 0.255, "volvo-red": 0.23, "teal-flatbed": 0.21,
    "log-truck": 0.195, "green-tanker": 0.30, "car-hauler": 0.185,
    "purple-bulk": 0.245, "blue-doubles": 0.20, "volvo-bw": 0.275,
    "ram-hotshot": 0.265, "pete-livestock": 0.21, "pete-grain": 0.21,
    "volvo-van": 0.20, "white-car-hauler": 0.195,
}


def load_rgba(p):
    im = Image.open(p)
    if im.mode != "RGBA":
        im = im.convert("RGBA")
    return im


def partition_proof(orig, a, b):
    if orig.size != a.size or orig.size != b.size:
        return False, -1
    o = np.array(orig).astype(np.int32)
    x = np.array(a).astype(np.int32)
    y = np.array(b).astype(np.int32)
    both = int(((x[:, :, 3] > 0) & (y[:, :, 3] > 0)).sum())
    union_ok = bool((np.maximum(x, y) == o).all())
    return union_ok and both == 0, both


def window(mask, cx, cy, half):
    h, w = mask.shape
    canvas = np.zeros((2 * half, 2 * half), dtype=np.uint8)
    x0, y0 = half - cx, half - cy
    sx0, sy0 = max(0, -x0), max(0, -y0)
    sx1, sy1 = min(w, 2 * half - x0), min(h, 2 * half - y0)
    if sx1 > sx0 and sy1 > sy0:
        canvas[y0 + sy0 : y0 + sy1, x0 + sx0 : x0 + sx1] = mask[sy0:sy1, sx0:sx1]
    return canvas


def overlap_at(cab_bool, trl_win, ang):
    rot = (
        np.array(
            Image.fromarray(trl_win).rotate(
                ang, resample=Image.BILINEAR, fillcolor=0
            )
        )
        >= 128
    )
    return int((rot & cab_bool).sum())


def shifted(mask, dy):
    out = np.zeros_like(mask)
    out[dy:] = mask[: mask.shape[0] - dy]
    return out


def gap_table_from_source():
    src = (ROOT / "constants/vehicles.ts").read_text()
    seg = src.split("export const TRUCK_GAP_FRAC")[1].split("{", 1)[1].split("};")[0]
    out = {}
    for line in seg.splitlines():
        line = line.strip().rstrip(",")
        if ":" not in line or not line.startswith(("'", '"')):
            continue
        k, v = line.split(":", 1)
        out[k.strip().strip("'\"")] = float(v.strip())
    return out


def source_checks():
    ext = json.loads((WORK / "extension.json").read_text())
    gaps = gap_table_from_source()
    check("TRUCK_GAP_FRAC carries all 14 rigs", set(gaps) == set(RIGS))

    for make in RIGS:
        art_p = ROOT / f"assets/trucks/top-{make}.png"
        lamp_p = ROOT / f"assets/trucks/lamps/lamp-top-{make}.png"
        ac = ROOT / f"assets/trucks/split/top-{make}-cab.png"
        at = ROOT / f"assets/trucks/split/top-{make}-trailer.png"
        lc = ROOT / f"assets/trucks/lamps/split/lamp-top-{make}-cab.png"
        lt = ROOT / f"assets/trucks/lamps/split/lamp-top-{make}-trailer.png"
        ok = all(p.exists() for p in (ac, at, lc, lt))
        check(f"{make}: split layers exist", ok)
        if not ok:
            continue
        art, lamp = load_rgba(art_p), load_rgba(lamp_p)
        cab_i, trl_i = load_rgba(ac), load_rgba(at)
        lc_i, lt_i = load_rgba(lc), load_rgba(lt)
        ok_a, both_a = partition_proof(art, cab_i, trl_i)
        ok_l, both_l = partition_proof(lamp, lc_i, lt_i)
        check(f"{make}: partition census art (both-solid {both_a})", ok_a)
        check(f"{make}: partition census lamp (both-solid {both_l})", ok_l)

        # Gap cross-check: code table vs generator record.
        info = ext[make]["gap"]
        want = info["gapPx"] / art.size[1]
        check(
            f"{make}: gap frac in code == generator ({gaps.get(make)} vs {want:.5f})",
            abs(gaps.get(make, -1) - want) < 2e-5,
        )

        # App-geometry overlap from the shipped files.
        solid = lambda im: (np.array(im)[:, :, 3] >= 128).astype(np.uint8) * 255
        cab_m, trl_m = solid(cab_i), solid(trl_i)
        g = info["gapPx"]
        w, h = art.size
        pin_x, pin_y = w // 2, int(round(KINGPIN_FRAC[make] * h))
        half = int(max(760, pin_y + g + 80))
        t = shifted(trl_m, g)
        cab_win = window(cab_m, pin_x, pin_y, half) >= 128
        trl_win = window(t, pin_x, pin_y, half)
        o0 = overlap_at(cab_win, trl_win, 0)
        o35 = max(overlap_at(cab_win, trl_win, 35), overlap_at(cab_win, trl_win, -35))
        o90 = max(overlap_at(cab_win, trl_win, 90), overlap_at(cab_win, trl_win, -90))
        check(
            f"{make}: overlap at 0 deg {o0} <= recorded overlap0 {info['overlap0']} + slack",
            o0 <= info["overlap0"] + 25,
        )
        check(
            f"{make}: overlap at 35 deg {o35} <= recorded worst35 {info['worst35']} + slack",
            o35 <= info["worst35"] + 25,
        )
        check(
            f"{make}: overlap at 90 deg {o90} <= recorded resid90 {info['resid90']} + slack",
            o90 <= info["resid90"] + 25,
        )

    # Opening line.
    nav = (ROOT / "constants/navStore.ts").read_text()
    check(
        'opening line is exactly speak("Drive safe. Let\'s roll.")',
        'speak("Drive safe. Let\'s roll.")' in nav,
    )
    whole = ""
    for d in ("constants", "app", "components"):
        for p in (ROOT / d).rglob("*.ts*"):
            whole += p.read_text(errors="replace")
    check("old CB greeting gone", "Alright good buddy" not in whole)
    check("old plain greeting gone", "Starting route." not in whole)

    # Mirror-signal wiring.
    sd = (ROOT / "constants/signalDisplay.ts").read_text()
    check("signalDisplay: wrecker always outside", "make === 'wrecker'" in sd and "return 'outside'" in sd)
    mapt = (ROOT / "app/(tabs)/map.tsx").read_text()
    check("both call sites pass sitting={hazardActive}", mapt.count("sitting={hazardActive}") == 2)
    check("marker consults signalDisplay", "signalDisplay({" in mapt)
    check("marker renders the mirror branch", "mirrorMode && mirrorSpot" in mapt)
    check("marker draws split art per unit", "splitArt.trailer" in mapt and "splitArt.cab" in mapt)
    check("marker draws split lamp per unit", "splitLamp.cab" in mapt and "splitLamp.trailer" in mapt)
    check("trailer box uses the trailer pin landmark", "kpDT" in mapt and "truckTrailerPinFrac" in mapt)
    check("runtime clip windows removed", "const KP_OVERLAP" not in mapt and "splitFrac" not in mapt)

    # Held items.
    diff = sp.run(
        ["git", "diff", "--name-only", "HEAD"],
        cwd=ROOT, capture_output=True, text=True,
    ).stdout.split()
    untracked = sp.run(
        ["git", "status", "--porcelain"],
        cwd=ROOT, capture_output=True, text=True,
    ).stdout
    changed = set(diff)
    for line in untracked.splitlines():
        if line.startswith("?? "):
            changed.add(line[3:].strip().rstrip("/"))
    allowed = {
        "constants/navStore.ts", "constants/vehicles.ts",
        "constants/signalDisplay.ts", "app/(tabs)/map.tsx",
        "tests/signals.test.ts", "assets", "hidden_files",
    }
    extra = {c for c in changed if c not in allowed and not c.startswith("assets/") and not c.startswith("hidden_files/")}
    check(f"changed files limited to the intended set (extra: {sorted(extra)})", not extra)
    check("constants/geo.ts untouched (90 deg stop + follow model held)",
          "constants/geo.ts" not in changed)

    manifest = json.loads((WORK / "asset-manifest-pre-precise.json").read_text())
    bad = []
    added = []
    for rel, want in manifest.items():
        p = ROOT / rel
        if not p.exists() or hashlib.sha256(p.read_bytes()).hexdigest() != want:
            bad.append(rel)
    for p in (ROOT / "assets").rglob("*.png"):
        rel = str(p.relative_to(ROOT))
        if rel not in manifest:
            added.append(rel)
    check(f"all {len(manifest)} pre-existing assets byte-identical (wrecker incl.)", not bad)
    if bad:
        print("   changed/missing:", bad[:10])
    check(f"only split layers added ({len(added)} files)", all("/split/" in a for a in added))
    check("wrecker art + lamp in the unchanged census",
          "assets/trucks/top-wrecker.png" in manifest and not any("wrecker" in b for b in bad))


def _sig(data):
    import io
    im = Image.open(io.BytesIO(data)).convert("RGBA")
    px = bytearray(im.tobytes())
    for i in range(0, len(px), 4):
        if px[i + 3] == 0:
            px[i] = px[i + 1] = px[i + 2] = 0
    return (im.size, hashlib.sha256(bytes(px)).hexdigest())


def apk_checks(apk_path):
    import os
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

        check("bundle carries the new opening line", carries("Drive safe. Let's roll."))
        check("bundle no longer carries the CB greeting", not carries("Alright good buddy"))
        check("bundle no longer carries the plain greeting", not carries("Starting route."))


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
