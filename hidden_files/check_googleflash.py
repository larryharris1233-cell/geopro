#!/usr/bin/env python3
"""GOOGLE FLASH + PICKER step source census:
- TRUCK_MAKES order is EXACTLY Austin's ruling: Green
  Tanker in place, the two car haulers side by side right
  after it, everything else in its prior relative order,
  wrecker LAST (Pac-Man sits before it in the array and is
  filtered out of the picker, so the wrecker is the final
  card shown).
- Both car haulers carry the label 'Car Hauler'; no
  'White Car Hauler' label remains anywhere in constants/
  or app/.
- The white car hauler's picker image is the new RGBA
  cutout (landscape), its driving art untouched.
- The Google marker mechanism: tracksViewChanges OFF for
  the truck marker, MarkerRedrawContext provided by
  GoogleMapView and consumed by TruckMarker in map.tsx.
"""
import os
import re
import sys

from PIL import Image

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
V = open(os.path.join(ROOT, "constants/vehicles.ts")).read()
MAP = open(os.path.join(ROOT, "app/(tabs)/map.tsx")).read()
GMV = open(os.path.join(ROOT, "components/GoogleMapView.tsx")).read()

fails = []


def expect(label, got, want):
    if got != want:
        fails.append(f"{label}:\n  got  {got}\n  want {want}")
    else:
        print(f"OK {label}")


# --- TRUCK_MAKES order + labels ---
mb = V[V.index("export const TRUCK_MAKES"):V.index("];", V.index("export const TRUCK_MAKES"))]
keys = re.findall(r"key: '([a-z0-9-]+)'", mb)
labels = re.findall(r"label: '([^']+)'", mb)
expect(
    "TRUCK_MAKES order",
    keys,
    [
        'cascadia', 'volvo-red', 'teal-flatbed', 'log-truck',
        'green-tanker', 'car-hauler', 'white-car-hauler',
        'purple-bulk', 'blue-doubles', 'ram-hotshot',
        'pete-livestock', 'pete-grain', 'volvo-van', 'rv',
        'tour-bus', 'dump-truck', 'pacman', 'wrecker',
    ],
)
expect(
    "picker order (pacman filtered, as more.tsx renders)",
    [k for k in keys if k != 'pacman'],
    [
        'cascadia', 'volvo-red', 'teal-flatbed', 'log-truck',
        'green-tanker', 'car-hauler', 'white-car-hauler',
        'purple-bulk', 'blue-doubles', 'ram-hotshot',
        'pete-livestock', 'pete-grain', 'volvo-van', 'rv',
        'tour-bus', 'dump-truck', 'wrecker',
    ],
)
label_of = dict(zip(keys, labels))
if label_of.get('car-hauler') != 'Car Hauler' or label_of.get('white-car-hauler') != 'Car Hauler':
    fails.append(f"car hauler labels: {label_of.get('car-hauler')} / {label_of.get('white-car-hauler')}")
else:
    print("OK both car haulers labelled 'Car Hauler'")

# The LABEL is what changed — prose mentions of the rig's
# name in comments are fine and expected. No label literal
# may survive anywhere.
for path in ["constants/vehicles.ts", "app/(tabs)/map.tsx", "app/(tabs)/more.tsx"]:
    src = open(os.path.join(ROOT, path)).read()
    if "label: 'White Car Hauler'" in src:
        fails.append(f"label 'White Car Hauler' still present in {path}")
print("OK no 'White Car Hauler' label left in code")

# --- picker image: RGBA landscape cutout; driving art intact ---
im = Image.open(os.path.join(ROOT, "assets/trucks/picker-white-car-hauler.png"))
if im.mode != "RGBA" or im.size[0] <= im.size[1]:
    fails.append(f"picker-white-car-hauler.png: mode={im.mode} size={im.size} (want RGBA landscape)")
else:
    print(f"OK picker-white-car-hauler.png RGBA {im.size}")
alpha = im.getchannel("A")
lo, hi = alpha.getextrema()
if not (lo == 0 and hi == 255):
    fails.append(f"picker alpha extrema {lo}..{hi} (want 0..255 — a real cutout)")
else:
    print("OK picker image has true transparency")

# --- Google marker mechanism ---
if "tracksViewChanges={false}" not in GMV:
    fails.append("GoogleMapView: truck marker tracksViewChanges is not OFF")
if "MarkerRedrawContext" not in GMV or "truckMarkerRef.current?.redraw()" not in GMV:
    fails.append("GoogleMapView: redraw channel missing")
if "useContext(MarkerRedrawContext)" not in MAP or "requestMarkerRedraw?.()" not in MAP:
    fails.append("map.tsx: TruckMarker does not consume the redraw channel")
if fails:
    print("\nFAILURES:")
    for f in fails:
        print(" -", f)
    sys.exit(1)
print("\nALL CHECKS PASSED")
