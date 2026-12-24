#!/usr/bin/env python3
"""Build #112 (Item 1 amendment, Austin, Dec 24, 2026, 3:57 AM CT):
the night headlight sprite redrawn as TWO distinct beams.

On #111 the sprite rendered as ONE center beam of light ahead of
the truck (Screenshot_20261224_035720). Austin's ruling: "Let's
put two on each side so it look like two headlights, not just a
center beam of light." So: two cones, each anchored at its own
headlight position on the cab front (x = 0.30 / 0.70 of the sprite
width at the bottom edge), each fanning forward with the same warm
color and the same lengthwise falloff the #110 sprite measured
(alpha ~0.05 at the base, peak ~0.60 a quarter of the way out,
fading to nothing at the far end). The two cones combine with
max(), never additively, and each cone's cross-section is a
cosine falloff, so the strip between the headlights stays visibly
darker than either core all the way out — two headlights, not one
blob. Same canvas sizes, same file names: beam110.png 256x640
(MapLibre child image, drawn 76x190 dp) and beam110-google.png
110x300 (Google bitmap marker). Everything else about the #110
package stands: long beams, night only, auto at night, no white
light at the rear, shadow off at night.
"""
import numpy as np
from PIL import Image

COLOR = np.array([246.0, 235.0, 207.0])  # the #110 sprite's warm white

# Lengthwise alpha profile measured off the #110 sprite
# (v = fraction of the beam's length out from the truck).
V_KNOTS = np.array([0.00, 0.10, 0.25, 0.50, 0.75, 0.95, 1.00])
A_KNOTS = np.array([0.05, 0.43, 0.60, 0.36, 0.14, 0.02, 0.00])

HEADLIGHT_X = (0.30, 0.70)   # each headlight's anchor, fraction of width
HALF_AT_BASE = 0.015         # cone half-width at the lamp (fraction of width)
HALF_AT_END = 0.30          # cone half-width at the far end — broad fans; the pools overlap only faintly at the tip


def draw(w: int, h: int, path: str) -> None:
    ss = 3  # supersample
    W, H = w * ss, h * ss
    xs = (np.arange(W) + 0.5) / W            # 0..1 across
    ys = (np.arange(H) + 0.5) / H            # 0..1 top..bottom (image rows)
    v = 1.0 - ys                             # 0 at the truck (bottom), 1 far out
    prof = np.interp(v, V_KNOTS, A_KNOTS)    # lengthwise falloff, per row
    half = HALF_AT_BASE + (HALF_AT_END - HALF_AT_BASE) * v
    alpha = np.zeros((H, W), dtype=float)
    for cx in HEADLIGHT_X:
        u = np.abs(xs[None, :] - cx) / half[:, None]
        cone = np.where(u < 1.0, np.clip(np.cos(u * np.pi / 2.0), 0.0, None) ** 1.2, 0.0)
        alpha = np.maximum(alpha, cone * prof[:, None])
    out = np.zeros((H, W, 4), dtype=np.uint8)
    out[:, :, 0] = COLOR[0]
    out[:, :, 1] = COLOR[1]
    out[:, :, 2] = COLOR[2]
    out[:, :, 3] = np.round(alpha * 255.0)
    img = Image.fromarray(out, "RGBA").resize((w, h), Image.LANCZOS)
    img.save(path)
    print("wrote", path, img.size)


if __name__ == "__main__":
    import os
    base = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                        "..", "assets", "markers-nav")
    draw(256, 640, os.path.join(base, "beam110.png"))
    draw(110, 300, os.path.join(base, "beam110-google.png"))
