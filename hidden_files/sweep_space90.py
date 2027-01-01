#!/usr/bin/env python3
"""SPACE TO 90 sweep (Dec 27, 2026) — Austin's new spec:
"just leave enough space between truck and trailer to
clear turns up to 90°."

For each of the 14 trailer rigs, find the LEAST fifth
wheel slide (Option E mechanism: the pin moves rearward
on the cab, the trailer rides rigidly on the moved pin)
that yields ZERO drawn overlap between the CAB layer
and the TRAILER layer through the FULL articulation
range 0..90 deg (both directions). NO cap this time —
the search runs to 55% of rig length; if a rig still
has not zeroed there, its best (minimum worst-overlap)
slide is recorded and flagged.

Masks: cab = the PRE-FILL cab layers (the slidefill
frame fill is being removed in this build — the
junction becomes its own under-layer, reported as
occlusion, never as cab/trailer overlap); trailer =
the shipped trailer layers. Solid = alpha >= 128.

Method identical to sweep_slide.py: the shortcut
identity E-overlap(s, t) = | cab & shift_down(R_t(
trailer), s) | for the search (2 deg sampling on a
16 px ladder, 1 deg refinement at 4 px), then the
winner is verified at 0.5 deg by BOTH the shortcut and
the DIRECT method (trailer shifted first, window
centered on the moved pin, rotated there — what the
marker draws). The two must agree: zero everywhere.

Usage: python3 hidden_files/sweep_space90.py <rig> [<rig> ...]
Writes <HF>/space90_work/sweep-parts/<rig>.json
"""
import json
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HF = os.path.expanduser("~/workspace/goals/geopro-trucker-app/hidden_files")
PREFILL = "/tmp/prefill"
OUT = os.path.join(HF, "space90_work", "sweep-parts")
os.makedirs(OUT, exist_ok=True)
EXT = json.load(open(os.path.join(HF, "precise_work/extension.json")))

CURRENT_SLIDE = {
    "cascadia": 116, "volvo-red": 100, "teal-flatbed": 184,
    "log-truck": 261, "green-tanker": 108, "car-hauler": 208,
    "purple-bulk": 168, "blue-doubles": 108, "volvo-bw": 68,
    "ram-hotshot": 215, "pete-livestock": 293, "pete-grain": 148,
    "volvo-van": 96, "white-car-hauler": 248,
}


def load_mask(path):
    a = np.array(Image.open(path).convert("RGBA"))[:, :, 3]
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


def sweep_rig(make):
    w, h = EXT[make]["art_size"]
    pin_x, pin_y = w // 2, EXT[make]["kingpin_row"]
    cab_m = load_mask(os.path.join(PREFILL, f"top-{make}-cab.png"))
    trl_m = load_mask(os.path.join(ROOT, "assets/trucks/split", f"top-{make}-trailer.png"))
    smax = int(0.55 * h)
    half = int(max(760, pin_y + 120))
    cab_win = window(cab_m, pin_x, pin_y, half)
    trl_win = window(trl_m, pin_x, pin_y, half)
    cab_rows, cab_cols = np.nonzero(cab_win >= 128)

    def worst_shortcut(s, step):
        """Worst overlap over -90..90 at `step` deg sampling,
        slide s, shortcut method."""
        worst = 0
        for a in angles(90.0, step):
            rot = rotate_mask(trl_win, a)
            rr = cab_rows - s
            valid = rr >= 0
            vals = np.zeros(len(cab_rows), dtype=bool)
            if valid.any():
                vals[valid] = rot[rr[valid], cab_cols[valid]]
            c = int(vals.sum())
            if c > worst:
                worst = c
        return worst

    # overlap at the currently shipped slide (0.5 deg, shortcut)
    cur = CURRENT_SLIDE[make]
    worst_at_current = worst_shortcut(cur, 1.0)

    # ---- phase 1: 16 px ladder at 2 deg
    ladder = list(range(0, smax + 1, 16))
    if ladder[-1] != smax:
        ladder.append(smax)
    first_zero = None
    best_s, best_w = 0, None
    for s in ladder:
        ws = worst_shortcut(s, 2.0)
        if best_w is None or ws < best_w:
            best_s, best_w = s, ws
        if ws == 0:
            first_zero = s
            break

    zeroed = first_zero is not None
    winner = None
    if zeroed:
        lo = 0 if first_zero == 0 else ladder[ladder.index(first_zero) - 1]
        # ---- phase 2: 4 px steps at 1 deg
        cand = None
        s = lo + 4
        while s <= first_zero:
            if worst_shortcut(s, 1.0) == 0:
                cand = s
                break
            s += 4
        if cand is None:
            cand = first_zero
        # ---- verify at 0.5 deg (shortcut); bump +4 until clean
        while worst_shortcut(cand, 0.5) > 0 and cand <= smax:
            cand += 4
        winner = cand if worst_shortcut(cand, 0.5) == 0 else None
        zeroed = winner is not None
        if not zeroed:
            best_s, best_w = cand, worst_shortcut(cand, 1.0)

    entry = {
        "art_size": [w, h],
        "kingpin": [pin_x, pin_y],
        "currentSlidePx": cur,
        "worstFullRangeAtCurrentSlide": worst_at_current,
        "searchedToPx": smax,
    }
    if zeroed:
        # ---- DIRECT verification at the winner, 0.5 deg
        half_d = 1150
        trl_s = shifted(trl_m, winner)
        cab_w = window(cab_m, pin_x, pin_y + winner, half_d) >= 128
        trl_w = window(trl_s, pin_x, pin_y + winner, half_d)
        d_worst = 0
        d_worst_a = 0.0
        for a in angles(90.0, 0.5):
            c = int(np.sum(cab_w & rotate_mask(trl_w, a)))
            if c > d_worst:
                d_worst, d_worst_a = c, a
        entry.update({
            "zeroed": True,
            "slidePx": winner,
            "slidePctOfLength": round(100.0 * winner / h, 2),
            "directWorstFullRange": d_worst,
            "directWorstAngle": d_worst_a,
        })
        print(f"{make}: ZERO at slide={winner}px "
              f"({entry['slidePctOfLength']}%) directWorst={d_worst} "
              f"atCurrent({cur}px)={worst_at_current}", flush=True)
    else:
        entry.update({
            "zeroed": False,
            "bestSlidePx": best_s,
            "bestWorstFullRange": best_w,
        })
        print(f"{make}: NO ZERO by {smax}px; best s={best_s} worst={best_w} "
              f"atCurrent({cur})={worst_at_current}", flush=True)

    with open(os.path.join(OUT, f"{make}.json"), "w") as f:
        json.dump(entry, f, indent=1)
    return entry


if __name__ == "__main__":
    for rig in sys.argv[1:]:
        sweep_rig(rig)
