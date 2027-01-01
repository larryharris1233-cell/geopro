#!/usr/bin/env python3
"""SLIDE + FRAME FILL renders (Dec 27, 2026).

From the SHIPPED split layers (cab layers now carry the
frame fill) at the FINAL per-rig slides (slidefill_work/
fill.json):

  fill-<rig>.png      green-tanker, white-car-hauler,
                      car-hauler: straight ahead, hitch
                      zone at native resolution — the
                      middle as it now ships.
  extframe-car-hauler.png
                      the original car hauler straight
                      ahead, whole rig: the extended-
                      frame picture for Austin.
  tight-<rig>.png     the 4 extended rigs (log-truck,
                      ram-hotshot, pete-livestock,
                      white-car-hauler) at their TIGHTEST
                      driving angle (the angle whose
                      trailer mask comes closest to the
                      cab mask, measured against a 6 px
                      dilation), overlap painted RED —
                      the count is printed on the image
                      and is zero by the sweep.

Compositing is the marker's: trailer shifted down by
the slide, rotated about the MOVED pin, cab over it,
on the house ground backdrop.

Run from the project root:
  python3 hidden_files/render_slidefill.py
"""
import json
import os

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HF = os.path.expanduser("~/workspace/goals/geopro-trucker-app/hidden_files")
OUT = os.path.join(HF, "slidefill_work")
EXT = json.load(open(os.path.join(HF, "precise_work/extension.json")))
FILL = json.load(open(os.path.join(OUT, "fill.json")))
FINAL = {m: FILL[m]["slidePx"] for m in FILL}
FOCUS = ["green-tanker", "white-car-hauler", "car-hauler"]
EXTENDED = ["log-truck", "ram-hotshot", "pete-livestock", "white-car-hauler"]


def load(path):
    return Image.open(path).convert("RGBA")


def layers(make):
    cab = load(os.path.join(ROOT, "assets/trucks/split", f"top-{make}-cab.png"))
    trl = load(os.path.join(ROOT, "assets/trucks/split", f"top-{make}-trailer.png"))
    return cab, trl


def mask_of(img):
    return np.array(img)[:, :, 3] >= 128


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


def compose(make, angle=0.0, red=False):
    cab, trl = layers(make)
    w, h = cab.size
    s = FINAL[make]
    pin_x, pin_y = w // 2, EXT[make]["kingpin_row"]
    trl_s = shifted_img(trl, s)
    if angle != 0.0:
        trl_s = trl_s.rotate(angle, resample=Image.BICUBIC,
                             center=(pin_x, pin_y + s))
    bg = ground(w, h, seed=hash(make) % 997)
    bg.alpha_composite(trl_s)
    bg.alpha_composite(cab)
    count = 0
    if red:
        # counted the sweep's way (mask windows, BILINEAR
        # rotation about the moved pin) — the checker's
        # own numbers, painted back onto the picture
        cm = (mask_of(cab)).astype(np.uint8) * 255
        tm = (mask_of(trl)).astype(np.uint8) * 255
        ts = np.zeros_like(tm)
        ts[s:] = tm[: h - s]
        half = int(max(760, pin_y + s + 120))
        cw = win(cm, pin_x, pin_y + s, half) >= 128
        tw = win(ts, pin_x, pin_y + s, half)
        ov_w = cw & rot_mask(tw, angle)
        count = int(ov_w.sum())
        ov = np.zeros((h, w), dtype=bool)
        x0, x1 = max(0, pin_x - half), min(w, pin_x + half)
        y0, y1 = max(0, pin_y + s - half), min(h, pin_y + s + half)
        ov[y0:y1, x0:x1] = ov_w[y0 - (pin_y + s) + half:y1 - (pin_y + s) + half,
                                x0 - pin_x + half:x1 - pin_x + half]
        arr = np.array(bg)
        arr[ov] = (255, 30, 30, 255)
        bg = Image.fromarray(arr, "RGBA")
    return bg, count


def win(mask, cx, cy, half):
    hh, ww = mask.shape
    out = np.zeros((2 * half, 2 * half), dtype=np.uint8)
    x0, x1 = max(0, cx - half), min(ww, cx + half)
    y0, y1 = max(0, cy - half), min(hh, cy + half)
    out[y0 - cy + half:y1 - cy + half, x0 - cx + half:x1 - cx + half] = mask[y0:y1, x0:x1]
    return out


def rot_mask(m, a):
    return np.array(Image.fromarray(m, "L").rotate(
        a, resample=Image.BILINEAR, center=None)) >= 128


def tightest_angle(make):
    """Angle in +-35 whose trailer comes closest to the
    cab: max overlap against the trailer dilated by 6."""
    cab, trl = layers(make)
    w, h = cab.size
    s = FINAL[make]
    pin_x, pin_y = w // 2, EXT[make]["kingpin_row"]
    half = int(max(760, pin_y + s + 120))
    cm = win((mask_of(cab)).astype(np.uint8) * 255, pin_x, pin_y + s, half) >= 128
    tm0 = (mask_of(trl)).astype(np.uint8) * 255
    ts = np.zeros_like(tm0)
    ts[s:] = tm0[: h - s]
    tw = win(ts, pin_x, pin_y + s, half)
    dil = np.array(Image.fromarray(tw, "L").filter(
        __import__("PIL.ImageFilter", fromlist=["MaxFilter"]).MaxFilter(13))) >= 128
    best, best_a = -1, 0.0
    a = -35.0
    while a <= 35.0:
        ov = int(np.sum(cm & rot_mask(dil.astype(np.uint8) * 255, a)))
        if ov > best:
            best, best_a = ov, a
        a += 0.5
    return best_a


def label(img, text):
    bar = Image.new("RGBA", (img.width, 44), (255, 255, 255, 255))
    d = ImageDraw.Draw(bar)
    d.text((12, 14), text, fill=(10, 10, 10, 255))
    out = Image.new("RGBA", (img.width, img.height + 44), (255, 255, 255, 255))
    out.alpha_composite(img, (0, 0))
    out.alpha_composite(bar, (0, img.height))
    return out


def main():
    for make in FOCUS:
        img, _ = compose(make)
        w, h = img.size
        s = FINAL[make]
        top = max(0, FILL[make]["windowTop"] - int(0.16 * h))
        bot = min(h, FILL[make]["windowBottom"] + int(0.16 * h))
        crop = img.crop((0, top, w, bot))
        crop = label(crop, f"{make} - slide {s}px - frame fill in the middle, straight ahead")
        crop.convert("RGB").save(os.path.join(OUT, f"fill-{make}.png"))
        print("fill shot:", make, crop.size)
    # extframe picture: original car hauler, whole rig
    img, _ = compose("car-hauler")
    img.convert("RGB").save(os.path.join(OUT, "extframe-car-hauler.png"))
    print("extframe picture: car-hauler", img.size)
    for make in EXTENDED:
        a = tightest_angle(make)
        img, count = compose(make, angle=a, red=True)
        w, h = img.size
        s = FINAL[make]
        pin_y = EXT[make]["kingpin_row"]
        cy = pin_y + s
        top = max(0, cy - int(0.30 * h))
        bot = min(h, cy + int(0.30 * h))
        crop = img.crop((0, top, w, bot))
        crop = label(crop, f"{make} - slide {s}px - tightest driving angle {a:+.1f} deg - drawn overlap {count} px")
        crop.convert("RGB").save(os.path.join(OUT, f"tight-{make}.png"))
        print(f"tight check: {make} angle={a:+.1f} overlap={count}")


if __name__ == "__main__":
    main()
