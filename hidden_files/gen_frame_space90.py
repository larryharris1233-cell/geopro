#!/usr/bin/env python3
"""SPACE TO 90 junction art (Dec 27, 2026).

Austin rejected the slidefill frame fill twice: it sat
in the CAB layer OVER the trailer (it covered half the
first hauled car on the red car hauler) and it read as
one solid black slab at app zoom (Peterbilt livestock).
His spec with photo reference: the space between cab
and trailer is the tractor's own rear — drive hardware,
frame rails, fifth wheel — and the trailer sits ON the
frame.

This generator draws the junction as its OWN layer per
rig (assets/trucks/split/top-<make>-frame.png), and the
marker draws it UNDER the trailer (draw order: frame,
trailer, cab — see app/(tabs)/map.tsx). It can only
ever be covered BY the trailer, never cover it.

Design (his reference photos govern): two distinct
frame rails with OPEN GROUND between them (no spine
plate — that was the slab), two or three crossmember
rungs, and a fifth wheel plate at the moved pin: a
disc with a rim ring, a rear throat slot cut clean
through to the ground, a center boss and bolt dots.
Steel tone sampled per rig from the cab art's own dark
hardware, like the old fill — but the coverage is a
ladder, not a deck: the open band stays mostly ground.

The layer lives in CAB art coordinates (it rides the
cab unit's rotation in its own view at the cab box);
the pin it serves is the MOVED pin, pin_y + slide.

Clips: never paints the cab layer's own solid pixels
(a <=5 px rim tuck under the cab's silhouette edge is
kept for a seamless join — the cab draws over it) and
never a lamp pixel from either split lamp layer.

Run from the project root AFTER the cab layers have
been restored to their pre-fill originals:
  python3 hidden_files/gen_frame_space90.py
Writes the 14 frame layers + space90_work/frame.json.
"""
import json
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HF = os.path.expanduser("~/workspace/goals/geopro-trucker-app/hidden_files")
WORK = os.path.join(HF, "space90_work")
EXT = json.load(open(os.path.join(HF, "precise_work/extension.json")))
PARTS = os.path.join(WORK, "sweep-parts")
SLIDE = {}
for m in EXT:
    with open(os.path.join(PARTS, f"{m}.json")) as f:
        e = json.load(f)
    assert e["zeroed"], f"{m} did not zero — no frame art for an unzeroed rig"
    SLIDE[m] = e["slidePx"]

TUCK = 34  # legacy constant name kept for parity with gen_fill


def rgba(path):
    return np.array(Image.open(path).convert("RGBA"))


def shifted(mask, dy):
    out = np.zeros_like(mask)
    out[dy:] = mask[: mask.shape[0] - dy]
    return out


def steel_tone(cab, top, cx):
    """The rig's own dark hardware tone (as gen_fill):
    darkest cluster in the rows above the window,
    desaturated toward gray, clipped to 46..96."""
    h, w = cab.shape[:2]
    y0, y1 = max(0, top - 260), max(1, top - 40)
    x0, x1 = max(0, cx - int(0.30 * w)), min(w, cx + int(0.30 * w))
    reg = cab[y0:y1, x0:x1]
    solid = reg[:, :, 3] >= 128
    if solid.sum() < 200:
        return (58, 58, 60)
    px = reg[solid][:, :3].astype(np.float32)
    lum = px @ np.array([0.299, 0.587, 0.114])
    dark = px[lum <= np.percentile(lum, 30)]
    tone = dark.mean(axis=0)
    gray = float(tone @ np.array([0.299, 0.587, 0.114]))
    tone = tone * 0.35 + gray * 0.65
    tone = np.clip(tone, 46, 96)
    return tuple(int(round(v)) for v in tone)


def shade(tone, d):
    return tuple(int(max(0, min(255, v + d))) for v in tone)


def gen(make):
    w, h = EXT[make]["art_size"]
    pin_x, pin_y = w // 2, EXT[make]["kingpin_row"]
    s = SLIDE[make]
    moved_pin = pin_y + s
    cab = rgba(os.path.join(ROOT, "assets/trucks/split", f"top-{make}-cab.png"))
    trl = rgba(os.path.join(ROOT, "assets/trucks/split", f"top-{make}-trailer.png"))
    cab_s = cab[:, :, 3] >= 128
    trl_s = trl[:, :, 3] >= 128
    cx = pin_x

    # band edges from the centerline column profiles
    ctr = slice(max(0, cx - 40), min(w, cx + 41))
    cab_rows = np.nonzero(cab_s[:, ctr].any(axis=1))[0]
    trl_rows = np.nonzero(trl_s[:, ctr].any(axis=1))[0]
    cab_rear_ctr = int(cab_rows.max())
    trl_front_ctr = int(trl_rows.min())
    band_top = cab_rear_ctr
    band_bot = trl_front_ctr + s
    band_h = band_bot - band_top

    tone = steel_tone(cab, band_top, cx)
    rail_off = int(round(0.16 * w))
    rail_w = max(12, int(round(0.055 * w)))
    rung_h = max(8, int(round(0.030 * w)))
    plate_r = int(round(0.165 * w))
    rail_top = max(0, band_top - 90)
    rail_bot = min(h - 1, moved_pin + plate_r + 6)

    alpha = Image.new("L", (w, h), 0)
    color = Image.new("RGB", (w, h), (0, 0, 0))
    da = ImageDraw.Draw(alpha)
    dc = ImageDraw.Draw(color)

    def both(draw_fn, col):
        draw_fn(da, 255)
        draw_fn(dc, col)

    # ---- rails (two distinct bars, open ground between)
    for side in (-1, 1):
        x0 = cx + side * rail_off - rail_w // 2
        x1 = x0 + rail_w
        both(lambda d, c: d.rectangle([x0, rail_top, x1, rail_bot], fill=c), tone)
        # center ridge highlight + outer edge shadow line
        rx = (x0 + x1) // 2
        both(lambda d, c: d.line([rx, rail_top, rx, rail_bot], fill=c, width=3),
             shade(tone, 20))
        ex = x1 if side < 0 else x0
        both(lambda d, c: d.line([ex, rail_top, ex, rail_bot], fill=c, width=2),
             shade(tone, -16))

    # ---- crossmember rungs across the OPEN band
    lx0 = cx - rail_off - rail_w // 2
    lx1 = cx + rail_off + rail_w // 2
    rungs = []
    if band_h >= 150:
        rungs = [band_top + int(0.36 * band_h), band_top + int(0.72 * band_h)]
    elif band_h >= 80:
        rungs = [band_top + int(0.50 * band_h)]
    for ry in rungs:
        both(lambda d, c: d.rectangle([lx0, ry, lx1, ry + rung_h], fill=c),
             shade(tone, -6))
    # rear crossmember just behind the plate (rides under
    # the trailer at 0 deg, shows in a turn)
    ry = moved_pin + plate_r + 2
    if ry + rung_h < h:
        both(lambda d, c: d.rectangle([lx0, ry, lx1, ry + rung_h], fill=c),
             shade(tone, -6))
        rungs.append(ry)

    # ---- fifth wheel plate at the moved pin
    px0, py0 = cx - plate_r, moved_pin - plate_r
    px1, py1 = cx + plate_r, moved_pin + plate_r
    both(lambda d, c: d.ellipse([px0, py0, px1, py1], fill=c), shade(tone, 10))
    # rim ring
    da.ellipse([px0, py0, px1, py1], outline=255, width=5)
    dc.ellipse([px0, py0, px1, py1], outline=shade(tone, -18), width=5)
    # bolt dots
    import math
    for k in range(6):
        a = math.radians(30 + 60 * k)
        bx, by = cx + 0.68 * plate_r * math.cos(a), moved_pin + 0.68 * plate_r * math.sin(a)
        r = max(3, plate_r // 22)
        both(lambda d, c, bx=bx, by=by, r=r: d.ellipse(
            [bx - r, by - r, bx + r, by + r], fill=c), shade(tone, -30))
    # center boss
    br = max(6, int(0.16 * plate_r))
    both(lambda d, c: d.ellipse([cx - br, moved_pin - br, cx + br, moved_pin + br],
                                fill=c), shade(tone, -24))
    # throat slot — cut clean through to the ground,
    # opening at the rear edge like a real fifth wheel
    tw = int(0.30 * plate_r)
    da.polygon([(cx - tw, moved_pin + plate_r + 2),
                (cx, moved_pin + int(0.05 * plate_r)),
                (cx + tw, moved_pin + plate_r + 2)], fill=0)
    dc.line([(cx - tw, moved_pin + plate_r + 2),
             (cx, moved_pin + int(0.05 * plate_r)),
             (cx + tw, moved_pin + plate_r + 2)],
            fill=shade(tone, -34), width=3)

    design = np.array(alpha) >= 128

    # ---- clips: no cab solid (5 px rim tuck kept), no lamps
    cab_mask_img = Image.fromarray((cab_s.astype(np.uint8)) * 255, "L")
    eroded = np.array(cab_mask_img.filter(ImageFilter.MinFilter(11))) >= 128
    design &= ~eroded
    lc = rgba(os.path.join(ROOT, "assets/trucks/lamps/split", f"lamp-top-{make}-cab.png"))[:, :, 3] >= 128
    lt = rgba(os.path.join(ROOT, "assets/trucks/lamps/split", f"lamp-top-{make}-trailer.png"))[:, :, 3] >= 128
    lamp_img = Image.fromarray(((lc | lt).astype(np.uint8)) * 255, "L")
    lamp_dil = np.array(lamp_img.filter(ImageFilter.MaxFilter(5))) >= 128
    design &= ~lamp_dil

    out = np.zeros((h, w, 4), dtype=np.uint8)
    carr = np.array(color)
    out[design] = np.concatenate(
        [carr[design], np.full((int(design.sum()), 1), 255, np.uint8)], axis=1)
    path = os.path.join(ROOT, "assets/trucks/split", f"top-{make}-frame.png")
    Image.fromarray(out, "RGBA").save(path)

    # occlusion preview: how much of the frame the trailer
    # covers at 0 deg and at the worst angle (it may only
    # ever cover the frame — never the reverse)
    half = int(max(900, moved_pin + 160))
    fw = np.zeros((2 * half, 2 * half), dtype=np.uint8)
    x0, x1 = max(0, cx - half), min(w, cx + half)
    y0, y1 = max(0, moved_pin - half), min(h, moved_pin + half)
    fw[y0 - moved_pin + half:y1 - moved_pin + half,
       x0 - cx + half:x1 - cx + half] = (design[y0:y1, x0:x1].astype(np.uint8)) * 255
    ts = shifted((trl_s.astype(np.uint8)) * 255, s)
    tw_ = np.zeros((2 * half, 2 * half), dtype=np.uint8)
    tw_[y0 - moved_pin + half:y1 - moved_pin + half,
        x0 - cx + half:x1 - cx + half] = ts[y0:y1, x0:x1]
    fmask = fw >= 128
    occ0 = int((fmask & (tw_ >= 128)).sum())
    occ_worst = 0
    a = -90.0
    while a <= 90.0:
        rot = np.array(Image.fromarray(tw_, "L").rotate(
            a, resample=Image.BILINEAR, center=None)) >= 128
        occ_worst = max(occ_worst, int((fmask & rot).sum()))
        a += 2.0
    band_area = max(1, band_h * (lx1 - lx0))
    band_cov = float((design[band_top:band_bot, lx0:lx1]).sum()) / band_area
    return {
        "slidePx": s,
        "bandTop": band_top, "bandBottom": band_bot, "bandPx": band_h,
        "framePx": int(design.sum()),
        "bandCoveragePct": round(100.0 * band_cov, 1),
        "occludedByTrailerAt0Px": occ0,
        "occludedByTrailerWorstPx": occ_worst,
        "plateR": plate_r, "railOff": rail_off, "railW": rail_w,
        "steel": list(tone), "rungs": rungs,
    }


def main():
    rec = {}
    for make in EXT:
        rec[make] = gen(make)
        e = rec[make]
        print(f"{make}: slide={e['slidePx']} band={e['bandPx']}px "
              f"frame={e['framePx']}px bandCov={e['bandCoveragePct']}% "
              f"occ0={e['occludedByTrailerAt0Px']} occWorst={e['occludedByTrailerWorstPx']}")
    with open(os.path.join(WORK, "frame.json"), "w") as f:
        json.dump(rec, f, indent=1)


if __name__ == "__main__":
    main()
