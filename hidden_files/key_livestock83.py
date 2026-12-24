#!/usr/bin/env python3
"""Build #83 (item 13, cattle-hauler red outline): the AI edits of
the livestock picker/top art came back RGB on white. Restore
transparency with an EDGE-CONNECTED white key: only near-white
pixels reachable from the image border become transparent, so
the silver trailer and interior chrome highlights (never
border-connected) survive. Soft alpha ramp on the keyed region
by whiteness. Tight-crop to alpha. Originals backed up as
hidden_files/pre83-*.png; raws stay in livestock-redo83/."""
import os
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = "/home/hatch/workspace/trucker-app/geopro"
JOBS = [
    (
        "hidden_files/livestock-redo83/media-generation-top-pete-livestock-red-0-8a2b4c06-b903-4a46-b4f9-b08d8aa7c076.png",
        "assets/trucks/top-pete-livestock.png",
    ),
    (
        "hidden_files/livestock-redo83/media-generation-picker-pete-livestock-red-0-31ad6969-616a-44c5-957e-84cbdf434dcb.png",
        "assets/trucks/picker-pete-livestock.png",
    ),
]

for src, dst in JOBS:
    img = Image.open(os.path.join(ROOT, src)).convert("RGB")
    a = np.asarray(img).astype(np.int16)
    # Near-white mask: every channel bright and low chroma spread.
    near_white = (a.min(axis=2) > 238) & ((a.max(axis=2) - a.min(axis=2)) < 24)
    labels, n = ndimage.label(near_white)
    border_labels = set()
    border_labels.update(np.unique(labels[0, :]))
    border_labels.update(np.unique(labels[-1, :]))
    border_labels.update(np.unique(labels[:, 0]))
    border_labels.update(np.unique(labels[:, -1]))
    border_labels.discard(0)
    bg = np.isin(labels, list(border_labels))
    # Soft edge: alpha 0 deep in the background, ramping up as
    # whiteness falls off near the subject boundary.
    whiteness = a.min(axis=2).astype(np.float32)  # 0..255
    soft = np.clip((248.0 - whiteness) / 14.0, 0.0, 1.0)  # 1 at <=234
    alpha = np.where(bg, soft, 1.0)
    rgba = np.dstack([np.asarray(img), (alpha * 255).astype(np.uint8)])
    out = Image.fromarray(rgba, "RGBA")
    al = rgba[..., 3]
    ys, xs = np.where(al > 10)
    crop = out.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    crop.save(os.path.join(ROOT, dst))
    print(dst, "->", crop.size)
print("done")
