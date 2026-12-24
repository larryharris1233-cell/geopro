#!/usr/bin/env python3
# Build #105 (items 8+9): RE-BAKE the `-lights` twins with the
# tail treatment WALKED BACK — Austin's #104 road test
# (Dec 22, 2026): the tail lights now read TOO bright (the
# #99 strengthening overshot). Same anchors, same composition,
# same filenames; head stamps byte-identical parameters. Tail
# stamps only, between the #98 and #99 bakes: halo x2.2 at
# peak 90 (was x2.6/110) under a main stamp at x1.6, peak 235
# (was x2.0/255), core fraction 0.22, core peak 245.
#
# AND: bake a second family, `-brake` twins — the same icons
# with the tail stamps HOT (halo x3.0 peak 130, main x2.4
# peak 255, core 0.30/255) — for Build #105 item 9: while the
# truck is shedding speed, map.tsx swaps the lit icons for
# the brake twins and the tail lights visibly flare; steady
# or accelerating, it swaps back. Head stamps identical in
# both families. All stamps stay centered on the art's own
# measured taillight positions (the #91 rule stands: no drawn
# floating lamp rows).
#
# This generator also re-emits the LIGHTS records/selectors
# block (now including the #105 MID families) AND the new
# BRAKE records + *Brake selectors, and splices both into
# constants/navOptions.ts in place of the old LIGHTS block.
#
# Original #98 header follows in the docstring below.
"""Build #98 (item 4): RE-BAKE the `-lights` twins with the
TAIL stamps strengthened — Austin's #96/#97 road test: "I want
to see more of the tail lights on each and every truck. We're
unable to see the tail lights right now." Same anchors, same
composition, same filenames as the #95 bake (gen_lights95.py,
kept as the base of this fork); head stamps byte-identical
parameters, tail stamps only: diameter x1.45, peak alpha
172 -> 235 (the white-hot core scales with the diameter).

Original #95 header follows.

Build #95 (items 2+3, Google display): RE-BAKE the `-lights`
twins at the RE-MEASURED lamp anchors, and RETIRE the #94
turn-signal glow twins.

Item 3: the #94 road test failed the headlight glows
fleet-wide (they sat on the smokestack tips — the #89 detector
had latched onto bright non-lamp features). The anchor tables
in constants/navOptions.ts were re-measured on the art's
actual lamps (roof clearance-marker rows, visor rows, taillight
clusters — hidden_files/assemble_anchors95.py +
anchors95.json, verified on contact sheets). This generator is
the #94 bake with the new tables: identical composition math,
identical stamp rendering.

Item 2: the lamp-blink turn signal is replaced by the green
LED arrow (drawn live on MapLibre; baked -arrowl/-arrowr twins
for Google by gen_arrow95.py). The #94 amendment #2 SIG
families (-sigl/-sigr files + their records/selectors) are
removed: this script deletes every *-sigl.png / *-sigr.png
file; the records/selectors come out of navOptions.ts in the
same splice that installs the new LIGHTS block.

Outputs:
- assets/markers-nav/*-lights.png (+ @2x/@3x), re-baked
- hidden_files/lights99-records.ts.txt — the LIGHTS records +
  *Lit selector functions for navOptions.ts
- hidden_files/lights98-manifest.json — baked/skipped/deleted
"""
import json
import math
import os
import re
import sys

from PIL import Image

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
    # Entries are keyed by make at the top level; pairs live one
    # level down. Walk make headers, then pairs until the next.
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
print("anchors: truck", len(TRUCK_A), "rigid", len(RIGID_A),
      "bobtail", len(BOBTAIL_A))

# ---- marker records -------------------------------------------------
RECORD_RE = re.compile(
    r"export const (GOOGLE_NAV_MARKER_[A-Z0-9_]+)[^=]*= \{(.*?)\n\};",
    re.DOTALL,
)
ENTRY_RE = re.compile(
    r"(?:'([^']+)'|(\w[\w-]*)): require\('\.\./assets/markers-nav/([^']+)\.png'\)"
)

records = {}  # name -> {key: filename-without-.png}
for m in RECORD_RE.finditer(src):
    name = m.group(1)
    if name.endswith(("_LIGHTS", "_LIT", "_SIGL", "_SIGR",
                      "_ARROWL", "_ARROWR", "_BRAKE")):
        # Generated families are OUTPUT, never sources
        # (re-parsing them produced recursive twins). Build
        # #98: the _ARROWL/_ARROWR families (the #96 turn-arrow
        # twins, gen_arrow96.py) join the exclusion — the #95
        # generator predates them, and a first #98 run baked
        # spurious arrow -lights twins before this caught it;
        # those files were deleted and the bake re-run clean.
        continue
    entries = {}
    for e in ENTRY_RE.finditer(m.group(2)):
        key = e.group(1) or e.group(2)
        entries[key] = e.group(3)
    records[name] = entries
print("records parsed:", len(records))


def tier_of(name, kind):
    """kind: 'full' | 'cab' | 'trailer' | 'trailer2' | 'cabsmoke'"""
    n = name
    for pre in (
        "GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES",
        "GOOGLE_NAV_MARKER_CAB_IMAGES",
        "GOOGLE_NAV_MARKER_TRAILER2_IMAGES",
        "GOOGLE_NAV_MARKER_TRAILER_IMAGES",
        "GOOGLE_NAV_MARKER_SMOKE_IMAGES",
        "GOOGLE_NAV_MARKER_IMAGES",
    ):
        if n.startswith(pre):
            return n[len(pre):]
    return ""


def classify(name):
    if name == "GOOGLE_NAV_MARKER_WRECKER_FLASH_IMAGES":
        return "wreckerflash"
    if "BOBTAIL" in name:
        return "bobtail"
    if "TRAILER2" in name:
        return "trailer2"
    if "TRAILER" in name:
        return "trailer"
    if "CAB" in name:
        return "cab"
    return "full"


def img_size(fname):
    p = os.path.join(ASSETS, fname + ".png")
    if not os.path.exists(p):
        return None
    with Image.open(p) as im:
        return im.size


def piece_frac(full_name, piece_record, key, full_size):
    """Height fraction the piece canvas occupies in the composed
    full-rig canvas of the same tier, measured from the files."""
    fname = records.get(piece_record, {}).get(key)
    if not fname or not full_size:
        return None
    sz = img_size(fname)
    if not sz:
        return None
    return sz[1] / full_size[1]


HEAD_RGB = (255, 206, 132)
HEAD_CORE = (255, 246, 220)
TAIL_RGB = (255, 64, 52)
TAIL_CORE = (255, 128, 116)


def stamp(img, cx, cy, diameter, rgb, core_rgb, peak=172,
          core_frac=0.19, core_peak=238):
    r = diameter / 2.0
    size = max(2, int(math.ceil(diameter)))
    stamp_img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = stamp_img.load()
    for y in range(size):
        for x in range(size):
            d = math.hypot(x + 0.5 - r, y + 0.5 - r) / r
            if d >= 1.0:
                continue
            a = int(peak * (1.0 - d) ** 1.7)
            px[x, y] = (rgb[0], rgb[1], rgb[2], a)
    img.alpha_composite(stamp_img, (int(round(cx - r)), int(round(cy - r))))
    # White-hot core.
    cr = diameter * core_frac
    csize = max(2, int(math.ceil(diameter * core_frac * 2)))
    core = Image.new("RGBA", (csize, csize), (0, 0, 0, 0))
    cpx = core.load()
    for y in range(csize):
        for x in range(csize):
            d = math.hypot(x + 0.5 - csize / 2.0, y + 0.5 - csize / 2.0) / cr
            if d >= 1.0:
                continue
            a = int(core_peak * (1.0 - d) ** 1.15)
            cpx[x, y] = (core_rgb[0], core_rgb[1], core_rgb[2], a)
    img.alpha_composite(
        core, (int(round(cx - csize / 2.0)), int(round(cy - csize / 2.0)))
    )


def bake(fname, lamps):
    """lamps: list of (x_px, y_px, diameter_px, kind, side) on
    the 1x canvas; densities scale linearly. Writes BOTH the
    `-lights` twin (Build #105 item 8: tails walked back) and
    the `-brake` twin (item 9: tails hot) per density."""
    outs = []
    for suffix in ("", "@2x", "@3x"):
        path = os.path.join(ASSETS, fname + suffix + ".png")
        if not os.path.exists(path):
            continue
        scale = 1 if suffix == "" else int(suffix[1])
        with Image.open(path) as im:
            base = im.convert("RGBA")
        for mode, tail_params in (
            # (halo_mult, halo_peak, main_mult, main_peak,
            #  core_frac, core_peak)
            ("lights", (2.2, 90, 1.6, 235, 0.22, 245)),
            ("brake", (3.0, 130, 2.4, 255, 0.30, 255)),
        ):
            img = base.copy()
            (hm, hp, mm, mp, cf, cp) = tail_params
            for (x, y, dia, kind, _side) in lamps:
                if kind == "head":
                    stamp(img, x * scale, y * scale, dia * scale,
                          HEAD_RGB, HEAD_CORE)
                else:
                    stamp(img, x * scale, y * scale,
                          dia * scale * hm,
                          TAIL_RGB, TAIL_CORE, peak=hp)
                    stamp(img, x * scale, y * scale,
                          dia * scale * mm,
                          TAIL_RGB, TAIL_CORE, peak=mp,
                          core_frac=cf, core_peak=cp)
            out_name = fname + "-" + mode + suffix + ".png"
            img.save(os.path.join(ASSETS, out_name))
            outs.append(out_name)
    return outs


manifest = {"baked": {}, "skipped": []}
generated_files = set()  # logical names (no density) that got a twin


def lamps_for(name, key, fname):
    """Return (lamps, note). Lamps are in 1x px of this file."""
    kind = classify(name)
    size = img_size(fname)
    if not size:
        return None, "file missing"
    W, H = size
    if key == "pacman":
        return None, "pac-man: lightless by design"
    if kind == "cab":
        a = TRUCK_A.get(key, {}).get("cabFront")
        if not a:
            return None, "no cabFront anchors"
        dia = 0.17 * W
        return ([(a["l"][0] * W, a["l"][1] * H, dia, "head", "l"),
                 (a["r"][0] * W, a["r"][1] * H, dia, "head", "r")], "")
    if kind == "trailer":
        a = TRUCK_A.get(key, {}).get("trailerRear")
        if not a:
            return None, "no trailerRear anchors"
        dia = 0.145 * W
        return ([(a["l"][0] * W, a["l"][1] * H, dia, "tail", "l"),
                 (a["r"][0] * W, a["r"][1] * H, dia, "tail", "r")], "")
    if kind == "trailer2":
        a = TRUCK_A.get(key, {}).get("trailer2Rear")
        if not a:
            return None, "no trailer2Rear anchors"
        dia = 0.145 * W
        return ([(a["l"][0] * W, a["l"][1] * H, dia, "tail", "l"),
                 (a["r"][0] * W, a["r"][1] * H, dia, "tail", "r")], "")
    if kind == "bobtail":
        a = BOBTAIL_A.get(key)
        if not a:
            return None, "no bobtail anchors"
        with Image.open(os.path.join(ASSETS, fname + ".png")) as im:
            bbox = im.convert("RGBA").getbbox()
        if not bbox:
            return None, "empty art"
        bx, by, bx2, by2 = bbox
        bw, bh = bx2 - bx, by2 - by
        lamps = []
        for pt, k2, sd in ((a["front"]["l"], "head", "l"),
                           (a["front"]["r"], "head", "r"),
                           (a["rear"]["l"], "tail", "l"),
                           (a["rear"]["r"], "tail", "r")):
            lamps.append((bx + pt[0] * bw, by + pt[1] * bh,
                          (0.17 if k2 == "head" else 0.15) * W, k2, sd))
        return (lamps, "")
    # full-rig + wrecker flash
    if key in RIGID_A:
        a = RIGID_A[key]
        sx, sy = W / 92.0, H / 150.0
        return ([
            (a["front"]["l"][0] * sx, a["front"]["l"][1] * sy, 0.16 * W, "head", "l"),
            (a["front"]["r"][0] * sx, a["front"]["r"][1] * sy, 0.16 * W, "head", "r"),
            (a["rear"]["l"][0] * sx, a["rear"]["l"][1] * sy, 0.145 * W, "tail", "l"),
            (a["rear"]["r"][0] * sx, a["rear"]["r"][1] * sy, 0.145 * W, "tail", "r"),
        ], "")
    a = TRUCK_A.get(key)
    if not a:
        return None, "no anchors for make"
    tier = tier_of(name, "full")
    smoke = "SMOKE" in name
    cab_rec = ("GOOGLE_NAV_MARKER_CAB_SMOKE_IMAGES" if smoke else
               "GOOGLE_NAV_MARKER_CAB_IMAGES") + tier
    if key not in records.get(cab_rec, {}):
        cab_rec = "GOOGLE_NAV_MARKER_CAB_IMAGES" + tier
    tr_rec = "GOOGLE_NAV_MARKER_TRAILER_IMAGES" + tier
    t2_rec = "GOOGLE_NAV_MARKER_TRAILER2_IMAGES" + tier
    cab_f = piece_frac(name, cab_rec, key, size)
    tr_f = piece_frac(name, tr_rec, key, size)
    if cab_f is None or tr_f is None:
        return None, "piece files missing for composition math"
    lamps = []
    cf = a["cabFront"]
    for pt, sd in ((cf["l"], "l"), (cf["r"], "r")):
        lamps.append((pt[0] * W, pt[1] * cab_f * H, 0.155 * W, "head", sd))
    t2 = a.get("trailer2Rear")
    t2_f = piece_frac(name, t2_rec, key, size) if t2 else None
    if t2 and t2_f:
        for pt, sd in ((t2["l"], "l"), (t2["r"], "r")):
            lamps.append((pt[0] * W, (cab_f + tr_f + pt[1] * t2_f) * H,
                          0.135 * W, "tail", sd))
    else:
        tr = a["trailerRear"]
        for pt, sd in ((tr["l"], "l"), (tr["r"], "r")):
            lamps.append((pt[0] * W, (cab_f + pt[1] * tr_f) * H,
                          0.135 * W, "tail", sd))
    return (lamps, "")


for name, entries in records.items():
    if name == "GOOGLE_NAV_MARKER_WRECKER_FLASH_IMAGES":
        continue  # nested record — handled below by filename
    for key, fname in entries.items():
        lamps, note = lamps_for(name, key, fname)
        if lamps is None:
            manifest["skipped"].append(
                {"record": name, "key": key, "file": fname, "why": note})
            continue
        outs = bake(fname, lamps)
        generated_files.add(fname)
        manifest["baked"][f"{name}:{key}"] = outs

# The wrecker flash record is nested ({tier: {plain, smoke}}), so
# the flat entry parse above can't key it. Bake its six files by
# name with the wrecker's rigid anchors (head/tail only — the
# amber bar glows are already baked into these by
# gen_markers_nav83.py; the #94 flash swap only needs the lamp
# twins to match the other lit icons).
for fname in (
    "wrecker-flash", "wrecker-flash-small", "wrecker-flash-tiny",
    "wrecker-flash-smoke", "wrecker-flash-smoke-small",
    "wrecker-flash-smoke-tiny",
):
    size = img_size(fname)
    if not size:
        manifest["skipped"].append({
            "record": "GOOGLE_NAV_MARKER_WRECKER_FLASH_IMAGES",
            "key": "wrecker", "file": fname, "why": "file missing"})
        continue
    W, H = size
    a = RIGID_A["wrecker"]
    sx, sy = W / 92.0, H / 150.0
    lamps = [
        (a["front"]["l"][0] * sx, a["front"]["l"][1] * sy, 0.16 * W, "head", "l"),
        (a["front"]["r"][0] * sx, a["front"]["r"][1] * sy, 0.16 * W, "head", "r"),
        (a["rear"]["l"][0] * sx, a["rear"]["l"][1] * sy, 0.145 * W, "tail", "l"),
        (a["rear"]["r"][0] * sx, a["rear"]["r"][1] * sy, 0.145 * W, "tail", "r"),
    ]
    outs = bake(fname, lamps)
    generated_files.add(fname)
    manifest["baked"][f"WRECKER_FLASH:{fname}"] = outs

print("baked logical icons:", len(generated_files),
      " skipped:", len(manifest["skipped"]))

# ---- TS transform: records ------------------------------------------
blocks = []
for m in RECORD_RE.finditer(src):
    name = m.group(1)
    if name.endswith(("_LIGHTS", "_LIT", "_SIGL", "_SIGR",
                      "_ARROWL", "_ARROWR", "_BRAKE")):
        # Generated families are OUTPUT, never sources
        # (re-parsing them produced recursive twins).
        continue
    text = m.group(0)
    text = text.replace(
        "const " + name, "const " + name + "_LIGHTS", 1)

    def sub_path(em):
        key = em.group(1) or em.group(2)
        fname = em.group(3)
        if fname in generated_files:
            return em.group(0).replace(fname + ".png",
                                       fname + "-lights.png")
        return em.group(0)

    text = ENTRY_RE.sub(sub_path, text)
    blocks.append(text)

# ---- TS transform: selectors ----------------------------------------
SELECTORS = [
    "googleNavMarkerImage",
    "googleNavMarkerSmokeImage",
    "googleNavMarkerCabImage",
    "googleNavMarkerCabSmokeImage",
    "googleNavMarkerTrailerImage",
    "googleNavMarkerTrailer2Image",
    "googleNavMarkerBobtailImage",
    "googleNavMarkerWreckerFlashImage",
]
RECORD_IDS = sorted(records.keys(), key=len, reverse=True)

sel_blocks = []
for fn in SELECTORS:
    m = re.search(
        r"export function " + fn + r"\(", src)
    if not m:
        raise SystemExit(f"selector {fn} not found")
    start = m.start()
    # Function ends at the first '\n}\n' after start.
    end = src.index("\n}\n", start) + 3
    text = src[start:end]
    for rid in RECORD_IDS:
        # Boundary-aware: GOOGLE_NAV_MARKER_IMAGES is a prefix of
        # ..._IMAGES_BIG_TINY — a plain replace would suffix the
        # already-transformed longer names a second time.
        text = re.sub(
            re.escape(rid) + r"(?![A-Z0-9_])", rid + "_LIGHTS", text)
    text = text.replace(
        "export function " + fn, "export function " + fn + "Lit", 1)
    sel_blocks.append(text)

header = """/* Build #94 (items 1+2): LIGHTS twins of the Google nav
 * marker records + selectors above — same keys, same fallback
 * chains, but every icon with measured lamp anchors points at
 * its `-lights` twin (head/taillight glows baked onto the art's
 * own lamp positions by hidden_files/gen_lights105.py; the
 * tail treatment was walked back a step in #105 item 8).
 * Entries without anchors (Pac-Man) keep the plain path.
 * Generated — do not hand-edit; re-run the generator instead. */
/* eslint-disable @typescript-eslint/no-require-imports */
"""
out = header + "\n" + "\n".join(blocks) + "\n/* eslint-enable @typescript-eslint/no-require-imports */\n\n"
out += "/* *Lit selectors — identical chains over the LIGHTS records. */\n"
out += "\n".join(sel_blocks)

# ---- BRAKE block (Build #105, item 9) ------------------------------
# Records: the LIGHTS record blocks with the family renamed to
# _BRAKE and every icon path pointed at its `-brake` twin.
brake_blocks = []
for text in blocks:
    t = re.sub(r"(GOOGLE_NAV_MARKER_[A-Z0-9_]+)_LIGHTS(?![A-Z0-9_])",
               r"\1_BRAKE", text)
    t = t.replace("-lights.png", "-brake.png")
    t = t.replace("const GOOGLE", "const GOOGLE", 1)
    brake_blocks.append(t)

# Selectors: the *Lit clones with record ids swapped to the
# _BRAKE records and the function suffix Lit -> Brake.
brake_sel_blocks = []
for text in sel_blocks:
    t = text
    for rid in RECORD_IDS:
        t = re.sub(
            re.escape(rid) + r"_LIGHTS(?![A-Z0-9_])",
            rid + "_BRAKE", t)
    t = re.sub(r"(googleNavMarker\w+)Lit\(", r"\1Brake(", t)
    brake_sel_blocks.append(t)

brake_header = """/* Build #105 (item 9): BRAKE twins of the LIGHTS records
 * above — identical chains, but every icon points at its
 * `-brake` twin (same anchors; the tail stamps baked HOT by
 * hidden_files/gen_lights105.py). map.tsx swaps Lit -> Brake
 * while the truck is shedding speed, so the tail lights
 * flare under braking and settle back when it stops.
 * Generated — do not hand-edit; re-run the generator. */
/* eslint-disable @typescript-eslint/no-require-imports */
"""
brake_out = brake_header + "\n" + "\n".join(brake_blocks)
brake_out += "\n/* eslint-enable @typescript-eslint/no-require-imports */\n\n"
brake_out += "/* *Brake selectors — identical chains over the BRAKE records. */\n"
brake_out += "\n".join(brake_sel_blocks)

full_out = out + "\n" + brake_out

# ---- Splice into navOptions.ts -------------------------------------
start = src.index("/* Build #94 (items 1+2): LIGHTS twins")
wstart = src.index("export function googleNavMarkerWreckerFlashImageLit(")
wend = src.index("\n}\n", wstart) + 3
new_src = src[:start] + full_out + src[wend:]
with open(NAV, "w") as f:
    f.write(new_src)
print("spliced navOptions.ts: replaced", wend - start,
      "bytes with", len(full_out))

with open(os.path.join(REPO, "hidden_files/lights105-records.ts.txt"),
          "w") as f:
    f.write(full_out)
with open(os.path.join(REPO, "hidden_files/lights105-manifest.json"),
          "w") as f:
    json.dump(manifest, f, indent=1)
print("TS block bytes:", len(full_out))
skips = {}
for sk in manifest["skipped"]:
    skips.setdefault(sk["why"], 0)
    skips[sk["why"]] += 1
print("skip reasons:", skips)
