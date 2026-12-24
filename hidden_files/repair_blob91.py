#!/usr/bin/env python3
"""Build #91 (item 2): repair the teal Peterbilt flatbed's
smoke-stack blob.

The master top art (assets/trucks/top-teal-flatbed.png)
carries a black soot BALL baked onto the RIGHT stack tip —
the left stack ends in a clean curved chrome tip. The ball
propagates into every derived teal cab / full-rig marker
file (plain + smoke, regular/small/tiny, 1x/2x/3x).

Repair, per file, in the file's own coordinates: find the
cab roofline (first row where the center band is mostly
opaque — above it only the stacks live), measure each
stack's pipe where it meets the roof, clear the right
stack's above-roof box, and paste the LEFT stack's
above-roof box mirrored onto it. The stack tip is restored
from the vehicle's own art — nothing is redrawn.

Audit (same session): every other vehicle's stacks end
clean (contact sheets + an asymmetry detector over all
markers-nav PNGs and both master sets — only teal flags).
"""
import os
import shutil

import numpy as np
from PIL import Image

ROOT = "/home/hatch/workspace/trucker-app/geopro"
NAV = os.path.join(ROOT, "assets/markers-nav")
BACKUP = "/tmp/b91/orig"
os.makedirs(BACKUP, exist_ok=True)

FILES = [os.path.join(ROOT, "assets/trucks/top-teal-flatbed.png")]
for stem in ("teal-flatbed", "teal-flatbed-smoke",
             "teal-flatbed-cab", "teal-flatbed-cab-smoke"):
    for size in ("", "-small", "-tiny"):
        for dens in ("", "@2x", "@3x"):
            FILES.append(os.path.join(NAV, f"{stem}{size}{dens}.png"))


def roofline(a: np.ndarray) -> int | None:
    h, w, _ = a.shape
    band = a[:, int(w * 0.40):int(w * 0.60), 3] > 128
    for y in range(h):
        if band[y].mean() >= 0.5:
            return y
    return None


def spans(a: np.ndarray, y: int, x0: int, x1: int):
    row = a[y, x0:x1, 3] > 40
    xs = np.where(row)[0]
    if len(xs) == 0:
        return None
    return (int(xs.min()) + x0, int(xs.max()) + x0)


def pipe_span(a: np.ndarray, R: int, x0: int, x1: int):
    """Narrowest opaque span in the rows just above the
    roofline — the pipe where it meets the roof, below the
    tip (and below the blob, which sits at the tip)."""
    best = None
    for y in range(max(0, R - 10), R):
        s = spans(a, y, x0, x1)
        if s and (best is None or (s[1] - s[0]) < (best[1] - best[0])):
            best = s
    return best


def repair(path: str) -> str:
    im = Image.open(path).convert("RGBA")
    a = np.asarray(im).astype(int)
    h, w, _ = a.shape
    R = roofline(a)
    if R is None or R < 4:
        return f"SKIP {os.path.basename(path)}: no roofline"
    third = w // 3
    pl = pipe_span(a, R, 0, third + w // 12)
    pr = pipe_span(a, R, w - third - w // 12, w)
    if pl is None or pr is None:
        return f"SKIP {os.path.basename(path)}: pipe not found L={pl} R={pr}"
    pipe_w = pr[1] - pr[0] + 1
    pad = max(1, round(pipe_w * 0.35))
    # Source box: the left stack above the roof.
    zone = a[:R, :, 3] > 40
    left_cols = zone[:, :third + w // 12]
    ys = np.where(left_cols.any(axis=1))[0]
    if len(ys) == 0:
        return f"SKIP {os.path.basename(path)}: no left stack"
    top = int(ys.min())
    sx0 = max(0, pl[0] - pad)
    sx1 = min(w - 1, pl[1] + pad)
    src = im.crop((sx0, top, sx1 + 1, R)).transpose(
        Image.Transpose.FLIP_LEFT_RIGHT)
    src_c = (pl[0] + pl[1]) / 2.0
    dst_c = (pr[0] + pr[1]) / 2.0
    dx = int(round(dst_c - src_c))
    dx0 = sx0 + dx
    # Clear the destination box, then paste the mirrored tip.
    out = np.asarray(im).copy()
    out[top:R, max(0, dx0):dx0 + (sx1 - sx0) + 1] = 0
    out_im = Image.fromarray(out.astype(np.uint8), "RGBA")
    out_im.paste(src, (dx0, top), src)
    shutil.copy(path, os.path.join(BACKUP, os.path.basename(path)))
    out_im.save(path)
    return (f"OK {os.path.basename(path)}: R={R} pipeL={pl} pipeR={pr} "
            f"top={top} dx={dx}")


if __name__ == "__main__":
    for f in FILES:
        if not os.path.exists(f):
            print("MISSING", f)
            continue
        print(repair(f))
