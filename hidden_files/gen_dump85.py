#!/usr/bin/env python3
"""Build #85 (item 11): recompose ONLY the dump truck's Google
density sets from the new loaded-bed top master, using the
exact composition conventions of gen_markers_nav83.py
(92x150 dp canvas, 6 px margin at @3x, LANCZOS, @3x -> @2x
-> 1x, small 0.7, tiny 0.5). The dump truck is a rigid
single unit: plain set + small + tiny, no smoke/splits.
"""
import os

import numpy as np
from PIL import Image

ROOT = "/home/hatch/workspace/trucker-app/geopro"
SRC_DIR = os.path.join(ROOT, "assets/trucks")
NAV_DIR = os.path.join(ROOT, "assets/markers-nav")
NAV_W_DP, NAV_H_DP = 92, 150
MARGIN3 = 6
SMALL = 0.7
TINY = 0.5
CANVAS3 = (NAV_W_DP * 3, NAV_H_DP * 3)


def save_density(img3, name):
    w3, h3 = img3.size
    img3.save(os.path.join(NAV_DIR, f"{name}@3x.png"))
    img3.resize((round(w3 * 2 / 3), round(h3 * 2 / 3)), Image.LANCZOS).save(
        os.path.join(NAV_DIR, f"{name}@2x.png"))
    img3.resize((round(w3 / 3), round(h3 / 3)), Image.LANCZOS).save(
        os.path.join(NAV_DIR, f"{name}.png"))


def save_small(img3, name):
    save_density(img3.resize((round(img3.size[0] * SMALL),
                              round(img3.size[1] * SMALL)),
                             Image.LANCZOS), name)


def save_tiny(img3, name):
    save_density(img3.resize((round(img3.size[0] * TINY),
                              round(img3.size[1] * TINY)),
                             Image.LANCZOS), name)


def art_crop(img):
    al = np.asarray(img.split()[3]) > 100
    ys, xs = np.where(al)
    return img.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def compose(art, canvas3):
    scale = min((canvas3[0] - MARGIN3) / art.size[0],
                (canvas3[1] - MARGIN3) / art.size[1])
    resized = art.resize((round(art.size[0] * scale),
                          round(art.size[1] * scale)), Image.LANCZOS)
    canvas = Image.new("RGBA", canvas3, (0, 0, 0, 0))
    x = (canvas3[0] - resized.size[0]) // 2
    y = (canvas3[1] - resized.size[1]) // 2
    canvas.paste(resized, (x, y), resized)
    return canvas


art = art_crop(Image.open(
    os.path.join(SRC_DIR, "top-dump-truck.png")).convert("RGBA"))
plain = compose(art, CANVAS3)
save_density(plain, "dump-truck")
save_small(plain, "dump-truck-small")
save_tiny(plain, "dump-truck-tiny")
print(f"dump-truck: recomposed from loaded master (art {art.size[0]}x{art.size[1]}) + small + tiny")
