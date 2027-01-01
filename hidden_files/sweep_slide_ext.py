#!/usr/bin/env python3
"""SLIDE+FILL step (Dec 27, 2026) — extend the Option E
slide search BEYOND the old 10% cap for the 4 rigs that
did not zero inside it (Austin's explicit call: "slide
the last 4 rigs a touch further to zero").

Same method as sweep_slide.py (the exact shortcut:
E-overlap(s, t) = | cab & shift_down(R_t(trailer), s) |,
winners re-verified with the DIRECT method — mask
shifted first, window on the MOVED pin, rotated there).
Search: from cap+4 upward in 4 px steps, verified at
0.5 deg over the driving range, until worst35 == 0
(search ceiling: cap + 600 px, reported if hit).

Outputs slidefill_work/sweep-slide-ext.json.
Run from the project root:
  python3 hidden_files/sweep_slide_ext.py
"""
import json
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HF = os.path.expanduser("~/workspace/goals/geopro-trucker-app/hidden_files")
OUT = os.path.join(HF, "slidefill_work")
os.makedirs(OUT, exist_ok=True)
EXT = json.load(open(os.path.join(HF, "precise_work/extension.json")))
SLIDE = json.load(open(os.path.join(HF, "slide_work/sweep-slide.json")))
TARGETS = ["log-truck", "ram-hotshot", "pete-livestock", "white-car-hauler"]


def load_mask(make, unit):
    p = os.path.join(ROOT, "assets/trucks/split", f"top-{make}-{unit}.png")
    a = np.array(Image.open(p).convert("RGBA"))[:, :, 3]
    return (a >= 128).astype(np.uint8) * 255


def window(mask, cx, cy, half):
    h, w = mask.shape
    out = np.zeros((2 * half, 2 * half), dtype=np.uint8)
    x0, x1 = max(0, cx - half), min(w, cx + half)
    y0, y1 = max(0, cy - half), min(h, cy + half)
    out[y0 - cy + half:y1 - cy + half, x0 - cx + half:x1 - cx + half] = mask[y0:y1, x0:x1]
    return out


def rotate_mask(win, angle_deg):
    img = Image.fromarray(win, "L")
    rot = img.rotate(angle_deg, resample=Image.BILINEAR, center=None)
    return np.array(rot) >= 128


def shifted(mask, dy):
    out = np.zeros_like(mask)
    if dy > 0:
        out[dy:] = mask[: mask.shape[0] - dy]
    else:
        out[:] = mask
    return out


def angles(amax, step):
    n = int(round(2 * amax / step))
    return [-amax + i * step for i in range(n + 1)]


def main():
    results = {}
    for make in TARGETS:
        w, h = EXT[make]["art_size"]
        pin_x = w // 2
        pin_y = EXT[make]["kingpin_row"]
        cap = SLIDE[make]["capPx"]
        cab_m = load_mask(make, "cab")
        trl_m = load_mask(make, "trailer")
        half = int(max(760, pin_y + 120))
        cab_win = window(cab_m, pin_x, pin_y, half)
        trl_win = window(trl_m, pin_x, pin_y, half)
        cab_rows, cab_cols = np.nonzero(cab_win >= 128)
        rot_cache = {}

        def rot_at(a):
            key = round(a, 2)
            if key not in rot_cache:
                rot_cache[key] = rotate_mask(trl_win, a)
            return rot_cache[key]

        def count_at(a, s):
            rot = rot_at(a)
            rr = cab_rows - s
            valid = rr >= 0
            if not valid.all():
                vals = np.zeros(len(cab_rows), dtype=bool)
                vals[valid] = rot[rr[valid], cab_cols[valid]]
                return int(vals.sum())
            return int(rot[rr, cab_cols].sum())

        def worst35(s):
            return max(count_at(a, s) for a in angles(35.0, 0.5))

        ceiling = cap + 600
        least = None
        s = cap + 4
        while s <= ceiling:
            if worst35(s) == 0:
                least = s
                break
            s += 4
        if least is None:
            print(f"{make}: NO ZERO FOUND up to {ceiling}")
            results[make] = {"capPx": cap, "leastSlidePx": None, "ceiling": ceiling}
            continue

        # zero range + dead-90 at the winner (shortcut)
        zero_range = 35.0
        a = 35.5
        while a <= 90.0:
            if count_at(a, least) > 0 or count_at(-a, least) > 0:
                break
            zero_range = a
            a += 0.5
        resid90 = max(count_at(90.0, least), count_at(-90.0, least))

        # DIRECT verification at the winner
        trl_s = shifted(trl_m, least)
        cab_w2 = window(cab_m, pin_x, pin_y + least, half)
        trl_w2 = window(trl_s, pin_x, pin_y + least, half)
        cb2 = cab_w2 >= 128
        d_worst = 0
        for ang in angles(35.0, 0.5):
            d_worst = max(d_worst, int(np.sum(cb2 & rotate_mask(trl_w2, ang))))
        d_90 = max(
            int(np.sum(cb2 & rotate_mask(trl_w2, 90.0))),
            int(np.sum(cb2 & rotate_mask(trl_w2, -90.0))),
        )
        entry = {
            "capPx": cap,
            "capSlidePct": SLIDE[make]["slidePctOfLength"],
            "leftoverAtCap": SLIDE[make]["leftoverAtCap"],
            "leastSlidePx": least,
            "leastSlidePct": round(100.0 * least / h, 2),
            "beyondCapPx": least - cap,
            "worst35": 0,
            "zeroRangeDeg": zero_range,
            "resid90": resid90,
            "directCheck": {"worst35": d_worst, "resid90": d_90},
        }
        results[make] = entry
        print(f"{make}: cap={cap} -> least={least}px ({entry['leastSlidePct']}%, "
              f"+{least - cap} beyond cap) zero±{zero_range} resid90={resid90} "
              f"direct=({d_worst},{d_90})")
    with open(os.path.join(OUT, "sweep-slide-ext.json"), "w") as f:
        json.dump(results, f, indent=1)
    print("wrote", os.path.join(OUT, "sweep-slide-ext.json"))


if __name__ == "__main__":
    main()
