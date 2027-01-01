#!/usr/bin/env python3
"""NATURAL build renders (Dec 27, 2026) — in-app scale
(rig 340 px tall, as on Austin's phone) straight ahead
and at the engaging 35 deg, for white-car-hauler and
green-tanker, composited from the SHIPPED tree's split
layers: trailer rotated about its own natural pin
landmark (added separation 0 px), drawn UNDER the cab.
Adapted from natural_work/natural_render.py, pointed
at the shipped files instead of the start-over
worktree.

Run: python3 hidden_files/render_naturalbuild.py
"""
import json
import os

import numpy as np
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HF = os.path.expanduser("~/workspace/goals/geopro-trucker-app/hidden_files")
OUT = os.path.join(HF, "naturalbuild_work")
os.makedirs(OUT, exist_ok=True)
NAT = json.load(open(os.path.join(HF, "startover_work/sweep-natural.json")))

RIGS = ["white-car-hauler", "green-tanker"]


def load(path):
    return Image.open(path).convert("RGBA")


def layers(make):
    cab = load(os.path.join(REPO, "assets/trucks/split",
                            f"top-{make}-cab.png"))
    trl = load(os.path.join(REPO, "assets/trucks/split",
                            f"top-{make}-trailer.png"))
    return cab, trl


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


def compose(make, angle):
    cab, trl = layers(make)
    w, h = cab.size
    pin_x, pin_y = NAT[make]["kingpin"]
    pad = h
    W, H = w + 2 * pad, h + 2 * pad
    trl_big = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    trl_big.alpha_composite(trl, (pad, pad))
    if angle != 0.0:
        trl_big = trl_big.rotate(angle, resample=Image.BICUBIC,
                                 center=(pin_x + pad, pin_y + pad))
    rig = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    rig.alpha_composite(trl_big)
    rig.alpha_composite(cab, (pad, pad))
    alpha = np.array(rig)[:, :, 3] > 0
    ys, xs = np.nonzero(alpha)
    m = 30
    x0, x1 = max(0, int(xs.min()) - m), min(W, int(xs.max()) + m)
    y0, y1 = max(0, int(ys.min()) - m), min(H, int(ys.max()) + m)
    rig = rig.crop((x0, y0, x1, y1))
    bg = ground(rig.width, rig.height, seed=hash(make) % 997)
    bg.alpha_composite(rig)
    return bg


def main():
    for make in RIGS:
        sign = 1.0 if NAT[make]["worst35Angle"] >= 0 else -1.0
        for ang in (0.0, 35.0):
            a = sign * ang
            img = compose(make, a)
            r = 340 / img.height
            small = img.resize((round(img.width * r), 340),
                               Image.LANCZOS).convert("RGB")
            path = os.path.join(
                OUT, f"naturalbuild-{make}-appscale-{int(ang)}.png")
            small.save(path)
            print(f"{make} {a:+.0f} deg -> {os.path.basename(path)} "
                  f"{small.size}")


if __name__ == "__main__":
    main()
