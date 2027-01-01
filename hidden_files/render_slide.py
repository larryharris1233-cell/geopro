#!/usr/bin/env python3
"""OPTION E renders (Dec 27, 2026) — sliding fifth wheel
at each rig's measured least slide.

Reads slide_work/sweep-slide.json (sweep_slide.py) and
the shipped split-layer files. Renders, in the same
style as render_startover.py (trailer under, cab over,
ground backdrop):

  slide-straight-<rig>.png — green-tanker,
    white-car-hauler, car-hauler: the whole rig straight
    ahead at its least slide, framed like Austin's
    Dec 27 field screenshots.
  slide-middle-<rig>.png — the same three rigs, hitch
    area at NATIVE resolution, straight ahead at the
    slide: what the middle actually shows.
  slide-tuck-<rig>.png — the same three rigs at the
    slide, hitch area at the check angle (the at-slide
    worst driving angle if anything is left over;
    otherwise the angle that was worst at natural
    distance), RED = trailer under cab, counted with
    the sweep's mask method.
  compare-slide.png — white-car-hauler straight ahead,
    one crop, one scale, three panels: NATURAL (gap 0)
    | OPTION A (art setback) | OPTION E (pivot slide).

Also prints the middle analysis per focus rig: in the
center strip, the cab layer's lowest solid row, the
shifted trailer's highest solid row, the bare band
between them, and how much cab-layer art (frame rails /
fifth wheel) exists inside the slide band near the
centerline.

Run from the project root:
  python3 hidden_files/render_slide.py <workdir>
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = sys.argv[1] if len(sys.argv) > 1 else "/tmp/slide_work"
HF = os.path.expanduser("~/workspace/goals/geopro-trucker-app/hidden_files")

SLIDE = json.load(open(os.path.join(WORK, "sweep-slide.json")))
NAT = json.load(open(os.path.join(HF, "startover_work/sweep-natural.json")))

FOCUS = ["green-tanker", "white-car-hauler", "car-hauler"]


def load(path):
    return Image.open(path).convert("RGBA")


def layers(make):
    cab = load(os.path.join(ROOT, "assets/trucks/split",
                            f"top-{make}-cab.png"))
    trl = load(os.path.join(ROOT, "assets/trucks/split",
                            f"top-{make}-trailer.png"))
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
    if dy > 0:
        out.alpha_composite(img.crop((0, 0, w, h - dy)), (0, dy))
    elif dy < 0:
        out.alpha_composite(img.crop((0, -dy, w, h)), (0, 0))
    else:
        out.alpha_composite(img)
    return out


def compose_slide(make, slide_px, angle=0.0, red_highlight=False):
    """The marker's drawing under Option E: trailer art
    shifted down by the slide, rotated about the MOVED
    pin (pin_y + slide); cab over it."""
    cab, trl = layers(make)
    w, h = cab.size
    pin_x, pin_y = SLIDE[make]["kingpin"]
    trl_s = shifted_img(trl, slide_px)
    bg = ground(w, h, seed=hash(make) % 997)
    if angle != 0.0:
        rot = trl_s.rotate(angle, resample=Image.BICUBIC,
                           center=(pin_x, pin_y + slide_px))
    else:
        rot = trl_s
    bg.alpha_composite(rot)
    bg.alpha_composite(cab)
    if red_highlight:
        cm = mask_of(cab)
        tm = mask_of(rot)
        ov = cm & tm
        arr = np.array(bg)
        arr[ov] = (255, 30, 30, 255)
        bg = Image.fromarray(arr, "RGBA")
    return bg


def mask_overlap_at(make, slide_px, angle):
    """Overlap counted the sweep's way (mask rotate about
    the moved pin) — the number printed on the renders."""
    cab, trl = layers(make)
    pin_x, pin_y = SLIDE[make]["kingpin"]

    def win(m, cx, cy, half):
        hh, ww = m.shape
        out = np.zeros((2 * half, 2 * half), dtype=np.uint8)
        x0, x1 = max(0, cx - half), min(ww, cx + half)
        y0, y1 = max(0, cy - half), min(hh, cy + half)
        out[y0 - cy + half:y1 - cy + half,
            x0 - cx + half:x1 - cx + half] = m[y0:y1, x0:x1]
        return out

    cm = (np.array(cab)[:, :, 3] >= 128).astype(np.uint8) * 255
    tm = (np.array(trl)[:, :, 3] >= 128).astype(np.uint8) * 255
    tm_s = np.zeros_like(tm)
    if slide_px > 0:
        tm_s[slide_px:] = tm[: tm.shape[0] - slide_px]
    else:
        tm_s[:] = tm
    half = int(max(760, pin_y + slide_px + 120))
    cw = win(cm, pin_x, pin_y + slide_px, half) >= 128
    tw = win(tm_s, pin_x, pin_y + slide_px, half)
    rot = np.array(Image.fromarray(tw, "L").rotate(
        angle, resample=Image.BILINEAR, center=None)) >= 128
    return int(np.sum(cw & rot))


def straight_render(make):
    s = SLIDE[make]["slidePx"]
    img = compose_slide(make, s)
    w, h = img.size
    scale = 1500 / h
    img = img.resize((int(w * scale), 1500), Image.LANCZOS)
    cw, ch = 1000, 1900
    canvas = ground(cw, ch, seed=3)
    canvas.alpha_composite(img, ((cw - img.width) // 2,
                                  (ch - img.height) // 2))
    canvas.convert("RGB").save(
        os.path.join(WORK, f"slide-straight-{make}.png"))


def middle_render_and_analysis(make):
    e = SLIDE[make]
    s = e["slidePx"]
    w, h = e["art_size"]
    pin_x, pin_y = e["kingpin"]
    img = compose_slide(make, s)
    y0 = max(0, pin_y - int(0.10 * h))
    y1 = min(h, pin_y + s + int(0.10 * h))
    crop = img.crop((0, y0, w, y1))
    crop.convert("RGB").save(
        os.path.join(WORK, f"slide-middle-{make}.png"))

    cab, trl = layers(make)
    cm = mask_of(cab)
    tm = mask_of(trl)
    tm_s = np.zeros_like(tm)
    if s > 0:
        tm_s[s:] = tm[: tm.shape[0] - s]
    else:
        tm_s[:] = tm
    print(f"--- middle analysis: {make} (slide {s} px)")
    for strip in (50, 120):
        cols = slice(pin_x - strip, pin_x + strip)
        cab_rows = np.nonzero(cm[:, cols].any(axis=1))[0]
        trl_rows = np.nonzero(tm_s[:, cols].any(axis=1))[0]
        cab_bottom = int(cab_rows.max())
        trl_top = int(trl_rows[trl_rows > pin_y].min()) \
            if (trl_rows > pin_y).any() else int(trl_rows.min())
        band = trl_top - cab_bottom - 1
        print(f"    strip ±{strip}px: cab lowest solid row "
              f"{cab_bottom} (pin at {pin_y}), trailer highest "
              f"solid row below pin {trl_top}, bare band "
              f"{band} rows")
    # cab art inside the slide band, near the centerline
    band_rows = slice(pin_y + 1, pin_y + s + 1)
    cols = slice(pin_x - 100, pin_x + 100)
    cab_in_band = int(cm[band_rows, cols].sum()) if s > 0 else 0
    # any cab solid at all in the band rows (full width)?
    cab_in_band_full = int(cm[band_rows, :].sum()) if s > 0 else 0
    # rows in the band with NO solid from either layer
    # anywhere across the width (true clear-ground rows)
    either = cm | tm_s
    clear_rows = [r for r in range(pin_y + 1, pin_y + s + 1)
                  if not either[r].any()]
    print(f"    cab-layer solid px inside the slide band "
          f"(rows {pin_y + 1}..{pin_y + s}), center ±100px: "
          f"{cab_in_band}; full width: {cab_in_band_full}")
    print(f"    rows in the band with NO art from either "
          f"layer at any x: {len(clear_rows)} of {s}")


def tuck_render(make):
    e = SLIDE[make]
    s = e["slidePx"]
    if e["zeroedDrivingRange"]:
        ang = NAT[make]["worst35Angle"]
        note = "angle that was worst at natural distance"
    else:
        ang = e["worst35Angle"]
        note = "worst angle at the cap slide"
    cnt = mask_overlap_at(make, s, ang)
    img = compose_slide(make, s, angle=ang, red_highlight=True)
    w, h = img.size
    pin_x, pin_y = e["kingpin"]
    half_h = int(0.17 * h)
    y0 = max(0, pin_y - half_h)
    y1 = min(h, pin_y + s + half_h + int(0.05 * h))
    crop = img.crop((0, y0, w, y1))
    crop = crop.resize((760, int(760 * crop.height / w)),
                       Image.LANCZOS)
    d = ImageDraw.Draw(crop)
    label = (f"{make} slide {s}px at {ang:+.1f} deg ({note}) - "
             f"RED = trailer under cab ({cnt} px)")
    d.rectangle([0, 0, crop.width, 30], fill=(20, 20, 20))
    d.text((8, 9), label, fill=(255, 120, 120))
    crop.convert("RGB").save(
        os.path.join(WORK, f"slide-tuck-{make}.png"))
    print(f"tuck {make}: angle {ang} red {cnt} px")


def compare_sheet():
    make = "white-car-hauler"
    e = SLIDE[make]
    w, h = e["art_size"]
    pin_y = e["kingpin"][1]
    a_px = NAT[make]["setbackOption"].get("zeroingGapPx") or \
        NAT[make]["setbackOption"].get("minimizerGapPx")
    s_px = e["slidePx"]
    reach = max(a_px, s_px)
    y0 = max(0, pin_y - int(0.14 * h))
    y1 = min(h, pin_y + reach + int(0.12 * h))
    panels = []
    # natural and A are pure shifts at 0 deg (rotation is
    # identity straight ahead); E is the slide compose.
    cab, trl = layers(make)
    for dist, label, mode in (
            (0, "NATURAL - gap 0 (tucks in turns)", "shift"),
            (a_px, f"OPTION A - art setback {a_px}px", "shift"),
            (s_px, f"OPTION E - pivot slide {s_px}px", "slide")):
        if mode == "shift":
            bg = ground(w, h, seed=hash(make) % 997)
            bg.alpha_composite(shifted_img(trl, dist))
            bg.alpha_composite(cab)
            img = bg
        else:
            img = compose_slide(make, dist)
        p = img.crop((0, y0, w, y1))
        p = p.resize((520, int(520 * p.height / w)), Image.LANCZOS)
        d = ImageDraw.Draw(p)
        d.rectangle([0, 0, p.width, 26], fill=(20, 20, 20))
        d.text((8, 7), f"{make} - {label}", fill=(255, 255, 120))
        panels.append(p)
    total_h = sum(p.height for p in panels) + 10 * (len(panels) - 1)
    out = Image.new("RGB", (panels[0].width, total_h), (40, 40, 40))
    y = 0
    for p in panels:
        out.paste(p.convert("RGB"), (0, y))
        y += p.height + 10
    out.save(os.path.join(WORK, "compare-slide.png"))


def main():
    for make in FOCUS:
        straight_render(make)
        print("straight", make)
        middle_render_and_analysis(make)
        tuck_render(make)
    compare_sheet()
    print("compare-slide")


if __name__ == "__main__":
    main()
