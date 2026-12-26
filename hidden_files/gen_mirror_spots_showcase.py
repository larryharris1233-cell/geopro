#!/usr/bin/env python3
"""SHOWCASE step: mirror spots for the 25 new trucks — the
soften step's alpha scan (widest row in the front band =
the mirror row), then a composite per art with the spot
lines drawn for the by-eye read. Hand corrections land in
SPOTS below after the composite read; the script prints the
final table for constants/vehicles.ts.
"""
import os

import numpy as np
from PIL import Image, ImageDraw

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
TRUCKS = os.path.join(ROOT, "assets/trucks")
WORK = os.path.join(ROOT, "hidden_files/showcase_work/mirrors")
os.makedirs(WORK, exist_ok=True)

NEW = [
    "black-lowboy", "blue-reefer", "red-tanker", "white-car-hauler",
    "blue-van", "green-volvo-lowboy", "blue-peterbilt-van",
    "white-kenworth-reefer", "black-volvo-flatbed",
    "red-volvo-carhauler", "black-kenworth-tanker", "blue-volvo-van",
    "red-peterbilt-carhauler", "purple-freightliner-van",
    "green-mack-sidedump", "white-kenworth-log", "teal-kenworth-grain",
    "black-volvo-livestock", "yellow-peterbilt-lowboy",
    "orange-international-van", "maroon-freightliner-van",
    "silver-mack-tanker", "blue-kenworth-coil", "white-volvo-flatbed",
    "red-kenworth-tanker",
]

# Hand corrections after the composite read: (lx, rx, y).
# The scan is exact on true top-down cabs; the rear-view
# bobtails and the elevated-perspective tops put their
# mirrors lower / further in than the scan's front band —
# those are set here from the mirror-line composites.
HAND: dict[str, tuple[float, float, float]] = {
    "bobtail-black-lowboy": (0.040, 0.960, 0.250),
    "top-blue-reefer": (0.330, 0.670, 0.055),
    "bobtail-blue-reefer": (0.055, 0.945, 0.280),
    "top-white-car-hauler": (0.154, 0.848, 0.105),
    "bobtail-white-car-hauler": (0.030, 0.970, 0.300),
    "bobtail-blue-van": (0.005, 0.993, 0.250),
    "bobtail-green-volvo-lowboy": (0.119, 0.876, 0.215),
    "top-blue-peterbilt-van": (0.055, 0.945, 0.235),
    "bobtail-blue-peterbilt-van": (0.045, 0.955, 0.260),
    "top-white-kenworth-reefer": (0.055, 0.945, 0.250),
    "bobtail-white-kenworth-reefer": (0.050, 0.950, 0.225),
    "top-black-volvo-flatbed": (0.060, 0.940, 0.190),
    "bobtail-black-volvo-flatbed": (0.045, 0.955, 0.280),
    "top-red-volvo-carhauler": (0.295, 0.705, 0.215),
    "top-black-kenworth-tanker": (0.155, 0.440, 0.125),
    "bobtail-black-kenworth-tanker": (0.075, 0.925, 0.235),
    "top-blue-volvo-van": (0.075, 0.925, 0.126),
    "bobtail-blue-volvo-van": (0.050, 0.950, 0.216),
    "top-red-peterbilt-carhauler": (0.140, 0.860, 0.135),
    "bobtail-red-peterbilt-carhauler": (0.030, 0.970, 0.250),
    "top-purple-freightliner-van": (0.045, 0.955, 0.190),
    "bobtail-purple-freightliner-van": (0.099, 0.897, 0.075),
    "top-green-mack-sidedump": (0.035, 0.965, 0.250),
    "bobtail-green-mack-sidedump": (0.015, 0.985, 0.400),
    "top-white-kenworth-log": (0.045, 0.955, 0.200),
    "bobtail-white-kenworth-log": (0.030, 0.970, 0.325),
    "top-teal-kenworth-grain": (0.050, 0.950, 0.180),
    "bobtail-teal-kenworth-grain": (0.025, 0.975, 0.325),
    "top-black-volvo-livestock": (0.100, 0.900, 0.060),
    "bobtail-black-volvo-livestock": (0.010, 0.990, 0.350),
    "top-yellow-peterbilt-lowboy": (0.040, 0.960, 0.216),
    "bobtail-yellow-peterbilt-lowboy": (0.020, 0.980, 0.325),
    "top-orange-international-van": (0.045, 0.955, 0.170),
    "bobtail-orange-international-van": (0.015, 0.985, 0.310),
    "top-maroon-freightliner-van": (0.060, 0.940, 0.145),
    "bobtail-maroon-freightliner-van": (0.045, 0.955, 0.135),
    "top-silver-mack-tanker": (0.045, 0.955, 0.216),
    "bobtail-silver-mack-tanker": (0.020, 0.980, 0.350),
    "top-blue-kenworth-coil": (0.100, 0.900, 0.135),
    "bobtail-blue-kenworth-coil": (0.015, 0.985, 0.350),
    "top-white-volvo-flatbed": (0.050, 0.950, 0.170),
    "bobtail-white-volvo-flatbed": (0.020, 0.980, 0.340),
    "top-red-kenworth-tanker": (0.045, 0.955, 0.170),
    "bobtail-red-kenworth-tanker": (0.020, 0.980, 0.235),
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
    spots = {}
    for key in NEW:
        for kind in ('top', 'bobtail'):
            name = f'{kind}-{key}'
            lx, rx, y = scan(os.path.join(TRUCKS, f'{name}.png'))
            if name in HAND:
                lx, rx, y = HAND[name]
            spots[name] = (lx, rx, y)
            im = Image.open(os.path.join(TRUCKS, f'{name}.png')).convert('RGBA')
            bg = Image.new('RGBA', im.size, (34, 34, 38, 255))
            bg.alpha_composite(im)
            d = ImageDraw.Draw(bg)
            d.line([(lx * im.width, 0), (lx * im.width, im.height)], fill=(255, 60, 60, 255), width=3)
            d.line([(rx * im.width, 0), (rx * im.width, im.height)], fill=(255, 60, 60, 255), width=3)
            d.line([(0, y * im.height), (im.width, y * im.height)], fill=(80, 160, 255, 255), width=3)
            bg.convert('RGB').save(os.path.join(WORK, f'{name}.jpg'), quality=80)
            print(f"{name}: lx={lx:.3f} rx={rx:.3f} y={y:.3f}" + (' (hand)' if name in HAND else ''))
    with open(os.path.join(WORK, 'spots.txt'), 'w') as fh:
        for k, v in spots.items():
            fh.write(f"{k} {v[0]:.3f} {v[1]:.3f} {v[2]:.3f}\n")


if __name__ == '__main__':
    main()
