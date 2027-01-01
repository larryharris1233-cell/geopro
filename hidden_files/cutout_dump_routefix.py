#!/usr/bin/env python3
"""ROUTEFIX step (Austin, Dec 25, 2026, 1:39 PM CT 'Start'):
the dump truck's rear/driving art becomes the LOADED bed —
same black dump truck, bed heaped with rock and dirt
(approved source ~/workspace/your_files/dump-truck-rear-rock-dirt.webp).

Same pipeline as the art step: border-connected flood cut
(white regions touching the image edge go transparent, so
white/silver bodywork survives), ~1 px feathered edge with
white-fringe decontamination, then the silhouette seated in
the EXACT canvas of the outgoing top-dump-truck.png
(1040x2352, content full-frame) so the rig's framing — and
the lamp fractions that ride it — do not move. Austin
reversed the lowering idea: height/position unchanged.
"""
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = "/home/hatch/workspace/your_files/dump-truck-rear-rock-dirt.webp"
DST = "/home/hatch/workspace/trucker-app/geopro-fresh/assets/trucks/top-dump-truck.png"
CANVAS_W, CANVAS_H = 1040, 2352

img = Image.open(SRC).convert("RGB")
arr = np.asarray(img).astype(np.float32)
h, w, _ = arr.shape

# "White" = bright and near-neutral.
mx = arr.max(axis=2)
mn = arr.min(axis=2)
white = (mn > 225) & ((mx - mn) < 26)

# Border-connected flood: label white regions, keep only
# the ones that touch an edge transparent.
lab, n = ndimage.label(white)
edge_labels = set()
edge_labels.update(np.unique(lab[0, :]))
edge_labels.update(np.unique(lab[-1, :]))
edge_labels.update(np.unique(lab[:, 0]))
edge_labels.update(np.unique(lab[:, -1]))
bg = np.isin(lab, [l for l in edge_labels if l != 0])

alpha = np.where(bg, 0.0, 1.0)
# Feather: soften the silhouette edge by ~1 px.
alpha = ndimage.gaussian_filter(alpha, 0.7)
alpha = np.clip(alpha * 1.6 - 0.3, 0.0, 1.0)

# Decontaminate: un-blend edge pixels from the white
# background (observed = fg*a + white*(1-a)).
a3 = alpha[:, :, None]
rgb = arr.copy()
semi = (alpha > 0.01) & (alpha < 0.99)
if semi.any():
    un = (arr - 255.0 * (1.0 - a3)) / np.maximum(a3, 1e-3)
    rgb[semi] = np.clip(un[semi], 0, 255)

out = np.dstack([rgb, alpha * 255.0]).astype(np.uint8)
cut = Image.fromarray(out, "RGBA")

# Seat: the outgoing art's content fills its whole canvas,
# so stretch the new silhouette's bbox to the full canvas,
# exactly as the old photo was seated.
bbox = cut.getbbox()
print("silhouette bbox:", bbox, "of", cut.size)
sil = cut.crop(bbox)
seated = sil.resize((CANVAS_W, CANVAS_H), Image.LANCZOS)
seated.save(DST)
print("wrote", DST, seated.size)
