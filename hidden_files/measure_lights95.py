#!/usr/bin/env python3
"""Build #95 (item 3): lamp-anchor measurement, detector v3.

History: v1 plain warm-color thresholding drowned in red body
paint; v2 (DoG blobs) under-read the dimmer end markers and
missed two cabs. v3 constrains the search to the geometry the
lamps actually live on:

- CAB pieces: the clearance-marker row sits ON the cab roof's
  top edge. The roofline (topmost opaque pixel per column,
  stack columns excluded — a stack is a narrow column rising
  well above its neighbours) defines a thin band; warm bright
  blobs inside that band are the markers. The pair is the
  band's outermost blobs.
- TRAILER pieces: taillight clusters in the bottom band of the
  piece; all candidate clusters are reported for the strip
  review (the reflective-tape row is the confuser — it runs
  the full width, the taillight clusters sit at the corners,
  usually below it).
- RIGID masters: marker row at the top band, taillights at
  the bottom band, converted to 92x150 frame dp.
- BOBTAIL masters: visor-band geometry + blob report (bbox
  fractions); the unlit visor fixtures are read off the
  strips by eye where the blob pass finds nothing lit.

Outputs anchors95-candidates.json + annotated strips with the
CURRENT table anchors in red and the v3 candidates in green,
for the per-vehicle visual verification the item requires.
"""
import json
import os

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

REPO = "/home/hatch/workspace/trucker-app/geopro"
NAV = os.path.join(REPO, "assets/markers-nav")
TRUCKS = os.path.join(REPO, "assets/trucks")
OUT = "/tmp/art95/strips"
os.makedirs(OUT, exist_ok=True)

MAKES = [
    "cascadia", "volvo-red", "teal-flatbed", "log-truck",
    "green-tanker", "car-hauler", "purple-bulk", "blue-doubles",
    "volvo-bw", "ram-hotshot", "pete-livestock", "pete-grain",
    "volvo-van",
]
RIGIDS = ["rv", "tour-bus", "dump-truck", "wrecker"]

# Current tables (constants/navOptions.ts, Build #89 values) —
# for the red overlays on the verification strips.
CURRENT = {
    "cascadia": {"cab": ([0.3065, 0.0689], [0.6862, 0.0689]), "trailer": ([0.3371, 0.8668], [0.6598, 0.8696])},
    "volvo-red": {"cab": ([0.3307, 0.0768], [0.633, 0.0768]), "trailer": ([0.3264, 0.8752], [0.66, 0.8757])},
    "teal-flatbed": {"cab": ([0.2747, 0.0677], [0.7253, 0.0677]), "trailer": ([0.2265, 0.9018], [0.7493, 0.9037])},
    "log-truck": {"cab": ([0.3033, 0.0739], [0.7475, 0.0739]), "trailer": ([0.2196, 0.8692], [0.7767, 0.8712])},
    "green-tanker": {"cab": ([0.3037, 0.0701], [0.7543, 0.0701]), "trailer": ([0.2604, 0.8572], [0.7332, 0.8573])},
    "car-hauler": {"cab": ([0.2985, 0.0748], [0.6653, 0.0748]), "trailer": ([0.3361, 0.9165], [0.6553, 0.9164])},
    "purple-bulk": {"cab": ([0.2807, 0.0701], [0.712, 0.0701]), "trailer": ([0.2829, 0.8573], [0.7009, 0.8565])},
    "blue-doubles": {"cab": ([0.3259, 0.0884], [0.6669, 0.0884]), "trailer": ([0.4106, 0.9459], [0.5667, 0.9465]), "trailer2": ([0.3415, 0.8648], [0.6468, 0.8646])},
    "volvo-bw": {"cab": ([0.3061, 0.0667], [0.6794, 0.0667]), "trailer": ([0.3446, 0.8853], [0.644, 0.8869])},
    "ram-hotshot": {"cab": ([0.4314, 0.0739], [0.5602, 0.0764]), "trailer": ([0.2332, 0.8761], [0.7647, 0.8742])},
    "pete-livestock": {"cab": ([0.3577, 0.0817], [0.6278, 0.0817]), "trailer": ([0.3077, 0.8653], [0.6762, 0.8656])},
    "pete-grain": {"cab": ([0.2997, 0.0748], [0.6858, 0.0748]), "trailer": ([0.2767, 0.8465], [0.7083, 0.8464])},
    "volvo-van": {"cab": ([0.2969, 0.0817], [0.6379, 0.0817]), "trailer": ([0.2945, 0.8562], [0.6989, 0.8549])},
}


def lamp_mask(arr, dog_thresh=24.0):
    r, g, b, a = arr[..., 0], arr[..., 1], arr[..., 2], arr[..., 3]
    v = np.maximum(np.maximum(r, g), b)
    dog = ndimage.gaussian_filter(v, 1.1) - ndimage.gaussian_filter(v, 6.0)
    warm = (r - b > 38) & (r >= g - 8) & (r > 98)
    return (dog > dog_thresh) & warm & (a > 100)


def clusters(mask, min_px=4, max_wf=0.10, max_hf=0.14):
    h, w = mask.shape
    lab, n = ndimage.label(mask)
    out = []
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(xs) < min_px:
            continue
        if (xs.max() - xs.min()) > max_wf * w or (ys.max() - ys.min()) > max_hf * h:
            continue
        out.append({"cx": float(xs.mean()), "cy": float(ys.mean()), "px": int(len(xs))})
    return out


def roofline_and_stacks(arr):
    """Per-column topmost opaque y; a column belongs to a stack
    (or mirror) if its top sits >5% of h above the running
    median of its neighbourhood. Returns (top, stack_mask)."""
    a = arr[..., 3] > 60
    h, w = a.shape
    top = np.full(w, np.nan)
    for x in range(w):
        col = np.nonzero(a[:, x])[0]
        if len(col):
            top[x] = col[0]
    med = ndimage.median_filter(
        np.where(np.isnan(top), h, top), size=41, mode="nearest"
    )
    stack = (top < med - 0.05 * h)
    return top, stack


def cab_candidate(arr):
    h, w = arr.shape[:2]
    top, stack = roofline_and_stacks(arr)
    body = ~stack & ~np.isnan(top)
    if body.sum() < 10:
        return None, []
    band = np.zeros((h, w), dtype=bool)
    for x in range(w):
        if not body[x]:
            continue
        t = int(top[x])
        band[max(0, t - int(0.02 * h)): t + int(0.055 * h), x] = True
    cs = clusters(lamp_mask(arr) & band)
    cs = [c for c in cs if body[int(round(c["cx"]))]]
    if len(cs) < 2:
        return None, cs
    cs.sort(key=lambda c: c["cx"])
    return (cs[0], cs[-1]), cs


def bottom_candidates(arr, y_lo=0.60):
    h, w = arr.shape[:2]
    mask = lamp_mask(arr)
    sub = np.zeros_like(mask)
    sub[int(y_lo * h):, :] = mask[int(y_lo * h):, :]
    cs = clusters(sub)
    cs.sort(key=lambda c: (c["cy"], c["cx"]))
    return cs


def draw_pair(d, pair, w, h, scale, y0, color, r=11):
    if not pair:
        return
    for fx, fy in pair:
        X, Y = fx * w * scale, (fy * h - y0) * scale
        d.ellipse([X - r, Y - r, X + r, Y + r], outline=color, width=3)
        d.line([X - r, Y, X + r, Y], fill=color, width=2)
        d.line([X, Y - r, X, Y + r], fill=color, width=2)


def strip(make, kind, cand_pair, cur_pair):
    p = os.path.join(NAV, f"{make}-{kind}@3x.png")
    im = Image.open(p).convert("RGBA")
    w, h = im.size
    if kind == "cab":
        fy0, fy1 = 0.0, 0.62
    else:
        fy0, fy1 = 0.58, 1.0
    y0, y1 = int(fy0 * h), int(fy1 * h)
    scale = 3
    bg = Image.new("RGBA", (w, h), (38, 41, 48, 255))
    bg.alpha_composite(im)
    crop = bg.crop((0, y0, w, y1)).resize((w * scale, (y1 - y0) * scale), Image.NEAREST)
    d = ImageDraw.Draw(crop)
    for gx in range(0, 11):
        x = gx * w * scale // 10
        d.line([(x, 0), (x, crop.height)], fill=(90, 95, 105), width=1)
        d.text((x + 2, 2), f"{gx * 10}", fill=(200, 200, 210))
    if kind == "cab":
        arr = np.asarray(im).astype(np.float32)
        top, stack = roofline_and_stacks(arr)
        pts = [(x * scale, (top[x] - y0) * scale) for x in range(w) if not np.isnan(top[x])]
        if len(pts) > 1:
            d.line(pts, fill=(0, 229, 255), width=2)
    draw_pair(d, cur_pair, w, h, scale, y0, (255, 60, 60))
    draw_pair(d, cand_pair, w, h, scale, y0, (64, 255, 64))
    crop.convert("RGB").save(os.path.join(OUT, f"{make}-{kind}.png"))


out = {}
for make in MAKES:
    entry = {}
    p = os.path.join(NAV, f"{make}-cab@3x.png")
    arr = np.asarray(Image.open(p).convert("RGBA")).astype(np.float32)
    h, w = arr.shape[:2]
    pair, cs = cab_candidate(arr)
    entry["cabFront"] = (
        {"l": [round(pair[0]["cx"] / w, 4), round(pair[0]["cy"] / h, 4)],
         "r": [round(pair[1]["cx"] / w, 4), round(pair[1]["cy"] / h, 4)]}
        if pair else None
    )
    entry["cabBlobs"] = [[round(c["cx"] / w, 3), round(c["cy"] / h, 3), c["px"]] for c in cs]
    strip(make, "cab",
          ([pair[0]["cx"] / w, pair[0]["cy"] / h], [pair[1]["cx"] / w, pair[1]["cy"] / h]) if pair else None,
          CURRENT[make].get("cab"))
    for kind, key in (("trailer", "trailerRear"), ("trailer2", "trailer2Rear")):
        p = os.path.join(NAV, f"{make}-{kind}@3x.png")
        if not os.path.exists(p):
            continue
        arr = np.asarray(Image.open(p).convert("RGBA")).astype(np.float32)
        h, w = arr.shape[:2]
        cs = bottom_candidates(arr)
        entry[key + "Blobs"] = [[round(c["cx"] / w, 3), round(c["cy"] / h, 3), c["px"]] for c in cs]
        strip(make, kind, None, CURRENT[make].get(kind))
    out[make] = entry

print(json.dumps(out, indent=1))
with open("/tmp/art95/candidates95.json", "w") as f:
    json.dump(out, f, indent=1)
