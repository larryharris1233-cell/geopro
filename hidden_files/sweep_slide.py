#!/usr/bin/env python3
"""OPTION E measurement (Dec 27, 2026) — sliding fifth
wheel: the PIVOT moves rearward along the tractor
centerline by s px and the trailer art rides rigidly on
the moved pin (its kingpin landmark stays ON the pin).
This is NOT Option A: in A the art floated behind a
FIXED pin (the pin landmark orbited the old pin as the
trailer rotated); in E the rotation center itself is
the moved pin, exactly like a real sliding fifth wheel.

Geometry identity used for the ladder search (exact for
integer-pixel translation): rotating the s-shifted
trailer about (pin + s) equals shifting the
pin-rotated trailer down by s. So
  E-overlap(s, t) = | cab & shift_down(R_t(trailer), s) |
counted by gathering the rotated trailer window at the
cab's solid pixel coordinates. The WINNER for each rig
is then re-verified with the DIRECT method (mask
shifted first, window centered on the moved pin,
rotated there) — the two must agree.

Method otherwise identical to sweep_startover.py:
shipped split-layer files, solid = alpha >= 128,
0.5 deg steps, driving range |theta| <= 35.

Per rig:
  - ladder 16 px at 2 deg sampling to bracket the zero
    crossing, then 4 px steps verified at 0.5 deg;
    cap = 10% of rig length (same cap as Options A/B)
  - least slide zeroing the driving range, or the
    leftover (worst <=35 deg overlap) at the cap
  - residual overlap at a dead 90 deg at that slide
  - symmetric zero-overlap range at that slide

Outputs JSON (incl. the Option A numbers from the
Start Over sweep for the side-by-side) + a table.

Run from the project root:
  python3 hidden_files/sweep_slide.py <outdir>
"""
import json
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/slide_work"
os.makedirs(OUT, exist_ok=True)

HF = os.path.expanduser("~/workspace/goals/geopro-trucker-app/hidden_files")
EXT = json.load(open(os.path.join(HF, "precise_work/extension.json")))
NAT = json.load(open(os.path.join(HF, "startover_work/sweep-natural.json")))
RIGS = list(EXT.keys())


def load_mask(make, unit):
    p = os.path.join(ROOT, "assets/trucks/split", f"top-{make}-{unit}.png")
    a = np.array(Image.open(p).convert("RGBA"))[:, :, 3]
    return (a >= 128).astype(np.uint8) * 255


def window(mask, cx, cy, half):
    h, w = mask.shape
    out = np.zeros((2 * half, 2 * half), dtype=np.uint8)
    x0, x1 = max(0, cx - half), min(w, cx + half)
    y0, y1 = max(0, cy - half), min(h, cy + half)
    out[y0 - cy + half:y1 - cy + half, x0 - cx + half:x1 - cx + half] = (
        mask[y0:y1, x0:x1]
    )
    return out


def rotate_mask(win, angle_deg):
    img = Image.fromarray(win, "L")
    rot = img.rotate(angle_deg, resample=Image.BILINEAR, center=None)
    return np.array(rot) >= 128


def shifted(mask, dy):
    out = np.zeros_like(mask)
    if dy > 0:
        out[dy:] = mask[: mask.shape[0] - dy]
    elif dy < 0:
        out[:dy] = mask[-dy:]
    else:
        out[:] = mask
    return out


def angles(amax, step):
    n = int(round(2 * amax / step))
    return [-amax + i * step for i in range(n + 1)]


def main():
    results = {}
    for make in RIGS:
        w, h = EXT[make]["art_size"]
        pin_x = w // 2
        pin_y = EXT[make]["kingpin_row"]
        cab_m = load_mask(make, "cab")
        trl_m = load_mask(make, "trailer")
        half = int(max(760, pin_y + 120))
        cap = int(0.10 * h)

        cab_win = window(cab_m, pin_x, pin_y, half)
        trl_win = window(trl_m, pin_x, pin_y, half)
        cab_rows, cab_cols = np.nonzero(cab_win >= 128)

        # rotated trailer windows, computed once per angle
        rot_cache = {}

        def rot_at(a):
            key = round(a, 2)
            if key not in rot_cache:
                rot_cache[key] = rotate_mask(trl_win, a)
            return rot_cache[key]

        def count_at(a, s):
            """E-overlap at angle a, slide s (shortcut method)."""
            rot = rot_at(a)
            rr = cab_rows - s
            valid = rr >= 0
            if not valid.all():
                vals = np.zeros(len(cab_rows), dtype=bool)
                vals[valid] = rot[rr[valid], cab_cols[valid]]
                return int(vals.sum())
            return int(rot[rr, cab_cols].sum())

        def worst35(s, step):
            return max(count_at(a, s) for a in angles(35.0, step))

        # ---- phase 1: 16 px ladder at 2 deg sampling
        ladder = list(range(0, cap + 1, 16))
        if ladder[-1] != cap:
            ladder.append(cap)
        w2 = {s: worst35(s, 2.0) for s in ladder}
        first_zero = next((s for s in ladder if w2[s] == 0), None)

        # ---- phase 2: 4 px refinement, verified at 0.5 deg
        if first_zero is None:
            lo = 0
        elif first_zero == 0:
            lo = 0
        else:
            lo = ladder[ladder.index(first_zero) - 1]
        cands = list(range(lo + 4, cap + 1, 4))
        if cap not in cands:
            cands.append(cap)
        if first_zero == 0:
            cands = [0] + cands
        w05 = {}
        least = None
        for s in cands:
            w05[s] = worst35(s, 0.5)
            if w05[s] == 0:
                least = s
                break
        zeroed = least is not None
        if not zeroed:
            if cap not in w05:
                w05[cap] = worst35(cap, 0.5)
            least = cap
            leftover = w05[cap]
        else:
            leftover = 0

        # ---- worst angle at the chosen slide (0.5 deg)
        drv = {a: count_at(a, least) for a in angles(35.0, 0.5)}
        worst35_v = max(drv.values())
        wang35 = max(drv, key=lambda k: drv[k])

        # ---- zero range + dead-90 residual at the slide
        zero_range = 35.0 if worst35_v == 0 else 0.0
        if worst35_v == 0:
            a = 35.5
            while a <= 90.0:
                if count_at(a, least) > 0 or count_at(-a, least) > 0:
                    break
                zero_range = a
                a += 0.5
        resid90 = max(count_at(90.0, least), count_at(-90.0, least))

        # ---- DIRECT verification at the chosen slide:
        # mask shifted first, window on the MOVED pin,
        # rotated there (what the marker would draw).
        trl_s = shifted(trl_m, least)
        cab_w2 = window(cab_m, pin_x, pin_y + least, half)
        trl_w2 = window(trl_s, pin_x, pin_y + least, half)
        cb2 = cab_w2 >= 128
        d_worst = 0
        d_90 = 0
        for a in angles(35.0, 0.5):
            d_worst = max(d_worst, int(np.sum(cb2 & rotate_mask(trl_w2, a))))
        d_90 = max(
            int(np.sum(cb2 & rotate_mask(trl_w2, 90.0))),
            int(np.sum(cb2 & rotate_mask(trl_w2, -90.0))),
        )

        a_opt = NAT[make].get("setbackOption", {})
        entry = {
            "art_size": [w, h],
            "kingpin": [pin_x, pin_y],
            "capPx": cap,
            "slidePx": least,
            "slidePctOfLength": round(100.0 * least / h, 2),
            "zeroedDrivingRange": zeroed,
            "leftoverAtCap": None if zeroed else leftover,
            "worst35": worst35_v,
            "worst35Angle": wang35,
            "zeroRangeDeg": zero_range,
            "resid90": resid90,
            "directCheck": {"worst35": d_worst, "resid90": d_90},
            "optionA": {
                "zeroingGapPx": a_opt.get("zeroingGapPx"),
                "minimizerGapPx": a_opt.get("minimizerGapPx"),
                "minimizerWorst35": a_opt.get("minimizerWorst35"),
                "capPx": a_opt.get("capPx"),
            },
        }
        results[make] = entry
        print(f"{make}: slide={least}px ({entry['slidePctOfLength']}%) "
              f"zeroed={zeroed} leftover={entry['leftoverAtCap']} "
              f"zero±{zero_range}° resid90={resid90} "
              f"direct=({d_worst},{d_90}) A={a_opt.get('zeroingGapPx')}")

    with open(os.path.join(OUT, "sweep-slide.json"), "w") as f:
        json.dump(results, f, indent=1)
    print("wrote", os.path.join(OUT, "sweep-slide.json"))


if __name__ == "__main__":
    main()
