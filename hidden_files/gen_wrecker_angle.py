#!/usr/bin/env python3
"""ANGLE build: re-fit the wrecker's front light bar + back-
window strobes to the NEW top-wrecker art (937x2039).

Bar (Austin's design, unchanged): black housing, 12 round
LED lenses in three sections (4 red / 4 yellow / 4 white),
sections strobe in turn with the stopped hazards. Fitted
onto the bar the new art paints across the cab front top:
housing x 0.219-0.785, y 0.115-0.155 of canvas (measured off
the art — crop read in angle_work/qa/wrecker-cab-crop.png).

Window strobes (v3, approved "Perfect"): two small radial
lights clipped to the back-window glass — red at 30% across,
blue at 70%, alternating with the hazards. Glass measured on
the new art: x 0.28-0.67, y 0.245-0.285.
"""
import os

import numpy as np
from PIL import Image, ImageDraw

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
LAMPS = os.path.join(ROOT, "assets/trucks/lamps")
WORK = os.path.join(ROOT, "hidden_files/angle_work/wrecker")
os.makedirs(WORK, exist_ok=True)

art = Image.open(os.path.join(ROOT, "assets/trucks/top-wrecker.png")).convert("RGBA")
W, H = art.size
print("wrecker canvas", W, H)

# ---- light bar ----
BX0, BY0, BX1, BY1 = 0.219 * W, 0.115 * H, 0.785 * W, 0.155 * H
LENS_CY = (BY0 + BY1) / 2
LENS_R = (BY1 - BY0) * 0.32
N = 12
xs = np.linspace(BX0 + (BX1 - BX0) * 0.045, BX1 - (BX1 - BX0) * 0.045, N)
SECTIONS = [(255, 45, 30), (255, 196, 0), (245, 248, 255)]
NAMES = ["red", "yellow", "white"]


def lens_glow(cx, cy, r, color, strength=1.0):
    rad = r * 2.6
    y0, y1 = int(cy - rad), int(cy + rad + 1)
    x0, x1 = int(cx - rad), int(cx + rad + 1)
    yy, xx = np.mgrid[y0:y1, x0:x1]
    d2 = ((xx - cx) / rad) ** 2 + ((yy - cy) / rad) ** 2
    halo = np.clip(1 - d2, 0, 1) ** 2 * 0.8 * strength
    g = np.zeros((y1 - y0, x1 - x0, 4), np.float32)
    g[..., 0], g[..., 1], g[..., 2] = color
    g[..., 3] = halo * 255
    core = np.clip(1 - ((xx - cx) ** 2 + (yy - cy) ** 2) / (r * 0.62) ** 2, 0, 1)
    g[..., 3] = np.maximum(g[..., 3], core * 255 * strength)
    g[..., :3] = g[..., :3] * (1 - core[..., None]) + 255 * core[..., None]
    return Image.fromarray(np.clip(g, 0, 255).astype(np.uint8), "RGBA"), x0, y0


for si, (color, nm) in enumerate(zip(SECTIONS, NAMES)):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.rounded_rectangle([BX0, BY0, BX1, BY1], radius=(BY1 - BY0) * 0.30,
                        fill=(12, 12, 14, 255), outline=(70, 70, 76, 255), width=3)
    for i, cx in enumerate(xs):
        sec = i // 4
        if sec == si:
            tile, ox, oy = lens_glow(cx, LENS_CY, LENS_R, color)
            layer.alpha_composite(tile, (ox, oy))
            d = ImageDraw.Draw(layer)
            d.ellipse([cx - LENS_R * 0.62, LENS_CY - LENS_R * 0.62,
                       cx + LENS_R * 0.62, LENS_CY + LENS_R * 0.62],
                      fill=color + (255,))
        else:
            d.ellipse([cx - LENS_R * 0.62, LENS_CY - LENS_R * 0.62,
                       cx + LENS_R * 0.62, LENS_CY + LENS_R * 0.62],
                      fill=(38, 36, 34, 255), outline=(90, 88, 84, 255), width=2)
    layer.save(os.path.join(LAMPS, f"lightbar-wrecker-{nm}.png"))
    qa = art.copy()
    qa.alpha_composite(layer)
    qa.convert("RGB").crop((0, 0, W, int(H * 0.30))).save(
        os.path.join(WORK, f"bar-{nm}.jpg"), quality=85)
    print("bar state", nm)

# ---- window strobes ----
GX0, GY0, GX1, GY1 = 0.28 * W, 0.245 * H, 0.67 * W, 0.285 * H
GCY = (GY0 + GY1) / 2
for frac, color, nm in ((0.30, (255, 40, 30), "red"), (0.70, (40, 90, 255), "blue")):
    cx = GX0 + frac * (GX1 - GX0)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    tile, ox, oy = lens_glow(cx, GCY, 26, color, strength=0.95)
    layer.alpha_composite(tile, (ox, oy))
    clip = Image.new("L", (W, H), 0)
    cd = ImageDraw.Draw(clip)
    cd.rounded_rectangle([GX0, GY0, GX1, GY1], radius=14, fill=255)
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    out.paste(layer, (0, 0), clip)
    out.save(os.path.join(LAMPS, f"winstrobe-wrecker-{nm}.png"))
    qa = art.copy()
    qa.alpha_composite(out)
    qa.convert("RGB").crop((0, int(H * 0.16), W, int(H * 0.36))).save(
        os.path.join(WORK, f"winstrobe-{nm}.jpg"), quality=85)
    print("winstrobe", nm, "cx frac", round(cx / W, 3), "cy frac", round(GCY / H, 3))
print("done")
