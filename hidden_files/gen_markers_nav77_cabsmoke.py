#!/usr/bin/env python3
"""Build #77 (item 5): cab-smoke density sets for the articulated
Google marker.

The articulated Google display draws the cab piece on its own
marker, and the smoke swap needs that piece WITH the puffs. The
puffs live entirely in the cab region of the full-rig smoke
composition (they are baked over the stack tips), so the
cab-smoke set is exactly the full-rig smoke set cropped to the
cab piece's height at each density — the cab heights are read
from the split sets gen_markers_nav77.py produced, so the two
can never disagree.

Idempotent: rerunning reproduces the same files.
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
NAV = ROOT / "assets" / "markers-nav"

STACK_TRUCKS = [
    "cascadia",
    "volvo-red",
    "teal-flatbed",
    "log-truck",
    "green-tanker",
    "car-hauler",
    "purple-bulk",
    "blue-doubles",
    "volvo-bw",
    "pete-livestock",
    "pete-grain",
]

SUFFIXES = ["", "@2x", "@3x"]


def main() -> None:
    for key in STACK_TRUCKS:
        for suffix in SUFFIXES:
            cab_path = NAV / f"{key}-cab{suffix}.png"
            smoke_path = NAV / f"{key}-smoke{suffix}.png"
            out_path = NAV / f"{key}-cab-smoke{suffix}.png"
            cab = Image.open(cab_path)
            smoke = Image.open(smoke_path)
            assert smoke.width == cab.width, (key, suffix, smoke.size, cab.size)
            cropped = smoke.crop((0, 0, smoke.width, cab.height))
            cropped.save(out_path)
            print(f"{out_path.name}: {cropped.size}")


if __name__ == "__main__":
    main()
