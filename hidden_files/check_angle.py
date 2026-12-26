#!/usr/bin/env python3
"""REMOVAL + ANGLE build source census: the 17-truck roster
everywhere it should be, the 24 removed trucks nowhere —
code tables, picker labels, STACK_RIGS, and the asset tree.
Also the lamp-layer census for the kept fleet."""
import glob
import os
import re
import sys

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
V = open(os.path.join(ROOT, "constants/vehicles.ts")).read()
MAP = open(os.path.join(ROOT, "app/(tabs)/map.tsx")).read()

KEPT17 = ['cascadia', 'volvo-red', 'teal-flatbed', 'log-truck',
          'green-tanker', 'car-hauler', 'purple-bulk', 'blue-doubles',
          'ram-hotshot', 'pete-livestock', 'pete-grain', 'volvo-van',
          'rv', 'tour-bus', 'dump-truck', 'wrecker', 'white-car-hauler']
BOB13 = ['cascadia', 'volvo-red', 'teal-flatbed', 'log-truck',
         'green-tanker', 'car-hauler', 'purple-bulk', 'blue-doubles',
         'ram-hotshot', 'pete-livestock', 'pete-grain', 'volvo-van',
         'white-car-hauler']
REMOVED24 = ['black-lowboy', 'blue-reefer', 'red-tanker', 'blue-van',
             'green-volvo-lowboy', 'blue-peterbilt-van',
             'white-kenworth-reefer', 'black-volvo-flatbed',
             'red-volvo-carhauler', 'black-kenworth-tanker',
             'blue-volvo-van', 'red-peterbilt-carhauler',
             'purple-freightliner-van', 'green-mack-sidedump',
             'white-kenworth-log', 'teal-kenworth-grain',
             'black-volvo-livestock', 'yellow-peterbilt-lowboy',
             'orange-international-van', 'maroon-freightliner-van',
             'silver-mack-tanker', 'blue-kenworth-coil',
             'white-volvo-flatbed', 'red-kenworth-tanker']
fails = []


def block(src, name):
    i = src.index(name)
    j = src.index("};", i) if "};" in src[i:i + 20000] else src.index("]);", i)
    return src[i:j]


def keys_of(b):
    ks = {a or c for a, c in re.findall(r"(?:'([a-z0-9-]+)'|([a-z][a-z0-9-]*)):\s", b)}
    return ks - {'l', 'r', 'lx', 'rx', 'y'}


def expect(label, got, want):
    if set(got) != set(want):
        fails.append(f"{label}: missing={sorted(set(want)-set(got))} extra={sorted(set(got)-set(want))}")
    else:
        print(f"OK {label}: {len(want)}")


# TRUCK_MAKES: array of {key,label,image} — 17 kept + pac-man
mb = block(V, "export const TRUCK_MAKES")
labels = re.findall(r"label: '([^']+)'", mb)
keys = re.findall(r"key: '([a-z0-9-]+)'", mb)
expect("TRUCK_MAKES keys", keys, KEPT17 + ['pacman'])
print("picker labels (18 incl Pac-Man):", labels)
if len(labels) != 18:
    fails.append(f"label count {len(labels)} != 18")

expect("TRUCK_TOP_IMAGES", keys_of(block(V, "export const TRUCK_TOP_IMAGES")), KEPT17 + ['volvo-bw', 'pacman'])
expect("BOBTAIL_TOP_IMAGES", keys_of(block(V, "export const BOBTAIL_TOP_IMAGES")), BOB13 + ['volvo-bw'])
expect("TRUCK_LAMP_IMAGES", keys_of(block(V, "export const TRUCK_LAMP_IMAGES")), KEPT17 + ['volvo-bw'])
expect("BOBTAIL_LAMP_IMAGES", keys_of(block(V, "export const BOBTAIL_LAMP_IMAGES")), BOB13 + ['volvo-bw'])
expect("TRUCK_SEQ_LAMPS", keys_of(block(V, "export const TRUCK_SEQ_LAMPS")), KEPT17 + ['volvo-bw'])
expect("BOBTAIL_SEQ_LAMPS", keys_of(block(V, "export const BOBTAIL_SEQ_LAMPS")), BOB13 + ['volvo-bw'])
expect("TRUCK_MARKER_SCALE", keys_of(block(V, "export const TRUCK_MARKER_SCALE")),
       ['car-hauler', 'blue-doubles', 'volvo-van', 'pete-livestock'])
expect("TRUCK_MIRROR_SPOTS", keys_of(block(V, "export const TRUCK_MIRROR_SPOTS")), KEPT17 + ['volvo-bw'])
expect("BOBTAIL_MIRROR_SPOTS", keys_of(block(V, "export const BOBTAIL_MIRROR_SPOTS")), BOB13 + ['volvo-bw'])

sb = MAP[MAP.index("const STACK_RIGS"):MAP.index("]);", MAP.index("const STACK_RIGS"))]
expect("STACK_RIGS", re.findall(r"'([a-z0-9-]+)'", sb),
       ['teal-flatbed', 'car-hauler', 'purple-bulk', 'wrecker', 'log-truck',
        'green-tanker', 'blue-doubles', 'pete-livestock', 'pete-grain',
        'dump-truck', 'white-car-hauler'])

# removed keys absent from all app source
for path in glob.glob(os.path.join(ROOT, "constants/*.ts")) + \
            glob.glob(os.path.join(ROOT, "app/**/*.tsx"), recursive=True):
    s = open(path).read()
    for k in REMOVED24:
        if k in s:
            fails.append(f"removed key {k} still in {path}")
print("OK removed-key source sweep done")

# asset tree (truck-pattern files only; nav-*.png and the
# Dash brand .jpgs are not trucks)
truck_files = {os.path.basename(p) for p in glob.glob(os.path.join(ROOT, "assets/trucks/*.png"))
               if os.path.basename(p).startswith(("top-", "bobtail-", "picker-"))}
want = set()
for k in KEPT17:
    want |= {f"top-{k}.png", f"picker-{k}.png"}
for k in BOB13:
    want.add(f"bobtail-{k}.png")
want |= {"top-volvo-bw.png", "bobtail-volvo-bw.png", "picker-volvo-bw.png"}
expect("assets/trucks files", truck_files, want)

lamp_files = {os.path.basename(p) for p in glob.glob(os.path.join(ROOT, "assets/trucks/lamps/*.png"))}
wantl = set()
for k in KEPT17 + ['volvo-bw']:
    wantl.add(f"lamp-top-{k}.png")
for k in BOB13 + ['volvo-bw']:
    wantl.add(f"lamp-bobtail-{k}.png")
for k in KEPT17 + ['volvo-bw']:
    for s in "lr":
        for n in "123":
            wantl.add(f"seq-top-{k}-{s}{n}.png")
for k in BOB13 + ['volvo-bw']:
    for s in "lr":
        for n in "123":
            wantl.add(f"seq-bobtail-{k}-{s}{n}.png")
wantl |= {"lightbar-wrecker-red.png", "lightbar-wrecker-yellow.png",
          "lightbar-wrecker-white.png", "winstrobe-wrecker-red.png",
          "winstrobe-wrecker-blue.png"}
expect("assets/trucks/lamps files", lamp_files, wantl)
print(f"lamp census: {len(lamp_files)} files "
      f"(hazard {sum(1 for f in lamp_files if f.startswith('lamp-'))}, "
      f"seq {sum(1 for f in lamp_files if f.startswith('seq-'))}, "
      f"bar/strobe {sum(1 for f in lamp_files if f.startswith(('lightbar','winstrobe')))})")

print()
if fails:
    print("FAILS:")
    for f in fails:
        print(" -", f)
    sys.exit(1)
print("ALL ANGLE CENSUS CHECKS PASSED")
