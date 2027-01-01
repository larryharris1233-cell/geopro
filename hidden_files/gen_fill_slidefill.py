#!/usr/bin/env python3
"""SLIDE + FRAME FILL step (Dec 27, 2026) — frame fill
generator.

Austin approved the fifth wheel slide + frame fill
(Dec 27, 2026, 11:37 AM CT): the pin slides rearward
per rig (TRUCK_SLIDE_FRAC in constants/vehicles.ts) and
the band that opens behind the cab gets FRAME — rails
and hardware drawn into the TRACTOR (cab) layer, so
straight ahead the middle reads as an extended frame
like the stretched show trucks in his Dec 27, 11:39 AM
reference (long exposed frame rails carrying the fifth
wheel), not bare ground.

Rules (the brief's, kept exactly):
  - tractor-side art only: ONLY assets/trucks/split/
    top-<make>-cab.png changes. Trailer layers, lamp
    layers, unsplit art, bobtails, the Wrecker: untouched.
  - the fill paints ONLY pixels that are transparent in
    the cab layer and in BOTH split lamp layers (it can
    never cover an existing lamp pixel); every original
    cab pixel survives unchanged (cab = original ∪ fill).
  - style per rig: dark steel (the rig's own dark tone
    desaturated to steel), two rails with web shading,
    edge lines and bolt rows + crossmember rungs + the
    fifth-wheel plate's front shoulder low in the
    window, air between the rails like a real frame.
    No lamps in the fill, ever.
  - THE SWING CLIP: the trailer's front face, swinging
    ±35° about the moved pin, sweeps a diagonal swath
    across the foot of the window — the same wall every
    option in this saga has hit. Fill placed there would
    be drawn OVER the swinging trailer face (the cab
    layer draws on top), the cut-in-half look in a new
    place. So the drawn design is clipped to the region
    the trailer NEVER sweeps (computed from the shipped
    masks at the same 0.5° steps the checker uses): the
    rails run from the cab down to exactly where the
    trailer's swing begins, and the swing strip at the
    window's foot stays open — measured per rig and
    recorded in slidefill_work/fill.json (window height,
    fill coverage, strip height at the centerline). With
    the clip, the shipped-file sweep stays ZERO across
    the whole driving range with the fill in place —
    verified per rig before the file is written.

Run from the project root:
  python3 hidden_files/gen_fill_slidefill.py [--dry]
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HF = os.path.expanduser("~/workspace/goals/geopro-trucker-app/hidden_files")
OUT = os.path.join(HF, "slidefill_work")
os.makedirs(OUT, exist_ok=True)
EXT = json.load(open(os.path.join(HF, "precise_work/extension.json")))
SLIDE10 = json.load(open(os.path.join(HF, "slide_work/sweep-slide.json")))
SLIDEEXT = json.load(open(os.path.join(OUT, "sweep-slide-ext.json")))
RIGS = list(EXT.keys())
DRY = "--dry" in sys.argv

FINAL_SLIDE = {}
for m in RIGS:
    if m in SLIDEEXT and SLIDEEXT[m].get("leastSlidePx"):
        FINAL_SLIDE[m] = SLIDEEXT[m]["leastSlidePx"]
    else:
        FINAL_SLIDE[m] = SLIDE10[m]["slidePx"]

TUCK = 34          # rails reach this far up behind the cab's rear
BAND = 46          # centerline half-band for the window measure


def load_rgba(path):
    return np.array(Image.open(path).convert("RGBA"))


def window(mask, cx, cy, half):
    h, w = mask.shape
    out = np.zeros((2 * half, 2 * half), dtype=np.uint8)
    x0, x1 = max(0, cx - half), min(w, cx + half)
    y0, y1 = max(0, cy - half), min(h, cy + half)
    out[y0 - cy + half:y1 - cy + half, x0 - cx + half:x1 - cx + half] = mask[y0:y1, x0:x1]
    return out


def unwindow(win, cx, cy, half, shape):
    h, w = shape
    out = np.zeros((h, w), dtype=bool)
    x0, x1 = max(0, cx - half), min(w, cx + half)
    y0, y1 = max(0, cy - half), min(h, cy + half)
    out[y0:y1, x0:x1] = win[y0 - cy + half:y1 - cy + half, x0 - cx + half:x1 - cx + half]
    return out


def rotate_mask(win, angle_deg):
    img = Image.fromarray(win, "L")
    rot = img.rotate(angle_deg, resample=Image.BILINEAR, center=None)
    return np.array(rot) >= 128


def shifted(mask, dy):
    out = np.zeros_like(mask)
    out[dy:] = mask[: mask.shape[0] - dy]
    return out


def angles(amax, step):
    n = int(round(2 * amax / step))
    return [-amax + i * step for i in range(n + 1)]


def draw_design(cab_rgba, lamp_block, win_top, rail_bot, cx, W, H, spine_hw=None):
    """The full design (two rails + crossmembers + the
    fifth-wheel plate's front shoulder) as a mask +
    colored image, BEFORE the swing clip. No deck: on a
    real stretched frame you see two rails with air
    between them — v1's solid board read as a cape, not
    hardware (caught on the first renders, Dec 27)."""
    img = Image.fromarray(cab_rgba.copy())
    d = ImageDraw.Draw(img)
    # --- steel: the rig's own dark tone, desaturated to
    # steel (a red truck's frame is still dark steel, not
    # red), with a floor so it never reads as a black hole.
    zone = cab_rgba[max(0, win_top - 170):max(0, win_top - 8), :, :]
    px = zone.reshape(-1, 4)
    px = px[(px[:, 3] >= 200)]
    lum = px[:, :3].max(axis=1)
    dark = px[lum < 100]
    if len(dark) >= 200:
        base = np.median(dark[:, :3], axis=0)
    else:
        base = np.array([52.0, 54.0, 58.0])
    gray = float(np.mean(base))
    steel = base * 0.18 + gray * 0.82          # mostly gray, a hint of the rig
    steel = np.clip(steel, 46, 96)             # steel range, never a hole
    rail_rgb = tuple(int(v) for v in steel)
    dark_rgb = tuple(int(v * 0.72) for v in steel)
    lite_rgb = tuple(int(min(215, v * 1.65 + 14)) for v in steel)
    edge_rgb = tuple(int(min(235, v * 2.0 + 22)) for v in steel)

    rail_off = int(round(0.16 * W))
    rail_w = max(12, int(round(0.055 * W)))
    x0l, x1l = cx - rail_off - rail_w // 2, cx - rail_off + (rail_w - rail_w // 2)
    x0r, x1r = cx + rail_off - rail_w // 2, cx + rail_off + (rail_w - rail_w // 2)
    top = max(0, win_top - TUCK)
    win_h = rail_bot - win_top

    # crossmembers first (the rails draw over their ends):
    # dark bars spanning rail center to rail center, with
    # a lighter top edge — the ladder-frame rungs.
    cm_h = max(10, int(round(0.014 * H)))
    fracs = [0.5] if win_h < 120 else [0.28, 0.58]
    for f in fracs:
        cy0 = int(win_top + f * win_h)
        d.rectangle([cx - rail_off, cy0, cx + rail_off, cy0 + cm_h - 1],
                    fill=dark_rgb + (255,))
        d.line([cx - rail_off, cy0, cx + rail_off, cy0], fill=rail_rgb + (255,), width=2)

    # the center spine plate: on the wide-slab rigs the
    # swing owns the rail columns almost at once, but the
    # CENTER of the window stays safe deep down it (the
    # wedge the measurements show). A tapered steel plate
    # follows that safe width (spine_hw, measured from
    # the swept mask in main) — the frame's center
    # section running from the cab toward the fifth
    # wheel, with the dark throat slot down its middle.
    if spine_hw:
        rows = sorted(spine_hw.keys())
        cap = max(10, int(0.5 * rail_off))
        left = [(cx - max(4, min(int(0.8 * spine_hw[y]), cap)), y) for y in rows]
        right = [(cx + max(4, min(int(0.8 * spine_hw[y]), cap)), y) for y in reversed(rows)]
        if len(rows) >= 2:
            d.polygon(left + right, fill=rail_rgb + (255,))
            slot_w = max(3, rail_w // 5)
            y0, y1 = rows[0] + 8, rows[-1] - 4
            if y1 > y0:
                d.rectangle([cx - slot_w, y0, cx + slot_w, y1],
                            fill=dark_rgb + (255,))

    # the rails: body, an inner web shadow (the 40% toward
    # the centerline), a bright outer edge line, and a
    # bolt row down the middle.
    for (x0, x1, inner_sign) in ((x0l, x1l, +1), (x0r, x1r, -1)):
        d.rectangle([x0, top, x1 - 1, rail_bot - 1], fill=rail_rgb + (255,))
        web_w = max(3, int(rail_w * 0.4))
        if inner_sign > 0:
            d.rectangle([x1 - web_w, top, x1 - 1, rail_bot - 1], fill=dark_rgb + (255,))
            d.line([x0, top, x0, rail_bot - 1], fill=edge_rgb + (255,), width=2)
        else:
            d.rectangle([x0, top, x0 + web_w - 1, rail_bot - 1], fill=dark_rgb + (255,))
            d.line([x1 - 1, top, x1 - 1, rail_bot - 1], fill=edge_rgb + (255,), width=2)
        xc = (x0 + x1) // 2
        r = max(2, rail_w // 7)
        y = top + 18
        while y < rail_bot - 8:
            d.ellipse([xc - r, y - r, xc + r, y + r], fill=lite_rgb + (255,))
            y += 44

    new = np.array(img)
    design = (new[:, :, 3] >= 128) & (cab_rgba[:, :, 3] < 128)
    design &= ~lamp_block
    return new, design, rail_rgb


def main():
    record = {}
    for make in RIGS:
        w, h = EXT[make]["art_size"]
        pin_y = EXT[make]["kingpin_row"]
        pin_x = w // 2
        s = FINAL_SLIDE[make]
        cab = load_rgba(os.path.join(ROOT, f"assets/trucks/split/top-{make}-cab.png"))
        trl = load_rgba(os.path.join(ROOT, f"assets/trucks/split/top-{make}-trailer.png"))
        lcab = load_rgba(os.path.join(ROOT, f"assets/trucks/lamps/split/lamp-top-{make}-cab.png"))
        ltrl = load_rgba(os.path.join(ROOT, f"assets/trucks/lamps/split/lamp-top-{make}-trailer.png"))
        lamp_block = (lcab[:, :, 3] >= 128) | (ltrl[:, :, 3] >= 128)

        cab_m = (cab[:, :, 3] >= 128).astype(np.uint8) * 255
        trl_m = (trl[:, :, 3] >= 128).astype(np.uint8) * 255

        cs = (cab_m[:, max(0, pin_x - BAND):pin_x + BAND + 1] >= 128).any(axis=1)
        ts = (trl_m[:, max(0, pin_x - BAND):pin_x + BAND + 1] >= 128).any(axis=1)
        win_top = int(np.nonzero(ts)[0][0])
        win_bot = win_top + s
        assert not cs[win_top] and not cs[win_bot - 1], f"{make}: window rows not open in cab"

        # ---- the swing clip: union of the shifted trailer
        # over the whole driving range, in moved-pin window
        # coordinates (the checker's own method).
        half = int(max(760, pin_y + s + 120))
        trl_s = shifted(trl_m, s)
        trl_w2 = window(trl_s, pin_x, pin_y + s, half)
        swept_w = np.zeros_like(trl_w2, dtype=bool)
        rot_cache = {}
        for a in angles(35.0, 0.5):
            rot_cache[round(a, 2)] = rotate_mask(trl_w2, a)
            swept_w |= rot_cache[round(a, 2)]
        swept = unwindow(swept_w, pin_x, pin_y + s, half, (h, w))

        # per-row safe half-width at the centerline (for
        # the spine plate): distance from the centerline
        # to the nearest swept pixel in that row, less a
        # 2 px margin, inside the frame's column span.
        seg = int(round(0.16 * w)) + max(12, int(round(0.055 * w)))
        spine_hw = {}
        for y in range(win_top, win_bot):
            cols = np.nonzero(swept[y, max(0, pin_x - seg):pin_x + seg + 1])[0]
            spine_hw[y] = seg if len(cols) == 0 else max(0, int(np.min(np.abs(cols - seg))) - 2)

        new_img, design, rail_rgb = draw_design(
            cab, lamp_block, win_top, win_bot, pin_x, w, h, spine_hw)
        design_px = int(design.sum())
        fill_mask = design & ~swept
        clipped_px = design_px - int(fill_mask.sum())
        # connectivity: the frame hangs off the cab — keep
        # only the fill components that reach the window's
        # top rows (a clipped-off plate tip floating alone
        # in the band reads as debris, not hardware).
        from scipy import ndimage
        lab, ncomp = ndimage.label(fill_mask)
        keep = np.zeros_like(fill_mask)
        if ncomp:
            top_ids = set(np.unique(lab[max(0, win_top - TUCK):win_top + 2, :])) - {0}
            for cid in top_ids:
                keep |= lab == cid
        dropped_px = int(fill_mask.sum()) - int(keep.sum())
        fill_mask = keep

        out = cab.copy()
        out[fill_mask] = new_img[fill_mask]
        new_m = (out[:, :, 3] >= 128).astype(np.uint8) * 255

        # ---- verify with the shipped-file sweep (direct)
        cab_w2 = window(new_m, pin_x, pin_y + s, half) >= 128
        o0 = int(np.sum(cab_w2 & rot_cache[0.0]))
        w35 = 0
        for a in angles(35.0, 0.5):
            w35 = max(w35, int(np.sum(cab_w2 & rot_cache[round(a, 2)])))
        r90 = max(int(np.sum(cab_w2 & rotate_mask(trl_w2, 90.0))),
                  int(np.sum(cab_w2 & rotate_mask(trl_w2, -90.0))))
        assert o0 == 0 and w35 == 0, f"{make}: sweep not clean after clip (o0={o0}, w35={w35})"

        orig_solid = cab[:, :, 3] >= 128
        preserved = bool((out[orig_solid] == cab[orig_solid]).all())
        trl_solid = trl_m >= 128
        fill_x_trl = int((fill_mask & trl_solid).sum())
        # centerline strip: window rows (from the foot up)
        # with no fill within +-12 px of the centerline
        center_fill = fill_mask[:, max(0, pin_x - 12):pin_x + 13].any(axis=1)
        filled_rows = [y for y in range(win_top, win_bot) if center_fill[y]]
        strip = (win_bot - 1 - max(filled_rows)) if filled_rows else (win_bot - win_top)
        cover_rows = len(filled_rows)

        if not DRY:
            Image.fromarray(out).save(
                os.path.join(ROOT, f"assets/trucks/split/top-{make}-cab.png"))
        record[make] = {
            "slidePx": s,
            "windowTop": win_top,
            "windowBottom": win_bot,
            "windowHeightPx": win_bot - win_top,
            "designPx": design_px,
            "clippedBySwingPx": clipped_px,
            "droppedDetachedPx": dropped_px,
            "fillPx": int(fill_mask.sum()),
            "centerlineRowsFilled": cover_rows,
            "centerlineStripPx": strip,
            "fillOverTrailerFilePx": fill_x_trl,
            "railColor": list(rail_rgb),
            "origCabPreserved": preserved,
            "overlap0": o0,
            "worst35": w35,
            "resid90": r90,
        }
        print(f"{make}: slide={s} window=[{win_top},{win_bot}) fill={int(fill_mask.sum())}px "
              f"(design {design_px}, swing-clipped {clipped_px}) centerRows={cover_rows}/"
              f"{win_bot - win_top} strip={strip}px fill∩trlFile={fill_x_trl} "
              f"preserved={preserved} o0={o0} worst35={w35} resid90={r90}")
    with open(os.path.join(OUT, "fill.json"), "w") as f:
        json.dump(record, f, indent=1)
    print("wrote", os.path.join(OUT, "fill.json"), "(dry)" if DRY else "")


if __name__ == "__main__":
    main()
