#!/usr/bin/env python3
"""Clean Sweep step 1: extract lamp blobs from every shipped lamp
layer (hazard + seq) and render numbered-marker QA previews.

A blob = one connected component of alpha>12 in a lamp PNG.
Outputs:
- blobs.json: per file, list of {id, cx, cy, r, kind, area, bbox}
- label maps saved per file (npz) for surgical edits later
- qa/<name>.jpg: art on dark bg + lamp layer + numbered markers
"""
import json
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
TRUCKS = os.path.join(ROOT, "assets/trucks")
LAMPS = os.path.join(TRUCKS, "lamps")
WORK = os.path.join(ROOT, "hidden_files/cleansweep_work")
QA = os.path.join(WORK, "qa")
os.makedirs(QA, exist_ok=True)
os.makedirs(os.path.join(WORK, "labels"), exist_ok=True)

TOPS = ['cascadia', 'volvo-red', 'teal-flatbed', 'log-truck',
        'green-tanker', 'car-hauler', 'purple-bulk', 'blue-doubles',
        'volvo-bw', 'ram-hotshot', 'pete-livestock', 'pete-grain',
        'volvo-van', 'rv', 'tour-bus', 'dump-truck', 'wrecker',
        'white-car-hauler']
BOBS = ['cascadia', 'volvo-red', 'teal-flatbed', 'log-truck',
        'green-tanker', 'car-hauler', 'purple-bulk', 'blue-doubles',
        'volvo-bw', 'ram-hotshot', 'pete-livestock', 'pete-grain',
        'volvo-van', 'white-car-hauler']

try:
    FONT = ImageFont.truetype(
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 26)
    FONTS = ImageFont.truetype(
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 19)
except Exception:
    FONT = ImageFont.load_default()
    FONTS = FONT


def kind_of(rgb):
    r, g, b = [float(x) for x in rgb]
    if r > 200 and g < 110 and b < 110:
        return 'red'
    if r > 200 and g > 120 and b < 150:
        return 'amber'
    if r > 200 and g > 190 and b > 150:
        return 'white'
    if b > 150 and r < 130:
        return 'blue'
    return 'other'


def extract(path):
    img = Image.open(path).convert('RGBA')
    a = np.asarray(img)
    alpha = a[..., 3]
    mask = alpha > 12
    lab, n = ndimage.label(mask)
    blobs = []
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        if len(xs) < 8:
            continue
        wts = alpha[ys, xs].astype(np.float64)
        cx = float((xs * wts).sum() / wts.sum())
        cy = float((ys * wts).sum() / wts.sum())
        core = alpha[ys, xs] > 200
        rgb = a[ys, xs][core, :3].mean(axis=0) if core.any() \
            else a[ys, xs][:, :3].mean(axis=0)
        r = float(max(xs.max() - xs.min(), ys.max() - ys.min()) / 2)
        blobs.append({
            'id': len(blobs) + 1, 'cx': round(cx, 1), 'cy': round(cy, 1),
            'r': round(r, 1), 'kind': kind_of(rgb),
            'rgb': [round(float(v)) for v in rgb],
            'area': int(len(xs)),
            'bbox': [int(xs.min()), int(ys.min()),
                     int(xs.max()), int(ys.max())],
        })
    np.savez_compressed(
        os.path.join(WORK, "labels",
                     os.path.basename(path) + ".npz"), lab=lab)
    return blobs, img.size


def preview(name, blobs):
    art = Image.open(os.path.join(TRUCKS, f"{name}.png")).convert('RGBA')
    lamp = Image.open(
        os.path.join(LAMPS, f"lamp-{name}.png")).convert('RGBA')
    w, h = art.size
    scale = 470.0 / w
    nw, nh = 470, int(h * scale)
    bg = Image.new('RGBA', (w, h), (16, 22, 34, 255))
    bg.alpha_composite(art)
    bg.alpha_composite(lamp)
    small = bg.convert('RGB').resize((nw, nh), Image.LANCZOS)
    d = ImageDraw.Draw(small)
    for b in blobs:
        x, y = b['cx'] * scale, b['cy'] * scale
        rr = max(7.0, b['r'] * scale)
        d.ellipse([x - rr, y - rr, x + rr, y + rr],
                  outline=(0, 255, 255), width=2)
        d.text((x + rr + 2, y - 9), str(b['id']),
               fill=(0, 255, 255), font=FONTS)
    small.save(os.path.join(QA, f"{name}.jpg"), quality=88)
    return nw, nh


def main():
    out = {}
    for kind, keys in (('top', TOPS), ('bobtail', BOBS)):
        for key in keys:
            name = f"{kind}-{key}"
            blobs, size = extract(os.path.join(LAMPS, f"lamp-{name}.png"))
            out[name] = {'size': size, 'blobs': blobs}
            nw, nh = preview(name, blobs)
            print(f"{name}: {len(blobs)} hazard blobs, "
                  f"preview {nw}x{nh}", flush=True)
            # seq blob positions too (centroids only, for cross-check)
            for side in 'lr':
                for step in (1, 2, 3):
                    sp = os.path.join(
                        LAMPS, f"seq-{name}-{side}{step}.png")
                    if os.path.exists(sp):
                        sb, _ = extract(sp)
                        out[f"{name}/seq-{side}{step}"] = {
                            'blobs': sb}
    with open(os.path.join(WORK, "blobs.json"), "w") as f:
        json.dump(out, f, indent=1)
    print("DONE")


if __name__ == '__main__':
    main()
