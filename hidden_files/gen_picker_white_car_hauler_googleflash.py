#!/usr/bin/env python3
"""GOOGLE FLASH + PICKER step: the White Car Hauler's picker
image becomes Austin's approved front three-quarter
generation (Dec 26, 2026, 8:47 AM CT thumbs-up on
media-generation-put-like-the-others-truck-faci-....webp —
white cab facing forward, red hauler sideways, navy
background, like the other picker trucks).

Same pipeline as the routefix cutout: border-connected
flood cut (background-colored regions touching the image
edge go transparent, so the rig's own dark glass/bodywork
survives), a flat-pocket pass for the backdrop pockets the
trailer frame encloses, ~1 px feathered edge with
navy-fringe decontamination. The backdrop is a near-solid
navy (9,29,61), sampled at the corners.
"""
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = "/home/hatch/workspace/imagine_media/media-generation-put-like-the-others-truck-faci-0-8f21abee-ea21-42db-af47-e1a30600605e.webp"
DST = "/home/hatch/workspace/trucker-app/geopro-fresh/assets/trucks/picker-white-car-hauler.png"
BG = np.array([9.0, 29.0, 61.0])

img = Image.open(SRC).convert("RGB")
arr = np.asarray(img).astype(np.float32)
h, w, _ = arr.shape

dist = np.sqrt(((arr - BG) ** 2).sum(axis=2))

# Border-connected flood: label background-like regions,
# only the ones touching an edge go transparent. The
# threshold stays tight (the backdrop is flat to within a
# few units): tire rubber sits ~40 from the backdrop color
# and the contact shadow ~46 — a loose threshold eats both.
bg_like = dist < 30
lab, n = ndimage.label(bg_like)
edge_labels = set()
edge_labels.update(np.unique(lab[0, :]))
edge_labels.update(np.unique(lab[-1, :]))
edge_labels.update(np.unique(lab[:, 0]))
edge_labels.update(np.unique(lab[:, -1]))
bgmask = np.isin(lab, [l for l in edge_labels if l != 0])

# Flat-pocket pass: enclosed backdrop pockets (under the
# trailer frame, between the posts) are the same flat navy
# — key any remaining component that is uniformly the
# backdrop color (very low internal variance). The rig's
# glass and paint are never that flat.
pocket = (~bgmask) & (dist < 20)
lab2, n2 = ndimage.label(pocket)
for i in range(1, n2 + 1):
    comp = lab2 == i
    if comp.sum() < 40:
        continue
    if arr[comp].std(axis=0).max() < 4.0:
        bgmask |= comp

alpha = np.where(bgmask, 0.0, 1.0)
alpha = ndimage.gaussian_filter(alpha, 0.7)
alpha = np.clip(alpha * 1.6 - 0.3, 0.0, 1.0)

# Decontaminate: un-blend edge pixels from the navy
# backdrop (observed = fg*a + bg*(1-a)).
a3 = alpha[:, :, None]
rgb = arr.copy()
semi = (alpha > 0.01) & (alpha < 0.99)
if semi.any():
    un = (arr - BG[None, None, :] * (1.0 - a3)) / np.maximum(a3, 1e-3)
    rgb[semi] = np.clip(un[semi], 0, 255)

out = np.dstack([rgb, alpha * 255.0]).astype(np.uint8)
cut = Image.fromarray(out, "RGBA")
print("bbox:", cut.getbbox(), "of", cut.size)
cut.save(DST)
print("wrote", DST, cut.size, cut.mode)
