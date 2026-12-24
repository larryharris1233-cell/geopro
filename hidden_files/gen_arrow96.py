#!/usr/bin/env python3
"""Build #96 (item 1, Google display): bake the STANDALONE
turn-arrow bitmaps — turn-arrow96-l / turn-arrow96-r at
@1x/@2x/@3x, each a square transparent canvas carrying ONLY
the green LED turn arrow (the TurnArrow95 drawing, same as
gen_arrow95.py's sprite).

Why standalone (the #95 field failure, Austin, Dec 21,
2026, 5:22 AM ET — "Missing full signal next to truck"):
in #95 the arrow was baked INTO the truck icons' canvases,
tucked against the cab with its inner end overlapping the
art — on the road it read as a partial arrow stuck to the
truck's side. The cab-piece canvases have only ~39 dp of
empty margin beside the cab, less than a full-size arrow
needs, so no in-canvas placement can be both full-size and
fully clear. In #96 the arrow is its own marker on its own
canvas (nothing to clip it, nothing under it), and map.tsx
places its coordinate beside the cab with a clear gap.

Canvas: 72 dp square (216 px @3x); the sprite box is 64 dp
centered, so the bloom halo keeps a 4 dp margin and is
never clipped by the canvas edge.
"""
import os

import numpy as np
from PIL import Image, ImageDraw

REPO = "/home/hatch/workspace/trucker-app/geopro"
ASSETS = os.path.join(REPO, "assets/markers-nav")

# ---- the arrow drawing (mirrors components/TurnArrow95.tsx,
# ---- identical to gen_arrow95.py's sprite) ------------------
ARROW_PTS = [(18, 44), (62, 44), (62, 24), (104, 60),
             (62, 96), (62, 76), (18, 76)]
LENS_STOPS = [
    (0.0, (166, 244, 197)),
    (0.38, (50, 213, 131)),
    (0.74, (18, 183, 106)),
    (1.0, (3, 152, 85)),
]


def arrow_sprite(w_px):
    """The arrow (pointing RIGHT) as an RGBA sprite w_px wide
    (square), drawn at 4x supersample."""
    SS = 4
    S = max(8, int(round(w_px))) * SS
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    dx = (xx - 0.42 * S) / (0.75 * S)
    dy = (yy - 0.38 * S) / (0.75 * S)
    dist = np.sqrt(dx * dx + dy * dy)
    grad = np.zeros((S, S, 3), dtype=np.uint8)
    for k in range(3):
        chan = np.zeros((S, S), dtype=np.float32)
        for i in range(len(LENS_STOPS) - 1):
            t0, c0 = LENS_STOPS[i]
            t1, c1 = LENS_STOPS[i + 1]
            m = (dist >= t0) & (dist <= t1)
            f = np.zeros((S, S), dtype=np.float32)
            f[m] = (dist[m] - t0) / max(1e-6, t1 - t0)
            chan[m] = c0[k] + (c1[k] - c0[k]) * f[m]
        chan[dist > 1.0] = LENS_STOPS[-1][1][k]
        grad[:, :, k] = chan.astype(np.uint8)
    lens = Image.fromarray(grad, "RGB").convert("RGBA")
    mask = Image.new("L", (S, S), 0)
    md = ImageDraw.Draw(mask)
    pts = [(x / 120.0 * S, y / 120.0 * S) for (x, y) in ARROW_PTS]
    md.polygon(pts, fill=255)
    bloom = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    bd = (np.clip(1.0 - np.sqrt(((xx - 0.51 * S) / (0.55 * S)) ** 2 +
                                ((yy - 0.5 * S) / (0.47 * S)) ** 2), 0, 1) ** 2)
    barr = np.zeros((S, S, 4), dtype=np.uint8)
    barr[:, :, 0] = 34
    barr[:, :, 1] = 197
    barr[:, :, 2] = 94
    barr[:, :, 3] = (bd * 130).astype(np.uint8)
    bloom = Image.fromarray(barr, "RGBA")
    out = bloom
    bez = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(bez).polygon(pts, outline=(6, 78, 59, 255),
                                width=max(2, int(0.055 * S)))
    out.alpha_composite(bez)
    lens.putalpha(mask)
    out.alpha_composite(lens)
    deco = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    dd = ImageDraw.Draw(deco)
    r = 0.026 * S
    for row in range(5):
        cy = (36 + row * 12) / 120.0 * S
        for col in range(7):
            cx = (28 + col * 11 + (5 if row % 2 else 0)) / 120.0 * S
            dd.ellipse([cx - r, cy - r, cx + r, cy + r],
                       fill=(236, 253, 243, 110))
    dd.ellipse([0.06 * S, 0.02 * S, 0.78 * S, 0.36 * S],
               fill=(255, 255, 255, 66))
    deco.putalpha(Image.composite(deco.getchannel("A"),
                                  Image.new("L", (S, S), 0),
                                  mask))
    out.alpha_composite(deco)
    out = out.resize((max(8, int(round(w_px))),) * 2, Image.LANCZOS)
    return out


CANVAS_DP = 72
SPRITE_DP = 64

for density, suffix in ((1, ""), (2, "@2x"), (3, "@3x")):
    canvas_px = CANVAS_DP * density
    sprite_px = SPRITE_DP * density
    off = (canvas_px - sprite_px) // 2
    spr = arrow_sprite(sprite_px)
    for side in ("l", "r"):
        s = spr if side == "r" else spr.transpose(Image.FLIP_LEFT_RIGHT)
        canvas = Image.new("RGBA", (canvas_px, canvas_px), (0, 0, 0, 0))
        canvas.alpha_composite(s, (off, off))
        name = f"turn-arrow96-{side}{suffix}.png"
        canvas.save(os.path.join(ASSETS, name))
        print("baked", name, canvas.size)
