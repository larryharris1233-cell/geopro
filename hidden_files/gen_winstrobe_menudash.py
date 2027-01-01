#!/usr/bin/env python3
"""Menu-dash step: the WRECKER's back-window strobes (Austin,
Dec 25, 2026, 3:29-3:33 PM CT).

Final form v3, approved "Perfect": two SMALL strobes INSIDE
the cab's back window — red on one side, blue on the other,
ALTERNATING — running with the stopped/hazard lights,
alongside the front light bar and the rear side clusters.
The white window flash (v1 too big/harsh, v2 fitted but
superseded) is DROPPED — do not revive it.

Method: the window glass is detected in the wrecker art
itself (dark, opaque pixels inside a tight search box over
the cab back — measured bbox x 198-358, y 212-278 of the
565x1029 canvas). Each strobe is a small radial light —
hot core + soft halo — CLIPPED to the glass mask so no
light ever spills onto the red paint around the window.
Two full-canvas state layers, drawn over the art in the
identical box like every other lamp layer:
  winstrobe-wrecker-red.png  /  winstrobe-wrecker-blue.png
The app alternates them (~280 ms) while the hazards run.
"""
import os

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ART = os.path.join(ROOT, 'assets', 'trucks', 'top-wrecker.png')
OUTDIR = os.path.join(ROOT, 'assets', 'trucks', 'lamps')

SS = 3
RED = (255, 45, 40)
BLUE = (45, 90, 255)
CORE_R = 11.0    # art px — "very small" (the approved preview's size)
HALO_R = 24.0    # art px — fits inside the ~66 px tall glass


def glass_mask(arr):
    """The rear-window glass: dark opaque pixels in the cab-back box."""
    H, W = arr.shape[:2]
    x0, x1 = int(0.30 * W), int(0.68 * W)
    y0, y1 = int(0.18 * H), int(0.30 * H)
    reg = arr[y0:y1, x0:x1].astype(int)
    lum = reg[:, :, :3].mean(axis=2)
    m = (lum < 70) & (reg[:, :, 3] > 200)
    full = np.zeros((H, W), dtype=bool)
    full[y0:y1, x0:x1] = m
    return full


def render(arr, glass, cx, cy, color, out_name):
    H, W = arr.shape[:2]
    # Halo clipped to the (slightly dilated) glass, so the
    # light lives inside the window and nowhere else.
    clip = Image.fromarray((glass * 255).astype(np.uint8)).filter(
        ImageFilter.MaxFilter(9))
    clip = clip.filter(ImageFilter.GaussianBlur(2))
    clip_a = np.asarray(clip).astype(np.float32) / 255.0

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    halo = np.clip(1 - d / HALO_R, 0, 1) ** 1.8
    layer = np.zeros((H, W, 4), dtype=np.float32)
    layer[:, :, 0] = color[0]
    layer[:, :, 1] = color[1]
    layer[:, :, 2] = color[2]
    layer[:, :, 3] = halo * 120 * clip_a
    core = np.clip(1 - d / CORE_R, 0, 1)
    layer[:, :, 3] = np.maximum(layer[:, :, 3], core * 255 * clip_a)
    # Hot center, tinted toward white like a real strobe lens.
    hot = np.clip(1 - d / (CORE_R * 0.45), 0, 1)
    for c in range(3):
        layer[:, :, c] = layer[:, :, c] * (1 - hot * 0.55) + 255 * (hot * 0.55)
    img = Image.fromarray(layer.astype(np.uint8), 'RGBA')
    # Supersample soften: a final 1px blur keeps the dot from
    # reading as a hard drawn circle at map size.
    img = img.filter(ImageFilter.GaussianBlur(0.7))
    img.save(os.path.join(OUTDIR, out_name))
    lit = int((np.asarray(img)[:, :, 3] > 12).sum())
    print(f'{out_name}: strobe at ({cx:.0f},{cy:.0f}), {lit} lit px')


def main():
    arr = np.asarray(Image.open(ART).convert('RGBA'))
    glass = glass_mask(arr)
    ys, xs = np.where(glass)
    assert len(xs) > 1000, 'glass detection failed'
    cy = float(np.median(ys))
    red_x = float(np.percentile(xs, 30))
    blue_x = float(np.percentile(xs, 70))
    print(f'glass bbox x {xs.min()}-{xs.max()}, y {ys.min()}-{ys.max()}; '
          f'cy {cy:.0f}, red x {red_x:.0f}, blue x {blue_x:.0f}')
    render(arr, glass, red_x, cy, RED, 'winstrobe-wrecker-red.png')
    render(arr, glass, blue_x, cy, BLUE, 'winstrobe-wrecker-blue.png')
    print('window strobe layers done')


if __name__ == '__main__':
    main()
