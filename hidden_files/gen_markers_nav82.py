#!/usr/bin/env python3
"""Build #82 marker assets (image files only).

1. Teal flatbed halo cleanup (item 5): the master art
   (assets/trucks/top-teal-flatbed.png) carries a baked black
   smoke blob over the LEFT (driver's-side) stack tip —
   Austin, Dec 18, 2026: remove the black halo around that
   stack. The blob is one connected dark component (measured:
   x 96-148, y 1-39, centroid (122, 20) on the 415x688
   master); it is cleared from the master (original backed up
   to hidden_files/pre82-top-teal-flatbed.png) and teal's
   density sets are recomposed with the #77 pipeline
   functions so every teal set carries the clean tip.

2. BIG sets for the whole-rig-scaled picks (item 4:
   car-hauler, blue-doubles, volvo-van, pete-livestock at
   1.12x — see TRUCK_MARKER_SCALE in constants/navOptions):
   the shipped composed canvases scaled 1.12x onto a
   103x168 dp canvas, split at the scaled fifth-wheel row,
   plus 0.7 smalls of every big piece (the #78 mechanism).

3. The black Volvo's big cab (item 4, cab only): the cab /
   cab-smoke pieces with their art scaled 1.12x about the
   fifth wheel (bottom-center) inside a 92x32 dp canvas
   (cabH 29 -> 32; the trailer keeps its exact 121), plus
   smalls.

4. The doubles' trailer split (item 6): the blue-doubles
   trailer piece is split at the dolly — measured at the
   first trailer's rear light bar / dark dolly band, row 114
   of the 405 px @3x canvas (38 dp) — into trailer (first)
   and trailer2 (second) sets, regular + big + smalls.
   Originals backed up to hidden_files/pre82-blue-doubles-*.

5. Bobtail sets (item 3): the 13 AI-generated rear-view
   bobtail masters (hidden_files/bobtail-art/, see its
   manifest.md — AI re-draws, disclosed) composed contain-fit
   on a 92x92 dp canvas, plus 0.7 smalls.

Composition / smoke / density conventions are copied from
gen_markers_nav72.py / gen_markers_nav77.py (6 px margin at
@3x, LANCZOS, @3x master -> @2x -> 1x).
"""
import json
import os
import shutil

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = "/home/hatch/workspace/trucker-app/geopro"
SRC_DIR = os.path.join(ROOT, "assets/trucks")
NAV_DIR = os.path.join(ROOT, "assets/markers-nav")
HIDDEN = os.path.join(ROOT, "hidden_files")
BOBTAIL_DIR = os.path.join(HIDDEN, "bobtail-art")

NAV_W_DP, NAV_H_DP = 92, 150
MARGIN3 = 6
SCALE = 1.12
SMALL = 0.7

SCALED_KEYS = ["car-hauler", "blue-doubles", "volvo-van", "pete-livestock"]
BOBTAIL_KEYS = [
    "cascadia", "volvo-red", "teal-flatbed", "log-truck",
    "green-tanker", "car-hauler", "purple-bulk", "blue-doubles",
    "volvo-bw", "ram-hotshot", "pete-livestock", "pete-grain",
    "volvo-van",
]
# Measured on the shipped blue-doubles trailer @3x canvas:
# the first trailer's light bar / dolly band sits at row 114.
DOLLY_ROW3 = 114

results = {}


def save_density(img3, name):
    """img3 is the @3x master; emit @3x/@2x/1x (heights follow
    the image's own aspect, as in gen_markers_nav77)."""
    w3, h3 = img3.size
    img3.save(os.path.join(NAV_DIR, f"{name}@3x.png"))
    img3.resize((round(w3 * 2 / 3), round(h3 * 2 / 3)), Image.LANCZOS).save(
        os.path.join(NAV_DIR, f"{name}@2x.png"))
    img3.resize((round(w3 / 3), round(h3 / 3)), Image.LANCZOS).save(
        os.path.join(NAV_DIR, f"{name}.png"))


def save_small(img3, name):
    """The #78 near-turn small: 0.7x of the @3x master, then
    densities derived from it."""
    w3, h3 = img3.size
    small3 = img3.resize((round(w3 * SMALL), round(h3 * SMALL)),
                         Image.LANCZOS)
    save_density(small3, name)


def load_nav(name):
    return Image.open(os.path.join(NAV_DIR, f"{name}@3x.png")).convert("RGBA")


# ---------- 1. Teal halo cleanup + recomposition ----------
def art_crop(img):
    al = np.asarray(img.split()[3]) > 100
    ys, xs = np.where(al)
    return img.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)), (
        int(xs.min()), int(ys.min()))


def compose(art, canvas3):
    scale = min((canvas3[0] - MARGIN3) / art.size[0],
                (canvas3[1] - MARGIN3) / art.size[1])
    resized = art.resize((round(art.size[0] * scale),
                          round(art.size[1] * scale)), Image.LANCZOS)
    canvas = Image.new("RGBA", canvas3, (0, 0, 0, 0))
    x = (canvas3[0] - resized.size[0]) // 2
    y = (canvas3[1] - resized.size[1]) // 2
    canvas.paste(resized, (x, y), resized)
    return canvas, (x, y, resized.size[0], resized.size[1])


def add_smoke(canvas, art_box, stacks):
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
            d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr],
                      fill=(158, 160, 163, alpha))
    layer = layer.filter(ImageFilter.GaussianBlur(2))
    out.alpha_composite(layer)
    return out


teal_path = os.path.join(SRC_DIR, "top-teal-flatbed.png")
teal_backup = os.path.join(HIDDEN, "pre82-top-teal-flatbed.png")
if not os.path.exists(teal_backup):
    shutil.copy2(teal_path, teal_backup)
teal_master = Image.open(teal_backup).convert("RGBA")
A = np.asarray(teal_master).copy()
al = A[..., 3].astype(int)
mx = A[..., :3].max(axis=2)
dark = (al > 60) & (mx < 120)
lab, n = ndimage.label(dark)
cleared = None
for i in range(1, n + 1):
    ys, xs = np.where(lab == i)
    # The left stack's baked blob: a big dark component high
    # on the left half (measured centroid (122, 20), area
    # 1379 on the 415x688 master). The right stack's blob
    # (centroid x 291) is out of Austin's stated scope.
    if len(ys) > 500 and xs.mean() < 0.4 * A.shape[1] and ys.mean() < 0.08 * A.shape[0]:
        A[lab == i] = (0, 0, 0, 0)
        cleared = {"area": int(len(ys)), "x": [int(xs.min()), int(xs.max())],
                   "y": [int(ys.min()), int(ys.max())]}
assert cleared, "teal left-stack blob component not found"
Image.fromarray(A, "RGBA").save(teal_path)
results["teal_cleanup"] = cleared
print(f"teal: cleared left-stack blob {cleared}")

TEAL_FW_ART = 0.185
TEAL_STACKS = (0.14, 0.86, 0.05)
canvas3 = (NAV_W_DP * 3, NAV_H_DP * 3)
art, _ = art_crop(Image.open(teal_path).convert("RGBA"))
plain, art_box = compose(art, canvas3)
smoke = add_smoke(plain, art_box, TEAL_STACKS)
save_density(plain, "teal-flatbed")
save_density(smoke, "teal-flatbed-smoke")
fw_y3 = round(art_box[1] + TEAL_FW_ART * art_box[3])
cab3 = plain.crop((0, 0, canvas3[0], fw_y3))
tr3 = plain.crop((0, fw_y3, canvas3[0], canvas3[1]))
save_density(cab3, "teal-flatbed-cab")
save_density(tr3, "teal-flatbed-trailer")
save_density(smoke.crop((0, 0, canvas3[0], fw_y3)), "teal-flatbed-cab-smoke")
for nm in ["teal-flatbed", "teal-flatbed-smoke", "teal-flatbed-cab",
           "teal-flatbed-trailer", "teal-flatbed-cab-smoke"]:
    save_small(load_nav(nm), f"{nm}-small")
results["teal_fw_y_dp"] = fw_y3 / 3
print(f"teal: sets recomposed, fw_y {fw_y3 / 3:.1f} dp")

# ---------- 2. BIG sets for the scaled picks ----------
marker_data = json.load(open(os.path.join(HIDDEN, "build77-marker-data.json")))
for key in SCALED_KEYS:
    fw_y3 = round(marker_data["splits"][key]["fw_y_dp"] * 3)
    for src_name, big_name in [(key, f"{key}-big"),
                               (f"{key}-smoke", f"{key}-big-smoke")]:
        src_path = os.path.join(NAV_DIR, f"{src_name}@3x.png")
        if not os.path.exists(src_path):
            continue
        src = Image.open(src_path).convert("RGBA")
        big = src.resize((round(src.size[0] * SCALE),
                          round(src.size[1] * SCALE)), Image.LANCZOS)
        save_density(big, big_name)
        save_small(big, f"{big_name}-small")
        big_fw = round(fw_y3 * SCALE)
        piece = "cab" if src_name == key else "cab-smoke"
        cab = big.crop((0, 0, big.size[0], big_fw))
        tr = big.crop((0, big_fw, big.size[0], big.size[1]))
        save_density(cab, f"{key}-big-{piece}")
        save_small(cab, f"{key}-big-{piece}-small")
        if src_name == key:
            save_density(tr, f"{key}-big-trailer")
            save_small(tr, f"{key}-big-trailer-small")
    print(f"{key}: big sets written (fw_y3 {fw_y3} -> {round(fw_y3 * SCALE)})")

# ---------- 3. volvo-bw big cab (cab only) ----------
for src_name, big_name in [("volvo-bw-cab", "volvo-bw-big-cab"),
                           ("volvo-bw-cab-smoke", "volvo-bw-big-cab-smoke")]:
    src = load_nav(src_name)  # 276 x 87 (29 dp)
    scaled = src.resize((round(src.size[0] * SCALE),
                         round(src.size[1] * SCALE)), Image.LANCZOS)
    canvas = Image.new("RGBA", (276, 96), (0, 0, 0, 0))  # 92 x 32 dp
    canvas.paste(scaled, ((276 - scaled.size[0]) // 2,
                          96 - scaled.size[1]), scaled)
    save_density(canvas, big_name)
    save_small(canvas, f"{big_name}-small")
    print(f"{big_name}: 276x87 -> art 1.12x in 276x96")

# ---------- 4. Blue-doubles trailer split at the dolly ----------
def split_trailer(img3, row3, name1, name2):
    p1 = img3.crop((0, 0, img3.size[0], row3))
    p2 = img3.crop((0, row3, img3.size[0], img3.size[1]))
    save_density(p1, name1)
    save_density(p2, name2)
    return p1, p2


for dens in ["", "@2x", "@3x"]:
    src = os.path.join(NAV_DIR, f"blue-doubles-trailer{dens}.png")
    bak = os.path.join(HIDDEN, f"pre82-blue-doubles-trailer{dens}.png")
    if not os.path.exists(bak):
        shutil.copy2(src, bak)
    src_s = os.path.join(NAV_DIR, f"blue-doubles-trailer-small{dens}.png")
    bak_s = os.path.join(HIDDEN, f"pre82-blue-doubles-trailer-small{dens}.png")
    if not os.path.exists(bak_s):
        shutil.copy2(src_s, bak_s)
orig_tr = Image.open(os.path.join(
    HIDDEN, "pre82-blue-doubles-trailer@3x.png")).convert("RGBA")
split_trailer(orig_tr, DOLLY_ROW3,
              "blue-doubles-trailer", "blue-doubles-trailer2")
orig_tr_s = Image.open(os.path.join(
    HIDDEN, "pre82-blue-doubles-trailer-small@3x.png")).convert("RGBA")
split_trailer(orig_tr_s, round(DOLLY_ROW3 * SMALL),
              "blue-doubles-trailer-small", "blue-doubles-trailer2-small")
big_tr = load_nav("blue-doubles-big-trailer")
split_trailer(big_tr, round(DOLLY_ROW3 * SCALE),
              "blue-doubles-big-trailer", "blue-doubles-big-trailer2")
big_tr_s = load_nav("blue-doubles-big-trailer-small")
split_trailer(big_tr_s, round(DOLLY_ROW3 * SCALE * SMALL),
              "blue-doubles-big-trailer-small",
              "blue-doubles-big-trailer2-small")
results["dolly_row3"] = DOLLY_ROW3
print(f"blue-doubles: trailer split at row {DOLLY_ROW3} "
      f"({DOLLY_ROW3 / 3:.0f} dp of the trailer piece)")

# ---------- 5. Bobtail sets ----------
for key in BOBTAIL_KEYS:
    master = Image.open(os.path.join(
        BOBTAIL_DIR, f"bobtail-{key}.png")).convert("RGBA")
    art, _ = art_crop(master)
    canvas, _box = compose(art, (NAV_W_DP * 3, NAV_W_DP * 3))
    save_density(canvas, f"bobtail-{key}")
    save_small(canvas, f"bobtail-{key}-small")
    print(f"bobtail-{key}: composed on 92x92 dp canvas")

with open(os.path.join(HIDDEN, "build82-marker-data.json"), "w") as f:
    json.dump(results, f, indent=1)
print("done")
