#!/usr/bin/env python3
"""Build #48: undo Build #47's kart rotation — restore the upright art.

Why: Austin's #47 road test (Nov 23, 2026, 23:10 CST) — the picker
grid showed EVERY kart lying sideways, drivers' heads pointing
right. Forensics (see road-test-bugs.md, Build #48): the kart
sources are REAR-3/4 views with the driver UPRIGHT and the nose
pointing RIGHT (commit dea1895, "kart back views") — never the
"side profiles facing left" #47's log claimed. #47 rotated the art
90° CW on that false premise; with the nose actually pointing
right, CW sent the nose DOWN and laid every driver on his side.

The correction is to restore the art as drawn. A rear view's
driver is upright in canvas, and an upright billboard of it reads
as the kart driving away up the road — the same rear-view
convention as the truck photos. No rotation is applied anywhere
in this script.

What it does:
1. assets/markers/{kart}.png (picker thumbnails AND the MapLibre
   live-view art — the same file serves both) is restored
   byte-exact from git e4cc8d3^ (the pre-#47 blob).
2. The Google density sets in assets/markers-nav are regenerated
   from the pre-#47 @3x art (also from git e4cc8d3^) at Build
   #47's canvas size — 72x116 dp — so the kart SIZE Austin
   approved in #47 is unchanged. Composition keeps the
   established discipline: art scaled to the canvas width,
   bottom-anchored, horizontally centered (the #43 composition
   relationship). Sets ship as name.png (1x) + name@2x.png +
   name@3x.png — the #44 density-set mechanism is load-bearing.

Trucks and Pac-Man are NOT touched.

NOT idempotent: refuses to run if the current masters' art is
already landscape (upright) — i.e. if the fix has already landed.
"""
import os
import subprocess

import numpy as np
from PIL import Image

ROOT = "/home/hatch/workspace/trucker-app/geopro"
SRC_DIR = os.path.join(ROOT, "assets/markers")
NAV_DIR = os.path.join(ROOT, "assets/markers-nav")
KARTS = ["mario", "luigi", "peach", "donkeykong", "koopa", "toad", "bowser"]
PRE47 = "e4cc8d3^"

NAV_W_DP, NAV_H_DP = 72, 116  # Build #47 Google canvas (dp) — unchanged


def git_blob(relpath: str) -> bytes:
    return subprocess.run(
        ["git", "show", f"{PRE47}:{relpath}"],
        cwd=ROOT, capture_output=True, check=True,
    ).stdout


def art_crop(img: Image.Image) -> Image.Image:
    al = np.asarray(img.split()[3]) > 100
    ys, xs = np.where(al)
    return img.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def compose_bottom_anchored(art: Image.Image, canvas_size) -> Image.Image:
    canvas = Image.new("RGBA", canvas_size, (0, 0, 0, 0))
    x = (canvas_size[0] - art.size[0]) // 2
    y = canvas_size[1] - art.size[1]
    canvas.paste(art, (x, y), art)
    return canvas


for name in KARTS:
    # Guard: current master must still be the rotated (portrait) art.
    cur = Image.open(os.path.join(SRC_DIR, f"{name}.png")).convert("RGBA")
    cur_art = art_crop(cur)
    if cur_art.size[0] > cur_art.size[1]:
        raise SystemExit(
            f"{name}: master art already landscape (upright) — refusing to re-run"
        )

    # 1. Restore the picker/MapLibre master byte-exact from git.
    blob = git_blob(f"assets/markers/{name}.png")
    with open(os.path.join(SRC_DIR, f"{name}.png"), "wb") as f:
        f.write(blob)
    print(f"{name} source: restored pre-#47 master ({len(blob)} bytes)")

    # 2. Regenerate the Google density set at 72x116 dp from the
    #    pre-#47 @3x art (upright drivers, nose right, rear view).
    import io

    master = Image.open(
        io.BytesIO(git_blob(f"assets/markers-nav/{name}@3x.png"))
    ).convert("RGBA")
    mart = art_crop(master)
    if mart.size[1] > mart.size[0]:
        raise SystemExit(f"{name}: pre-#47 @3x art unexpectedly portrait")
    scale = (NAV_W_DP * 3) / master.size[0]
    mart = mart.resize(
        (round(mart.size[0] * scale), round(mart.size[1] * scale)),
        Image.LANCZOS,
    )
    canvas3 = compose_bottom_anchored(mart, (NAV_W_DP * 3, NAV_H_DP * 3))
    canvas3.save(os.path.join(NAV_DIR, f"{name}@3x.png"))
    canvas3.resize((NAV_W_DP * 2, NAV_H_DP * 2), Image.LANCZOS).save(
        os.path.join(NAV_DIR, f"{name}@2x.png")
    )
    canvas3.resize((NAV_W_DP, NAV_H_DP), Image.LANCZOS).save(
        os.path.join(NAV_DIR, f"{name}.png")
    )
    print(
        f"{name} nav set: 1x {NAV_W_DP}x{NAV_H_DP}  2x {NAV_W_DP*2}x{NAV_H_DP*2}"
        f"  3x {NAV_W_DP*3}x{NAV_H_DP*3} (art {mart.size})"
    )
print("done")
