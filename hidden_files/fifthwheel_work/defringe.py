#!/usr/bin/env python3
"""Defringe the driving art (fifth wheel step, Dec 26, 2026).

Austin's catch (shot Screenshot_20261226_115659, Green
Tanker on the satellite map): "There's just a little bit
of white trim around the truck." The cutout art carries a
~2 px band of whitish, partially-transparent pixels around
the silhouette — leftover light backdrop from the source
photos, baked into the edge. Over a dark map it reads as
a ragged white outline.

Fix, per file (top-*.png + bobtail-*.png — the driving
arts; lamp layers are separate files and are NOT touched):
every pixel in the semi-transparent edge band (alpha
1..249 within 4 px of a solid pixel) takes the COLOR of
the nearest solid pixel — the truck's own edge color —
while its alpha is left exactly as it was. The silhouette
shape does not change by a single pixel; only the
contaminated color is replaced. Isolated near-invisible
specks (alpha <= 12, farther than 4 px from any solid
pixel) are cleared to fully transparent.
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
TRUCKS = os.path.join(ROOT, "assets/trucks")


def _whitish(rgb: np.ndarray) -> np.ndarray:
    """Backdrop-contamination test: bright and near-gray."""
    mx = rgb.max(axis=-1)
    mn = rgb.min(axis=-1)
    return (mn >= 180) & ((mx - mn) <= 40)


def defringe(path: str) -> tuple[int, int, int]:
    im = Image.open(path).convert("RGBA")
    a = np.array(im)
    alpha = a[..., 3]
    solid = alpha >= 250
    if solid.sum() == 0:
        return 0, 0, 0
    out = a.copy()
    # ---- pass 1: the contaminated SOLID rim ----
    # dist_in = each solid pixel's distance to the nearest
    # non-solid pixel. The outermost <=2 px of solid art can
    # carry backdrop color at full alpha (measured on the
    # Green Tanker: a light-gray (204,202,203) rim over the
    # green). A rim pixel is recolored from the nearest
    # DEEP pixel (>=6 px in) only when the rim pixel tests
    # whitish AND the deep pixel does not — so a white cab
    # or a chrome strap, whose inside is just as bright,
    # is left exactly as painted.
    dist_in = ndimage.distance_transform_edt(solid)
    deep = solid & (dist_in >= 6)
    ring_fixed = 0
    if deep.any():
        _, deep_inds = ndimage.distance_transform_edt(
            ~deep, return_indices=True
        )
        rim = solid & (dist_in <= 2)
        ys, xs = np.where(rim)
        dy = deep_inds[0][ys, xs]
        dx = deep_inds[1][ys, xs]
        rim_rgb = a[ys, xs, :3].astype(int)
        deep_rgb = a[dy, dx, :3].astype(int)
        fix = _whitish(rim_rgb) & ~_whitish(deep_rgb)
        if fix.any():
            fy, fx = ys[fix], xs[fix]
            out[fy, fx, :3] = a[deep_inds[0][fy, fx], deep_inds[1][fy, fx], :3]
            ring_fixed = int(fix.sum())
    # ---- pass 2: the semi-transparent band ----
    # distance (in px) to the nearest solid pixel + its index
    dist, inds = ndimage.distance_transform_edt(
        ~solid, return_indices=True
    )
    band = (alpha > 0) & (~solid) & (dist <= 4)
    specks = (alpha > 0) & (alpha <= 12) & (dist > 4)
    if band.any():
        ys, xs = np.where(band)
        src_y = inds[0][ys, xs]
        src_x = inds[1][ys, xs]
        # colors come from the rim-fixed image, so the band
        # extends the corrected edge, not the contamination
        out[ys, xs, :3] = out[src_y, src_x, :3]
    if specks.any():
        out[..., 3][specks] = 0
    if ring_fixed or band.any() or specks.any():
        Image.fromarray(out, "RGBA").save(path)
    return ring_fixed, int(band.sum()), int(specks.sum())


def main() -> int:
    names = sorted(
        n
        for n in os.listdir(TRUCKS)
        if (n.startswith("top-") or n.startswith("bobtail-"))
        and n.endswith(".png")
    )
    total_ring = total_band = total_speck = 0
    for n in names:
        ring, band, speck = defringe(os.path.join(TRUCKS, n))
        total_ring += ring
        total_band += band
        total_speck += speck
        print(f"{n}: rim {ring} px, band {band} px, specks {speck}")
    print(f"TOTAL: {len(names)} files, {total_ring} rim px, {total_band} band px recolored, {total_speck} specks cleared")
    return 0


if __name__ == "__main__":
    sys.exit(main())
