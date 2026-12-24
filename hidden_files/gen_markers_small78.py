#!/usr/bin/env python3
"""Build #78: the near-turn SMALL Google marker sets.

Austin, Dec 17, 2026: at a turn the 92x150 truck marker
"takes over the entire road and I don't know where to turn
at" — he asked for the icon a little bit smaller during
turns so the road stays visible, with his position still
exact. The Google display's markers are native bitmaps
(no runtime scaling), so the small read is a second set of
the same art at 0.7 scale; map.tsx swaps to it inside
0.3 mi of the next real maneuver and back after. Anchors
are all center / fifth-wheel based, so a uniformly smaller
bitmap keeps the anchored point — the truck's position,
the fifth wheel — exactly where it was.

Every wired truck set is covered: full rig, smoke twin,
cab piece, trailer piece, cab-smoke piece, at all three
densities. Pac-Man is NOT a truck and keeps his size.
Pure resize (LANCZOS) of the shipped PNGs — no art is
redrawn, so the small sets are pixel-faithful.
"""
import os

from PIL import Image

ROOT = "/home/hatch/workspace/trucker-app/geopro"
DIR = f"{ROOT}/assets/markers-nav"
SCALE = 0.7

MAKES = [
    "cascadia", "volvo-red", "teal-flatbed", "log-truck",
    "green-tanker", "car-hauler", "rv", "purple-bulk",
    "blue-doubles", "volvo-bw", "ram-hotshot",
    "pete-livestock", "pete-grain", "volvo-van",
]
SUFFIXES = ["", "-smoke", "-cab", "-trailer", "-cab-smoke"]
DENSITIES = ["", "@2x", "@3x"]


def main():
    made, skipped = 0, 0
    for make in MAKES:
        for suffix in SUFFIXES:
            base = f"{make}{suffix}"
            for dens in DENSITIES:
                src = f"{DIR}/{base}{dens}.png"
                if not os.path.exists(src):
                    skipped += 1
                    continue
                dst = f"{DIR}/{base}-small{dens}.png"
                im = Image.open(src)
                w = max(1, round(im.width * SCALE))
                h = max(1, round(im.height * SCALE))
                im.resize((w, h), Image.LANCZOS).save(dst)
                made += 1
    print(f"small marker files written: {made}, absent sources skipped: {skipped}")


if __name__ == "__main__":
    main()
