#!/usr/bin/env python3
"""Build #100 (item 1) marker assets — A LITTLE BIGGER, FLEET-WIDE.

Austin's ruling (Dec 21, 2026, ~8:12 PM CT, on the #99 road
test): the tail lights themselves are fine now, but the truck
sits a little small — raise it AND make it a little bigger,
every vehicle. The raise lives in map.tsx (aheadCenter's
TRUCK_LIFT100); this pass is the size half.

Technique is #88's own (gen_markers_huge88.py): scale IN
PLACE, same filenames, LANCZOS — a uniform scale about each
canvas keeps every fractional anchor's registration exact,
fifth wheel included. Factor 1.12 ("a little bigger").

Scope: the 16 vehicles' selectable nav sets —
  * the 13 articulated makes' regular families (full rig,
    cab, trailer, trailer2, smoke, arrow and lights twins,
    and their -big families),
  * the bobtail-* sets,
  * the rigid single-units: rv, tour-bus, dump-truck,
    wrecker (incl. the wrecker's flash sets).
Excluded: any file carrying a -small or -tiny segment (the
zoom tiers — never selected by a truck pick since #89 pinned
every truck pick to its constant regular size), Pac-Man,
ghosts, the retired kart/character sets, the turn arrows,
and the legacy color sets. Their files stay byte for byte.

MARKER_SCALE_88 in map.tsx rises 1.5 -> 1.68 (= 1.5 x 1.12)
in the same build so the MapLibre spin scale, the framing
below-extent budget and the doubles' dolly step-back all
price the new bitmap size.

Run against the #99 asset state (restore assets/markers-nav
from the #99 commit first if re-running).
"""
import os
import sys

from PIL import Image

ROOT = "/home/hatch/workspace/trucker-app/geopro"
NAV_DIR = os.path.join(ROOT, "assets/markers-nav")
FACTOR = 1.12

MAKES = [
    "cascadia", "volvo-red", "teal-flatbed", "log-truck",
    "green-tanker", "car-hauler", "purple-bulk", "blue-doubles",
    "volvo-bw", "ram-hotshot", "pete-livestock", "pete-grain",
    "volvo-van",
    "rv", "tour-bus", "dump-truck", "wrecker",
]


def is_vehicle_set(name: str) -> bool:
    stem = name[:-4] if name.endswith(".png") else name
    stem = stem.split("@")[0]
    segments = stem.split("-")
    if "small" in segments or "tiny" in segments:
        return False
    if stem.startswith("bobtail-"):
        return True
    return any(
        stem == m or stem.startswith(m + "-") for m in MAKES
    )


def main() -> None:
    dry = "--dry-run" in sys.argv
    names = sorted(os.listdir(NAV_DIR))
    scaled = 0
    skipped = 0
    bytes_before = 0
    bytes_after = 0
    for name in names:
        if not name.endswith(".png"):
            continue
        if not is_vehicle_set(name):
            skipped += 1
            continue
        path = os.path.join(NAV_DIR, name)
        img = Image.open(path)
        w, h = img.size
        nw, nh = round(w * FACTOR), round(h * FACTOR)
        bytes_before += os.path.getsize(path)
        if dry:
            bytes_after += os.path.getsize(path)
        else:
            out = img.resize((nw, nh), Image.LANCZOS)
            out.save(path)
            bytes_after += os.path.getsize(path)
        scaled += 1
    print(
        f"{'DRY RUN: would scale' if dry else 'scaled'} {scaled} "
        f"vehicle files x{FACTOR}; skipped {skipped}; "
        f"bytes {bytes_before} -> {bytes_after}"
    )


if __name__ == "__main__":
    main()
