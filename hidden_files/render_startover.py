#!/usr/bin/env python3
"""START OVER step (Dec 27, 2026) - proof renders at natural
hitch distance (gap = 0).

Reads startover_work/sweep-natural.json (from
sweep_startover.py) and the shipped split-layer files.

Renders:
  straight-<rig>.png for green-tanker, white-car-hauler,
    car-hauler - the full rig straight ahead at NATURAL
    distance on a ground backdrop, framed like Austin's
    Dec 27 field screenshots (rig vertical, whole rig in
    frame, ground around it). The middle is closed: the
    two layers partition the original art exactly.
  compare-middle.png - the same three rigs in two
    columns: WITH THE PRECISE GAP (trailer shifted by the
    recorded gap) vs GAP CLOSED (Start Over), hitch area
    only, so the clear middle and its closure are both
    plain to see.
  tuck-<rig>.png for every rig whose driving-range worst
    at gap 0 is > 0 - the hitch area at that worst angle,
    trailer rotated about the kingpin exactly as the
    marker draws it, cab on top, and the pixels where
    the trailer passes under the cab painted RED so
    exactly what touches is visible.

Run from the project root:
  python3 hidden_files/render_startover.py <workdir>
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = sys.argv[1] if len(sys.argv) > 1 else "/tmp/startover_work"

SWEEP = json.load(open(os.path.join(WORK, "sweep-natural.json")))
EXT = json.load(open(os.path.expanduser(
    "~/workspace/goals/geopro-trucker-app/hidden_files/"
    "precise_work/extension.json")))

STRAIGHT_RIGS = ["green-tanker", "white-car-hauler", "car-hauler"]


def load(path):
    return Image.open(path).convert("RGBA")


def layers(make):
    cab = load(os.path.join(ROOT, "assets/trucks/split",
                            f"top-{make}-cab.png"))
    trl = load(os.path.join(ROOT, "assets/trucks/split",
                            f"top-{make}-trailer.png"))
    return cab, trl


def ground(w, h, seed=7):
    """Muted satellite-dirt backdrop: low-frequency noise
    in tan/brown tones, like the fields in Austin's shots."""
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


def compose_rig(make, gap_px, angle=0.0, red_highlight=False):
    """Full-canvas compose the way the marker draws: trailer
    shifted by gap_px, rotated about the kingpin; cab over
    it. Optionally paint the cab/trailer overlap red."""
    cab, trl = layers(make)
    w, h = cab.size
    pin_x, pin_y = SWEEP[make]["kingpin"]
    trl_s = shifted_img(trl, gap_px)
    bg = ground(w, h, seed=hash(make) % 997)
    if angle != 0.0:
        rot = trl_s.rotate(angle, resample=Image.BICUBIC,
                           center=(pin_x, pin_y))
    else:
        rot = trl_s
    bg.alpha_composite(rot)
    bg.alpha_composite(cab)
    if red_highlight:
        cm = np.array(cab)[:, :, 3] >= 128
        tm = np.array(rot)[:, :, 3] >= 128
        ov = cm & tm
        arr = np.array(bg)
        arr[ov] = (255, 30, 30, 255)
        bg = Image.fromarray(arr, "RGBA")
    return bg


def straight_render(make):
    img = compose_rig(make, 0)
    w, h = img.size
    # frame like the phone shots: whole rig with ground
    # around, rig ~78% of frame height
    scale = 1500 / h
    img = img.resize((int(w * scale), 1500), Image.LANCZOS)
    cw, ch = 1000, 1900
    canvas = ground(cw, ch, seed=3)
    canvas.alpha_composite(img, ((cw - img.width) // 2,
                                  (ch - img.height) // 2))
    canvas.convert("RGB").save(os.path.join(WORK, f"straight-{make}.png"))


def compare_middle():
    panels = []
    for make in STRAIGHT_RIGS:
        w, h = EXT[make]["art_size"]
        pin_y = SWEEP[make]["kingpin"][1]
        gap = EXT[make]["extension_px"]
        y0 = max(0, pin_y - int(0.16 * h))
        y1 = min(h, pin_y + int(0.20 * h))
        pair = []
        for g, label in ((gap, f"{make} - PRECISE GAP {gap}px"),
                         (0, f"{make} - GAP CLOSED")):
            img = compose_rig(make, g).crop((0, y0, w, y1))
            img = img.resize((520, int(520 * img.height / w)),
                             Image.LANCZOS)
            d = ImageDraw.Draw(img)
            d.rectangle([0, 0, img.width, 26], fill=(20, 20, 20))
            d.text((8, 7), label, fill=(255, 255, 120))
            pair.append(img)
        pw = pair[0].width * 2 + 10
        ph = max(p.height for p in pair)
        sheet = Image.new("RGB", (pw, ph), (40, 40, 40))
        sheet.paste(pair[0].convert("RGB"), (0, 0))
        sheet.paste(pair[1].convert("RGB"), (pair[0].width + 10, 0))
        panels.append(sheet)
    total_h = sum(p.height for p in panels) + 10 * (len(panels) - 1)
    out = Image.new("RGB", (panels[0].width, total_h), (40, 40, 40))
    y = 0
    for p in panels:
        out.paste(p, (0, y))
        y += p.height + 10
    out.save(os.path.join(WORK, "compare-middle.png"))


def tuck_render(make):
    st = SWEEP[make]
    ang = st["worst35Angle"]
    img = compose_rig(make, 0, angle=ang, red_highlight=True)
    w, h = img.size
    pin_x, pin_y = st["kingpin"]
    half_h = int(0.17 * h)
    y0 = max(0, pin_y - half_h)
    y1 = min(h, pin_y + half_h + int(0.05 * h))
    crop = img.crop((0, y0, w, y1))
    crop = crop.resize((760, int(760 * crop.height / w)), Image.LANCZOS)
    d = ImageDraw.Draw(crop)
    label = (f"{make} at {ang:+.1f} deg - worst in driving range, "
             f"gap 0 - RED = trailer under cab ({st['worst35']} px)")
    d.rectangle([0, 0, crop.width, 30], fill=(20, 20, 20))
    d.text((8, 9), label, fill=(255, 120, 120))
    crop.convert("RGB").save(os.path.join(WORK, f"tuck-{make}.png"))


def main():
    for make in STRAIGHT_RIGS:
        straight_render(make)
        print("straight", make)
    compare_middle()
    print("compare-middle")
    for make, st in SWEEP.items():
        if st["worst35"] > 0:
            tuck_render(make)
            print("tuck", make, st["worst35"], "px @")


if __name__ == "__main__":
    main()
