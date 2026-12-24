#!/usr/bin/env python3
"""Build #91 (item 2) — v2 (supersedes repair_blob91.py).

v1 cleared only a pipe-width box; the blob is WIDER than
the pipe and taller than the tip, so its overhang survived.
v2 mirrors the whole above-roof zone around the axis
between the two stack pipes: the right stack becomes the
exact mirror of the clean left stack. Replacement is
bounded on the right by the blob's own right edge (+ pad),
so nothing else in the zone is disturbed.

Geometry (roofline + pipe spans) is measured on each PLAIN
file and reused for its smoke twin — the twin's soft glow
defeats pipe measurement but shares the plain file's
composition exactly.

Originals were backed up to /tmp/b91/orig by v1; this
script restores every file from there first, so it runs
from a clean slate.
"""
import os
import shutil

import numpy as np
from PIL import Image

ROOT = "/home/hatch/workspace/trucker-app/geopro"
NAV = os.path.join(ROOT, "assets/markers-nav")
BACKUP = "/tmp/b91/orig"

STEMS = ("teal-flatbed", "teal-flatbed-cab")
SIZES = ("", "-small", "-tiny")
DENS = ("", "@2x", "@3x")


def path_for(stem, size, dens, smoke):
    s = stem + ("-smoke" if smoke else "") + size + dens + ".png"
    return os.path.join(NAV, s)


def roofline(a):
    h, w, _ = a.shape
    band = a[:, int(w * 0.40):int(w * 0.60), 3] > 128
    for y in range(h):
        if band[y].mean() >= 0.5:
            return y
    return None


def pipe_span(a, R, x0, x1):
    best = None
    for y in range(max(0, R - 10), R):
        row = a[y, x0:x1, 3] > 40
        xs = np.where(row)[0]
        if len(xs) == 0:
            continue
        s = (int(xs.min()) + x0, int(xs.max()) + x0)
        if best is None or (s[1] - s[0]) < (best[1] - best[0]):
            best = s
    return best


def geometry(path):
    a = np.asarray(Image.open(path).convert("RGBA")).astype(int)
    h, w, _ = a.shape
    R = roofline(a)
    third = w // 3
    pl = pipe_span(a, R, 0, third + w // 12)
    pr = pipe_span(a, R, w - third - w // 12, w)
    axis = ((pl[0] + pl[1]) / 2.0 + (pr[0] + pr[1]) / 2.0) / 2.0
    return R, axis


def repair(path, R, axis):
    im = Image.open(path).convert("RGBA")
    a = np.asarray(im).copy()
    h, w, _ = a.shape
    zone = a[:R]
    opaque = zone[:, :, 3] > 40
    # Blob right edge: rightmost opaque pixel in the right
    # half of the zone.
    xs = np.where(opaque[:, int(axis):])[1]
    blob_right = int(xs.max()) + int(axis) if len(xs) else int(axis)
    pad = max(2, round(R * 0.08))
    x_end = min(w - 1, blob_right + pad)
    x_start = int(np.ceil(axis))
    for x in range(x_start, x_end + 1):
        sx = int(round(2 * axis - x))
        if 0 <= sx < w:
            a[:R, x] = zone[:, sx]
    Image.fromarray(a.astype(np.uint8), "RGBA").save(path)
    return f"R={R} axis={axis:.1f} replaced x {x_start}..{x_end}"


def main():
    jobs = []
    master = os.path.join(ROOT, "assets/trucks/top-teal-flatbed.png")
    jobs.append((master, master))
    for stem in STEMS:
        for size in SIZES:
            for dens in DENS:
                jobs.append((path_for(stem, size, dens, False),
                             path_for(stem, size, dens, False)))
                jobs.append((path_for(stem, size, dens, True),
                             path_for(stem, size, dens, False)))
    for target, geom_src in jobs:
        bak = os.path.join(BACKUP, os.path.basename(target))
        if os.path.exists(bak):
            shutil.copy(bak, target)
        R, axis = geometry(geom_src)
        print(os.path.basename(target), repair(target, R, axis))


if __name__ == "__main__":
    main()
