#!/usr/bin/env python3
"""SHOWCASE step: source-side asset census.
1. Every require('../assets/...') in constants/vehicles.ts
   resolves to a real file.
2. Every one of the 25 new trucks has: picker image, top
   art, bobtail art, hazard lamp layer (top + bobtail) on
   the SAME canvas as its art, mirror spots (top + bobtail)
   in the tables, and a TRUCK_MAKES label.
3. Lamp asset census for the report.
"""
import os
import re
import sys

from PIL import Image

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
TS = open(os.path.join(ROOT, "constants/vehicles.ts")).read()
TRUCKS = os.path.join(ROOT, "assets/trucks")
LAMPS = os.path.join(TRUCKS, "lamps")

NEW = [
    "black-lowboy", "blue-reefer", "red-tanker", "white-car-hauler",
    "blue-van", "green-volvo-lowboy", "blue-peterbilt-van",
    "white-kenworth-reefer", "black-volvo-flatbed",
    "red-volvo-carhauler", "black-kenworth-tanker", "blue-volvo-van",
    "red-peterbilt-carhauler", "purple-freightliner-van",
    "green-mack-sidedump", "white-kenworth-log", "teal-kenworth-grain",
    "black-volvo-livestock", "yellow-peterbilt-lowboy",
    "orange-international-van", "maroon-freightliner-van",
    "silver-mack-tanker", "blue-kenworth-coil", "white-volvo-flatbed",
    "red-kenworth-tanker",
]

fails = []

# 1. requires resolve
for rel in sorted(set(re.findall(r"require\('(\.\./assets/[^']+)'\)", TS))):
    p = os.path.join(ROOT, "constants", rel)
    if not os.path.exists(os.path.normpath(p)):
        fails.append(f"missing require target: {rel}")
print(f"requires checked: {len(set(re.findall(chr(39), TS))) // 2} refs")

# 2. per-new-truck census
for key in NEW:
    for f in (f"picker-{key}.png", f"top-{key}.png", f"bobtail-{key}.png"):
        if not os.path.exists(os.path.join(TRUCKS, f)):
            fails.append(f"{key}: missing {f}")
    for kind in ("top", "bobtail"):
        art = os.path.join(TRUCKS, f"{kind}-{key}.png")
        lamp = os.path.join(LAMPS, f"lamp-{kind}-{key}.png")
        if not os.path.exists(lamp):
            fails.append(f"{key}: missing lamp-{kind}")
            continue
        if Image.open(art).size != Image.open(lamp).size:
            fails.append(f"{key}: lamp-{kind} canvas != art canvas")
        # seq layers on the same canvas too
        for f in os.listdir(LAMPS):
            if f.startswith(f"seq-{kind}-{key}-"):
                if Image.open(os.path.join(LAMPS, f)).size != Image.open(art).size:
                    fails.append(f"{key}: {f} canvas != art canvas")
    if f"key: '{key}'" not in TS:
        fails.append(f"{key}: no TRUCK_MAKES entry")
    if TS.count(f"'{key}': {{ lx:") != 2:
        fails.append(f"{key}: mirror spots != 2 (top+bobtail)")

# 3. census
files = os.listdir(LAMPS)
haz = [f for f in files if f.startswith("lamp-")]
seq = [f for f in files if f.startswith("seq-")]
other = [f for f in files if not f.startswith(("lamp-", "seq-"))]
print(f"lamp assets total: {len(files)} = hazard {len(haz)} + seq {len(seq)} + other {other}")

if fails:
    print("FAILURES:")
    for f in fails:
        print(" -", f)
    sys.exit(1)
print("census OK")
