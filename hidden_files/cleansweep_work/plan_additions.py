#!/usr/bin/env python3
"""Clean Sweep: propose additions (dry run, prints only).

A) top-cascadia: amber rail-marker stations in the art not
   covered by an existing side blob.
B) top-white-car-hauler: production detector on the art with
   the hauled-car zone excluded; detections not covered by an
   existing blob are proposed (rails + cab + rear).
"""
import importlib.util
import json
import os

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
TRUCKS = os.path.join(ROOT, "assets/trucks")
WORK = os.path.join(ROOT, "hidden_files/cleansweep_work")

spec = importlib.util.spec_from_file_location(
    'gl', os.path.join(ROOT, 'hidden_files/gen_lamps_angle.py'))
gl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gl)

with open(os.path.join(WORK, "blobs.json")) as f:
    BLOBS = json.load(f)


def covered(blobs, cx, cy, rad):
    return any((cx - b['cx']) ** 2 + (cy - b['cy']) ** 2
               < (rad + b['r']) ** 2 for b in blobs)


# ---- A) cascadia rail stations ----
name = 'top-cascadia'
img = Image.open(os.path.join(TRUCKS, f"{name}.png")).convert('RGB')
W, H = img.size
a = np.asarray(img).astype(np.int32)
R, G, B = a[..., 0], a[..., 1], a[..., 2]
core = (R > 235) & (G > 150) & (B < 120)
band = np.zeros(core.shape, bool)
band[950:2360, 12:72] = True
band[950:2360, W - 73:W - 12] = True
core = core & band
dil = ndimage.binary_dilation(core, iterations=10)
lab, n = ndimage.label(dil)
have = BLOBS[name]['blobs']
print("== cascadia proposed additions (amber r13):")
adds_a = []
for i in range(1, n + 1):
    ys, xs = np.where(lab == i)
    m = core[ys, xs]
    if m.sum() < 2:
        continue
    cx = float(xs[m].mean())
    cy = float(ys[m].mean())
    if not covered(have, cx, cy, 34):
        adds_a.append((round(cx), round(cy)))
        print(f"   add amber ({cx:.0f}, {cy:.0f})")
print("   total:", len(adds_a))

# ---- B) white car hauler ----
name = 'top-white-car-hauler'
img4 = Image.open(os.path.join(TRUCKS, f"{name}.png")).convert('RGBA')
det, W2, H2 = gl.detect(
    img4, exclude=[(0.13, 0.13, 0.87, 0.905)])
have = BLOBS[name]['blobs']
print("== white-car-hauler proposed additions:")
adds_b = []
for (cx, cy, r, kind) in sorted(det, key=lambda t: t[1]):
    if not covered(have, cx, cy, 16):
        adds_b.append((round(cx), round(cy), round(r), kind))
        print(f"   add {kind} ({cx:.0f}, {cy:.0f}) r={r:.0f}")
print("   total:", len(adds_b))

json.dump({'cascadia': adds_a, 'whitehauler': adds_b},
          open(os.path.join(WORK, "additions.json"), "w"), indent=1)
