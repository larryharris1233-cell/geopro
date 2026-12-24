#!/usr/bin/env python3
"""Build #95 (item 2, Google display): bake the TURN ARROW
twins — transparent canvases carrying ONLY the green LED
arrow, one per side (-arrowl / -arrowr), for every base nav
marker family the arrow selectors read.

Austin's settled design (Dec 20, 2026, late evening): ONE
realistic green LED arrow floating beside the rig UP NEAR
THE TRUCK on the turning side, blinking from 1.0 mi before
the turn until it completes. On the Google display the
arrow rides as an overlay marker on the base icon's exact
coordinate/anchor/rotation (the #94 Sig-overlay geometry),
so the twin is an arrow-only canvas the size of the base
icon. The arrow sits by the FRONT lamp on the turning side:
- full-rig icons: beside the cab-front lamp, mapped through
  the cab piece's share of the composed canvas (the same
  composition math as gen_lights95.py);
- cab pieces: beside the cab-front lamp on the piece canvas;
- bobtail icons: beside the visor lamp (bbox fractions);
- rigid makes: beside the front lamp (frame-dp anchors).
Trailers get NO arrow — it sits up by the truck. The drawing
mirrors components/TurnArrow95.tsx (the MapLibre side):
bloom halo, dark bezel, glossy green radial lens, LED dot
grid, gloss sweep — rendered at 4x supersample.

Outputs:
- assets/markers-nav/*-arrowl.png / *-arrowr.png (+ @2x/@3x)
- hidden_files/arrow95-records.ts.txt — the ARROWL/ARROWR
  records + *Arrow95 selector functions for navOptions.ts
- hidden_files/arrow95-manifest.json
"""
import json
import math
import os
import re

import numpy as np
from PIL import Image, ImageDraw

REPO = "/home/hatch/workspace/trucker-app/geopro"
NAV = os.path.join(REPO, "constants/navOptions.ts")
ASSETS = os.path.join(REPO, "assets/markers-nav")

src = open(NAV).read()

PAIR_RE = re.compile(
    r"(\w+): \{ l: \[([\d.]+), ([\d.]+)\], r: \[([\d.]+), ([\d.]+)\] \}"
)


def parse_anchor_block(name):
    m = re.search(
        r"export const " + name + r"[^=]*= \{(.*?)\n\};", src, re.DOTALL
    )
    if not m:
        raise SystemExit(f"anchor block {name} not found")
    block = m.group(1)
    out = {}
    headers = list(
        re.finditer(r"\n  (?:'([^']+)'|(\w[\w-]*)): \{", block)
    )
    for i, h in enumerate(headers):
        make = h.group(1) or h.group(2)
        seg = block[h.end(): headers[i + 1].start() if i + 1 < len(headers) else len(block)]
        pairs = {}
        for pm in PAIR_RE.finditer(seg):
            pairs[pm.group(1)] = {
                "l": [float(pm.group(2)), float(pm.group(3))],
                "r": [float(pm.group(4)), float(pm.group(5))],
            }
        if pairs:
            out[make] = pairs
    return out


TRUCK_A = parse_anchor_block("TRUCK_LIGHT_ANCHORS")
RIGID_A = parse_anchor_block("RIGID_LIGHT_ANCHORS")
BOBTAIL_A = parse_anchor_block("BOBTAIL_LIGHT_ANCHORS")

RECORD_RE = re.compile(
    r"export const (GOOGLE_NAV_MARKER_[A-Z0-9_]+)[^=]*= \{(.*?)\n\};",
    re.DOTALL,
)
ENTRY_RE = re.compile(
    r"(?:'([^']+)'|(\w[\w-]*)): require\('\.\./assets/markers-nav/([^']+)\.png'\)"
)

records = {}
for m in RECORD_RE.finditer(src):
    name = m.group(1)
    if name.endswith(("_LIGHTS", "_LIT", "_SIGL", "_SIGR",
                      "_ARROWL", "_ARROWR")):
        continue
    entries = {}
    for e in ENTRY_RE.finditer(m.group(2)):
        key = e.group(1) or e.group(2)
        entries[key] = e.group(3)
    records[name] = entries


def classify(name):
    if "BOBTAIL" in name:
        return "bobtail"
    if "TRAILER2" in name:
        return "trailer2"
    if "TRAILER" in name:
        return "trailer"
    if "CAB" in name:
        return "cab"
    return "full"


def tier_of(name):
    for pre in (
        "GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES",
        "GOOGLE_NAV_MARKER_CAB_IMAGES",
        "GOOGLE_NAV_MARKER_TRAILER2_IMAGES",
        "GOOGLE_NAV_MARKER_TRAILER_IMAGES",
        "GOOGLE_NAV_MARKER_SMOKE_IMAGES",
        "GOOGLE_NAV_MARKER_IMAGES",
        "GOOGLE_NAV_MARKER_BOBTAIL_SMOKE_IMAGES",
        "GOOGLE_NAV_MARKER_BOBTAIL_IMAGES",
    ):
        if name.startswith(pre):
            return name[len(pre):]
    return ""


def img_size(fname):
    p = os.path.join(ASSETS, fname + ".png")
    if not os.path.exists(p):
        return None
    with Image.open(p) as im:
        return im.size


def piece_frac(full_name, piece_record, key, full_size):
    fname = records.get(piece_record, {}).get(key)
    if not fname or not full_size:
        return None
    sz = img_size(fname)
    if not sz:
        return None
    return sz[1] / full_size[1]


ARROW_FAMILIES = [
    n for n in records
    if classify(n) in ("full", "cab", "bobtail")
    and n != "GOOGLE_NAV_MARKER_WRECKER_FLASH_IMAGES"
]


def arrow_spot(name, key, fname):
    """(cx_frac, cy_frac, width_frac) of the arrow on this
    file's canvas for the RIGHT side; the left mirrors the
    offset. Returns None when the make has no anchors."""
    kind = classify(name)
    size = img_size(fname)
    if not size:
        return None
    W, H = size
    if key == "pacman":
        return None
    if kind == "cab":
        a = TRUCK_A.get(key, {}).get("cabFront")
        if not a:
            return None
        cx = min(0.82, a["r"][0] + 0.30)
        return (cx, a["r"][1], 0.34)
    if kind == "bobtail":
        a = BOBTAIL_A.get(key)
        if not a:
            return None
        with Image.open(os.path.join(ASSETS, fname + ".png")) as im:
            bbox = im.convert("RGBA").getbbox()
        if not bbox:
            return None
        bx, by, bx2, by2 = bbox
        bw, bh = bx2 - bx, by2 - by
        pt = a["front"]["r"]
        cx = (bx + pt[0] * bw) / W
        cy = (by + pt[1] * bh) / H
        return (min(0.84, cx + 0.28), cy, 0.30)
    # full-rig
    if key in RIGID_A:
        a = RIGID_A[key]
        cx = a["front"]["r"][0] / 92.0
        cy = a["front"]["r"][1] / 150.0
        return (min(0.84, cx + 0.28), cy, 0.30)
    a = TRUCK_A.get(key)
    if not a:
        return None
    tier = tier_of(name)
    smoke = "SMOKE" in name
    cab_rec = ("GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES" if smoke else
               "GOOGLE_NAV_MARKER_CAB_IMAGES") + tier
    if key not in records.get(cab_rec, {}):
        cab_rec = "GOOGLE_NAV_MARKER_CAB_IMAGES" + tier
    cab_f = piece_frac(name, cab_rec, key, size)
    if cab_f is None:
        return None
    cf = a["cabFront"]
    cx = min(0.84, cf["r"][0] + 0.26)
    cy = cf["r"][1] * cab_f
    return (cx, cy, 0.30)


# ---- the arrow drawing (mirrors components/TurnArrow95.tsx) --
ARROW_PTS = [(18, 44), (62, 44), (62, 24), (104, 60),
             (62, 96), (62, 76), (18, 76)]
LENS_STOPS = [
    (0.0, (166, 244, 197)),
    (0.38, (50, 213, 131)),
    (0.74, (18, 183, 106)),
    (1.0, (3, 152, 85)),
]


def lens_color(t):
    for i in range(len(LENS_STOPS) - 1):
        t0, c0 = LENS_STOPS[i]
        t1, c1 = LENS_STOPS[i + 1]
        if t <= t1:
            f = 0.0 if t1 == t0 else (t - t0) / (t1 - t0)
            return tuple(
                int(c0[k] + (c1[k] - c0[k]) * f) for k in range(3)
            )
    return LENS_STOPS[-1][1]


_SPRITE_CACHE = {}


def arrow_sprite(w_px):
    """The arrow (pointing RIGHT) as an RGBA sprite w_px wide
    (square), drawn at 4x supersample."""
    cache_key = int(round(w_px))
    if cache_key in _SPRITE_CACHE:
        return _SPRITE_CACHE[cache_key].copy()
    SS = 4
    S = max(8, int(round(w_px))) * SS
    # Lens gradient: radial from (42%, 38%) of the box.
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    dx = (xx - 0.42 * S) / (0.75 * S)
    dy = (yy - 0.38 * S) / (0.75 * S)
    dist = np.sqrt(dx * dx + dy * dy)
    grad = np.zeros((S, S, 3), dtype=np.uint8)
    for k in range(3):
        chan = np.zeros((S, S), dtype=np.float32)
        for i in range(len(LENS_STOPS) - 1):
            t0, c0 = LENS_STOPS[i]
            t1, c1 = LENS_STOPS[i + 1]
            m = (dist >= t0) & (dist <= t1)
            f = np.zeros((S, S), dtype=np.float32)
            f[m] = (dist[m] - t0) / max(1e-6, t1 - t0)
            chan[m] = c0[k] + (c1[k] - c0[k]) * f[m]
        chan[dist > 1.0] = LENS_STOPS[-1][1][k]
        grad[:, :, k] = chan.astype(np.uint8)
    lens = Image.fromarray(grad, "RGB").convert("RGBA")
    # Arrow mask.
    mask = Image.new("L", (S, S), 0)
    md = ImageDraw.Draw(mask)
    pts = [(x / 120.0 * S, y / 120.0 * S) for (x, y) in ARROW_PTS]
    md.polygon(pts, fill=255)
    # Bloom halo: soft green radial under everything.
    bloom = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    bd = (np.clip(1.0 - np.sqrt(((xx - 0.51 * S) / (0.55 * S)) ** 2 +
                                ((yy - 0.5 * S) / (0.47 * S)) ** 2), 0, 1) ** 2)
    barr = np.zeros((S, S, 4), dtype=np.uint8)
    barr[:, :, 0] = 34
    barr[:, :, 1] = 197
    barr[:, :, 2] = 94
    barr[:, :, 3] = (bd * 130).astype(np.uint8)
    bloom = Image.fromarray(barr, "RGBA")
    out = bloom
    # Bezel rim.
    bez = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(bez).polygon(pts, outline=(6, 78, 59, 255),
                                width=max(2, int(0.055 * S)))
    out.alpha_composite(bez)
    # Lens clipped to the arrow.
    lens.putalpha(mask)
    out.alpha_composite(lens)
    # LED dots + gloss, clipped.
    deco = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    dd = ImageDraw.Draw(deco)
    r = 0.026 * S
    for row in range(5):
        cy = (36 + row * 12) / 120.0 * S
        for col in range(7):
            cx = (28 + col * 11 + (5 if row % 2 else 0)) / 120.0 * S
            dd.ellipse([cx - r, cy - r, cx + r, cy + r],
                       fill=(236, 253, 243, 110))
    dd.ellipse([0.06 * S, 0.02 * S, 0.78 * S, 0.36 * S],
               fill=(255, 255, 255, 66))
    deco.putalpha(Image.composite(deco.getchannel("A"),
                                  Image.new("L", (S, S), 0),
                                  mask))
    out.alpha_composite(deco)
    out = out.resize((max(8, int(round(w_px))),) * 2, Image.LANCZOS)
    _SPRITE_CACHE[cache_key] = out
    return out.copy()


def bake(fname, spot):
    cx_f, cy_f, w_f = spot
    outs = []
    for suffix in ("", "@2x", "@3x"):
        path = os.path.join(ASSETS, fname + suffix + ".png")
        if not os.path.exists(path):
            continue
        scale = 1 if suffix == "" else int(suffix[1])
        with Image.open(path) as im:
            W, H = im.size
        for side in ("l", "r"):
            canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            aw = w_f * W
            cx = cx_f * W if side == "r" else W - cx_f * W
            cy = cy_f * H
            spr = arrow_sprite(aw)
            if side == "l":
                spr = spr.transpose(Image.FLIP_LEFT_RIGHT)
            canvas.alpha_composite(
                spr, (int(round(cx - aw / 2)), int(round(cy - aw / 2))))
            out_name = fname + "-arrow" + side + suffix + ".png"
            canvas.save(os.path.join(ASSETS, out_name))
            outs.append(out_name)
    return outs


manifest = {"baked": {}, "skipped": []}
generated = set()  # (fname, side)
for name in ARROW_FAMILIES:
    for key, fname in records[name].items():
        spot = arrow_spot(name, key, fname)
        if spot is None:
            manifest["skipped"].append(
                {"record": name, "key": key, "file": fname,
                 "why": "no anchors / pacman"})
            continue
        bake(fname, spot)
        generated.add((fname, "l"))
        generated.add((fname, "r"))
        manifest["baked"][f"{name}:{key}"] = True
print("arrow families:", len(ARROW_FAMILIES),
      " baked filesets:", len(generated) // 2,
      " skipped:", len(manifest["skipped"]))

# ---- TS transform: records ------------------------------------
blocks = []
for m in RECORD_RE.finditer(src):
    name = m.group(1)
    if name not in ARROW_FAMILIES:
        continue
    for side, sfx in (("l", "_ARROWL"), ("r", "_ARROWR")):
        text = m.group(0)
        text = text.replace("const " + name, "const " + name + sfx, 1)

        def sub_path(em, side=side):
            fname = em.group(3)
            if (fname, side) in generated:
                return em.group(0).replace(
                    fname + ".png", fname + "-arrow" + side + ".png")
            return em.group(0)

        text = ENTRY_RE.sub(sub_path, text)
        blocks.append(text)

SELECTORS = [
    "googleNavMarkerImage",
    "googleNavMarkerCabImage",
    "googleNavMarkerBobtailImage",
]
RECORD_IDS = sorted(ARROW_FAMILIES, key=len, reverse=True)
sel_blocks = []
for fn in SELECTORS:
    m = re.search(r"export function " + fn + r"\(", src)
    if not m:
        raise SystemExit(f"selector {fn} not found")
    start = m.start()
    end = src.index("\n}\n", start) + 3
    body = src[start:end]
    for side, sfx in (("l", "ArrowL"), ("r", "ArrowR")):
        t = body
        for rid in RECORD_IDS:
            t = re.sub(re.escape(rid) + r"(?![A-Z0-9_])",
                       rid + ("_ARROWL" if side == "l" else "_ARROWR"), t)
        t = t.replace("export function " + fn, "function " + fn + sfx, 1)
        sel_blocks.append(t)
    sig_line = re.search(
        r"export function " + fn + r"\((.*?)\)", body, re.DOTALL)
    raw_params = sig_line.group(1)
    param_decls = []
    param_names = []
    for chunk in raw_params.split(","):
        chunk = chunk.strip()
        if not chunk:
            continue
        param_decls.append(chunk)
        param_names.append(
            re.split(r"[:=\s]", chunk, maxsplit=1)[0].strip())
    ret = re.search(r"\)\s*:\s*([^\{]+)\{", body, re.DOTALL)
    ret_s = (": " + ret.group(1).strip()) if ret else ""
    sel_blocks.append(
        f"export function {fn}Arrow95(\n  "
        + ",\n  ".join(param_decls)
        + ",\n  side: 'left' | 'right',\n)"
        + ret_s + " {\n"
        f"  return side === 'left'\n"
        f"    ? {fn}ArrowL({', '.join(param_names)})\n"
        f"    : {fn}ArrowR({', '.join(param_names)});\n"
        f"}}\n"
    )

header = """/* Build #95 (item 2): TURN-ARROW twins of the Google nav
 * marker records + selectors — arrow-only canvases
 * (-arrowl / -arrowr) carrying the green LED turn arrow
 * beside the front lamp on the named side, baked by
 * hidden_files/gen_arrow95.py. The Google display overlays
 * the arrow marker on the base marker while the signal
 * window is live and the blink phase is on. Replaces the
 * #94 Sig glow families (deleted). Generated — do not
 * hand-edit; re-run the generator instead. */
/* eslint-disable @typescript-eslint/no-require-imports */
"""
out = header + "\n" + "\n".join(blocks)
out += "\n/* eslint-enable @typescript-eslint/no-require-imports */\n\n"
out += "/* Per-side selector copies + side-dispatch wrappers. */\n"
out += "\n".join(sel_blocks)
with open(os.path.join(REPO, "hidden_files/arrow95-records.ts.txt"),
          "w") as f:
    f.write(out)
with open(os.path.join(REPO, "hidden_files/arrow95-manifest.json"),
          "w") as f:
    json.dump(manifest, f, indent=1)
print("TS block bytes:", len(out))
