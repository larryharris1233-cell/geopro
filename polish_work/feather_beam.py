#!/usr/bin/env python3
"""POLISH step (Dec 28, 2026) — feather the headlight beam
asset (assets/markers-nav/beam110.png).

Austin's 7:25 AM screenshot: the two night beams read as
long, hard-edged solid grey cones. The drawn length and
opacity are cut in map.tsx; this pass softens the ASSET:
  - alpha multiplied by a raised-cosine window across the
    width (outer 14% each side fades to zero) and along
    the length (outer 20% at both ends fades to zero),
  - overall alpha scaled 0.8,
  - a 3 px gaussian blur over the whole RGBA so no edge
    survives.
RGB is untouched except by the blur; lamp positions and
all truck art are not in this file and are not touched.
Deterministic: re-running on the ORIGINAL asset gives
the same bytes (the original is kept beside this script
as beam110-orig.png)."""
import numpy as np
from PIL import Image, ImageFilter
from pathlib import Path

HERE = Path(__file__).parent
SRC = HERE / "beam110-orig.png"
DST = Path("/home/hatch/workspace/trucker-app/geopro-fresh/assets/markers-nav/beam110.png")

im = Image.open(SRC).convert("RGBA")
w, h = im.size
arr = np.asarray(im).astype(np.float32)
alpha = arr[..., 3]

def cosine_window(n, frac):
    win = np.ones(n, dtype=np.float32)
    k = max(1, int(n * frac))
    ramp = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, k, dtype=np.float32))
    win[:k] = ramp
    win[-k:] = ramp[::-1]
    return win

wx = cosine_window(w, 0.14)[None, :]
wy = cosine_window(h, 0.20)[:, None]
alpha = alpha * wx * wy * 0.8
arr[..., 3] = np.clip(alpha, 0, 255)
out = Image.fromarray(arr.astype(np.uint8), "RGBA").filter(ImageFilter.GaussianBlur(3))
out.save(DST)
a = np.asarray(out)[..., 3]
print("saved", DST, "| size", out.size, "| alpha max", int(a.max()), "mean", round(float(a.mean()), 2))
