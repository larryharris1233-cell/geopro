#!/usr/bin/env python3
"""Build #51 (Dec 9, 2026): the HLC launcher icon + the gold /
silver professional marker sets.

1. LAUNCHER ICON — Austin picked the light-streak truck with
   "HLC" in gold neon (Dec 8, 👍-approved). Source is a rounded
   black tile on white; a 24 px center crop drops the white
   corners and leaves a full-bleed tile. Outputs:
   - assets/images/icon.png (1024, full-bleed crop)
   - assets/images/android-icon-foreground.png (tile at 832 px
     centered on transparency — inside the adaptive safe zone)
   - assets/images/android-icon-background.png (solid black)
   - assets/images/android-icon-monochrome.png (white silhouette
     from the art's luminance)

2. MARKER SETS — the Mario karts are OUT (Austin, Dec 8) and the
   professional replacements are the futuristic GOLD semi and
   the classic-front SILVER semi. Both sources are bright art on
   pure black, so the cutout is an unmultiply-black key
   (alpha = luminance, color unpremultiplied) — the same art,
   transparent background, glow edges preserved as translucency.
   Masters land in assets/trucks/nav-<make>.png (the MapLibre
   live marker's source, same as the truck colors), and the
   Google density sets are composed exactly like Build #50's
   truck sets (50x82 dp canvas, 6 px @3x margin, contain-fit,
   centered) WITH smoke twins, by the same code path
   gen_markers_nav50.py uses.
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = "/home/hatch/workspace/trucker-app/geopro"
MEDIA = "/home/hatch/workspace/imagine_media"
IMG_DIR = os.path.join(ROOT, "assets/images")
TRUCK_DIR = os.path.join(ROOT, "assets/trucks")
NAV_DIR = os.path.join(ROOT, "assets/markers-nav")

HLC_SRC = os.path.join(
    MEDIA,
    "media-generation-hammerlane-icon-future-streaks-0-"
    "922235b9-4a42-42a3-9eb0-d05e735b4738.webp",
)
GOLD_SRC = os.path.join(
    MEDIA,
    "media-generation-hammerlane-gold-semi-v2-0-"
    "b9646215-4dcb-4fc8-8697-60ffa3b1fa29.webp",
)
SILVER_SRC = os.path.join(
    MEDIA,
    "media-generation-hammerlane-silver-semi-v4-0-"
    "9ce16deb-2683-4eab-925a-0f2d5cb4d8bf.webp",
)


def launcher_icons() -> None:
    src = Image.open(HLC_SRC).convert("RGB")
    tile = src.crop((24, 24, 1576, 1576))
    tile1024 = tile.resize((1024, 1024), Image.LANCZOS)
    tile1024.save(os.path.join(IMG_DIR, "icon.png"))

    fg = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    tile832 = tile.resize((832, 832), Image.LANCZOS)
    fg.paste(tile832, (96, 96))
    fg.save(os.path.join(IMG_DIR, "android-icon-foreground.png"))

    bg = Image.new("RGBA", (1024, 1024), (0, 0, 0, 255))
    bg.save(os.path.join(IMG_DIR, "android-icon-background.png"))

    lum = np.asarray(tile1024.convert("L")).astype(np.float32)
    alpha = np.clip((lum - 10) * (255 / 245), 0, 255).astype(np.uint8)
    mono = np.zeros((1024, 1024, 4), dtype=np.uint8)
    mono[..., 0:3] = 255
    mono[..., 3] = alpha
    Image.fromarray(mono, "RGBA").save(
        os.path.join(IMG_DIR, "android-icon-monochrome.png")
    )
    print("launcher icons written")


def unmultiply_black(img: Image.Image) -> Image.Image:
    """RGBA cutout of bright art photographed on pure black."""
    rgb = np.asarray(img.convert("RGB")).astype(np.float32)
    lum = rgb.max(axis=2)
    alpha = np.clip((lum - 18) * (255 / (255 - 18)), 0, 255)
    a = alpha / 255.0
    out = np.zeros((*lum.shape, 4), dtype=np.uint8)
    safe = np.maximum(a, 1e-4)
    out[..., 0:3] = np.clip(rgb / safe[..., None], 0, 255).astype(np.uint8)
    out[..., 3] = alpha.astype(np.uint8)
    # Kill the fully-transparent pixels' color noise.
    out[a < 0.02] = 0
    return Image.fromarray(out, "RGBA")


def trim(img: Image.Image) -> Image.Image:
    al = np.asarray(img.split()[3]) > 24
    ys, xs = np.where(al)
    return img.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


NAV_W_DP, NAV_H_DP = 50, 82
MARGIN3 = 6


def compose(art: Image.Image, canvas3):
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


def emit_set(name: str, master: Image.Image) -> None:
    canvas3 = (NAV_W_DP * 3, NAV_H_DP * 3)
    canvas, box = compose(master, canvas3)
    variants = {name: canvas, f"{name}-smoke": add_smoke(canvas, box)}
    for base, img3 in variants.items():
        for scale, suffix in ((3, "@3x"), (2, "@2x"), (1, "")):
            size = (NAV_W_DP * scale, NAV_H_DP * scale)
            img3.resize(size, Image.LANCZOS).save(
                os.path.join(NAV_DIR, f"{base}{suffix}.png")
            )
    print(f"marker set written: {name} (+smoke)")


def flood_cutout(img: Image.Image, thresh: int = 62) -> Image.Image:
    """Cutout for art whose subject encloses near-black regions
    (the gold semi's dark windshield): flood-fill the connected
    dark background from the borders; everything unreached is
    subject, however dark."""
    from collections import deque

    rgb = np.asarray(img.convert("RGB")).astype(int)
    lum = rgb.max(axis=2)
    h, w = lum.shape
    bg = np.zeros((h, w), dtype=bool)
    dq: deque = deque()
    seeds = (
        [(0, x) for x in range(w)]
        + [(h - 1, x) for x in range(w)]
        + [(y, 0) for y in range(h)]
        + [(y, w - 1) for y in range(h)]
    )
    for y, x in seeds:
        if lum[y, x] <= thresh and not bg[y, x]:
            bg[y, x] = True
            dq.append((y, x))
    while dq:
        y, x = dq.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if (
                0 <= ny < h
                and 0 <= nx < w
                and not bg[ny, nx]
                and lum[ny, nx] <= thresh
            ):
                bg[ny, nx] = True
                dq.append((ny, nx))
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    aimg = Image.fromarray(alpha, "L").filter(ImageFilter.GaussianBlur(1.2))
    out = img.convert("RGBA")
    out.putalpha(aimg)
    return out


def marker_sets() -> None:
    # The gold source frames the truck inside a dark tile with a
    # rim glow outside it — crop to the truck first, then flood
    # cut (its windshield is as dark as the tile behind it, so a
    # luminance key would punch through the glass).
    gold_src = Image.open(GOLD_SRC).convert("RGB").crop((330, 240, 1270, 1370))
    gold = trim(flood_cutout(gold_src))
    gold.save(os.path.join(TRUCK_DIR, "nav-gold.png"))
    emit_set("gold", gold)

    silver_src = Image.open(SILVER_SRC).crop((120, 120, 1480, 1480))
    silver = trim(unmultiply_black(silver_src))
    silver.save(os.path.join(TRUCK_DIR, "nav-silver.png"))
    emit_set("silver", silver)


if __name__ == "__main__":
    launcher_icons()
    marker_sets()
