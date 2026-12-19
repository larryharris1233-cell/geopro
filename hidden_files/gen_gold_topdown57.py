#!/usr/bin/env python3
"""Build #57 (item 12): the GOLD semi marker, redrawn TOP-DOWN.

The #51 gold art was a HEAD-ON FRONT VIEW (windshield, light
bar, grille). Rotated by the travel heading it read as a truck
lying across the road — and at northwest headings, upside down
(Austin's Dec 11 I-24 field shot). No rotation offset can fix a
front view; the art itself has to be a top-down truck.

This script draws one with PIL vector shapes: cab at the TOP of
the image (the direction of travel at rotation 0, matching the
rear-view sets' convention, so gold's forward offset retires to
0 — see truckArtForwardOffsetDeg), gold hood + roof with the
dark windshield band and the signature amber light bar across
the front edge, then the gold trailer box below with panel
seams, tandem wheels, and rear-door detail. Still recognizably
THE gold semi: gold everywhere, light bar up front.

Outputs (same pipeline as gen_assets_build51.py):
- assets/trucks/nav-gold.png — the MapLibre master (500x820,
  the 50:82 marker aspect at 10x).
- assets/markers-nav/gold{,@2x,@3x}.png + gold-smoke twins —
  the Google density sets, composed by gen_assets_build51's
  own compose() (50x82 dp canvas, 6 px @3x margin, contain-fit,
  centered). The smoke twin's puffs sit over the exhaust stacks
  at the cab's rear sides — where a top-down truck's stacks
  actually are — instead of the generic top corners.
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_assets_build51 import compose  # noqa: E402

ROOT = "/home/hatch/workspace/trucker-app/geopro"
TRUCK_DIR = os.path.join(ROOT, "assets/trucks")
NAV_DIR = os.path.join(ROOT, "assets/markers-nav")

W, H = 500, 820

GOLD = (216, 164, 58, 255)
GOLD_LIGHT = (232, 186, 84, 255)
GOLD_DARK = (146, 104, 32, 255)
GOLD_DEEP = (110, 76, 20, 255)
GLASS = (24, 34, 48, 255)
GLASS_SHEEN = (58, 82, 108, 255)
TIRE = (16, 16, 18, 255)
HUB = (120, 122, 128, 255)
CHROME = (198, 202, 208, 255)
AMBER = (255, 176, 32, 255)
AMBER_HOT = (255, 214, 110, 255)
RED = (200, 40, 40, 255)
SHADOW = (30, 30, 34, 255)


def vgrad(size, top, bottom):
    """Vertical gradient image (RGBA)."""
    w, h = size
    img = Image.new("RGBA", size)
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        c = tuple(round(top[i] + (bottom[i] - top[i]) * t) for i in range(4))
        for x in range(w):
            px[x, y] = c
    return img


def paste_grad(base, box, top, bottom, radius=0):
    x0, y0, x1, y1 = box
    g = vgrad((x1 - x0, y1 - y0), top, bottom)
    if radius > 0:
        mask = Image.new("L", g.size, 0)
        md = ImageDraw.Draw(mask)
        md.rounded_rectangle([0, 0, g.size[0] - 1, g.size[1] - 1], radius, fill=255)
        base.paste(g, (x0, y0), mask)
    else:
        base.paste(g, (x0, y0))


def draw_master() -> Image.Image:
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # ---- wheels (under everything) ----
    def wheel(x, y, w=26, h=44):
        d.rounded_rectangle([x, y, x + w, y + h], 8, fill=TIRE)
        d.ellipse([x + 6, y + h / 2 - 7, x + w - 6, y + h / 2 + 7], fill=HUB)

    wheel(124, 96)   # steer L
    wheel(350, 96)   # steer R
    wheel(118, 250)  # drive 1 L
    wheel(356, 250)  # drive 1 R
    wheel(118, 298)  # drive 2 L
    wheel(356, 298)  # drive 2 R
    wheel(112, 664)  # trailer 1 L
    wheel(362, 664)  # trailer 1 R
    wheel(112, 712)  # trailer 2 L
    wheel(362, 712)  # trailer 2 R

    # ---- trailer (y 330..788) ----
    paste_grad(img, (118, 330, 382, 788), GOLD_LIGHT, GOLD, radius=10)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([118, 330, 382, 788], 10, outline=GOLD_DEEP, width=4)
    # front cap band + side rails
    d.rectangle([118, 330, 382, 346], fill=GOLD_DARK)
    d.rectangle([118, 330, 128, 788], fill=GOLD_DARK)
    d.rectangle([372, 330, 382, 788], fill=GOLD_DARK)
    # panel seams
    for y in (410, 474, 538, 602, 666, 730):
        d.line([130, y, 370, y], fill=GOLD_DARK, width=2)
    # rear doors: split + crossbar + handles + lights
    d.line([250, 736, 250, 788], fill=GOLD_DEEP, width=3)
    d.line([128, 760, 372, 760], fill=GOLD_DEEP, width=3)
    d.rectangle([238, 762, 246, 776], fill=CHROME)
    d.rectangle([254, 762, 262, 776], fill=CHROME)
    d.rectangle([124, 776, 142, 786], fill=RED)
    d.rectangle([358, 776, 376, 786], fill=RED)
    # ICC bumper
    d.rounded_rectangle([140, 788, 360, 798], 3, fill=SHADOW)
    # landing gear
    d.rectangle([126, 356, 136, 376], fill=SHADOW)
    d.rectangle([364, 356, 374, 376], fill=SHADOW)

    # ---- fifth-wheel gap ----
    d.rounded_rectangle([140, 306, 360, 332], 6, fill=(52, 44, 30, 255))

    # ---- exhaust stacks (behind cab sides) ----
    d.rounded_rectangle([131, 250, 146, 308], 7, fill=CHROME, outline=GOLD_DEEP, width=2)
    d.rounded_rectangle([354, 250, 369, 308], 7, fill=CHROME, outline=GOLD_DEEP, width=2)

    # ---- fuel tanks ----
    d.rounded_rectangle([116, 186, 140, 242], 10, fill=CHROME, outline=GOLD_DEEP, width=2)
    d.rounded_rectangle([360, 186, 384, 242], 10, fill=CHROME, outline=GOLD_DEEP, width=2)

    # ---- cab (y 128..306), hood above it ----
    # hood
    paste_grad(img, (152, 40, 348, 132), GOLD_LIGHT, GOLD, radius=12)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([152, 40, 348, 132], 12, outline=GOLD_DEEP, width=3)
    d.line([250, 48, 250, 126], fill=GOLD_DARK, width=3)  # hood ridge
    # signature amber light bar across the front edge
    d.rounded_rectangle([160, 44, 340, 58], 6, fill=AMBER)
    d.rounded_rectangle([168, 47, 332, 52], 2, fill=AMBER_HOT)
    # front bumper
    d.rounded_rectangle([158, 28, 342, 42], 5, fill=CHROME, outline=GOLD_DEEP, width=2)
    # cab body
    paste_grad(img, (126, 128, 374, 306), GOLD, GOLD_DARK, radius=14)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([126, 128, 374, 306], 14, outline=GOLD_DEEP, width=4)
    # windshield band
    d.rounded_rectangle([138, 136, 362, 170], 8, fill=GLASS)
    d.polygon([(150, 168), (210, 138), (238, 138), (178, 168)], fill=GLASS_SHEEN)
    d.line([250, 138, 250, 168], fill=GOLD_DEEP, width=3)  # center post
    # mirrors
    d.rounded_rectangle([106, 140, 124, 170], 6, fill=SHADOW)
    d.rounded_rectangle([376, 140, 394, 170], 6, fill=SHADOW)
    # roof marker lights (5 amber dots along the windshield top)
    for x in (176, 213, 250, 287, 324):
        d.ellipse([x - 5, 174, x + 5, 182], fill=AMBER)
    # door seams
    d.line([152, 196, 152, 262], fill=GOLD_DEEP, width=2)
    d.line([348, 196, 348, 262], fill=GOLD_DEEP, width=2)
    # sleeper band
    d.line([130, 272, 370, 272], fill=GOLD_DEEP, width=3)
    d.rounded_rectangle([226, 282, 274, 296], 4, outline=GOLD_DEEP, width=2)

    return img


def add_smoke_topdown(canvas: Image.Image, art_box) -> Image.Image:
    """Puffs over the stacks: art fractions (0.276, 0.34) and
    (0.724, 0.34) of the composed art box — the cab's rear sides."""
    x0, y0, aw, ah = art_box
    out = canvas.copy()
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    r = 0.13 * aw
    for fx in (0.276, 0.724):
        cx = x0 + fx * aw
        cy = y0 + 0.34 * ah
        steps = 24
        for i in range(steps, 0, -1):
            rr = r * i / steps
            alpha = int(175 * (1 - i / steps) ** 1.5)
            d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=(158, 160, 163, alpha))
    layer = layer.filter(ImageFilter.GaussianBlur(2))
    out.alpha_composite(layer)
    return out


def emit_set(name: str, master: Image.Image) -> None:
    canvas3 = (50 * 3, 82 * 3)
    canvas, box = compose(master, canvas3)
    variants = {name: canvas, f"{name}-smoke": add_smoke_topdown(canvas, box)}
    for base, img3 in variants.items():
        for scale, suffix in ((3, "@3x"), (2, "@2x"), (1, "")):
            size = (50 * scale, 82 * scale)
            img3.resize(size, Image.LANCZOS).save(
                os.path.join(NAV_DIR, f"{base}{suffix}.png")
            )
    print(f"marker set written: {name} (+smoke)")


if __name__ == "__main__":
    master = draw_master()
    master.save(os.path.join(TRUCK_DIR, "nav-gold.png"))
    print("master written: nav-gold.png", master.size)
    emit_set("gold", master)
