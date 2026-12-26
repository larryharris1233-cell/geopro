#!/usr/bin/env python3
"""Census for the FACINGSEQ step: list every detected lamp
component (routefix detect()) per rig with its centroid as
fractions of the CONTENT box, so the left/middle/right
grouping + per-side 3-lamp split can be set on real data.
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_lamps_routefix import detect, EXCLUDE  # noqa: E402

TRUCKS = "/home/hatch/workspace/trucker-app/geopro-fresh/assets/trucks"


def census(name: str) -> None:
    img = Image.open(os.path.join(TRUCKS, f"{name}.png")).convert("RGBA")
    h, w = img.size[1], img.size[0]
    red, amber, arr = detect(img)
    for (fx0, fy0, fx1, fy1) in EXCLUDE.get(name, []):
        x0, y0, x1, y1 = int(fx0 * w), int(fy0 * h), int(fx1 * w), int(fy1 * h)
        red[y0:y1, x0:x1] = False
        amber[y0:y1, x0:x1] = False
    a = arr[:, :, 3]
    ys, xs = np.where(a > 40)
    if len(ys) == 0:
        print(f"{name}: NO CONTENT")
        return
    top, bot, left, right = ys.min(), ys.max(), xs.min(), xs.max()
    cw = right - left + 1
    ch = bot - top + 1
    print(f"{name}: canvas {w}x{h} content x[{left},{right}] y[{top},{bot}]")
    for label, mask in (("R", red), ("A", amber)):
        lab, n = ndimage.label(mask)
        comps = []
        for i in range(1, n + 1):
            comp = lab == i
            yy, xx = np.where(comp)
            comps.append((
                (xx.mean() - left) / cw,
                (yy.mean() - top) / ch,
                int(comp.sum()),
                (xx.max() - xx.min() + 1) / cw,
                (yy.max() - yy.min() + 1) / ch,
            ))
        comps.sort()
        for (cx, cy, px, bw, bh) in comps:
            print(f"   {label} cx={cx:.3f} cy={cy:.3f} px={px} bw={bw:.3f} bh={bh:.3f}")


if __name__ == "__main__":
    names = []
    for f in sorted(os.listdir(TRUCKS)):
        if f.startswith(("top-", "bobtail-")) and f.endswith(".png"):
            names.append(f[:-4])
    for name in names:
        census(name)
