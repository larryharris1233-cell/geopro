#!/usr/bin/env python3
"""ROUTEFIX step (Austin, Dec 25, 2026): per-rig 4-WAYS lamp
layers. The approved preview (four-ways-on-truck.mp4, his
"Yes yes yes", 1:35 PM CT) was made by masking the truck's
ACTUAL red-lens pixels and brightening them in place —
"Same size same place, right on the lights matching
perfectly" (1:36 PM). This script does the same thing for
every rig from its own art:

  for each top-*.png / bobtail-*.png:
    - find the rig's painted rear lens pixels (saturated
      red / amber, compact connected components, rear zone
      of the art only — the cab roof markers at the nose
      are not rear lights)
    - write a same-canvas transparent PNG whose only
      content is those exact pixels, brightened to a hot
      lit color, over a soft halo grown from the same mask
  The app draws that layer over the art, in the identical
  box, on the ON half of the hazard blink — the flash IS
  the rig's own lights, same size, same place. No drawn
  shapes anywhere.

Per-rig exclusion boxes (x0, y0, x1, y1 as fractions of the
image) drop painted non-lights detection mistakes found in
QA (placards, reflective tape rows, paint graphics).
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

TRUCKS = "/home/hatch/workspace/trucker-app/geopro-fresh/assets/trucks"
OUTDIR = os.path.join(TRUCKS, "lamps")
os.makedirs(OUTDIR, exist_ok=True)

# Per-rig exclusion boxes (fractions), filled from QA.
EXCLUDE: dict[str, list[tuple[float, float, float, float]]] = {
    # Dump truck: the red/white REFLECTIVE TAPE rows are
    # not lights — the gate strip (cy ~0.645) and the two
    # mudflap-bar strips (cy ~0.877) passed the lens test
    # as segment components. The real lamps (three tail
    # clusters cy ~0.72, gate markers) sit clear of both
    # bands. Census in the routefix step record.
    "top-dump-truck": [(0.0, 0.628, 1.0, 0.662), (0.0, 0.852, 1.0, 0.90)],
    # Log truck: the red load straps across the log stack
    # and two pale fresh-cut log ends (amber test) are not
    # lights. The stack/straps live at y 0.28–0.80; the
    # rear lamp row sits at cy ~0.83 and below, clear.
    "top-log-truck": [(0.0, 0.28, 1.0, 0.805)],
}

# Rigs whose art simply has no painted rear lamps to fit.
NO_LAMPS = {"pacman"}


def detect(img: Image.Image, rear_frac: float = 0.50):
    arr = np.asarray(img.convert("RGBA")).astype(np.float32)
    h, w = arr.shape[:2]
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    content = a > 40
    ys, xs = np.where(content)
    if len(ys) == 0:
        return np.zeros((h, w), bool), np.zeros((h, w), bool), arr
    top, bot = ys.min(), ys.max()
    ch = bot - top + 1
    rear = np.zeros((h, w), bool)
    rear[int(top + rear_frac * ch):, :] = True
    zone = content & rear

    red = zone & (r >= 150) & ((r - g) >= 60) & ((r - b) >= 60)
    amber = (
        zone
        & (r >= 165)
        & (g >= 85)
        & (g <= 205)
        & ((r - b) >= 85)
        & (b <= 110)
    )

    img_area = h * w

    def keep(mask: np.ndarray) -> np.ndarray:
        lab, n = ndimage.label(mask)
        out = np.zeros_like(mask)
        for i in range(1, n + 1):
            comp = lab == i
            cnt = int(comp.sum())
            if cnt < max(6, 0.00003 * img_area) or cnt > 0.006 * img_area:
                continue
            yy, xx = np.where(comp)
            bw = xx.max() - xx.min() + 1
            bh = yy.max() - yy.min() + 1
            aspect = bw / max(1, bh)
            if aspect < 0.22 or aspect > 2.6:
                continue
            if bw > 0.16 * w or bh > 0.06 * h:
                continue
            out |= comp
        return out

    red = keep(red)
    amber = keep(amber & ~red)
    return red, amber, arr


def build_layer(name: str, src_path: str) -> dict:
    img = Image.open(src_path).convert("RGBA")
    h, w = img.size[1], img.size[0]
    red, amber, arr = detect(img)

    # Per-rig exclusions.
    for (fx0, fy0, fx1, fy1) in EXCLUDE.get(name, []):
        x0, y0, x1, y1 = int(fx0 * w), int(fy0 * h), int(fx1 * w), int(fy1 * h)
        red[y0:y1, x0:x1] = False
        amber[y0:y1, x0:x1] = False

    out = np.zeros((h, w, 4), np.float32)
    # Halo first (under the lenses): blurred mask, low alpha.
    for mask, (hr, hg, hb) in ((red, (255, 42, 30)), (amber, (255, 160, 40))):
        if mask.any():
            blur = ndimage.gaussian_filter(mask.astype(np.float32), max(1.2, w * 0.008))
            halo_a = np.clip(blur * 1.4, 0, 1) * 105
            out[:, :, 0] = np.maximum(out[:, :, 0], hr * (halo_a / 255.0))
            out[:, :, 1] = np.maximum(out[:, :, 1], hg * (halo_a / 255.0))
            out[:, :, 2] = np.maximum(out[:, :, 2], hb * (halo_a / 255.0))
            out[:, :, 3] = np.maximum(out[:, :, 3], halo_a)
    # The lenses themselves, hot.
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    hot_r = np.clip(r * 1.35 + 75, 0, 255)
    hot_g = np.clip(g * 1.9 + 55, 0, 255)
    hot_b = np.clip(b * 1.9 + 55, 0, 255)
    out[red] = np.stack([hot_r[red], hot_g[red], hot_b[red], np.full(int(red.sum()), 255.0)], axis=1)
    hot_r = np.clip(r * 1.25 + 70, 0, 255)
    hot_g = np.clip(g * 1.45 + 65, 0, 255)
    hot_b = np.clip(b * 2.0 + 45, 0, 255)
    out[amber] = np.stack([hot_r[amber], hot_g[amber], hot_b[amber], np.full(int(amber.sum()), 255.0)], axis=1)

    layer = Image.fromarray(out.astype(np.uint8), "RGBA")
    dst = os.path.join(OUTDIR, f"lamp-{name}.png")
    layer.save(dst)
    lab_r, n_r = ndimage.label(red)
    lab_a, n_a = ndimage.label(amber)
    return {
        "name": name,
        "red_components": int(n_r),
        "amber_components": int(n_a),
        "red_px": int(red.sum()),
        "amber_px": int(amber.sum()),
        "file": dst,
    }


def main() -> None:
    names = []
    for f in sorted(os.listdir(TRUCKS)):
        if f.startswith(("top-", "bobtail-")) and f.endswith(".png"):
            names.append(f[:-4])
    results = []
    for name in names:
        res = build_layer(name, os.path.join(TRUCKS, f"{name}.png"))
        results.append(res)
        print(
            f"{name}: red {res['red_components']} comps / {res['red_px']} px · "
            f"amber {res['amber_components']} comps / {res['amber_px']} px"
        )
    with open("/tmp/lamp-report.json", "w") as fh:
        json.dump(results, fh, indent=1)


if __name__ == "__main__":
    sys.exit(main())
