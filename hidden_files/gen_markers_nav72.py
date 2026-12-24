#!/usr/bin/env python3
"""Build #72: Google density sets for the 11 new "My truck" picks.

Why: Austin replaced the whole marker lineup on Dec 15, 2026 —
the picker now offers the 11 trucks he had cut out (front/side
art for the picker, TOP-DOWN art for the map). On the Google
display the nav marker is a static PNG icon (Build #43), so
each new pick needs a density set composed from its top-down
master in assets/trucks/top-<key>.png, plus a SMOKE twin for
the nine trucks with stacks (the Build #50 icon-swap pattern:
map.tsx flips plain <-> smoke on a timer while rolling).

Canvas: 92x150 dp — Austin approved the taller preview size
(the full truck+trailer at the old 50x82 read too small; the
Dec 15 preview showed 82 vs 150 and he picked the taller).
Composition follows the #43/#50 discipline: art contain-fit
inside the canvas (6 px margin at @3x), centered on both axes.
The MapLibre live marker uses the same 92x150 frame and the
same stack fractions (constants/navOptions.ts TRUCK_STACKS),
so the two displays agree.

Stack fractions are fractions OF THE ART (tight-cropped
master): left/right = the two stack tips' x, top = the tips'
y. Estimated per truck from the art itself (stacks sit just
behind the cab at the top/cab end). RV and Ram Hotshot have
no stacks — no smoke twin, and map.tsx never swaps them.

Density sets ship as name.png (1x) + name@2x.png + name@3x.png
— the #44 mechanism is load-bearing (see navOptions.ts).
Idempotent: recomposes from the masters every run.
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = "/home/hatch/workspace/trucker-app/geopro"
SRC_DIR = os.path.join(ROOT, "assets/trucks")
NAV_DIR = os.path.join(ROOT, "assets/markers-nav")

NAV_W_DP, NAV_H_DP = 92, 150  # Build #72 Google canvas (dp)
MARGIN3 = 6  # px at @3x — same as the #50 sets

# key -> (left frac, right frac, top frac) of the ART, or None
# for no stacks (no smoke twin).
STACKS = {
    "cascadia": (0.16, 0.84, 0.055),
    "volvo-red": (0.14, 0.86, 0.040),
    "teal-flatbed": (0.14, 0.86, 0.050),
    "log-truck": (0.11, 0.89, 0.050),
    "green-tanker": (0.09, 0.91, 0.050),
    "car-hauler": (0.07, 0.93, 0.030),
    "rv": None,
    "purple-bulk": (0.14, 0.86, 0.035),
    "blue-doubles": (0.11, 0.89, 0.030),
    "volvo-bw": (0.13, 0.87, 0.055),
    "ram-hotshot": None,
}


def art_crop(img: Image.Image) -> Image.Image:
    al = np.asarray(img.split()[3]) > 100
    ys, xs = np.where(al)
    return img.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def compose(art: Image.Image, canvas3):
    """Contain-fit the art inside the canvas (minus the margin),
    centered on both axes — the #43/#50 composition."""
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


def add_smoke(canvas: Image.Image, art_box, stacks) -> Image.Image:
    """Two soft puffs baked over the stack tips — the Build #50
    radial blob, re-aimed at this truck's own stack fractions.
    Puff diameter ~0.30x the art width, centered on the tip so
    it overlaps the art exactly like the MapLibre SmokePuffs
    sprite does."""
    x0, y0, aw, ah = art_box
    lf, rf, tf = stacks
    out = canvas.copy()
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    r = 0.15 * aw
    for cx_frac in (lf, rf):
        cx = x0 + cx_frac * aw
        cy = y0 + tf * ah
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
for key, stacks in STACKS.items():
    master = Image.open(os.path.join(SRC_DIR, f"top-{key}.png")).convert("RGBA")
    art = art_crop(master)
    plain, art_box = compose(art, canvas3)
    variants = [("", plain)]
    if stacks is not None:
        variants.append(("-smoke", add_smoke(plain, art_box, stacks)))
    for suffix, img in variants:
        img.save(os.path.join(NAV_DIR, f"{key}{suffix}@3x.png"))
        img.resize((NAV_W_DP * 2, NAV_H_DP * 2), Image.LANCZOS).save(
            os.path.join(NAV_DIR, f"{key}{suffix}@2x.png")
        )
        img.resize((NAV_W_DP, NAV_H_DP), Image.LANCZOS).save(
            os.path.join(NAV_DIR, f"{key}{suffix}.png")
        )
    print(
        f"{key}: {'plain + smoke' if stacks else 'plain only'} sets at "
        f"1x {NAV_W_DP}x{NAV_H_DP} (art {art_box[2]}x{art_box[3]} "
        f"at {art_box[0]},{art_box[1]})"
    )
print("done")
