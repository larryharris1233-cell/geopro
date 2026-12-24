#!/usr/bin/env python3
"""Build #81 (item 1): GLOSS pass on the 14 truck top-down masters.

Austin, Dec 18, 2026: "better 3D images on the trucks" —
glossier, fuller 3D dimension, SAME artwork. The pass is a
conservative photo-style enhancement applied to the master
art itself (assets/trucks/top-<key>.png), inside the truck's
own alpha silhouette only:

  1. Saturation +18% and contrast +8% — paint and chrome read
     richer instead of flat.
  2. A soft top-down sheen: a gentle brightness lift toward
     the cab (top) end of the art, fading to neutral at the
     trailer's tail — the light-falloff a glossy 3D render
     carries, faked on the flat art.
  3. A 6% unsharp mask — edges (mirrors, stack tips, panel
     lines) read crisper at marker size.

Alpha is never touched: no silhouette grows, no pixel outside
the truck changes, stack positions and the fifth-wheel split
fractions are pixel-identical, so TRUCK_STACKS /
TRUCK_ARTICULATION stay true. Pac-Man is not a truck and is
not touched.

Idempotent from backups: the pre-gloss masters are copied to
hidden_files/pre81-top-<key>.png on first run and every run
re-glosses FROM those backups, so re-running never stacks
the effect. The three #77-enlarged trucks (volvo-bw,
blue-doubles, volvo-red) keep their working originals in
hidden_files/pre77-top-<key>.png — those backups are glossed
the same way (backed up to pre81-pre77-top-<key>.png) and the
masters restored from them, so gen_markers_nav77.py's
enlargement re-derives from glossed originals exactly as it
did from clean ones.

After this script, re-run the shipped pipeline in order:
  gen_markers_nav72.py        (full + smoke sets, 11 trucks)
  gen_markers_nav77.py        (enlargements, splits, new sets)
  gen_markers_nav77_cabsmoke.py (cab-smoke pieces)
  gen_markers_small78.py      (the 0.7 near-turn sets)
"""
import os
import shutil

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

ROOT = "/home/hatch/workspace/trucker-app/geopro"
SRC_DIR = os.path.join(ROOT, "assets/trucks")
HIDDEN = os.path.join(ROOT, "hidden_files")

KEYS = [
    "cascadia", "volvo-red", "teal-flatbed", "log-truck",
    "green-tanker", "car-hauler", "rv", "purple-bulk",
    "blue-doubles", "volvo-bw", "ram-hotshot",
    "pete-livestock", "pete-grain", "volvo-van",
]
ENLARGED = ["volvo-bw", "blue-doubles", "volvo-red"]  # #77 set

SATURATION = 1.18
CONTRAST = 1.08
SHEEN_TOP = 0.10  # +10% brightness at the cab end, fading down
SHARPEN_RADIUS = 2
SHARPEN_PERCENT = 106  # PIL: 100 = identity


def gloss(img: Image.Image) -> Image.Image:
    """The gloss pass on one RGBA master. Alpha passes through
    untouched; the sheen gradient runs over the art's own
    tight-cropped height so it hugs the truck, not the canvas."""
    img = img.convert("RGBA")
    alpha = img.split()[3]
    bbox = alpha.getbbox()
    rgb = img.convert("RGB")
    rgb = ImageEnhance.Color(rgb).enhance(SATURATION)
    rgb = ImageEnhance.Contrast(rgb).enhance(CONTRAST)
    if bbox:
        top, bottom = bbox[1], bbox[3]
        h = max(1, bottom - top)
        arr = np.asarray(rgb).astype(np.float32)
        ys = np.arange(arr.shape[0], dtype=np.float32)
        # 1.0 at the cab (top) end -> 0 at the tail.
        t = np.clip((bottom - ys) / h, 0.0, 1.0) ** 1.5
        gain = (1.0 + SHEEN_TOP * t)[:, None, None]
        rgb = Image.fromarray(
            np.clip(arr * gain, 0, 255).astype(np.uint8), "RGB"
        )
    rgb = rgb.filter(
        ImageFilter.UnsharpMask(
            radius=SHARPEN_RADIUS, percent=SHARPEN_PERCENT, threshold=2
        )
    )
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    return out


def gloss_in_place(path: str, backup_path: str) -> None:
    """Gloss `path` from its pre-gloss backup (created on first
    run), so the pass never stacks."""
    if not os.path.exists(backup_path):
        shutil.copy2(path, backup_path)
    src = Image.open(backup_path)
    gloss(src).save(path)
    print(f"glossed {os.path.basename(path)} (from {os.path.basename(backup_path)})")


def main() -> None:
    for key in KEYS:
        master = os.path.join(SRC_DIR, f"top-{key}.png")
        if key in ENLARGED:
            # The shipped master is the ENLARGED art; keep it
            # as the restore point, then gloss the #77 working
            # original and restore the master from it — the
            # pipeline's nav77 step re-enlarges the glossed
            # original into the final master. (Glossing the
            # master directly here would double-apply: nav77
            # overwrites it from the pre77 original anyway.)
            backup = os.path.join(HIDDEN, f"pre81-top-{key}.png")
            if not os.path.exists(backup):
                shutil.copy2(master, backup)
            pre77 = os.path.join(HIDDEN, f"pre77-top-{key}.png")
            gloss_in_place(
                pre77, os.path.join(HIDDEN, f"pre81-pre77-top-{key}.png")
            )
            shutil.copy2(pre77, master)
            print(f"  master restored from glossed pre77 original: {key}")
        else:
            gloss_in_place(
                master, os.path.join(HIDDEN, f"pre81-top-{key}.png")
            )
    print("done — now re-run nav72, nav77, nav77_cabsmoke, small78")


if __name__ == "__main__":
    main()
