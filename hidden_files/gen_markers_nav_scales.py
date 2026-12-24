#!/usr/bin/env python3
"""Build #44: turn the single-file 3x marker icons in
assets/markers-nav/ into density-aware asset sets.

Why: Build #43 shipped each icon as ONE png whose pixels are the
3x render but with no density suffix. Metro registered them as
scale-1 assets -> Android drawable-mdpi bucket -> react-native-maps'
BitmapFactory.decodeResource upscaled them by deviceDensity/160
(~3x on Austin's phone) -> the giant Pac-Man of the 2026-11-23
19:27 screenshot. With name.png (1x) + name@2x.png + name@3x.png,
Metro emits mdpi/xhdpi/xxhdpi buckets under one resource name and
the marker renders at its intended logical (dp) size on any
density. The existing 3x files are the masters; 2x and 1x are
LANCZOS downscales of the same canvas, so the composed geometry
(stage size, Pac-Man's -7dp offset) is preserved exactly at every
scale. Idempotent: if @3x already exists it is treated as master.
"""
import os
from PIL import Image

DIR = "/home/hatch/workspace/trucker-app/geopro/assets/markers-nav"
NAMES = [
    "white", "blue", "red", "black",
    "mario", "luigi", "peach", "donkeykong", "koopa", "toad", "bowser",
    "pacman", "pacman-closed",
]

for name in NAMES:
    base = os.path.join(DIR, f"{name}.png")
    at3 = os.path.join(DIR, f"{name}@3x.png")
    at2 = os.path.join(DIR, f"{name}@2x.png")
    master_path = at3 if os.path.exists(at3) else base
    master = Image.open(master_path).convert("RGBA")
    w, h = master.size
    assert w % 3 == 0 and h % 3 == 0, f"{name}: master {w}x{h} not divisible by 3"
    # @3x = the master itself.
    if master_path != at3:
        master.save(at3)
    # @2x and 1x downscales.
    master.resize((w * 2 // 3, h * 2 // 3), Image.LANCZOS).save(at2)
    master.resize((w // 3, h // 3), Image.LANCZOS).save(base)
    print(
        f"{name}: 1x {w//3}x{h//3}  2x {w*2//3}x{h*2//3}  3x {w}x{h}"
    )
print("done")
