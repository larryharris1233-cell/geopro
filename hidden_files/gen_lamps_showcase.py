#!/usr/bin/env python3
"""SHOWCASE step (Austin, Dec 25, 2026, 6:21 PM CT): ALL LIGHTS
FLASH WHEN STOPPED. His words: "All tail light need to be
flashing when stopped" + "Along with all other light" — when
the stopped hazards run, EVERY lamp on the rig flashes
together: tail/brake clusters, rear markers, side markers,
top markers. No lamp left burning steady.

What changes vs the facingseq layers: detection now runs the
FULL length of the rig (rear_frac=0 — side markers along the
trailer and the cab's top markers join in) and the rear
MIDDLE exclusion is gone (every lamp means every lamp). The
per-rig QA fits that keep NON-lights out (reflective tape,
paint graphics, placards, crane machinery, deck cargo) stay.
Turn-signal sequential layers for the EXISTING rigs are not
touched (Austin: turn signals unchanged); the new rigs get
their seq splits from the same rear-side components as
before (middle never joins a turn signal).

New rigs (25) get both hazard + seq layers here. Car haulers
keep the standing rear-band rule (the cars on the deck are
cargo — their lamps are not the rig's lamps; Austin's own
car-hauler fit, facingseq step).
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_lamps_routefix import detect, EXCLUDE, TRUCKS, OUTDIR
from gen_lamps_facingseq import paint, comps_of, comp_mask, content_box

REAR_CY = 0.62
MID_X = (0.42, 0.58)
WORK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "showcase_work", "lampqa")
os.makedirs(WORK, exist_ok=True)

EXISTING = {
    "top-cascadia", "top-volvo-red", "top-teal-flatbed", "top-log-truck",
    "top-green-tanker", "top-car-hauler", "top-rv", "top-purple-bulk",
    "top-blue-doubles", "top-volvo-bw", "top-ram-hotshot",
    "top-pete-livestock", "top-pete-grain", "top-volvo-van",
    "top-tour-bus", "top-dump-truck", "top-wrecker",
    "bobtail-cascadia", "bobtail-volvo-red", "bobtail-teal-flatbed",
    "bobtail-log-truck", "bobtail-green-tanker", "bobtail-car-hauler",
    "bobtail-purple-bulk", "bobtail-blue-doubles", "bobtail-volvo-bw",
    "bobtail-ram-hotshot", "bobtail-pete-livestock", "bobtail-pete-grain",
    "bobtail-volvo-van",
}

# Extra exclusion boxes (fractions) for the new art, from QA
# composites — painted non-lights the lens test catches.
EXTRA_EXCLUDE: dict[str, list[tuple[float, float, float, float]]] = {
    # Black Volvo flatbed: the dim merge catches the wooden
    # crates' worn stencil paint and the deck-edge conspicuity
    # tape (tape is not a light — standing rule). Load bed and
    # both tape rails out; cab lamps + the rear bar row stay.
    "top-black-volvo-flatbed": [
        (0.09, 0.30, 0.91, 0.985),
        (0.0, 0.30, 0.09, 0.99),
        (0.91, 0.30, 1.0, 0.99),
    ],
}

# Rigs whose lamps are painted DIM (unlit dark lenses) — the
# standard lens test (r>=150) finds ~nothing. A dark-lens
# profile (lower floor, same saturation shape, smaller min
# component) fits them. bobtail-red-volvo-carhauler also
# needs its zone restricted to the rear chassis: its cab is
# red paint, which the dark test would swallow whole.
DARK_RIGS = {
    "top-black-kenworth-tanker",
    "top-black-volvo-livestock",
    "top-white-volvo-flatbed",
    "bobtail-red-volvo-carhauler",
}
DARK_ZONE = {"bobtail-red-volvo-carhauler": 0.84}  # content cy floor


def detect_dark(img, zone_frac=0.0):
    arr = np.asarray(img.convert("RGBA")).astype(np.float32)
    h, w = arr.shape[:2]
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    content = a > 40
    ys, _ = np.where(content)
    top = ys.min()
    ch = ys.max() - top + 1
    zone = content.copy()
    if zone_frac > 0:
        zone[: int(top + zone_frac * ch), :] = False
    red = zone & (r >= 75) & ((r - g) >= 25) & ((r - b) >= 20)
    amber = (zone & (r >= 110) & (g >= 50) & (g <= 175)
             & ((r - b) >= 60) & (b <= 95))
    img_area = h * w

    def keep(mask):
        lab, n = ndimage.label(mask)
        out = np.zeros_like(mask)
        for i in range(1, n + 1):
            comp = lab == i
            cnt = int(comp.sum())
            if cnt < max(5, 0.000008 * img_area) or cnt > 0.006 * img_area:
                continue
            yy, xx = np.where(comp)
            bw = xx.max() - xx.min() + 1
            bh = yy.max() - yy.min() + 1
            if bw / max(1, bh) < 0.22 or bw / max(1, bh) > 5.0:
                continue
            if bw > 0.16 * w or bh > 0.06 * h:
                continue
            out |= comp
        return out

    red = keep(red)
    amber = keep(amber & ~red)
    return red, amber, arr


def detect_new(img):
    """detect() with the lens-shape ceiling relaxed for the NEW
    art: several new rigs paint their rear lamps as wide thin
    LED bars (aspect up to ~5), which the original 2.6 ceiling
    (tuned on round lenses) throws away. New rigs only — the
    existing rigs keep the original detector untouched."""
    arr = np.asarray(img.convert("RGBA")).astype(np.float32)
    h, w = arr.shape[:2]
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    content = a > 40
    red = content & (r >= 150) & ((r - g) >= 60) & ((r - b) >= 60)
    amber = (content & (r >= 165) & (g >= 85) & (g <= 205)
             & ((r - b) >= 85) & (b <= 110))
    img_area = h * w

    def keep(mask):
        lab, n = ndimage.label(mask)
        out = np.zeros_like(mask)
        for i in range(1, n + 1):
            comp = lab == i
            cnt = int(comp.sum())
            if cnt < max(6, 0.00003 * img_area) or cnt > 0.006 * img_area:
                continue
            yy, xx = np.where(comp)
            bw = xx.max() - xx.min() + 1
            bh = yy.max() - yy.min() + 1
            if bw / max(1, bh) < 0.22 or bw / max(1, bh) > 5.0:
                continue
            if bw > 0.16 * w or bh > 0.06 * h:
                continue
            out |= comp
        return out

    red = keep(red)
    amber = keep(amber & ~red)
    # Dim merge: several new top arts paint their rear lamps
    # small and dim (r 125-150). Merge dim-profile components
    # from the rear band only (content cy >= 0.75), where the
    # standard test was blind — symmetric lamp pairs live
    # there; cab paint does not.
    ys, _ = np.where(content)
    top = ys.min()
    chh = ys.max() - top + 1
    dim = content & (r >= 125) & ((r - g) >= 45) & ((r - b) >= 45)
    dim[: int(top + 0.75 * chh), :] = False
    lab, n = ndimage.label(dim)
    for i in range(1, n + 1):
        comp = lab == i
        cnt = int(comp.sum())
        if cnt < 6 or cnt > 0.006 * img_area:
            continue
        yy, xx = np.where(comp)
        bw = xx.max() - xx.min() + 1
        bh = yy.max() - yy.min() + 1
        if bw / max(1, bh) < 0.22 or bw / max(1, bh) > 5.0:
            continue
        if bw > 0.16 * w or bh > 0.06 * h:
            continue
        red |= comp
    amber = amber & ~red
    return red, amber, arr


def fit(name, red, amber, box):
    """Non-light fits (Austin's standing QA rulings + cargo rule).
    NO middle exclusion, NO wrecker inner-pair exclusion — the
    all-lights rule supersedes both."""
    h, w = red.shape
    notes = []
    if name == 'top-blue-doubles':
        red[int(h * 0.91):, :] = False; amber[int(h * 0.91):, :] = False
        notes.append('dropped y>=0.91: mudflap logos + bottom tape row')
    if name.startswith('top-') and ('car-hauler' in name or 'carhauler' in name):
        red[: int(h * 0.86), :] = False; amber[: int(h * 0.86), :] = False
        notes.append('rear band only cy>=0.86: deck cars are cargo, not rig lamps')
    if name == 'top-rv':
        red[int(h * 0.53): int(h * 0.75), :] = False
        amber[int(h * 0.53): int(h * 0.75), :] = False
        notes.append('swoosh paint band y0.53-0.75 excluded')
    if name == 'top-wrecker':
        red[: int(h * 0.85), :] = False; amber[: int(h * 0.85), :] = False
        notes.append('rear bar band only cy>=0.85 (machinery/hooks excluded); inner pair NOW INCLUDED (all-lights rule)')
    if 'livestock' in name:
        both = red | amber
        for c in comps_of(both, box):
            if c['cy'] > 0.93 and c['bh'] < 0.012 and c['bw'] > 2.5 * c['bh']:
                m = comp_mask(both.shape, c)
                red[m] = False; amber[m] = False
                notes.append(f"tape strip dropped cx={c['cx']:.2f} cy={c['cy']:.2f}")
    return red, amber, notes


def main():
    names = sorted(f[:-4] for f in os.listdir(TRUCKS)
                   if f.startswith(('top-', 'bobtail-')) and f.endswith('.png'))
    census = []
    for name in names:
        img = Image.open(os.path.join(TRUCKS, f'{name}.png')).convert('RGBA')
        h, w = img.size[1], img.size[0]
        if name == 'bobtail-red-volvo-carhauler':
            # This bobtail's art paints almost no rear lamps (bare
            # frame behind the fifth wheel) and its cab is red
            # paint: hazards = the standard amber test (roof
            # markers — the red paint cannot pass it) + the dark
            # test restricted to the chassis behind the cab.
            _, amber, arr = detect(img, rear_frac=0.0)
            red, _, _ = detect_dark(img, 0.62)
            notes0 = ['art paints almost no rear lamps: hazards = cab markers + rear frame marker + arrows']
        elif name in DARK_RIGS:
            red, amber, arr = detect_dark(img, DARK_ZONE.get(name, 0.0))
            notes0 = ['dark-lens profile (dim painted lamps)']
        elif name not in EXISTING:
            red, amber, arr = detect_new(img)
            notes0 = ['wide-bar lens profile (new art)']
        else:
            red, amber, arr = detect(img, rear_frac=0.0)
            notes0 = []
        for (fx0, fy0, fx1, fy1) in EXCLUDE.get(name, []) + EXTRA_EXCLUDE.get(name, []):
            x0, y0, x1, y1 = int(fx0 * w), int(fy0 * h), int(fx1 * w), int(fy1 * h)
            red[y0:y1, x0:x1] = False; amber[y0:y1, x0:x1] = False
        box = content_box(arr)
        red, amber, notes = fit(name, red, amber, box)
        notes = notes0 + notes
        both = red | amber

        layer = paint(red, amber, arr, 0.008, 105)
        layer.save(os.path.join(OUTDIR, f'lamp-{name}.png'))

        # QA composite: art + hazard layer over dark asphalt
        bg = Image.new('RGBA', img.size, (34, 34, 38, 255))
        bg.alpha_composite(img)
        bg.alpha_composite(layer)
        bg.convert('RGB').save(os.path.join(WORK, f'on-{name}.jpg'), quality=80)

        seq_note = 'existing seq untouched'
        if name not in EXISTING:
            fcomps = comps_of(both, box)
            # The chase takes the REARMOST lamp band: on the new
            # bobtail arts the tail lamps sit mid-frame (fender
            # lamps, frame-end bar) with bare chassis below, so
            # a fixed cy floor misses them. Band = within 0.20
            # of the rearmost lamp component.
            max_cy = max((c['cy'] for c in fcomps), default=0.0)
            if name.startswith('bobtail-'):
                # Rear-view bobtail arts: if no lamp row sits in
                # the rear half, the rearmost lamp row the art
                # has (often the cab-back light bar) is the
                # chase row.
                band_floor = max_cy - 0.20 if max_cy >= 0.45 else max_cy - 0.12
            else:
                band_floor = max(0.45, max_cy - 0.20)
            rear = [c for c in fcomps if c['cy'] >= band_floor]
            left = [c for c in rear if c['cx'] < MID_X[0]]
            right = [c for c in rear if c['cx'] > MID_X[1]]
            # Pixel-level side masks as a fallback: several new
            # arts paint the rear lamps as one continuous light
            # BAR (a single wide component whose center lands in
            # the middle bin and so joins neither side). The
            # bar's own left/right ends are still that side's
            # lamps — split them by pixel x.
            bx0, bx1, by0, by1 = box
            xxg = (np.indices(both.shape)[1] - bx0) / (bx1 - bx0 + 1)
            yyg = (np.indices(both.shape)[0] - by0) / (by1 - by0 + 1)
            rear_px = both & (yyg >= band_floor)
            side_px = {}
            for group, tag in ((left, 'l'), (right, 'r')):
                side = np.zeros_like(both)
                for c in group:
                    side |= comp_mask(both.shape, c)
                if not side.any():
                    side = rear_px & (xxg < MID_X[0]) if tag == 'l' else rear_px & (xxg > MID_X[1])
                bins = [np.zeros_like(both) for _ in range(3)]
                if len(group) >= 3:
                    ordered = sorted(group, key=lambda c: c['cx'], reverse=(tag == 'l'))
                    for rank, c in enumerate(ordered):
                        bins[min(2, (3 * rank) // len(ordered))] |= comp_mask(both.shape, c)
                elif side.any():
                    ys, xs = np.where(side)
                    xx = np.indices(side.shape)[1]
                    q1, q2 = np.quantile(xs, [1 / 3, 2 / 3])
                    if tag == 'l':
                        bins[0] = side & (xx >= q2); bins[1] = side & (xx >= q1) & (xx < q2); bins[2] = side & (xx < q1)
                    else:
                        bins[0] = side & (xx <= q1); bins[1] = side & (xx > q1) & (xx <= q2); bins[2] = side & (xx > q2)
                for i, b in enumerate(bins):
                    paint(red & b, amber & b, arr, 0.004, 80).save(
                        os.path.join(OUTDIR, f'seq-{name}-{tag}{i + 1}.png'))
                side_px[tag] = int(sum(int(b.sum()) for b in bins))
            seq_note = f'seq built L={len(left)}c/{side_px["l"]}px R={len(right)}c/{side_px["r"]}px'
        census.append(dict(name=name, red_px=int(red.sum()), amber_px=int(amber.sum()),
                           comps=int(len(comps_of(both, box))), seq=seq_note, notes=notes))
        print(f"{name}: red {census[-1]['red_px']} amber {census[-1]['amber_px']} "
              f"comps {census[-1]['comps']} · {seq_note} · {notes}")
    with open(os.path.join(WORK, 'lamp-census.json'), 'w') as fh:
        json.dump(census, fh, indent=1)


if __name__ == '__main__':
    main()
