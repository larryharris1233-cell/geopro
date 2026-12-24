#!/usr/bin/env python3
"""Build #83 bobtail chroma-key: distance-based alpha + green despill,
tight-crop to alpha. Same method family as the #82 manifest describes."""
import glob, json, os
import numpy as np
from PIL import Image

ROOT = "/home/hatch/workspace/trucker-app/geopro/hidden_files"
RAW = os.path.join(ROOT, "bobtail-raw83")
OUT = os.path.join(ROOT, "bobtail-art83")
KEYS = ["cascadia","volvo-red","teal-flatbed","log-truck","green-tanker",
        "car-hauler","purple-bulk","volvo-bw","ram-hotshot",
        "pete-livestock","pete-grain","volvo-van"]

def key(img):
    a = np.asarray(img.convert("RGB")).astype(np.float32) / 255.0
    green = np.array([0.0, 1.0, 0.0], dtype=np.float32)
    dist = np.sqrt(((a - green) ** 2).sum(axis=2))  # 0..~1.73
    t0, t1 = 0.18, 0.55
    alpha = np.clip((dist - t0) / (t1 - t0), 0.0, 1.0)
    # despill: clamp green channel toward max(R,B) where green dominates
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = np.maximum(r, b)
    excess = np.clip(g - mx, 0.0, None)
    g2 = g - excess * (1.0 - alpha)  # full despill only in transparent zone, partial at edges
    # also mild despill on opaque pixels that are strongly green-cast at edges
    out = np.stack([r, g2, b], axis=2)
    rgba = np.dstack([out, alpha])[..., :3] * 255.0
    res = np.zeros((*alpha.shape, 4), dtype=np.uint8)
    res[..., :3] = np.clip(out * 255.0, 0, 255).astype(np.uint8)
    res[..., 3] = (alpha * 255).astype(np.uint8)
    return Image.fromarray(res, "RGBA")

results = {}
for k in KEYS:
    files = sorted(glob.glob(os.path.join(RAW, f"media-generation-raw83-{k}-0-*.webp")))
    assert files, k
    im = key(Image.open(files[0]))
    al = np.asarray(im.split()[3])
    ys, xs = np.where(al > 10)
    crop = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    crop.save(os.path.join(OUT, f"bobtail-{k}.png"))
    results[k] = list(crop.size)
    print(k, crop.size)
json.dump(results, open(os.path.join(OUT, "sizes.json"), "w"), indent=1)
print("done")
