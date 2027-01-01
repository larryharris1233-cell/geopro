#!/usr/bin/env python3
"""START OVER step (Dec 27, 2026) — articulation sweep at
NATURAL hitch distance (separation gap = 0), plus measured
costs for the fix options Austin will choose from.

Austin scrapped the Precise separation gap and the Narrow
redraw after his Dec 27 field shots showed the gap as
clear ground between cab and trailer ("Its clear in the
middle"). This script measures, from the SHIPPED Precise
split-layer files (assets/trucks/split/), what happens at
gap = 0 for every articulated rig:

  - overlap sweep, 0.5 deg steps, -90..+90, trailer mask
    rotated about the kingpin, solid = alpha >= 128
    (the established method, recomputed independently)
  - per rig: overlap at 0 deg, the symmetric zero-overlap
    range, worst overlap inside the driving range
    (|theta| <= 35) with its angle, worst at a dead 90
  - OPTION A cost (small per-rig setback): the smallest
    gap (8 px ladder, cap 10% of rig length, winner
    re-verified at 0.5 deg) that zeroes the driving range
  - OPTION B cost (shaped front-corner trim): the exact
    set of trailer-layer pixels that collide with the cab
    at ANY angle in the driving range — trimming exactly
    those pixels zeroes the range by construction; the
    cost is their count and bounding box (how deep/wide
    the cut reaches into the trailer's front)
  - OPTION C check (kingpin forward): worst driving-range
    overlap with the hinge moved 2% / 4% of rig length
    toward the trailer's front (the Precise record says
    this made things worse; measured again here at gap 0)

Outputs JSON + prints a table. Renders are made by
render_startover.py from the same numbers.

Run from the project root:
  python3 hidden_files/sweep_startover.py <outdir>
"""
import json
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/startover_work"
os.makedirs(OUT, exist_ok=True)

EXT = json.load(open(os.path.expanduser(
    "~/workspace/goals/geopro-trucker-app/hidden_files/"
    "precise_work/extension.json")))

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


def sweep(cab_m, trl_m, pin_x, pin_y, half, amax, step):
    """dict angle->overlap for |angle| <= amax at `step`."""
    cab_win = window(cab_m, pin_x, pin_y, half)
    trl_win = window(trl_m, pin_x, pin_y, half)
    cb = cab_win >= 128
    res = {}
    n = int(round(2 * amax / step))
    for i in range(n + 1):
        ang = -amax + i * step
        res[round(ang, 2)] = int(np.sum(cb & rotate_mask(trl_win, ang)))
    return res


def stats_from(res):
    zero_range = 0.0
    a = 0.5
    while a <= 90.0:
        if res.get(round(a, 2), 0) > 0 or res.get(round(-a, 2), 0) > 0:
            break
        zero_range = a
        a += 0.5
    drv = {k: v for k, v in res.items() if abs(k) <= 35.0}
    worst35 = max(drv.values())
    wang35 = max(drv, key=lambda k: drv[k])
    o90 = max(res.get(90.0, 0), res.get(-90.0, 0))
    return {
        "overlap0": res.get(0.0, 0),
        "zeroRangeDeg": zero_range,
        "worst35": worst35,
        "worst35Angle": wang35,
        "resid90": o90,
    }


def worst_le(res, amax):
    return max(v for k, v in res.items() if abs(k) <= amax)


def main():
    results = {}
    for make in RIGS:
        w, h = EXT[make]["art_size"]
        pin_x = w // 2
        pin_y = EXT[make]["kingpin_row"]
        cab_m = load_mask(make, "cab")
        trl_m = load_mask(make, "trailer")
        half = int(max(760, pin_y + 120))

        # --- main sweep at natural distance (gap 0), 0.5 deg
        res = sweep(cab_m, trl_m, pin_x, pin_y, half, 90.0, 0.5)
        st = stats_from(res)

        entry = {
            "art_size": [w, h],
            "kingpin": [pin_x, pin_y],
            **st,
        }

        if st["worst35"] > 0:
            # --- OPTION B: union of colliding trailer pixels
            # over the driving range (trailer-frame coords).
            cab_win = window(cab_m, pin_x, pin_y, half)
            trl_win = window(trl_m, pin_x, pin_y, half)
            cb = cab_win >= 128
            union = np.zeros_like(cb)
            a = -35.0
            while a <= 35.0:
                rot = rotate_mask(trl_win, a)
                ov = cb & rot
                if ov.any():
                    back = rotate_mask((ov.astype(np.uint8) * 255), -a)
                    union |= back
                a += 0.5
            # union is in window coords; express bbox in art
            # coords of the trailer layer.
            ys, xs = np.nonzero(union)
            ax = xs - half + pin_x
            ay = ys - half + pin_y
            in_art = (ax >= 0) & (ax < w) & (ay >= 0) & (ay < h)
            ax, ay = ax[in_art], ay[in_art]
            entry["trimOption"] = {
                "pixels": int(len(ax)),
                "bboxArt": [int(ax.min()), int(ay.min()),
                            int(ax.max()), int(ay.max())],
                "depthFromTrailerFrontPx": None,  # filled below
                "widthPx": int(ax.max() - ax.min() + 1),
            }
            # trailer front = smallest art row with solid
            # trailer pixels in the layer
            trows = np.nonzero((trl_m >= 128).any(axis=1))[0]
            entry["trimOption"]["depthFromTrailerFrontPx"] = int(
                ay.max() - int(trows.min()) + 1)
            entry["trimOption"]["frontRowsSpanPx"] = int(
                ay.max() - ay.min() + 1)

            # --- OPTION A: smallest setback zeroing <=35 deg
            cap = int(0.10 * h)
            found = None
            g = 8
            while g <= cap:
                r2 = sweep(cab_m, shifted(trl_m, g), pin_x, pin_y,
                           half, 35.0, 2.0)
                if worst_le(r2, 35.0) == 0:
                    # verify at 0.5 deg
                    rv = sweep(cab_m, shifted(trl_m, g), pin_x,
                               pin_y, half, 35.0, 0.5)
                    if worst_le(rv, 35.0) == 0:
                        found = g
                        break
                g += 8
            if found is None:
                # minimizer over the ladder at 2 deg sampling
                best = None
                g = 0
                while g <= cap:
                    r2 = sweep(cab_m, shifted(trl_m, g), pin_x,
                               pin_y, half, 35.0, 2.0)
                    wv = worst_le(r2, 35.0)
                    if best is None or wv < best[1]:
                        best = (g, wv)
                    g += 8
                entry["setbackOption"] = {
                    "zeroingGapPx": None,
                    "capPx": cap,
                    "minimizerGapPx": best[0],
                    "minimizerWorst35": best[1],
                }
            else:
                entry["setbackOption"] = {
                    "zeroingGapPx": found,
                    "zeroingGapPctOfLength": round(100.0 * found / h, 2),
                    "capPx": cap,
                }

            # --- OPTION C: kingpin forward 2% / 4% of length
            entry["kingpinForward"] = {}
            for pct in (0.02, 0.04):
                dy = int(round(pct * h))
                r3 = sweep(cab_m, trl_m, pin_x, pin_y - dy, half,
                           35.0, 1.0)
                entry["kingpinForward"][f"{int(pct*100)}pct"] = {
                    "hingeShiftPx": dy,
                    "worst35": worst_le(r3, 35.0),
                }

        results[make] = entry
        print(f"{make}: 0deg={st['overlap0']} zero±{st['zeroRangeDeg']}° "
              f"worst35={st['worst35']}@{st['worst35Angle']}° "
              f"90°={st['resid90']}"
              + (f" setback0={entry['setbackOption'].get('zeroingGapPx')}"
                 f" trim={entry['trimOption']['pixels']}px"
                 if st['worst35'] > 0 else " CLEAN"))

    with open(os.path.join(OUT, "sweep-natural.json"), "w") as f:
        json.dump(results, f, indent=1)
    print("wrote", os.path.join(OUT, "sweep-natural.json"))


if __name__ == "__main__":
    main()
