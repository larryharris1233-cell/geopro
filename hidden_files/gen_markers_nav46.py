#!/usr/bin/env python3
"""Build #46: shrink the Google nav-marker density sets in
assets/markers-nav/ to ~2/3 of their Build #43/#44 sizes.

Why: Austin's #45 road test (Nov 23, 2026, 21:10-21:11 CST) -
the character icons read TOO BIG on the Google display. New
logical sizes: trucks 38x62 dp (was 58x94), Pac-Man's canvas
48x62 dp (was 72x94 - the proportional canvas resize scales his
baked-in -7 dp left offset to ~-4.7 dp, as specced), karts
58x94 dp (was 88x143).

Same mechanism as hidden_files/gen_markers_nav_scales.py (#44):
each icon ships as name.png (1x) + name@2x.png + name@3x.png so
Metro emits mdpi/xhdpi/xxhdpi buckets under one resource name
and react-native-maps' drawable decode renders the marker at
its true logical size on any density. The current @3x files
(the #44 masters) are resized with LANCZOS to the new @3x
dimensions; @2x and 1x are downscales of the new @3x, so the
composed geometry (stage size, Pac-Man's offset) is preserved
proportionally at every scale. The old masters remain in git
(Build #44 commit) if a revert is ever needed. Idempotent: a
master already at its target size is left untouched.
"""
import os
from PIL import Image

DIR = "/home/hatch/workspace/trucker-app/geopro/assets/markers-nav"

# name -> (width_dp, height_dp) at 1x
TARGETS = {
    "white": (38, 62),
    "blue": (38, 62),
    "red": (38, 62),
    "black": (38, 62),
    "pacman": (48, 62),
    "pacman-closed": (48, 62),
    "mario": (58, 94),
    "luigi": (58, 94),
    "peach": (58, 94),
    "donkeykong": (58, 94),
    "koopa": (58, 94),
    "toad": (58, 94),
    "bowser": (58, 94),
}

for name, (wdp, hdp) in TARGETS.items():
    base = os.path.join(DIR, f"{name}.png")
    at2 = os.path.join(DIR, f"{name}@2x.png")
    at3 = os.path.join(DIR, f"{name}@3x.png")
    master = Image.open(at3).convert("RGBA")
    target3 = (wdp * 3, hdp * 3)
    if master.size != target3:
        master = master.resize(target3, Image.LANCZOS)
        master.save(at3)
    master.resize((wdp * 2, hdp * 2), Image.LANCZOS).save(at2)
    master.resize((wdp, hdp), Image.LANCZOS).save(base)
    print(f"{name}: 1x {wdp}x{hdp}  2x {wdp*2}x{hdp*2}  3x {target3[0]}x{target3[1]}")
print("done")
