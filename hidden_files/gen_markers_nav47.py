#!/usr/bin/env python3
"""Build #47: straighten + enlarge the kart nav markers.

Why: Austin's #46 road test (Nov 23, 2026, 22:22 CST) — "The
Mario Karts are too small and they're sideways. We need to
straighten those out... make them a little bit bigger."

The kart art (assets/markers/*.png) is SIDE-PROFILE sprite art
facing LEFT in its canvas — all seven racers, verified on a
contact sheet. Since Build #46 the characters render as upright
non-rotating billboards, so a left-facing profile reads as
driving across the road. The fix is in the ART, not the render:
rotate each kart's art 90 degrees clockwise so its nose points
UP in the canvas; an upright kart then reads as driving up the
road. (PIL transpose ROTATE_270 = 90 CW, lossless — no resample
blur on the rotation itself.)

Placement discipline is preserved exactly: the art stays
BOTTOM-ANCHORED in its canvas and horizontally centered, the
same relationship the #43 composition and the MapLibre live
view have always used (art fills the full width and the bottom
~half of the portrait canvas; after rotation it fills ~83% of
the width and the bottom ~62% of the height).

Sizes: the Google density sets grow from #46's 58x94 dp to
72x116 dp (between #46 and #44's 88x143, per Austin's "a little
bit bigger"). Each icon still ships as name.png (1x) +
name@2x.png + name@3x.png — the #44 density-set mechanism is
load-bearing (a lone high-res file lands in drawable-mdpi and
decodeResource upscales it ~3x). The MapLibre source canvases
stay 58x94 (the live view's frame bump to 72x116 in map.tsx is
what enlarges them on that display; the art's placement
fractions inside the canvas are identical on both displays).

Trucks and Pac-Man are NOT touched (their #46 sizes stand;
Pac-Man was explicitly approved as-is).

NOT idempotent: the rotation must run exactly once. The script
refuses to rotate art that is already portrait (nose-up).
"""
import os

import numpy as np
from PIL import Image

ROOT = "/home/hatch/workspace/trucker-app/geopro"
SRC_DIR = os.path.join(ROOT, "assets/markers")
NAV_DIR = os.path.join(ROOT, "assets/markers-nav")
KARTS = ["mario", "luigi", "peach", "donkeykong", "koopa", "toad", "bowser"]

NAV_W_DP, NAV_H_DP = 72, 116  # new Google canvas (dp)


def art_crop(img: Image.Image) -> Image.Image:
    al = np.asarray(img.split()[3]) > 100
    ys, xs = np.where(al)
    return img.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def compose_bottom_anchored(art: Image.Image, canvas_size) -> Image.Image:
    canvas = Image.new("RGBA", canvas_size, (0, 0, 0, 0))
    x = (canvas_size[0] - art.size[0]) // 2
    y = canvas_size[1] - art.size[1]
    canvas.paste(art, (x, y), art)
    return canvas


for name in KARTS:
    # --- MapLibre source (58x94 canvas, art rotated at native res) ---
    src_path = os.path.join(SRC_DIR, f"{name}.png")
    src = Image.open(src_path).convert("RGBA")
    art = art_crop(src)
    if art.size[1] > art.size[0]:
        raise SystemExit(f"{name}: source art already portrait — refusing to re-rotate")
    rot = art.transpose(Image.ROTATE_270)  # 90 CW: nose (left) -> up
    compose_bottom_anchored(rot, src.size).save(src_path)
    print(f"{name} source: art {art.size} -> rotated {rot.size} on {src.size} canvas")

    # --- Google density set at 72x116 dp from the @3x master ---
    at3_path = os.path.join(NAV_DIR, f"{name}@3x.png")
    master = Image.open(at3_path).convert("RGBA")
    mart = art_crop(master)
    if mart.size[1] > mart.size[0]:
        raise SystemExit(f"{name}: @3x art already portrait — refusing to re-rotate")
    mrot = mart.transpose(Image.ROTATE_270)
    scale = (NAV_W_DP * 3) / master.size[0]
    mrot = mrot.resize(
        (round(mrot.size[0] * scale), round(mrot.size[1] * scale)),
        Image.LANCZOS,
    )
    canvas3 = compose_bottom_anchored(mrot, (NAV_W_DP * 3, NAV_H_DP * 3))
    canvas3.save(at3_path)
    canvas3.resize((NAV_W_DP * 2, NAV_H_DP * 2), Image.LANCZOS).save(
        os.path.join(NAV_DIR, f"{name}@2x.png")
    )
    canvas3.resize((NAV_W_DP, NAV_H_DP), Image.LANCZOS).save(
        os.path.join(NAV_DIR, f"{name}.png")
    )
    print(f"{name} nav set: 1x {NAV_W_DP}x{NAV_H_DP}  2x {NAV_W_DP*2}x{NAV_H_DP*2}  3x {NAV_W_DP*3}x{NAV_H_DP*3} (art {mrot.size})")
print("done")
