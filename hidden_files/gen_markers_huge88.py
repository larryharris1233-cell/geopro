#!/usr/bin/env python3
"""Build #88 (item 5) marker assets — CONSTANT 1.5x SIZE FOR
TRAILER RIGS ONLY.

Austin's rulings (Dec 19, 2026): on his #87 US-65 run the
truck changed size as the zoom changed (#83's zoom tiers +
#78's near-turn shrink); he ruled the truck must STAY THE
SAME SIZE at every zoom, and from a comparison image
(NOW / A 1.5x / B 2x / C 2.5x) he picked A = 1.5x
(11:53-11:55 AM CT). His 12:14 PM voice-call correction
then scoped it: the 1.5x applies ONLY to truck+trailer
combinations. Bobtails are "amazing at their current size"
and the single-unit vehicles (tour bus, Class A RV, dump
truck, wrecker) are "all good, untouched".

So this pass scales, IN PLACE (same filenames, same
fractional anchors — a uniform scale about each canvas
keeps every anchor's registration exact, fifth wheel
included), only the regular-tier sets of the 13 ARTICULATED
makes: full rig, smoke, cab, cab-smoke, trailer, trailer2,
and their BIG families. Bobtail sets (bobtail-*), the
single-unit makes (rv, tour-bus, dump-truck, wrecker),
Pac-Man, and the ghosts keep their original files byte for
byte. The small/tiny sets are left untouched on disk;
trailer rigs simply never select them again (map.tsx pins
their tier to 'regular'), and every other pick keeps its
#83 tier behavior against its original sets.

Each density file is resized by exactly 1.5 with LANCZOS,
the house resampling filter (gen_markers_nav*.py).

Run against the pristine #87 asset state (restore
assets/markers-nav from the #87 commit first if re-running).
"""
import os

from PIL import Image

ROOT = "/home/hatch/workspace/trucker-app/geopro"
NAV_DIR = os.path.join(ROOT, "assets/markers-nav")
FACTOR = 1.5

TRAILER_MAKES = [
    "cascadia", "volvo-red", "teal-flatbed", "log-truck",
    "green-tanker", "car-hauler", "purple-bulk", "blue-doubles",
    "volvo-bw", "ram-hotshot", "pete-livestock", "pete-grain",
    "volvo-van",
]


def is_trailer_set(name: str) -> bool:
    if name.startswith("bobtail-"):
        return False
    if "-small" in name or "-tiny" in name:
        return False
    return any(
        name == f"{m}.png" or name.startswith(f"{m}-") or name.startswith(f"{m}@")
        for m in TRAILER_MAKES
    )


def main() -> None:
    names = sorted(os.listdir(NAV_DIR))
    scaled = 0
    skipped = 0
    for name in names:
        if not name.endswith(".png"):
            continue
        if not is_trailer_set(name):
            skipped += 1
            continue
        path = os.path.join(NAV_DIR, name)
        img = Image.open(path)
        w, h = img.size
        out = img.resize((round(w * FACTOR), round(h * FACTOR)), Image.LANCZOS)
        out.save(path)
        scaled += 1
    print(f"scaled {scaled} trailer-rig files x{FACTOR}; skipped {skipped}")


if __name__ == "__main__":
    main()
