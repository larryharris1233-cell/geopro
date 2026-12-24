#!/usr/bin/env python3
"""Build #83 marker assets (image files only).

1. CATTLE HAULER red-outline recomposition (item 13, Austin
   Dec 18, 6:45 PM CT): the pete-livestock top master was
   redone with the trailer outlined in red lights (AI edit,
   see livestock-redo83/). Every livestock density set is
   recomposed from the NEW master (full / smoke / cab /
   trailer / cab-smoke + smalls), then the 1.12x BIG sets
   are re-derived from the fresh sets (#82 mechanism).

2. NEW VEHICLES (item 6): tour bus, dump truck, wrecker
   composed from their top masters (new-vehicles83 art,
   AI re-draws, disclosed) on the standard 92x150 dp canvas
   + smalls + tinies. The wrecker also gets a smoke set
   (stacks measured on the art) and FLASH sets (item 7):
   two amber glow lights baked at the measured light-bar
   positions, plain + smoke, at all three tiers — map.tsx
   cycles plain <-> flash like the smoke swap.

3. TINY sets (item 3, zoom-relative marker size): every
   existing composed set gains a 0.5x "-tiny" density set
   (the #78 small mechanism at 0.5 instead of 0.7), regular
   and BIG families alike. map.tsx picks the tier from the
   live camera zoom; the MapLibre marker applies the same
   factor as a spin-group scale.

4. BOBTAILS (item 4): the 13 new straight-REAR masters
   (hidden_files/bobtail-art83/ — AI re-draws, disclosed in
   its manifest.md) composed on the SAME 92x150 dp portrait
   canvas as the full rigs (the #82 sets were landscape art
   on a 92x92 canvas — the sideways failure). Stack tips
   are measured per master for the smoke twins (12 stack
   trucks; the Ram has none) and for the MapLibre
   SmokePuffs fractions written to build83-marker-data.json.
   BIG bobtail sets for the four whole-rig-scaled picks.
   The keyed masters are also copied to assets/trucks/
   bobtail-<key>.png for the MapLibre live marker.

Composition / smoke / density conventions are copied from
gen_markers_nav72/77/82.py (6 px margin at @3x, LANCZOS,
@3x master -> @2x -> 1x).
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
BOBTAIL_DIR = os.path.join(HIDDEN, "bobtail-art83")

NAV_W_DP, NAV_H_DP = 92, 150
MARGIN3 = 6
SCALE = 1.12
SMALL = 0.7
TINY = 0.5

PAIR_KEYS = [
    "cascadia", "volvo-red", "teal-flatbed", "log-truck",
    "green-tanker", "car-hauler", "purple-bulk", "blue-doubles",
    "volvo-bw", "ram-hotshot", "pete-livestock", "pete-grain",
    "volvo-van",
]
STACK_KEYS = [
    "cascadia", "volvo-red", "teal-flatbed", "log-truck",
    "green-tanker", "car-hauler", "purple-bulk", "blue-doubles",
    "volvo-bw", "pete-livestock", "pete-grain",
]
BIG_KEYS = ["car-hauler", "blue-doubles", "volvo-van", "pete-livestock"]
BIG_STACK_KEYS = ["car-hauler", "blue-doubles", "pete-livestock"]
NEW_KEYS = ["tour-bus", "dump-truck", "wrecker"]

results = {"bobtail_stacks": {}}


def save_density(img3, name):
    w3, h3 = img3.size
    img3.save(os.path.join(NAV_DIR, f"{name}@3x.png"))
    img3.resize((round(w3 * 2 / 3), round(h3 * 2 / 3)), Image.LANCZOS).save(
        os.path.join(NAV_DIR, f"{name}@2x.png"))
    img3.resize((round(w3 / 3), round(h3 / 3)), Image.LANCZOS).save(
        os.path.join(NAV_DIR, f"{name}.png"))


def save_small(img3, name):
    w3, h3 = img3.size
    save_density(img3.resize((round(w3 * SMALL), round(h3 * SMALL)),
                             Image.LANCZOS), name)


def save_tiny(img3, name):
    w3, h3 = img3.size
    save_density(img3.resize((round(w3 * TINY), round(h3 * TINY)),
                             Image.LANCZOS), name)


def load_nav(name):
    p = os.path.join(NAV_DIR, f"{name}@3x.png")
    return Image.open(p).convert("RGBA") if os.path.exists(p) else None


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


def add_flash(canvas, anchors):
    """Two amber glow lights at canvas-space anchor points
    (the wrecker's light bar) — item 7."""
    out = canvas.copy()
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for cx, cy in anchors:
        steps = 20
        r = 17
        for i in range(steps, 0, -1):
            rr = r * i / steps
            alpha = int(200 * (1 - i / steps) ** 1.4)
            d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr],
                      fill=(255, 166, 32, alpha))
        d.ellipse([cx - 5, cy - 5, cx + 5, cy + 5],
                  fill=(255, 214, 120, 255))
    layer = layer.filter(ImageFilter.GaussianBlur(1.5))
    out.alpha_composite(layer)
    return out


def emit_tiny(base):
    img = load_nav(base)
    if img is not None:
        save_tiny(img, f"{base}-tiny")


CANVAS3 = (NAV_W_DP * 3, NAV_H_DP * 3)

# ---------- 1. Livestock recomposition from the new master ----------
LIVESTOCK_STACKS = (0.27, 0.72, 0.015)
LIVESTOCK_FW_ART = 0.105  # build77-marker-data splits fw_frac_art
art, _ = art_crop(Image.open(
    os.path.join(SRC_DIR, "top-pete-livestock.png")).convert("RGBA"))
plain, art_box = compose(art, CANVAS3)
smoke = add_smoke(plain, art_box, LIVESTOCK_STACKS)
fw_y3 = round(art_box[1] + LIVESTOCK_FW_ART * art_box[3])
save_density(plain, "pete-livestock")
save_density(smoke, "pete-livestock-smoke")
save_density(plain.crop((0, 0, CANVAS3[0], fw_y3)), "pete-livestock-cab")
save_density(plain.crop((0, fw_y3, CANVAS3[0], CANVAS3[1])),
             "pete-livestock-trailer")
save_density(smoke.crop((0, 0, CANVAS3[0], fw_y3)),
             "pete-livestock-cab-smoke")
for nm in ["pete-livestock", "pete-livestock-smoke", "pete-livestock-cab",
           "pete-livestock-trailer", "pete-livestock-cab-smoke"]:
    save_small(load_nav(nm), f"{nm}-small")
# BIG sets re-derived from the fresh sets (the #82 mechanism).
for src_name, piece in [("pete-livestock", None),
                        ("pete-livestock-smoke", None)]:
    src = load_nav(src_name)
    big = src.resize((round(src.size[0] * SCALE),
                      round(src.size[1] * SCALE)), Image.LANCZOS)
    big_name = src_name.replace("pete-livestock", "pete-livestock-big")
    save_density(big, big_name)
    save_small(big, f"{big_name}-small")
    big_fw = round(fw_y3 * SCALE)
    part = "cab" if src_name == "pete-livestock" else "cab-smoke"
    cab = big.crop((0, 0, big.size[0], big_fw))
    save_density(cab, f"pete-livestock-big-{part}")
    save_small(cab, f"pete-livestock-big-{part}-small")
    if src_name == "pete-livestock":
        tr = big.crop((0, big_fw, big.size[0], big.size[1]))
        save_density(tr, "pete-livestock-big-trailer")
        save_small(tr, "pete-livestock-big-trailer-small")
results["livestock_fw_y_dp"] = fw_y3 / 3
print(f"pete-livestock: sets recomposed from the red-outline master "
      f"(fw_y {fw_y3 / 3:.1f} dp) + big sets re-derived")

# ---------- 2. New vehicles ----------
for key in NEW_KEYS:
    art, _ = art_crop(Image.open(
        os.path.join(SRC_DIR, f"top-{key}.png")).convert("RGBA"))
    plain, art_box = compose(art, CANVAS3)
    save_density(plain, key)
    save_small(plain, f"{key}-small")
    save_tiny(plain, f"{key}-tiny")
    print(f"{key}: composed + small + tiny")
    if key == "wrecker":
        A = np.asarray(art).astype(int)
        al = A[..., 3] > 100
        r, g, b = A[..., 0], A[..., 1], A[..., 2]
        amber = al & (r > 140) & (g > 60) & (g < 185) & (b < 100) & \
            ((r - b) > 80)
        # The light bar is the dense amber band on the cab
        # roof (measured: art rows 0.04–0.14 hold the bar +
        # cab marker row; the 0.24+ amber is body side
        # markers). x span is percentile-clipped so the
        # mirror turn signals don't stretch it.
        band = amber[int(0.04 * art.size[1]):int(0.14 * art.size[1])]
        ys, xs = np.where(band)
        bar = {
            "x0": float(np.percentile(xs, 2) / art.size[0]),
            "x1": float(np.percentile(xs, 98) / art.size[0]),
            "y": float((ys.mean() + 0.04 * art.size[1]) / art.size[1]),
            "count": int(len(xs)),
        }
        # Stack tips: the two chrome verticals flanking the
        # cab, tips at the top of the art. Bright low-
        # saturation columns over the top quarter; the winner
        # in each outer third. (First pass searched below
        # the bar and caught boom hydraulics + a mirror arm —
        # see the preview check in the build report.)
        y1b = int(0.25 * art.size[1])
        band = A[:y1b]
        bal = al[:y1b]
        bright = (band[..., :3].min(axis=2) > 110) & \
            ((band[..., :3].max(axis=2) - band[..., :3].min(axis=2)) < 50) & bal
        colsum = bright.sum(axis=0)
        third = art.size[0] // 3
        li = int(np.argmax(colsum[:third]))
        ri = 2 * third + int(np.argmax(colsum[2 * third:]))
        rows = np.where(bright[:, [li, ri]].any(axis=1))[0]
        stacks = (li / art.size[0], ri / art.size[0],
                  (rows.min() if len(rows) else 0) / art.size[1])
        results["wrecker"] = {"stacks": stacks, "bar": bar}
        print(f"wrecker: stacks measured {stacks}, bar {bar}")
        smoke = add_smoke(plain, art_box, stacks)
        save_density(smoke, "wrecker-smoke")
        save_small(smoke, "wrecker-smoke-small")
        save_tiny(smoke, "wrecker-smoke-tiny")
        x0, y0, aw, ah = art_box
        anchors = [
            (x0 + (bar["x0"] + 0.25 * (bar["x1"] - bar["x0"])) * aw,
             y0 + bar["y"] * ah),
            (x0 + (bar["x0"] + 0.75 * (bar["x1"] - bar["x0"])) * aw,
             y0 + bar["y"] * ah),
        ]
        results["wrecker"]["flash_anchors_canvas_frac"] = [
            (ax / CANVAS3[0], ay / CANVAS3[1]) for ax, ay in anchors]
        flash = add_flash(plain, anchors)
        flash_smoke = add_flash(smoke, anchors)
        save_density(flash, "wrecker-flash")
        save_density(flash_smoke, "wrecker-flash-smoke")
        save_small(flash, "wrecker-flash-small")
        save_small(flash_smoke, "wrecker-flash-smoke-small")
        save_tiny(flash, "wrecker-flash-tiny")
        save_tiny(flash_smoke, "wrecker-flash-smoke-tiny")
        # Preview for a visual placement check.
        prev = Image.new("RGBA", (CANVAS3[0] * 2, CANVAS3[1]),
                         (10, 22, 40, 255))
        prev.alpha_composite(flash_smoke, (0, 0))
        prev.alpha_composite(smoke, (CANVAS3[0], 0))
        prev.convert("RGB").save(os.path.join(
            HIDDEN, "wrecker-flash-preview83.jpg"), quality=85)
        print("wrecker: smoke + flash sets written, preview saved")

# ---------- 3. Tiny sets for the existing lineup ----------
for key in PAIR_KEYS + ["rv"]:
    emit_tiny(key)
    emit_tiny(f"{key}-cab")
    emit_tiny(f"{key}-trailer")
    if key in STACK_KEYS:
        emit_tiny(f"{key}-smoke")
        emit_tiny(f"{key}-cab-smoke")
emit_tiny("blue-doubles-trailer2")
for key in BIG_KEYS:
    emit_tiny(f"{key}-big")
    emit_tiny(f"{key}-big-cab")
    emit_tiny(f"{key}-big-trailer")
    if key in BIG_STACK_KEYS:
        emit_tiny(f"{key}-big-smoke")
        emit_tiny(f"{key}-big-cab-smoke")
emit_tiny("blue-doubles-big-trailer2")
emit_tiny("volvo-bw-big-cab")
emit_tiny("volvo-bw-big-cab-smoke")
print("tiny sets emitted for the existing lineup")

# ---------- 4. Bobtails ----------
def measure_stacks(art):
    """Stack-tip fractions of a straight-rear bobtail master:
    column clusters in the top band of the silhouette."""
    A = np.asarray(art)
    al = A[..., 3] > 100
    H, W = al.shape
    band_h = max(4, int(0.14 * H))
    colcount = al[:band_h].sum(axis=0)
    cols = np.where(colcount > 0.30 * band_h)[0]
    groups = []
    if len(cols):
        start = prev = int(cols[0])
        for c in cols[1:]:
            c = int(c)
            if c - prev > 3:
                groups.append((start, prev))
                start = c
            prev = c
        groups.append((start, prev))
    groups = [g for g in groups if (g[1] - g[0]) < 0.20 * W]
    half = W / 2
    lefts = [g for g in groups if (g[0] + g[1]) / 2 < half]
    rights = [g for g in groups if (g[0] + g[1]) / 2 >= half]
    if not lefts or not rights:
        return (0.18, 0.82, 0.03)
    lg, rg = lefts[0], rights[-1]
    lx = (lg[0] + lg[1]) / 2 / W
    rx = (rg[0] + rg[1]) / 2 / W
    tip_rows = []
    for g in (lg, rg):
        sub = al[:, g[0]:g[1] + 1]
        rows = np.where(sub.any(axis=1))[0]
        if len(rows):
            tip_rows.append(rows.min())
    top = (min(tip_rows) if tip_rows else 0) / H
    return (round(float(lx), 3), round(float(rx), 3), round(float(top), 3))


for key in PAIR_KEYS:
    master = Image.open(os.path.join(
        BOBTAIL_DIR, f"bobtail-{key}.png")).convert("RGBA")
    shutil.copy2(os.path.join(BOBTAIL_DIR, f"bobtail-{key}.png"),
                 os.path.join(SRC_DIR, f"bobtail-{key}.png"))
    art, _ = art_crop(master)
    ratio = round(art.size[0] / art.size[1], 3)
    plain, art_box = compose(art, CANVAS3)
    save_density(plain, f"bobtail-{key}")
    save_small(plain, f"bobtail-{key}-small")
    save_tiny(plain, f"bobtail-{key}-tiny")
    stacks = None
    if key != "ram-hotshot":
        stacks = measure_stacks(art)
        smoke = add_smoke(plain, art_box, stacks)
        save_density(smoke, f"bobtail-{key}-smoke")
        save_small(smoke, f"bobtail-{key}-smoke-small")
        save_tiny(smoke, f"bobtail-{key}-smoke-tiny")
    results["bobtail_stacks"][key] = (
        [*stacks, ratio] if stacks else None)
    if key in BIG_KEYS:
        big = plain.resize((round(plain.size[0] * SCALE),
                            round(plain.size[1] * SCALE)), Image.LANCZOS)
        save_density(big, f"bobtail-{key}-big")
        save_small(big, f"bobtail-{key}-big-small")
        save_tiny(big, f"bobtail-{key}-big-tiny")
        if stacks:
            big_smoke = add_smoke(big, tuple(v * SCALE for v in art_box),
                                  stacks)
            save_density(big_smoke, f"bobtail-{key}-big-smoke")
            save_small(big_smoke, f"bobtail-{key}-big-smoke-small")
            save_tiny(big_smoke, f"bobtail-{key}-big-smoke-tiny")
    print(f"bobtail-{key}: composed (stacks {stacks}, ratio {ratio})")

with open(os.path.join(HIDDEN, "build83-marker-data.json"), "w") as f:
    json.dump(results, f, indent=1)
print("done")
