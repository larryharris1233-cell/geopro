#!/usr/bin/env python3
"""ANGLE build step v2: lamp fits for the 28 redrawn arts.

Detection runs on a downscaled (~380 px wide) blurred copy —
the shipped art scale, where the established component filters
behave (the new art at full res is heavily textured and the
detector drowned in specks). Centers/radii map back to full res
for painting. Rules unchanged:
- hazard layers: FULL-LENGTH detection (every painted lamp);
  stopped = all lights flash together.
- seq layers: dynamic rearmost band, 3 steps per side marching
  outward, middle band out of the chase.
Per-rig fits land in FITS below after the QA composite read.
White Car Hauler + volvo-bw are NOT regenerated (art unchanged).
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
TRUCKS = os.path.join(ROOT, "assets/trucks")
LAMPS = os.path.join(TRUCKS, "lamps")
WORK = os.path.join(ROOT, "hidden_files/angle_work/lamps")
os.makedirs(WORK, exist_ok=True)

TOPS = ['cascadia', 'volvo-red', 'teal-flatbed', 'log-truck',
        'green-tanker', 'car-hauler', 'purple-bulk', 'blue-doubles',
        'ram-hotshot', 'pete-livestock', 'pete-grain', 'volvo-van',
        'rv', 'tour-bus', 'dump-truck', 'wrecker']
BOBS = ['cascadia', 'volvo-red', 'teal-flatbed', 'log-truck',
        'green-tanker', 'car-hauler', 'purple-bulk', 'blue-doubles',
        'ram-hotshot', 'pete-livestock', 'pete-grain', 'volvo-van']

# Per-rig fits: {'exclude': [(x0,y0,x1,y1) fracs]} applied at
# full-res coordinates before downscale.
FITS: dict[str, dict] = {
    # The cars on the deck are cargo — their lights never flash.
    # The hauler frame's own edge lamps + rear cluster stay.
    'top-car-hauler': {'exclude': [(0.30, 0.05, 0.70, 0.92)],
                       # the red/white tape strip along the very
                       # bottom edge is not a lamp — out of the chase
                       'seq_exclude': [(0.0, 0.972, 1.0, 1.0)]},
    # Sun glints on the log load are not lamps; the trailer's
    # edge lamps, cab markers and rear cluster stay.
    'top-log-truck': {'exclude': [(0.20, 0.08, 0.80, 0.88)]},
    # Same for sun glints on the dirt load.
    'top-dump-truck': {'exclude': [(0.18, 0.36, 0.82, 0.86)]},
}

TARGET_W = 300


def merge(lamps):
    """Collapse halo fragments: detections whose centers sit
    within ~one radius of a bigger detection are the same lamp."""
    keep = []
    for lamp in sorted(lamps, key=lambda c: -c[2]):
        cx, cy, r, _ = lamp
        if all((cx - kx) ** 2 + (cy - ky) ** 2 > (0.95 * (r + kr)) ** 2
               for (kx, ky, kr, _) in keep):
            keep.append(lamp)
    return keep


def paint(cx, cy, r, kind):
    rad = max(4.0, r * (1.25 if kind == 'amber' else 1.1))
    yy, xx = np.mgrid[max(0, int(cy - rad * 2)):int(cy + rad * 2) + 1,
                      max(0, int(cx - rad * 2)):int(cx + rad * 2) + 1]
    d2 = ((xx - cx) / rad) ** 2 + ((yy - cy) / rad) ** 2
    halo = np.clip(1.0 - d2, 0, 1) ** 2 * 0.85
    if kind == 'amber':
        col = np.array([255, 170, 0], np.float32)
    elif kind == 'white':
        col = np.array([255, 244, 214], np.float32)
    else:
        col = np.array([255, 40, 26], np.float32)
    g = np.zeros((*halo.shape, 4), np.float32)
    g[..., 0], g[..., 1], g[..., 2] = col
    g[..., 3] = halo * 255
    core = np.clip(1.0 - d2 * 4, 0, 1)
    g[..., 3] = np.maximum(g[..., 3], core * 255)
    g[..., :3] = g[..., :3] * (1 - core[..., None]) + 255 * core[..., None]
    return g, int(cx - rad * 2), int(cy - rad * 2)


def detect(img, exclude=()):
    """Detect lamps on the downscaled copy; return full-res
    (cx, cy, r, kind) tuples."""
    w, h = img.size
    rgb = img.convert('RGB')
    if exclude:
        arr = np.asarray(rgb).copy()
        alpha = np.asarray(img.split()[-1])
        for (x0, y0, x1, y1) in exclude:
            arr[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)] = 0
        rgb = Image.fromarray(arr)
        keep_alpha = alpha
    small = rgb.resize((TARGET_W, max(1, round(h * TARGET_W / w))),
                       Image.LANCZOS)
    sa = np.asarray(img.split()[-1]).astype(np.float32)
    sa_small = np.asarray(Image.fromarray(
        np.asarray(img.split()[-1])).resize(small.size, Image.LANCZOS)) > 40
    arr = np.asarray(small).astype(np.int32)
    R, G, B = arr[..., 0], arr[..., 1], arr[..., 2]
    sw, sh = small.size
    red = (R > 150) & (R - G > 60) & (R - B > 50) & sa_small
    amb = (R > 170) & (G > 95) & (B < 130) & (R - B > 70) & sa_small
    # White lamps (reverse lights) live at the rear only — the
    # corrugated roofs are full of white sun sparkles that are
    # NOT lamps, so white detection is rear-band restricted.
    rear_rows = np.arange(sh)[:, None] >= 0.84 * sh
    wht = (R > 215) & (G > 200) & (B > 165) & (np.abs(R - B) < 45) & sa_small & rear_rows
    sx = w / sw
    sy = h / sh
    out = []
    for mask, kind, peakch, peakmin in (
            (red, 'red', R, 235), (amb, 'amber', R, 238),
            (wht, 'white', R, 240)):
        lab, n = ndimage.label(mask)
        for i in range(1, n + 1):
            ys, xs = np.where(lab == i)
            if not len(xs):
                continue
            area = len(xs)
            bw = xs.max() - xs.min() + 1
            bh = ys.max() - ys.min() + 1
            fill = area / (bw * bh)
            peak = peakch[ys, xs].max()
            if (6 <= area <= 700 and bw <= 0.15 * sw and bh <= 0.032 * sh
                    and fill >= 0.35 and peak >= peakmin):
                out.append((float(xs.mean() * sx), float(ys.mean() * sy),
                            float(max(bw * sx, bh * sy) / 2), kind))
    return merge(out), w, h


def render(base_size, lamps, path):
    layer = Image.new('RGBA', base_size, (0, 0, 0, 0))
    for (cx, cy, r, kind) in lamps:
        g, ox, oy = paint(cx, cy, r, kind)
        tile = Image.fromarray(np.clip(g, 0, 255).astype(np.uint8), 'RGBA')
        layer.alpha_composite(tile, (max(0, ox), max(0, oy)))
    layer.save(path)


def fit_one(key, kind):
    name = f'{kind}-{key}'
    src = os.path.join(TRUCKS, f'{name}.png')
    img = Image.open(src).convert('RGBA')
    exclude = FITS.get(name, {}).get('exclude', ())
    hz, w, h = detect(img, exclude=exclude)
    render(img.size, hz, os.path.join(LAMPS, f'lamp-{name}.png'))
    seq_ex = FITS.get(name, {}).get('seq_exclude', ())
    if seq_ex:
        hz = [c for c in hz
              if not any(x0 * w <= c[0] <= x1 * w and y0 * h <= c[1] <= y1 * h
                         for (x0, y0, x1, y1) in seq_ex)]
    rearmost = max((c[1] for c in hz), default=0)
    cxm = w / 2.0
    MID_X = 0.34
    counts = {}
    for side, sgn in (('l', -1), ('r', 1)):
        # Rear cluster band: 5% of canvas above the rearmost
        # lamp; if that leaves the side with no lamp outside the
        # middle third (center lamps sit lower on some rigs —
        # bobtail-pete-grain's red cluster rides 5.4% up), widen
        # the band for that side until the cluster is in.
        sl = []
        for frac in (0.05, 0.09, 0.14):
            band = [c for c in hz if c[1] >= rearmost - frac * h]
            sl = sorted([c for c in band
                         if (c[0] - cxm) * sgn > MID_X * w / 2],
                        key=lambda c: abs(c[0] - cxm))
            if sl:
                break
        for step in range(3):
            lamps = sl[step::3] if len(sl) >= 2 else (sl if step == 0 else [])
            render(img.size, lamps,
                   os.path.join(LAMPS, f'seq-{name}-{side}{step + 1}.png'))
            counts[f'{side}{step + 1}'] = len(lamps)
    qa = Image.new('RGBA', img.size, (24, 24, 28, 255))
    qa.alpha_composite(img)
    qa.alpha_composite(Image.open(os.path.join(LAMPS, f'lamp-{name}.png')))
    qa.convert('RGB').save(os.path.join(WORK, f'{name}.jpg'), quality=82)
    print(f"{name}: hazard={len(hz)} seq={counts}", flush=True)
    return len(hz)


def main():
    only = sys.argv[1:] or None
    total = 0
    for key in TOPS:
        if only and f'top-{key}' not in only:
            continue
        total += fit_one(key, 'top')
    for key in BOBS:
        if only and f'bobtail-{key}' not in only:
            continue
        total += fit_one(key, 'bobtail')
    print('TOTAL hazard lamps fitted:', total)


if __name__ == '__main__':
    main()
