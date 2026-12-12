#!/usr/bin/env python3
"""Build #50: bigger Google truck sets + baked-smoke variants.

Why: Austin's Build #49 road test (Nov 25, 2026, I-70 W toward
Olathe KS) — the truck position icon reads too small, and on the
Google display there is NO exhaust smoke at all: the Google
marker is a static PNG (Build #43), so the MapLibre SmokePuffs
animation has no counterpart there. He asked whether the pipes
smoke; on Google they cannot — until now.

What it does (TRUCKS ONLY — karts and Pac-Man untouched):
1. Recomposes the four truck density sets (white/blue/red/black)
   from the high-res masters in assets/trucks/nav-<make>.png at
   the new canvas 50x82 dp (was 38x62 in #46), using the #43
   composition discipline measured off the current sets: art
   contain-fit inside the canvas (6 px margin at @3x), centered
   on both axes.
2. Emits a SMOKE variant of each set (<make>-smoke.png + @2x +
   @3x): the identical composition with two soft puffs baked
   over the stack tips (the MapLibre puffs overlap the top
   corners of the art the same way). map.tsx swaps plain <->
   smoke on a timer while a truck pick is navigating — the
   Pac-Man chomp icon-swap pattern (Build #43) — so the stacks
   visibly puff on the Google display too. Puff SIZE is the
   baked equivalent of the MapLibre sprite, not a new size
   decision (Austin has not ruled bigger vs small).

Density sets ship as name.png (1x) + name@2x.png + name@3x.png —
the #44 mechanism is load-bearing (see constants/navOptions.ts).
Idempotent: recomposes from the masters every run.
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = "/home/hatch/workspace/trucker-app/geopro"
SRC_DIR = os.path.join(ROOT, "assets/trucks")
NAV_DIR = os.path.join(ROOT, "assets/markers-nav")
TRUCKS = ["white", "blue", "red", "black"]

NAV_W_DP, NAV_H_DP = 50, 82  # Build #50 Google truck canvas (dp)
MARGIN3 = 6  # px at @3x — the #43 sets carry ~3 top + ~3 bottom


def art_crop(img: Image.Image) -> Image.Image:
    al = np.asarray(img.split()[3]) > 100
    ys, xs = np.where(al)
    return img.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def compose(art: Image.Image, canvas3):
    """Contain-fit the art inside the canvas (minus the margin),
    centered on both axes — the #43 truck composition, measured
    off the #46 sets: white/red are height-bound, blue/black are
    width-bound (their photos are wider), all centered."""
    scale = min(
        (canvas3[0] - MARGIN3) / art.size[0],
        (canvas3[1] - MARGIN3) / art.size[1],
    )
    resized = art.resize(
        (round(art.size[0] * scale), round(art.size[1] * scale)),
        Image.LANCZOS,
    )
    canvas = Image.new("RGBA", canvas3, (0, 0, 0, 0))
    x = (canvas3[0] - resized.size[0]) // 2
    y = (canvas3[1] - resized.size[1]) // 2
    canvas.paste(resized, (x, y), resized)
    return canvas, (x, y, resized.size[0], resized.size[1])


def add_smoke(canvas: Image.Image, art_box) -> Image.Image:
    """Two soft puffs over the stack tips. The rear-view art's
    stacks stand at the top corners (~7% and ~93% of the art
    width, tips at the art's top edge). A puff is a radial blob,
    diameter ~0.30x the art width, centered just inside the
    stack tip so it overlaps the art exactly like the MapLibre
    SmokePuffs sprite does."""
    x0, y0, aw, ah = art_box
    out = canvas.copy()
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    r = 0.15 * aw
    for cx_frac in (0.075, 0.925):
        cx = x0 + cx_frac * aw
        cy = y0 + 0.045 * ah
        steps = 24
        for i in range(steps, 0, -1):
            rr = r * i / steps
            alpha = int(175 * (1 - i / steps) ** 1.5)
            d.ellipse(
                [cx - rr, cy - rr, cx + rr, cy + rr],
                fill=(158, 160, 163, alpha),
            )
    layer = layer.filter(ImageFilter.GaussianBlur(2))
    out.alpha_composite(layer)
    return out


canvas3 = (NAV_W_DP * 3, NAV_H_DP * 3)
for make in TRUCKS:
    master = Image.open(os.path.join(SRC_DIR, f"nav-{make}.png")).convert("RGBA")
    art = art_crop(master)
    plain, art_box = compose(art, canvas3)
    smoke = add_smoke(plain, art_box)
    for suffix, img in (("", plain), ("-smoke", smoke)):
        img.save(os.path.join(NAV_DIR, f"{make}{suffix}@3x.png"))
        img.resize((NAV_W_DP * 2, NAV_H_DP * 2), Image.LANCZOS).save(
            os.path.join(NAV_DIR, f"{make}{suffix}@2x.png")
        )
        img.resize((NAV_W_DP, NAV_H_DP), Image.LANCZOS).save(
            os.path.join(NAV_DIR, f"{make}{suffix}.png")
        )
    print(
        f"{make}: plain + smoke sets at 1x {NAV_W_DP}x{NAV_H_DP} "
        f"2x {NAV_W_DP*2}x{NAV_H_DP*2} 3x {canvas3[0]}x{canvas3[1]} "
        f"(art {art_box[2]}x{art_box[3]} at {art_box[0]},{art_box[1]})"
    )
print("done")
