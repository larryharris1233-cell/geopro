#!/usr/bin/env python3
"""ANGLE build: mirror spots for the 28 redrawn arts — the
established alpha scan (widest row in the front band = the
mirror row) + a composite per art with the spot lines drawn
for the by-eye read. Hand corrections land in HAND below;
the script prints the final table for constants/vehicles.ts.
"""
import os

import numpy as np
from PIL import Image, ImageDraw

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
TRUCKS = os.path.join(ROOT, "assets/trucks")
WORK = os.path.join(ROOT, "hidden_files/angle_work/mirrors")
os.makedirs(WORK, exist_ok=True)

TOPS = ['cascadia', 'volvo-red', 'teal-flatbed', 'log-truck',
        'green-tanker', 'car-hauler', 'purple-bulk', 'blue-doubles',
        'ram-hotshot', 'pete-livestock', 'pete-grain', 'volvo-van',
        'rv', 'tour-bus', 'dump-truck', 'wrecker']
BOBS = ['cascadia', 'volvo-red', 'teal-flatbed', 'log-truck',
        'green-tanker', 'car-hauler', 'purple-bulk', 'blue-doubles',
        'ram-hotshot', 'pete-livestock', 'pete-grain', 'volvo-van']

HAND: dict[str, tuple[float, float, float]] = {
    # tops: scan missed/nudged on these (read off the composites)
    "top-car-hauler": (0.105, 0.885, 0.088),
    "top-blue-doubles": (0.045, 0.955, 0.115),
    "top-ram-hotshot": (0.030, 0.970, 0.105),
    "top-pete-livestock": (0.110, 0.890, 0.075),
    # bobtails are rear views — mirrors sit lower than the
    # scan's front band on most; set from the composites
    "bobtail-cascadia": (0.005, 0.995, 0.095),
    "bobtail-volvo-red": (0.010, 0.990, 0.135),
    "bobtail-teal-flatbed": (0.015, 0.985, 0.165),
    "bobtail-green-tanker": (0.125, 0.875, 0.115),
    "bobtail-car-hauler": (0.085, 0.915, 0.200),
    "bobtail-ram-hotshot": (0.005, 0.995, 0.235),
    "bobtail-pete-livestock": (0.045, 0.955, 0.210),
    "bobtail-pete-grain": (0.015, 0.985, 0.195),
    "bobtail-volvo-van": (0.045, 0.955, 0.220),
}


def scan(path):
    im = Image.open(path).convert('RGBA')
    a = np.array(im)[:, :, 3]
    mask = a > 40
    H, W = a.shape
    ys = np.where(mask.any(axis=1))[0]
    top, bot = ys.min(), ys.max()
    ch = bot - top + 1
    rows = []
    for y in range(top, top + int(0.22 * ch)):
        xs = np.where(mask[y])[0]
        rows.append((y, xs.min(), xs.max(), xs.max() - xs.min()) if len(xs) else (y, 0, 0, 0))
    band = [r for r in rows if 0.02 * ch <= (r[0] - top) <= 0.18 * ch]
    widest = max(band, key=lambda t: t[3])
    thr = widest[3] - 0.015 * W
    idx = band.index(widest)
    lo = idx
    while lo > 0 and band[lo - 1][3] >= thr:
        lo -= 1
    hi = idx
    while hi < len(band) - 1 and band[hi + 1][3] >= thr:
        hi += 1
    seg = band[lo:hi + 1]
    my = sum(r[0] for r in seg) / len(seg)
    lx = min(r[1] for r in seg)
    rx = max(r[2] for r in seg)
    return lx / W, rx / W, my / H


def main():
    names = [f'top-{k}' for k in TOPS] + [f'bobtail-{k}' for k in BOBS]
    for name in names:
        lx, rx, y = scan(os.path.join(TRUCKS, f'{name}.png'))
        tag = ''
        if name in HAND:
            lx, rx, y = HAND[name]
            tag = ' (hand)'
        im = Image.open(os.path.join(TRUCKS, f'{name}.png')).convert('RGBA')
        bg = Image.new('RGBA', im.size, (34, 34, 38, 255))
        bg.alpha_composite(im)
        d = ImageDraw.Draw(bg)
        d.line([(lx * im.width, 0), (lx * im.width, im.height)], fill=(255, 60, 60, 255), width=3)
        d.line([(rx * im.width, 0), (rx * im.width, im.height)], fill=(255, 60, 60, 255), width=3)
        d.line([(0, y * im.height), (im.width, y * im.height)], fill=(80, 160, 255, 255), width=3)
        bg.convert('RGB').save(os.path.join(WORK, f'{name}.jpg'), quality=80)
        print(f"{name}: lx={lx:.3f} rx={rx:.3f} y={y:.3f}{tag}")


if __name__ == '__main__':
    main()
