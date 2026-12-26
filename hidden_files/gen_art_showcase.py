#!/usr/bin/env python3
"""SHOWCASE step (Austin, Dec 25, 2026): art prep for the 25 new
trucks. Every new top/bobtail source is a product photo on a
white background; the app art is the truck cut out on
transparency, tightly cropped (the standing convention — see
any existing top-*.png). Cut = border flood through near-white,
edge decontamination against the white, tight bbox crop.

Also crops the SHOWCASE picker photos for the 20 arsenal
trucks: the 5 close-ups (4 live inside phone-screenshot frames
— the photo band is cropped out) and the 15 front-grid cells.
Today's five keep Austin's own photos as their picker cards.
"""
import os

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
TRUCKS = os.path.join(ROOT, "assets/trucks")
WORK = os.path.join(ROOT, "hidden_files/showcase_work")
os.makedirs(WORK, exist_ok=True)
UF = "/home/hatch/workspace/user/files"
IM = "/home/hatch/workspace/imagine_media"
ARS = "/home/hatch/workspace/your_files/arsenal"

# key -> (top source, bobtail source)
NEW = {
    "black-lowboy": (f"{UF}/file_000000006bec9212a73261570782e923_1_k9d7.png",
                     f"{IM}/media-generation-black-lowboy-bobtail-0-e2ca269f-b6cd-42b9-b34b-25a75c657cd1.webp"),
    "blue-reefer": (f"{UF}/file_0000000067d8921294ba2279d154c30e_2_mub4.png",
                    f"{IM}/media-generation-blue-reefer-bobtail-rear-0-040122f1-89a4-49dc-9b2e-bacba1e576ff.webp"),
    "red-tanker": (f"{UF}/file_00000000c4109212a57af2495000d1ef_3_vqyj.png",
                   f"{IM}/media-generation-red-tanker-bobtail-0-97b8855f-829b-4612-b679-922a0f36503b.webp"),
    "white-car-hauler": (f"{IM}/media-generation-carhauler2-topdown-0-2b8cfe79-145d-4ac1-89a2-9f9d57716887.webp",
                         f"{IM}/media-generation-carhauler2-bobtail-0-bc3c84e9-e8fe-40e5-b282-83dfaf60e07f.webp"),
    "blue-van": (f"{IM}/media-generation-blue-van-topdown-0-4ffd4c26-bf31-4fb8-84e5-4dd91e2f3793.webp",
                 f"{IM}/media-generation-blue-van-bobtail-0-1c880546-4ade-46e0-9c0a-f0ee9f28077f.webp"),
}
ARSENAL = [
    "green-volvo-lowboy", "blue-peterbilt-van", "white-kenworth-reefer",
    "black-volvo-flatbed", "red-volvo-carhauler", "black-kenworth-tanker",
    "blue-volvo-van", "red-peterbilt-carhauler", "purple-freightliner-van",
    "green-mack-sidedump", "white-kenworth-log", "teal-kenworth-grain",
    "black-volvo-livestock", "yellow-peterbilt-lowboy",
    "orange-international-van", "maroon-freightliner-van",
    "silver-mack-tanker", "blue-kenworth-coil", "white-volvo-flatbed",
    "red-kenworth-tanker",
]
for k in ARSENAL:
    NEW[k] = (f"{ARS}/{k}-topdown.png", f"{ARS}/{k}-bobtail.png")


def cutout(src: str, dst: str) -> tuple[int, int]:
    img = Image.open(src).convert("RGB")
    a = np.asarray(img).astype(np.int16)
    mx = a.max(axis=2)
    mn = a.min(axis=2)
    white = (mn > 232) & ((mx - mn) < 28)
    lab, n = ndimage.label(white)
    border = set(np.unique(np.concatenate([
        lab[0, :], lab[-1, :], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border)) if border else np.zeros(white.shape, bool)
    alpha = np.where(bg, 0, 255).astype(np.float32)
    # soften the cut edge one px and decontaminate white spill
    soft = ndimage.gaussian_filter(alpha, 0.7)
    out = np.dstack([np.asarray(img).astype(np.float32), soft])
    semi = (soft > 0) & (soft < 250)
    if semi.any():
        af = (soft[semi] / 255.0)[:, None]
        out[semi, :3] = np.clip((out[semi, :3] - (1 - af) * 255) / np.maximum(af, 0.05), 0, 255)
    out[:, :, 3] = soft
    res = Image.fromarray(out.astype(np.uint8), "RGBA")
    ys, xs = np.where(soft > 40)
    pad = 3
    x0, x1 = max(0, xs.min() - pad), min(res.width, xs.max() + 1 + pad)
    y0, y1 = max(0, ys.min() - pad), min(res.height, ys.max() + 1 + pad)
    res = res.crop((x0, y0, x1, y1))
    res.save(dst)
    return res.size


def main():
    for key, (top, bob) in NEW.items():
        s1 = cutout(top, os.path.join(TRUCKS, f"top-{key}.png"))
        s2 = cutout(bob, os.path.join(TRUCKS, f"bobtail-{key}.png"))
        print(f"{key}: top {s1} aspect {s1[0]/s1[1]:.3f} · bobtail {s2} aspect {s2[0]/s2[1]:.3f}")

    # ---- picker photos ----
    # today's five: Austin's own photos, as sent
    pick_src = {
        "black-lowboy": NEW["black-lowboy"][0],
        "blue-reefer": NEW["blue-reefer"][0],
        "red-tanker": NEW["red-tanker"][0],
        "white-car-hauler": f"{UF}/file_000000004af09212b063f26bcfdd7cbe_4_f8qx.png",
        "blue-van": f"{UF}/file_0000000024d09212902dde73ca201d46_5_2luj.png",
        "green-volvo-lowboy": f"{UF}/Screenshot_20261224_053632_ChatGPT_2_7_6fia.jpg",
    }
    # the 4 screenshot-framed close-ups: crop the photo band
    framed = {
        "blue-peterbilt-van": f"{UF}/Screenshot_20261224_053628_ChatGPT_8_hh90.jpg",
        "white-kenworth-reefer": f"{UF}/Screenshot_20261224_053625_ChatGPT_9_36x2.jpg",
        "black-volvo-flatbed": f"{UF}/Screenshot_20261224_053621_ChatGPT_10_erv6.jpg",
        "red-volvo-carhauler": f"{UF}/Screenshot_20261224_053616_ChatGPT_11_cb97.jpg",
    }
    for key, src in framed.items():
        img = Image.open(src).convert("RGB")
        a = np.asarray(img).astype(np.float32).mean(axis=2)
        rowmean = a.mean(axis=1)
        rows = np.where(rowmean > 40)[0]
        band = img.crop((0, rows.min(), img.width, rows.max() + 1))
        band.save(os.path.join(WORK, f"picker-src-{key}.jpg"), quality=92)
        pick_src[key] = os.path.join(WORK, f"picker-src-{key}.jpg")
    # the 15 grid cells
    grid = Image.open(f"{UF}/Screenshot_20261224_053841_ChatGPT_2_6_k4xe.jpg").convert("RGB")
    ga = np.asarray(grid).astype(np.float32).mean(axis=2)
    colmean = ga.mean(axis=0)
    rowmean = ga.mean(axis=1)
    # separators are the bright lines between cells: find cell spans by
    # splitting at the 4 brightest column peaks / 2 brightest row peaks
    def spans(profile, count):
        idx = np.argsort(profile)[::-1]
        cuts = []
        for i in idx:
            if all(abs(int(i) - c) > 30 for c in cuts):
                cuts.append(int(i))
            if len(cuts) == count - 1:
                break
        cuts = sorted(cuts)
        pts = [0] + cuts + [len(profile)]
        return [(pts[i], pts[i + 1]) for i in range(count)]
    cols = spans(colmean, 5)
    rows = spans(rowmean, 3)
    grid_keys = [k for k in ARSENAL if k not in pick_src and k != "green-volvo-lowboy"]
    order = [
        "black-kenworth-tanker", "blue-volvo-van", "red-peterbilt-carhauler",
        "purple-freightliner-van", "green-mack-sidedump",
        "white-kenworth-log", "teal-kenworth-grain", "black-volvo-livestock",
        "yellow-peterbilt-lowboy", "orange-international-van",
        "maroon-freightliner-van", "silver-mack-tanker", "blue-kenworth-coil",
        "white-volvo-flatbed", "red-kenworth-tanker",
    ]
    assert sorted(order) == sorted(grid_keys), (order, grid_keys)
    for ri, (ry0, ry1) in enumerate(rows):
        for ci, (cx0, cx1) in enumerate(cols):
            key = order[ri * 5 + ci]
            cell = grid.crop((cx0 + 4, ry0 + 4, cx1 - 4, ry1 - 4))
            cell.save(os.path.join(WORK, f"picker-src-{key}.jpg"), quality=92)
            pick_src[key] = os.path.join(WORK, f"picker-src-{key}.jpg")
    for key, src in pick_src.items():
        Image.open(src).convert("RGB").save(
            os.path.join(TRUCKS, f"picker-{key}.png"))
        print("picker", key, src)


if __name__ == "__main__":
    main()
