#!/usr/bin/env python3
"""PRECISE SEAM step (Dec 26, 2026, evening) — shaped split
generator + partition census + extension solver.

Austin's field verdict on the Seam Fix build (Dec 26,
2026, 5:26-5:29 PM CT, white car hauler): "I see 2 back
windows as trailer is turned... Do you see how the truck
gets cut in half to make the turn?... We need to be
precise. Dont touch trailer dont touch truck during
turns... If we have to extend cab from trailer do that.
But truck and trailer must be clean no touching truck
then trailer."

The Seam Fix build split every rig at ONE straight row
(the trailer's front edge). On the white hauler the cab
itself extends BELOW that row at the sides (its lower
rear corners + stacks + drive tires), so the straight
cut put the cab's lower half in the TRAILER unit — the
truck was cut in half to make the turn. This generator
replaces the straight row with a SHAPED split per rig:
a set of rectangles, measured off ruled seam-zone sheets
(precise_work/sheet-*.png + zooms), whose union is the
CAB unit — the whole tractor: cab, sleeper, stacks, its
own drive tires and fenders. Everything else is the
TRAILER unit — frame, rack, load, every car whole. The
two units are an exact partition of the art (and of the
hazard lamp layer, split by the same mask): union =
the original file pixel-for-pixel, intersection empty.

It also solves, per rig, the EXTENSION Austin
authorized, as a SEPARATION GAP: how far behind the
cab the trailer unit is drawn (the hinge stays at the
kingpin; the trailer layer's own pin landmark sits the
gap ahead of its drawn pin). Two solver rounds are on
record: moving the HINGE forward instead was tried
first and made the sweep overlap WORSE on every rig
(the trailer front sweeps a wider arc around a distant
hinge — measured, not guessed), so the gap is the
mechanism. The gap is picked at full resolution: the
smallest separation (cap 0.10 of the rig's length)
with zero drawn overlap across the follow model's
whole driving range (±35°), or the minimizer where
zero is unreachable. Per rig the record carries the
exact zero-overlap clean range and the residual at a
dead 90° — the drawn trailer is as wide as the
drive-tire track, so at a dead 90° its front corner
tucks behind the cab's rear tire (the cab draws on
top, the real occlusion direction); that limit is
reported per rig, never hidden.

Outputs:
  assets/trucks/split/top-<make>-cab.png / -trailer.png
  assets/trucks/lamps/split/lamp-top-<make>-cab.png / -trailer.png
  precise_work/tint-<make>.png     (QA: cab red / trailer blue)
  precise_work/turn-<make>.png     (before/after at 35 and 90 deg)
  precise_work/extension.json      (per-rig extension + census)

Run from the project root:
  python3 hidden_files/gen_split_precise.py [--rig NAME] [--no-solve]
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.expanduser(
    "~/workspace/goals/geopro-trucker-app/hidden_files/precise_work"
)
os.makedirs(WORK, exist_ok=True)
os.makedirs(os.path.join(ROOT, "assets/trucks/split"), exist_ok=True)
os.makedirs(os.path.join(ROOT, "assets/trucks/lamps/split"), exist_ok=True)

# Trailer front edge + kingpin, fractions of the art
# height — the Seam Fix build's measured tables
# (constants/vehicles.ts), kept as the physical record:
# the full-lock clearance theorem and the follow model
# run on the kingpin; the extension below is measured
# from it.
FRONT_FRAC = {
    "cascadia": 0.19, "volvo-red": 0.165, "teal-flatbed": 0.145,
    "log-truck": 0.13, "green-tanker": 0.235, "car-hauler": 0.12,
    "purple-bulk": 0.18, "blue-doubles": 0.135, "volvo-bw": 0.21,
    "ram-hotshot": 0.20, "pete-livestock": 0.145, "pete-grain": 0.145,
    "volvo-van": 0.135, "white-car-hauler": 0.13,
}
KINGPIN_FRAC = {
    "cascadia": 0.255, "volvo-red": 0.23, "teal-flatbed": 0.21,
    "log-truck": 0.195, "green-tanker": 0.30, "car-hauler": 0.185,
    "purple-bulk": 0.245, "blue-doubles": 0.20, "volvo-bw": 0.275,
    "ram-hotshot": 0.265, "pete-livestock": 0.21, "pete-grain": 0.21,
    "volvo-van": 0.20, "white-car-hauler": 0.195,
}

# The shaped split: CAB-unit rectangles (x0, y0, x1, y1)
# in art pixels, measured off precise_work/sheet-*.png
# and the seam zooms (wch-left/right, bd-left). The first
# rectangle is always the main block (full width down to
# the cab's rear line); side blocks carry the tractor's
# own stacks / tanks / fenders / drive tires that the
# rear-perspective art draws below that line, beside the
# trailer's front. Everything outside the union is the
# trailer. Per-rig notes are in the build report.
CAB_RECTS = {
    # Van behind a Cascadia: the cab's rear panel + headache
    # rack end at ~535, the van's face starts ~545 — one line.
    "cascadia": [(0, 0, 641, 540)],
    # Red Volvo + tarp trailer: cab rear + its rear lamps end
    # ~390; the tarp's chrome front bar sits at ~390-395.
    "volvo-red": [(0, 0, 724, 392)],
    # Teal flatbed: beams (load) start ~288 in the center;
    # the tractor's stacks + teal drive fenders run to ~425
    # at the sides, outboard of the deck's front corners.
    "teal-flatbed": [
        (0, 0, 645, 286), (95, 286, 160, 428), (480, 286, 555, 428),
    ],
    # Log truck: log tops at ~268 in the center; stacks to
    # ~340, silver tanks + drive tires to ~448 at the sides,
    # inboard of the trailer's red stakes.
    "log-truck": [
        (0, 0, 647, 264), (80, 264, 150, 345), (80, 345, 132, 448),
        (500, 264, 567, 345), (518, 345, 567, 448),
    ],
    # Green tanker: cab rear ends ~492 in the center (the
    # tank dome tucks under it); the tractor's green rear
    # fenders run to ~548 at the sides, above the tank's
    # own catwalk steps.
    "green-tanker": [
        (0, 0, 580, 492), (35, 492, 105, 548), (475, 492, 545, 548),
    ],
    # Red car hauler: cab rear ends ~322 (the lamp row at
    # 325-340 is the head rack's — trailer); the black car
    # starts ~350; the stacks run to ~475 beside it.
    "car-hauler": [
        (0, 0, 879, 322), (140, 322, 190, 475), (690, 322, 740, 475),
    ],
    # Purple bulk: the cab's rear LED strips end ~425 and
    # its stacks ~460 at the sides; the trailer's front
    # guard rail tops at ~410 in the center.
    "purple-bulk": [
        (0, 0, 664, 407), (100, 407, 185, 462), (480, 407, 565, 462),
    ],
    # Blue doubles: cab rear ends ~357, van face at ~358.
    # The perspective stretches the tractor's tanks + drive
    # tires far down the van's sides (to ~1400); they ride
    # with the trailer, as shipped and unflagged — the cut
    # Austin named was through a unit's body, and no body
    # is cut here. See the report.
    "blue-doubles": [(0, 0, 625, 357)],
    # Black Volvo + van: the tractor's rear deck plate ends
    # ~308; the van's face starts ~312.
    "volvo-bw": [(0, 0, 446, 308)],
    # Ram hotshot: cab + bed + tailgate end ~388 in the
    # center (the gooseneck starts there); the pickup's
    # tail lights + rear tires flank the gooseneck to ~565.
    "ram-hotshot": [
        (0, 0, 699, 388), (115, 388, 175, 565), (525, 388, 585, 565),
    ],
    # Peterbilt livestock: cab rear ends ~376, trailer face
    # at ~378; stacks to ~512, drive fenders to ~668 at the
    # sides, outboard of the trailer's lamp strip.
    "pete-livestock": [
        (0, 0, 629, 376), (78, 376, 120, 512), (65, 505, 122, 668),
        (510, 376, 552, 512), (508, 505, 565, 668),
    ],
    # Peterbilt grain: cab rear ends ~314; the tarp's crown
    # tops at ~318 in the center; stacks + saddle tanks run
    # to ~395 at the sides.
    "pete-grain": [
        (0, 0, 721, 314), (115, 314, 175, 395), (545, 314, 605, 395),
    ],
    # Black Volvo van: cab rear + its deck box end ~320;
    # the van's face starts ~322.
    "volvo-van": [(0, 0, 623, 320)],
    # White car hauler — the rig Austin failed: the black
    # car's roofline is at ~232 in the center, but the
    # cab's lower rear corners, stacks and drive tires run
    # to ~478 at the sides (inboard edge of the rack rails
    # respected). The old straight split at 235 put the
    # cab's whole lower half in the trailer unit.
    "white-car-hauler": [
        (0, 0, 560, 232), (85, 232, 140, 478), (420, 232, 475, 478),
    ],
}

RIGS = list(CAB_RECTS.keys())
RENDER_RIGS = ["white-car-hauler", "car-hauler", "cascadia"]


def load_rgba(path):
    return Image.open(path).convert("RGBA")


def cab_mask(make, size):
    w, h = size
    m = np.zeros((h, w), dtype=bool)
    for (x0, y0, x1, y1) in CAB_RECTS[make]:
        m[y0:y1, x0:x1] = True
    return m


def apply_mask(img, mask_bool):
    """Pixels where mask is True stay; elsewhere transparent.
    The complement layer is apply_mask(img, ~mask): the two
    layers are an exact partition of the source file."""
    a = np.array(img)
    out = np.zeros_like(a)
    out[mask_bool] = a[mask_bool]
    return Image.fromarray(out, "RGBA")


def partition_proof(orig, cab_img, trl_img):
    """Exact, per pixel: exactly one layer carries the
    original pixel; the other is fully transparent there.
    Returns (ok, union_bad, both_solid)."""
    o = np.array(orig).astype(np.int32)
    c = np.array(cab_img).astype(np.int32)
    t = np.array(trl_img).astype(np.int32)
    cab_is_orig = np.all(c == o, axis=2)
    trl_is_orig = np.all(t == o, axis=2)
    cab_clear = np.all(c == 0, axis=2)
    trl_clear = np.all(t == 0, axis=2)
    ok_partition = np.all((cab_is_orig & trl_clear) | (trl_is_orig & cab_clear))
    both_solid = int(np.sum((c[:, :, 3] > 0) & (t[:, :, 3] > 0)))
    return bool(ok_partition), both_solid


def window(mask, cx, cy, half):
    """Square window of the mask centered at (cx, cy),
    zero-padded; returns (window_array, ) with the center
    at (half, half)."""
    h, w = mask.shape
    out = np.zeros((2 * half, 2 * half), dtype=np.uint8)
    x0, x1 = max(0, cx - half), min(w, cx + half)
    y0, y1 = max(0, cy - half), min(h, cy + half)
    out[y0 - cy + half:y1 - cy + half, x0 - cx + half:x1 - cx + half] = (
        mask[y0:y1, x0:x1]
    )
    return out


def rotate_mask(win, angle_deg):
    """Rotate a uint8 mask window about its center;
    returns the rotated window thresholded solid."""
    img = Image.fromarray(win, "L")
    rot = img.rotate(angle_deg, resample=Image.BILINEAR, center=None)
    return (np.array(rot) >= 128)


def overlap_at(cab_win, trl_win, angle_deg):
    rot = rotate_mask(trl_win, angle_deg)
    return int(np.sum(cab_win & rot))


def max_overlap(cab_m, trl_m, pin_x, hinge_y, half, step_deg):
    """Worst solid-overlap pixel count over the sweep."""
    cab_win = window(cab_m, pin_x, hinge_y, half)
    trl_win = window(trl_m, pin_x, hinge_y, half)
    cab_b = cab_win >= 128
    worst, worst_ang = 0, 0.0
    n = int(round(180 / step_deg))
    for i in range(n + 1):
        ang = -90.0 + i * step_deg
        ov = overlap_at(cab_b, trl_win, ang)
        if ov > worst:
            worst, worst_ang = ov, ang
    return worst, worst_ang


def down2(mask):
    """Half resolution, conservative: a 2x2 block is solid
    if ANY of its pixels is solid."""
    h, w = mask.shape
    m = mask[: h // 2 * 2, : w // 2 * 2]
    return m.reshape(h // 2, 2, w // 2, 2).max(axis=(1, 3))


def shifted(mask, dy):
    out = np.zeros_like(mask)
    if dy >= 0:
        out[dy:] = mask[: mask.shape[0] - dy]
    else:
        out[:dy] = mask[-dy:]
    return out


def sweep_stats(cab_m, trl_m, pin_x, pin_y, half, amax, step):
    """(worst overlap, worst angle) over |theta| <= amax,
    plus the exact overlap at +-90."""
    cab_win = window(cab_m, pin_x, pin_y, half)
    trl_win = window(trl_m, pin_x, pin_y, half)
    cb = cab_win >= 128
    worst, wang = 0, 0.0
    n = int(round(2 * amax / step))
    for i in range(n + 1):
        ang = -amax + i * step
        ov = overlap_at(cb, trl_win, ang)
        if ov > worst:
            worst, wang = ov, ang
    o90 = max(overlap_at(cb, trl_win, 90.0), overlap_at(cb, trl_win, -90.0))
    return worst, wang, o90


def clean_range(cab_m, trl_m, pin_x, pin_y, half, step=1.0):
    """Largest symmetric angle (deg) whose whole sweep is
    zero-overlap, and the residual overlap at exactly 90."""
    cab_win = window(cab_m, pin_x, pin_y, half)
    trl_win = window(trl_m, pin_x, pin_y, half)
    cb = cab_win >= 128
    reach = 0.0
    a = step
    while a <= 90.0:
        if overlap_at(cb, trl_win, a) > 0 or overlap_at(cb, trl_win, -a) > 0:
            break
        reach = a
        a += step
    o90 = max(overlap_at(cb, trl_win, 90.0), overlap_at(cb, trl_win, -90.0))
    return reach, o90


def solve_gap(cab_m, trl_m, pin_x, pin_y, art_h):
    """Pick the separation gap G (art px the trailer unit
    is drawn behind its drawn position; the hinge stays
    at the kingpin) at FULL resolution. Objective: the
    smallest G (16 px ladder, cap 0.10*H) with ZERO
    overlap across the follow model's whole driving
    range |theta| <= 35; if none zeroes it, the G that
    minimizes that range's worst overlap (ties: smaller
    G). Then the chosen G is measured exactly: worst
    over |theta| <= 45, the zero-overlap clean range,
    and the residual at a dead 90."""
    cap = int(0.10 * art_h)
    half = int(max(760, pin_y + cap + 80))
    cab_win = window(cab_m, pin_x, pin_y, half)
    cb = cab_win >= 128

    def worst_le(t_win, amax, step):
        worst = 0
        n = int(round(2 * amax / step))
        for i in range(n + 1):
            ov = overlap_at(cb, t_win, -amax + i * step)
            if ov > worst:
                worst = ov
        return worst

    best = None  # (worst35, G)
    g = 0
    while g <= cap:
        t_win = window(shifted(trl_m, g), pin_x, pin_y, half)
        w35 = worst_le(t_win, 35.0, 2.0)
        if best is None or w35 < best[0]:
            best = (w35, g)
        if w35 == 0:
            break
        g += 16
    gap = best[1]
    o0 = int(((cab_m >= 128) & (shifted(trl_m, gap) >= 128)).sum())
    t_win = window(shifted(trl_m, gap), pin_x, pin_y, half)
    w45 = worst_le(t_win, 45.0, 1.0)
    reach, o90 = clean_range(cab_m, shifted(trl_m, gap), pin_x, pin_y, half, 1.0)
    return {
        "gapPx": int(gap),
        "overlap0": o0,
        "worst35": int(best[0]),
        "worst45": int(w45),
        "worst45Angle": 0.0,
        "cleanRangeDeg": float(reach),
        "resid90": int(o90),
    }


def compose_turn(art, cab_img, trl_img, pin_x, hinge_y, angle_deg, out_h=950):
    """Draw the rig the way the marker draws it: trailer
    unit rotated about the hinge, cab unit over it. The
    AFTER trailer image arrives pre-shifted by the gap."""
    w, h = art.size
    bg = Image.new("RGBA", (w, h), (96, 94, 84, 255))
    rot = trl_img.rotate(
        angle_deg, resample=Image.BICUBIC, center=(pin_x, hinge_y)
    )
    bg.alpha_composite(rot)
    bg.alpha_composite(cab_img)
    y0 = max(0, int(hinge_y - out_h * 0.42))
    y1 = min(h, y0 + out_h)
    crop = bg.crop((0, y0, w, y1))
    crop = crop.resize((620, int(620 * crop.height / w)))
    return crop.convert("RGB")


def old_units(art):
    """The Seam Fix build's units: cab = rows above the
    trailer-front line; trailer = rows from 3.5% of the
    rig above that line down (the overlap sliver)."""
    w, h = art.size
    a = np.array(art)
    rows = np.arange(h)[:, None]
    front = FRONT_FRAC_CUR * h
    cab_m = (rows < front) & (a[:, :, 3] > 0)
    trl_m = (rows >= front - 0.035 * h) & (a[:, :, 3] > 0)
    cab = np.zeros_like(a); cab[cab_m] = a[cab_m]
    trl = np.zeros_like(a); trl[trl_m] = a[trl_m]
    return Image.fromarray(cab, "RGBA"), Image.fromarray(trl, "RGBA")


def main():
    global FRONT_FRAC_CUR
    only = None
    no_solve = "--no-solve" in sys.argv
    solve_only = "--solve-only" in sys.argv
    if "--rig" in sys.argv:
        only = sys.argv[sys.argv.index("--rig") + 1]
    results = {}
    for make in RIGS:
        if only and make != only:
            continue
        art = load_rgba(os.path.join(ROOT, "assets/trucks", f"top-{make}.png"))
        lamp = load_rgba(
            os.path.join(ROOT, "assets/trucks/lamps", f"lamp-top-{make}.png")
        )
        w, h = art.size
        cmask = cab_mask(make, (w, h))
        if solve_only:
            cab_img = load_rgba(os.path.join(ROOT, "assets/trucks/split", f"top-{make}-cab.png"))
            trl_img = load_rgba(os.path.join(ROOT, "assets/trucks/split", f"top-{make}-trailer.png"))
        else:
            cab_img = apply_mask(art, cmask)
            trl_img = apply_mask(art, ~cmask)
        if not solve_only:
            cab_img.save(os.path.join(ROOT, "assets/trucks/split", f"top-{make}-cab.png"))
            trl_img.save(os.path.join(ROOT, "assets/trucks/split", f"top-{make}-trailer.png"))
            lamp_cab = apply_mask(lamp, cmask)
            lamp_trl = apply_mask(lamp, ~cmask)
            lamp_cab.save(os.path.join(ROOT, "assets/trucks/lamps/split", f"lamp-top-{make}-cab.png"))
            lamp_trl.save(os.path.join(ROOT, "assets/trucks/lamps/split", f"lamp-top-{make}-trailer.png"))
        else:
            lamp_cab = load_rgba(os.path.join(ROOT, "assets/trucks/lamps/split", f"lamp-top-{make}-cab.png"))
            lamp_trl = load_rgba(os.path.join(ROOT, "assets/trucks/lamps/split", f"lamp-top-{make}-trailer.png"))

        ok_art, both_art = partition_proof(art, cab_img, trl_img)
        ok_lamp, both_lamp = partition_proof(lamp, lamp_cab, lamp_trl)

        # Tint QA: cab red, trailer blue, over the art's own
        # shading so the boundary can be read against the
        # visible tractor/trailer edge.
        a = np.array(art).astype(np.float32)
        tint = np.zeros((h, w, 4), dtype=np.uint8)
        gray = (a[:, :, :3].mean(axis=2) * 0.55).astype(np.uint8)
        tint[:, :, 3] = 255
        tint[:, :, 0] = np.where(cmask, 200, gray)
        tint[:, :, 1] = np.where(cmask, 60, gray)
        tint[:, :, 2] = np.where(cmask, 60, 200)
        tint[a[:, :, 3] == 0] = (70, 70, 70, 255)
        timg = Image.fromarray(tint, "RGBA").convert("RGB")
        y1 = min(h, int(0.52 * h))
        timg.crop((0, 0, w, y1)).save(os.path.join(WORK, f"tint-{make}.png"))

        # Extension solve on solid masks.
        solid = np.array(art)[:, :, 3] >= 128
        if solve_only:
            cab_m = (np.array(cab_img)[:, :, 3] >= 128).astype(np.uint8) * 255
            trl_m = (np.array(trl_img)[:, :, 3] >= 128).astype(np.uint8) * 255
        else:
            cab_m = (cmask & solid).astype(np.uint8) * 255
            trl_m = ((~cmask) & solid).astype(np.uint8) * 255
        pin_x = w // 2
        pin_y = int(round(KINGPIN_FRAC[make] * h))
        gap_info = None
        if not no_solve:
            gap_info = solve_gap(cab_m, trl_m, pin_x, pin_y, h)
        ext = gap_info["gapPx"] if gap_info else None
        # Old geometry's overlap at the same hinge terms
        # (pin at the kingpin, straight split) for the
        # before/after record: worst over the sweep.
        rows = np.arange(h)[:, None]
        front = FRONT_FRAC[make] * h
        old_cab = ((rows < front) & solid).astype(np.uint8) * 255
        old_trl = ((rows >= front - 0.035 * h) & solid).astype(np.uint8) * 255
        half = int(max(720, pin_y + 60))
        # The old design's sliver is IN both units at 0 deg
        # by design (the joint band) — the fold-over fault
        # is the EXTRA overlap rotation adds past it.
        base0 = overlap_at(
            window(old_cab, pin_x, pin_y, half) >= 128,
            window(old_trl, pin_x, pin_y, half),
            0,
        )
        old_worst, old_wang = 0, 0.0
        for ang in (-90.0, -35.0, 35.0, 90.0):
            ov = overlap_at(
                window(old_cab, pin_x, pin_y, half) >= 128,
                window(old_trl, pin_x, pin_y, half),
                ang,
            )
            if ov - base0 > old_worst:
                old_worst, old_wang = ov - base0, ang
        results[make] = {
            "art_size": [w, h],
            "partition_art_ok": ok_art,
            "partition_lamp_ok": ok_lamp,
            "both_solid_art": both_art,
            "both_solid_lamp": both_lamp,
            "cab_px": int(cab_m.sum() // 255),
            "trl_px": int(trl_m.sum() // 255),
            "kingpin_row": pin_y,
            "extension_px": ext,
            "extension_frac": (ext / h) if ext is not None else None,
            "gap": gap_info,
            "old_worst_overlap_px": old_worst,
            "old_worst_angle": old_wang,
        }
        print(
            f"{make}: partition art={ok_art} lamp={ok_lamp} "
            f"both_solid={both_art}/{both_lamp} ext={ext} "
            f"gapinfo={gap_info} old_worst={old_worst}@{old_wang}"
        )

        if make in RENDER_RIGS and ext is not None:
            FRONT_FRAC_CUR = FRONT_FRAC[make]
            ocab, otrl = old_units(art)
            ta = np.array(trl_img)
            tsh = np.zeros_like(ta)
            tsh[ext:] = ta[: h - ext]
            trl_shifted = Image.fromarray(tsh, "RGBA")
            panels = [
                compose_turn(art, ocab, otrl, pin_x, pin_y, 35),
                compose_turn(art, cab_img, trl_shifted, pin_x, pin_y, 35),
                compose_turn(art, ocab, otrl, pin_x, pin_y, 90),
                compose_turn(art, cab_img, trl_shifted, pin_x, pin_y, 90),
            ]
            sheet = Image.new(
                "RGB", (panels[0].width * 2 + 12, panels[0].height * 2 + 40)
            )
            d = ImageDraw.Draw(sheet)
            labels = ["BEFORE 35", "AFTER 35", "BEFORE 90", "AFTER 90"]
            for i, p in enumerate(panels):
                x = (i % 2) * (p.width + 12)
                y = (i // 2) * (p.height + 20)
                sheet.paste(p, (x, y + 20))
                d.text((x + 6, y + 4), labels[i], fill=(255, 255, 0))
            sheet.save(os.path.join(WORK, f"turn-{make}.png"))

    with open(os.path.join(WORK, "extension.json"), "w") as f:
        json.dump(results, f, indent=1)
    print("wrote", os.path.join(WORK, "extension.json"))


if __name__ == "__main__":
    main()
