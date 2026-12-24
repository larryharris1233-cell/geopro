#!/usr/bin/env python3
"""Build #77 marker assets (image files only).

1. Three new trucks (pete-livestock, pete-grain, volvo-van):
   picker/top masters are copied in by the driver shell steps;
   this script composes their 92x150dp density sets (+ smoke
   twins for the two Peterbilts; the Volvo van's top art shows
   NO stack tips, so it gets no smoke set).
2. Bigger cabs for volvo-bw / blue-doubles / volvo-red: the cab
   segment of the top art (above the fifth-wheel split) is
   scaled 1.15x about its own alpha bbox, anchored at the split
   line; the trailer segment keeps its exact original pixels
   (only translated down by the cab's height gain). Originals
   are backed up to hidden_files/pre77-top-<key>.png first.
3. Articulation splits for all 14 trucks: from each truck's
   FINAL composed full-rig @3x canvas, crop the cab part
   (canvas bottom-center = fifth wheel) and trailer part
   (canvas top-center = fifth wheel) and emit density sets.

Composition, smoke puffs and density-set mechanism are copied
from gen_markers_nav72.py (92x150 dp, 6px margin at @3x).
"""
import json
import os
import shutil

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = "/home/hatch/workspace/trucker-app/geopro"
SRC_DIR = os.path.join(ROOT, "assets/trucks")
NAV_DIR = os.path.join(ROOT, "assets/markers-nav")
HIDDEN = os.path.join(ROOT, "hidden_files")

NAV_W_DP, NAV_H_DP = 92, 150
MARGIN3 = 6

# Existing stack fractions (gen_markers_nav72.py / navOptions.ts)
STACKS_OLD = {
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
# New trucks: estimated from the art (see report). Stack-tip x
# clusters measured on the tight-cropped topdowns:
#  livestock: tips at x 0.252-0.294 / 0.701-0.740 in the top rows
#  grain:     tips at x 0.238-0.277 / 0.701-0.749 in the top rows
# Tips reach the very top of the art, so `top` is small.
STACKS_NEW = {
    "pete-livestock": (0.27, 0.72, 0.015),
    "pete-grain": (0.26, 0.72, 0.015),
    "volvo-van": None,  # no stack tips visible in the top art
}

# Fifth-wheel fraction of the (tight-cropped) ART height:
# the cab/trailer boundary = where the trailer's front/top edge
# meets the cab in the art. Estimated per truck from the art.
FW_ART = {
    "cascadia": 0.175,
    "volvo-red": 0.130,
    "teal-flatbed": 0.185,
    "log-truck": 0.140,
    "green-tanker": 0.160,
    "car-hauler": 0.135,
    "rv": 0.200,          # rigid unit: nominal cab/body split
    "purple-bulk": 0.160,
    "blue-doubles": 0.095,
    "volvo-bw": 0.190,
    "ram-hotshot": 0.260,  # gooseneck hitch in the pickup bed
    "pete-livestock": 0.105,
    "pete-grain": 0.135,
    "volvo-van": 0.105,
}
ENLARGE = ["volvo-bw", "blue-doubles", "volvo-red"]
ENLARGE_SCALE = 1.15
ALL_KEYS = list(FW_ART.keys())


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


def save_density(img3, name):
    """img3 is the @3x master; emit @3x/@2x/1x with the full-rig
    92-wide frame (heights follow the image's own aspect)."""
    w3, h3 = img3.size
    img3.save(os.path.join(NAV_DIR, f"{name}@3x.png"))
    img3.resize((round(w3 * 2 / 3), round(h3 * 2 / 3)), Image.LANCZOS).save(
        os.path.join(NAV_DIR, f"{name}@2x.png"))
    img3.resize((round(w3 / 3), round(h3 / 3)), Image.LANCZOS).save(
        os.path.join(NAV_DIR, f"{name}.png"))


results = {}

# ---------- 2. Cab enlargement (before any composition) ----------
stacks_final = dict(STACKS_OLD)
stacks_final.update(STACKS_NEW)
enlarge_info = {}
for key in ENLARGE:
    path = os.path.join(SRC_DIR, f"top-{key}.png")
    backup = os.path.join(HIDDEN, f"pre77-top-{key}.png")
    if not os.path.exists(backup):
        shutil.copy2(path, backup)
    master = Image.open(backup).convert("RGBA")  # always from original
    art, _ = art_crop(master)
    W, H = art.size
    fw = FW_ART[key]
    split_y = round(fw * H)
    cab_seg = art.crop((0, 0, W, split_y))
    al = np.asarray(cab_seg.split()[3]) > 100
    ys, xs = np.where(al)
    bx0, by0, bx1, by1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
    cab = art.crop((bx0, by0, bx1, by1))
    cab_s = cab.resize((round(cab.size[0] * ENLARGE_SCALE),
                        round(cab.size[1] * ENLARGE_SCALE)), Image.LANCZOS)
    gain = cab_s.size[1] - cab.size[1]
    new_h = H + gain
    new_w = max(W, cab_s.size[0])
    out = Image.new("RGBA", (new_w, new_h), (0, 0, 0, 0))
    # trailer segment: exact original pixels, shifted down by gain,
    # kept at its original x (centered if the canvas grew wider)
    trailer = art.crop((0, split_y, W, H))
    tx = (new_w - W) // 2
    out.paste(trailer, (tx, split_y + gain), trailer)
    # cab: bottom anchored at the split line (now at split_y+gain),
    # horizontally at its original center
    cab_cx_old = (bx0 + bx1) / 2
    cab_cx_new = cab_cx_old + tx
    cx0 = round(cab_cx_new - cab_s.size[0] / 2)
    cy0 = split_y + gain - cab_s.size[1]
    out.paste(cab_s, (cx0, cy0), cab_s)
    out.save(path)
    # Stack fractions for the enlarged art, RE-MEASURED from the
    # enlarged art's top rows (tip clusters), same method as the
    # new trucks. NOTE: the shipped #72 fractions for these three
    # (volvo-bw 0.13/0.87, blue-doubles 0.11/0.89, volvo-red
    # 0.14/0.86) do NOT match the visible tips in the art (they
    # sit ~0.10-0.15 wider than the tips at the puff height), so
    # a geometric transform of the old points would push the
    # puffs even further off the pipes. See the build77 report.
    ENLARGED_STACKS = {
        "volvo-bw": (0.20, 0.79, 0.015),
        "blue-doubles": (0.20, 0.79, 0.020),
        "volvo-red": (0.27, 0.69, 0.015),
    }
    if key in ENLARGED_STACKS:
        stacks_final[key] = ENLARGED_STACKS[key]
    enlarge_info[key] = {
        "split_frac_art": fw, "split_y_px": split_y, "scale": ENLARGE_SCALE,
        "orig_art": [W, H], "new_art": [new_w, new_h],
        "cab_bbox": [bx0, by0, bx1, by1], "gain_px": gain,
        "new_stacks": stacks_final[key],
        "new_ratio": round(new_w / new_h, 3),
    }
    print(f"enlarged {key}: {W}x{H} -> {new_w}x{new_h} split@{fw} gain {gain}px")

# ---------- 1+2. Full-rig + smoke density sets ----------
canvas3 = (NAV_W_DP * 3, NAV_H_DP * 3)
regen = ["pete-livestock", "pete-grain", "volvo-van"] + ENLARGE
compositions = {}  # key -> (plain@3x, art_box) for ALL 14 (for splits)
for key in ALL_KEYS:
    master = Image.open(os.path.join(SRC_DIR, f"top-{key}.png")).convert("RGBA")
    art, _ = art_crop(master)
    plain, art_box = compose(art, canvas3)
    compositions[key] = (plain, art_box, art.size)
    if key in regen:
        save_density(plain, key)
        st = stacks_final[key]
        if st is not None:
            save_density(add_smoke(plain, art_box, st), f"{key}-smoke")
        print(f"{key}: full set regenerated (smoke={'yes' if st else 'no'})")

# ---------- 3. Articulation splits for all 14 ----------
split_info = {}
for key in ALL_KEYS:
    plain, (ax, ay, aw, ah), art_size = compositions[key]
    fw = FW_ART[key]
    fw_y3 = round(ay + fw * ah)  # fifth-wheel y on the @3x canvas
    cab3 = plain.crop((0, 0, canvas3[0], fw_y3))
    tr3 = plain.crop((0, fw_y3, canvas3[0], canvas3[1]))
    # density sets with exact-sum heights per scale
    cab3.save(os.path.join(NAV_DIR, f"{key}-cab@3x.png"))
    tr3.save(os.path.join(NAV_DIR, f"{key}-trailer@3x.png"))
    for scale, suffix in ((2, "@2x"), (1, "")):
        cab_h = round(fw_y3 / 3 * scale)
        tr_h = NAV_H_DP * scale - cab_h
        cab3.resize((NAV_W_DP * scale, cab_h), Image.LANCZOS).save(
            os.path.join(NAV_DIR, f"{key}-cab{suffix}.png"))
        tr3.resize((NAV_W_DP * scale, tr_h), Image.LANCZOS).save(
            os.path.join(NAV_DIR, f"{key}-trailer{suffix}.png"))
    fw_dp = fw_y3 / 3
    split_info[key] = {
        "fw_frac_art": fw,
        "fw_y_dp": round(fw_dp, 2),
        "fw_frac_canvas": round(fw_dp / NAV_H_DP, 4),
        "cab_h_dp": round(fw_dp, 2),
        "trailer_h_dp": round(NAV_H_DP - fw_dp, 2),
        "cab_len_frac_canvas": round(fw_dp / NAV_H_DP, 4),
        "trailer_len_frac_canvas": round((NAV_H_DP - fw_dp) / NAV_H_DP, 4),
        "art_box_3x": [ax, ay, aw, ah],
        "art_size": list(art_size),
        "ratio": round(art_size[0] / art_size[1], 3),
        "stacks": stacks_final[key],
    }
    print(f"{key}: fw art {fw} -> canvas y {fw_dp:.1f}dp "
          f"({fw_dp/NAV_H_DP:.3f} of canvas)")

with open(os.path.join(HIDDEN, "build77-marker-data.json"), "w") as f:
    json.dump({"enlarge": enlarge_info, "splits": split_info,
               "stacks_new": {k: (list(v) if v else None)
                              for k, v in STACKS_NEW.items()}},
              f, indent=1)
print("done")
