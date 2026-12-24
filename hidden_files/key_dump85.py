#!/usr/bin/env python3
"""Build #85 (item 11, Austin, Dec 19, 2026): the dump truck's
bed filled with rock and dirt. The AI edits of the top master
and the picker picture came back RGB on white (raws in
dump85-raw/ — AI re-draws, disclosed in build85-report.md).
Restore transparency with the same EDGE-CONNECTED white key
as key_livestock83.py: only near-white pixels reachable from
the border become transparent, so the silver bed walls and
chrome survive. Soft alpha ramp by whiteness; tight-crop to
alpha. Originals backed up as hidden_files/pre85-*.png.
"""
import os

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = "/home/hatch/workspace/trucker-app/geopro"
JOBS = [
    (
        "hidden_files/dump85-raw/media-generation-top-dump-truck-loaded-0-bfc66df7-7cb0-4f41-9e21-962b8baf6762.webp",
        "assets/trucks/top-dump-truck.png",
        "hidden_files/pre85-top-dump-truck.png",
    ),
    (
        "hidden_files/dump85-raw/media-generation-picker-dump-truck-loaded-0-3b45aebb-70fa-4e1c-bce2-9ea3e391368e.webp",
        "assets/trucks/picker-dump-truck.png",
        "hidden_files/pre85-picker-dump-truck.png",
    ),
]

for src, dst, bak in JOBS:
    orig = os.path.join(ROOT, dst)
    if not os.path.exists(os.path.join(ROOT, bak)):
        Image.open(orig).save(os.path.join(ROOT, bak))
    img = Image.open(os.path.join(ROOT, src)).convert("RGB")
    a = np.asarray(img).astype(np.int16)
    near_white = (a.min(axis=2) > 238) & ((a.max(axis=2) - a.min(axis=2)) < 24)
    labels, _n = ndimage.label(near_white)
    border_labels = set()
    border_labels.update(np.unique(labels[0, :]))
    border_labels.update(np.unique(labels[-1, :]))
    border_labels.update(np.unique(labels[:, 0]))
    border_labels.update(np.unique(labels[:, -1]))
    border_labels.discard(0)
    bg = np.isin(labels, list(border_labels))
    whiteness = a.min(axis=2).astype(np.float32)
    soft = np.clip((248.0 - whiteness) / 14.0, 0.0, 1.0)
    alpha = np.where(bg, soft, 1.0)
    rgba = np.dstack([np.asarray(img), (alpha * 255).astype(np.uint8)])
    out = Image.fromarray(rgba, "RGBA")
    al = rgba[..., 3]
    ys, xs = np.where(al > 10)
    crop = out.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    crop.save(orig)
    print(f"{dst}: keyed + installed, {crop.size[0]}x{crop.size[1]}")
