#!/usr/bin/env python3
"""SPACE TO 90 renders (Dec 27, 2026).

From the SHIPPED layers at the Space-to-90 slides
(space90_work/sweep-space90.json), composited in the
marker's NEW draw order — frame, trailer, cab (the
trailer sits ON the frame):

  space-<rig>.png     the 4 focus rigs (green-tanker,
                      white-car-hauler, car-hauler,
                      pete-livestock) straight ahead,
                      whole rig at near-app scale.
  junction-<rig>.png  same 4, native-resolution crop
                      of the junction zone.
  space90-<rig>.png   same 4 at a dead 90 deg
                      articulation, whole rig fitted —
                      the clearance Austin asked for,
                      overlap painted RED (count zero).

Run from the project root:
  python3 hidden_files/render_space90.py
"""
import json
import os

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HF = os.path.expanduser("~/workspace/goals/geopro-trucker-app/hidden_files")
OUT = os.path.join(HF, "space90_work")
EXT = json.load(open(os.path.join(HF, "precise_work/extension.json")))
SWEEP = json.load(open(os.path.join(OUT, "sweep-space90.json")))
SLIDE = {m: SWEEP[m]["slidePx"] for m in SWEEP}
FOCUS = ["green-tanker", "white-car-hauler", "car-hauler", "pete-livestock"]


def load(path):
    return Image.open(path).convert("RGBA")


def layers(make):
    base = os.path.join(ROOT, "assets/trucks/split")
    cab = load(os.path.join(base, f"top-{make}-cab.png"))
    trl = load(os.path.join(base, f"top-{make}-trailer.png"))
    frm = load(os.path.join(base, f"top-{make}-frame.png"))
    return cab, trl, frm


def ground(w, h, seed=7):
    rng = np.random.default_rng(seed)
    small = rng.random((h // 24 + 2, w // 24 + 2)).astype(np.float32)
    base = np.array(Image.fromarray(
        (small * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC),
        dtype=np.float32) / 255.0
    fine = rng.random((h, w)).astype(np.float32) * 0.05
    v = 0.72 + base * 0.20 + fine
    img = np.zeros((h, w, 3), dtype=np.uint8)
    img[:, :, 0] = np.clip(v * 168, 0, 255)
    img[:, :, 1] = np.clip(v * 148, 0, 255)
    img[:, :, 2] = np.clip(v * 108, 0, 255)
    return Image.fromarray(img, "RGB").convert("RGBA")


def shifted_img(img, dy):
    w, h = img.size
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.alpha_composite(img.crop((0, 0, w, h - dy)), (0, dy))
    return out


def compose(make, angle=0.0, pad=0):
    """Marker order: frame, trailer (shifted + rotated
    about the moved pin), cab. Canvas = art canvas
    grown by `pad` on every side for big angles."""
    cab, trl, frm = layers(make)
    w, h = cab.size
    s = SLIDE[make]
    pin_x, pin_y = w // 2, EXT[make]["kingpin_row"]
    trl_s = shifted_img(trl, s)
    if angle != 0.0:
        trl_s = trl_s.rotate(angle, resample=Image.BICUBIC,
                             center=(pin_x, pin_y + s))
    bg = ground(w + 2 * pad, h + 2 * pad, seed=hash(make) % 997)
    bg.alpha_composite(frm, (pad, pad))
    bg.alpha_composite(trl_s, (pad, pad))
    bg.alpha_composite(cab, (pad, pad))
    return bg


def mask_of(img):
    return np.array(img)[:, :, 3] >= 128


def overlap_count(make, angle):
    """The sweep's own count at `angle`, from the
    shipped masks (direct method about the moved pin)."""
    cab, trl, _ = layers(make)
    w, h = cab.size
    s = SLIDE[make]
    pin_x, pin_y = w // 2, EXT[make]["kingpin_row"]
    cm = (mask_of(cab)).astype(np.uint8) * 255
    tm = (mask_of(trl)).astype(np.uint8) * 255
    ts = np.zeros_like(tm)
    ts[s:] = tm[: h - s]
    half = 1150
    def win(m):
        out = np.zeros((2 * half, 2 * half), dtype=np.uint8)
        x0, x1 = max(0, pin_x - half), min(w, pin_x + half)
        y0, y1 = max(0, pin_y + s - half), min(h, pin_y + s + half)
        out[y0 - (pin_y + s) + half:y1 - (pin_y + s) + half,
            x0 - pin_x + half:x1 - pin_x + half] = m[y0:y1, x0:x1]
        return out
    cw = win(cm) >= 128
    tw = win(ts)
    rot = np.array(Image.fromarray(tw, "L").rotate(
        angle, resample=Image.BILINEAR, center=None)) >= 128
    return int((cw & rot).sum())


def label(img, text):
    img = img.convert("RGBA")
    bar = Image.new("RGBA", (img.width, 46), (255, 255, 255, 255))
    d = ImageDraw.Draw(bar)
    d.text((12, 15), text, fill=(10, 10, 10, 255))
    out = Image.new("RGBA", (img.width, img.height + 46), (255, 255, 255, 255))
    out.alpha_composite(img, (0, 0))
    out.alpha_composite(bar, (0, img.height))
    return out


def fit(img, max_h):
    if img.height <= max_h:
        return img
    r = max_h / img.height
    return img.resize((int(img.width * r), max_h), Image.LANCZOS)


def main():
    for make in FOCUS:
        s = SLIDE[make]
        # straight ahead, whole rig near app scale
        img = compose(make)
        img = label(fit(img.convert("RGB"), 1050),
                    f"{make} - space {s}px - frame under trailer, straight ahead")
        img.save(os.path.join(OUT, f"space-{make}.png"))
        print("space shot:", make, img.size)
        # junction crop at native resolution
        full = compose(make)
        w, h = full.size
        pin_y = EXT[make]["kingpin_row"]
        top = max(0, pin_y - int(0.34 * h))
        bot = min(h, pin_y + s + int(0.20 * h))
        crop = full.crop((0, top, w, bot)).convert("RGB")
        crop = label(crop, f"{make} - junction at native size - rails + fifth wheel under the trailer nose")
        crop.save(os.path.join(OUT, f"junction-{make}.png"))
        print("junction crop:", make, crop.size)
        # dead 90
        pad = int(0.62 * w)
        img90 = compose(make, angle=90.0, pad=pad)
        cnt = overlap_count(make, 90.0)
        img90 = label(fit(img90.convert("RGB"), 1050),
                      f"{make} - dead 90 deg - cab/trailer drawn overlap {cnt} px")
        img90.save(os.path.join(OUT, f"space90-{make}.png"))
        print(f"90 shot: {make} overlap={cnt}")


if __name__ == "__main__":
    main()
