#!/usr/bin/env python3
"""SHOWCASE step: emit the constants/vehicles.ts blocks for
the 25 new trucks from the on-disk asset census (which seq
step files actually exist per rig/side) + the mirror spots
table. Output: showcase_work/vehicles-blocks.ts (paste-in
blocks, applied to vehicles.ts by hand-checked edits).
"""
import os

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
LAMPS = os.path.join(ROOT, "assets/trucks/lamps")
SPOTS = os.path.join(ROOT, "hidden_files/showcase_work/mirrors/spots.txt")

NEW = [
    ("black-lowboy", "Black Lowboy Excavator"),
    ("blue-reefer", "Blue Reefer"),
    ("red-tanker", "Red Fuel Tanker"),
    ("white-car-hauler", "White Car Hauler"),
    ("blue-van", "Blue Dry Van"),
    ("green-volvo-lowboy", "Green Volvo Lowboy"),
    ("blue-peterbilt-van", "Blue Peterbilt Van"),
    ("white-kenworth-reefer", "White Kenworth Reefer"),
    ("black-volvo-flatbed", "Black Volvo Flatbed"),
    ("red-volvo-carhauler", "Red Volvo Car Hauler"),
    ("black-kenworth-tanker", "Black Kenworth Tanker"),
    ("blue-volvo-van", "Blue Volvo Van"),
    ("red-peterbilt-carhauler", "Red Peterbilt Car Hauler"),
    ("purple-freightliner-van", "Purple Freightliner Van"),
    ("green-mack-sidedump", "Green Mack Side Dump"),
    ("white-kenworth-log", "White Kenworth Log Truck"),
    ("teal-kenworth-grain", "Teal Kenworth Hopper"),
    ("black-volvo-livestock", "Black Volvo Livestock"),
    ("yellow-peterbilt-lowboy", "Yellow Peterbilt Lowboy"),
    ("orange-international-van", "Orange International Van"),
    ("maroon-freightliner-van", "Maroon Freightliner Van"),
    ("silver-mack-tanker", "Silver Mack Tanker"),
    ("blue-kenworth-coil", "Blue Kenworth Coil Flatbed"),
    ("white-volvo-flatbed", "White Volvo Flatbed"),
    ("red-kenworth-tanker", "Red Kenworth Tanker"),
]

spots = {}
with open(SPOTS) as fh:
    for line in fh:
        name, lx, rx, y = line.split()
        spots[name] = (float(lx), float(rx), float(y))


def seq_files(kind, key, side):
    out = []
    for i in (1, 2, 3):
        f = f"seq-{kind}-{key}-{side}{i}.png"
        if os.path.exists(os.path.join(LAMPS, f)):
            out.append(f)
    return out


def seq_entry(kind, key):
    ls = seq_files(kind, key, 'l')
    rs = seq_files(kind, key, 'r')
    if not ls and not rs:
        return None
    def arr(files):
        return "[" + ", ".join(
            f"require('../assets/trucks/lamps/{f}')" for f in files) + "]"
    return (f"  '{key}': {{\n"
            f"    l: {arr(ls)},\n"
            f"    r: {arr(rs)},\n"
            f"  }},")


blocks = []
blocks.append("// ---- UNION ----")
blocks.append("\n".join(f"  | '{k}'" for k, _ in NEW))
blocks.append("// ---- IS ----")
blocks.append("\n".join(f"    value === '{k}' ||" for k, _ in NEW))
blocks.append("// ---- TRUCK_MAKES ----")
for k, label in NEW:
    blocks.append(
        f"  {{\n    key: '{k}',\n    label: '{label}',\n"
        f"    image: require('../assets/trucks/picker-{k}.png'),\n  }},")
blocks.append("// ---- TRUCK_TOP_IMAGES ----")
blocks.append("\n".join(
    f"  '{k}': require('../assets/trucks/top-{k}.png')," for k, _ in NEW))
blocks.append("// ---- BOBTAIL_TOP_IMAGES ----")
blocks.append("\n".join(
    f"  '{k}': require('../assets/trucks/bobtail-{k}.png')," for k, _ in NEW))
blocks.append("// ---- TRUCK_MIRROR_SPOTS ----")
for k, _ in NEW:
    lx, rx, y = spots[f"top-{k}"]
    blocks.append(f"  '{k}': {{ lx: {lx}, rx: {rx}, y: {y} }},")
blocks.append("// ---- BOBTAIL_MIRROR_SPOTS ----")
for k, _ in NEW:
    lx, rx, y = spots[f"bobtail-{k}"]
    blocks.append(f"  '{k}': {{ lx: {lx}, rx: {rx}, y: {y} }},")
blocks.append("// ---- TRUCK_LAMP_IMAGES ----")
blocks.append("\n".join(
    f"  '{k}': require('../assets/trucks/lamps/lamp-top-{k}.png')," for k, _ in NEW))
blocks.append("// ---- BOBTAIL_LAMP_IMAGES ----")
blocks.append("\n".join(
    f"  '{k}': require('../assets/trucks/lamps/lamp-bobtail-{k}.png')," for k, _ in NEW))
blocks.append("// ---- TRUCK_SEQ_LAMPS ----")
for k, _ in NEW:
    e = seq_entry('top', k)
    blocks.append(e if e else f"  // '{k}': no rear lamp pair in its top art — arrows only")
blocks.append("// ---- BOBTAIL_SEQ_LAMPS ----")
for k, _ in NEW:
    e = seq_entry('bobtail', k)
    blocks.append(e if e else f"  // '{k}': no rear lamp pair in its bobtail art — arrows only")

out = "\n".join(blocks)
path = os.path.join(ROOT, "hidden_files/showcase_work/vehicles-blocks.ts")
with open(path, "w") as fh:
    fh.write(out)
print(out)
