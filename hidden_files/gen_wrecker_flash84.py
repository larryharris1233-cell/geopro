#!/usr/bin/env python3
"""Build #84 (item 2): the WRECKER's flashing light bar,
second attempt. Image files only.

Why #83's flash failed Austin's road test (Dec 18, 9:07 PM
CT, on #83): the #83 baked glow (gen_markers_nav83.py
add_flash — radius 17 @3x, peak alpha 200 with a steep
falloff, 5 px core) differed from the plain icon by 71 of
13,800 pixels (0.51%) inside a 34x7 px patch at 1x. The base
art's bar is already amber-lit, so the plain<->flash swap
was perceptually invisible on a satellite map. This script
re-bakes ONLY the flash sets (plain + smoke, all three
tiers) from the shipped #83 composed icons, at the SAME
measured bar anchors (build83-marker-data.json:
flash_anchors_canvas_frac (0.366, 0.100) / (0.656, 0.100)
of the 276x450 @3x canvas — the quarter points of the bar
span x 0.195-0.833 at y 0.095), with a glow built to read
at marker scale: a wide halo, a saturated mid glow, and a
near-white hot core. Density conventions copied from
gen_markers_nav83.py (@3x master -> @2x -> 1x, SMALL 0.7,
TINY 0.5, LANCZOS).
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = "/home/hatch/workspace/trucker-app/geopro"
NAV_DIR = os.path.join(ROOT, "assets/markers-nav")
HIDDEN = os.path.join(ROOT, "hidden_files")

CANVAS3 = (276, 450)
SMALL = 0.7
TINY = 0.5
ANCHOR_FRACS = [(0.3659677253571796, 0.10026360066318699),
                (0.6562082433960325, 0.10026360066318699)]
ANCHORS = [(fx * CANVAS3[0], fy * CANVAS3[1]) for fx, fy in ANCHOR_FRACS]


def save_density(img3, name):
    w3, h3 = img3.size
    img3.save(os.path.join(NAV_DIR, f"{name}@3x.png"))
    img3.resize((round(w3 * 2 / 3), round(h3 * 2 / 3)), Image.LANCZOS).save(
        os.path.join(NAV_DIR, f"{name}@2x.png"))
    img3.resize((round(w3 / 3), round(h3 / 3)), Image.LANCZOS).save(
        os.path.join(NAV_DIR, f"{name}.png"))


def save_small(img3, name):
    w3, h3 = img3.size
    save_density(img3.resize((round(w3 * SMALL), round(h3 * SMALL)),
                             Image.LANCZOS), name)


def save_tiny(img3, name):
    w3, h3 = img3.size
    save_density(img3.resize((round(w3 * TINY), round(h3 * TINY)),
                             Image.LANCZOS), name)


def load_nav(name):
    return Image.open(os.path.join(NAV_DIR, f"{name}@3x.png")).convert("RGBA")


def add_flash84(canvas, anchors):
    """Two amber strobe glows at the bar anchors — built to
    be unmissable at marker scale: halo r42 @3x, saturated
    mid glow r26, hot core r10 with a near-white center."""
    out = canvas.copy()
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for cx, cy in anchors:
        steps = 28
        for i in range(steps, 0, -1):
            rr = 42 * i / steps
            alpha = int(165 * (1 - i / steps) ** 1.6)
            d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr],
                      fill=(255, 158, 26, alpha))
        steps = 24
        for i in range(steps, 0, -1):
            rr = 26 * i / steps
            alpha = int(235 * (1 - i / steps) ** 1.2)
            d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr],
                      fill=(255, 176, 32, alpha))
        d.ellipse([cx - 10, cy - 10, cx + 10, cy + 10],
                  fill=(255, 196, 64, 255))
        d.ellipse([cx - 5, cy - 5, cx + 5, cy + 5],
                  fill=(255, 244, 200, 255))
    layer = layer.filter(ImageFilter.GaussianBlur(1.2))
    out.alpha_composite(layer)
    return out


def diff_stats(plain_name, flash_name):
    a = np.asarray(Image.open(os.path.join(
        NAV_DIR, f"{plain_name}.png")).convert("RGBA")).astype(int)
    b = np.asarray(Image.open(os.path.join(
        NAV_DIR, f"{flash_name}.png")).convert("RGBA")).astype(int)
    d = np.abs(a - b).sum(axis=2)
    nz = d > 30
    ys, xs = np.nonzero(nz)
    return (f"{plain_name}: {int(nz.sum())} px differ "
            f"({100 * nz.sum() / d.size:.1f}%), bbox x "
            f"{xs.min()}-{xs.max()} y {ys.min()}-{ys.max()}, "
            f"max channel diff {int(np.abs(a - b).max())}")


plain = load_nav("wrecker")
smoke = load_nav("wrecker-smoke")
flash = add_flash84(plain, ANCHORS)
flash_smoke = add_flash84(smoke, ANCHORS)
save_density(flash, "wrecker-flash")
save_density(flash_smoke, "wrecker-flash-smoke")
save_small(flash, "wrecker-flash-small")
save_small(flash_smoke, "wrecker-flash-smoke-small")
save_tiny(flash, "wrecker-flash-tiny")
save_tiny(flash_smoke, "wrecker-flash-smoke-tiny")

prev = Image.new("RGBA", (CANVAS3[0] * 2, CANVAS3[1]), (10, 22, 40, 255))
prev.alpha_composite(flash_smoke, (0, 0))
prev.alpha_composite(smoke, (CANVAS3[0], 0))
prev.convert("RGB").save(os.path.join(
    HIDDEN, "wrecker-flash-preview84.jpg"), quality=85)

for p, f in [("wrecker", "wrecker-flash"),
             ("wrecker-small", "wrecker-flash-small"),
             ("wrecker-tiny", "wrecker-flash-tiny")]:
    print(diff_stats(p, f))
print("wrecker flash sets re-baked (#84 glow), preview saved")
