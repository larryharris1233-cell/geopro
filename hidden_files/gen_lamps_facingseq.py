#!/usr/bin/env python3
"""FacingSeq lamp layers v3 (Austin, Dec 25, 2026) — supersedes v2.

Base detection + layer painting are the RouteFix build's own
(gen_lamps_routefix.detect / build_layer recipe, imported — same hot
lens lift, same halo). v3 adds, per rig:

  * MIDDLE-3 EXCLUSION (item 3): hazard layer = fitted mask minus the
    rear middle components (content cy >= 0.62, cx in [0.42, 0.58]).
  * SEQUENTIAL SPLIT (item 2): per side, the rear side components are
    split into 3 lamp layers chasing OUTWARD (lamp 1 = innermost).
    >= 3 comps -> contiguous rank bins; fewer -> pixel x-quantile
    split of the side mask. Seq halo is tighter (sigma w*0.004,
    alpha 80) than the hazard halo (w*0.008, 105).
  * HAND-FIT rules from Austin's field catches on the RouteFix build
    (Dec 25, 2:33-2:40 PM CT):
      top-blue-doubles : mudflap Kenworth logos + the bottom tape row
                         flashed -> drop canvas y >= 0.91 (real clusters
                         cy 0.86-0.905 + marker bar 0.852 stay).
      top-car-hauler   : the red mask caught the deck CARS + frame
                         paint -> keep ONLY the rear band (cy >= 0.86):
                         the two rear lamp cluster panels + the center
                         crossmember amber trio (Austin named the
                         crossmember lamps explicitly, so this rig is
                         exempt from the middle exclusion).
      livestock (both) : Austin: "make all lights flash on this one,
                         both sides of trailer all the way up, with trl
                         back lights" -> full-length detection
                         (rear_frac=0), hazards = full mask (middle
                         rule waived), thin bottom tape strips dropped.
      top-rv           : Austin: "make all back lights flash" -> all
                         real back lights stay (top row, both tail
                         clusters, bottom lamps); the red SWOOSH paint
                         fragments that flashed are boxed out
                         (x 0.10-0.95, y 0.53-0.75; corner clusters at
                         x <= 0.10 / >= 0.90 stay clear of the box).
      top-wrecker      : the mask caught the red crane machinery +
                         yellow hooks -> keep ONLY the rear light-bar
                         band (cy >= 0.85); Austin: the bar's MIDDLE
                         (inner) lamp pair stays dark (boxes
                         x 0.115-0.175 + x 0.83-0.885, y 0.86-0.94) —
                         rear flash = left/right clusters only.
      volvo van/red/bw : verified by pixel count + ON composite — the
                         rear brake clusters ARE in the layer and do
                         brighten; no change. (Austin's screenshot
                         caught a turn-signal moment; the seq layers
                         now chase those clusters on signals too.)
  * WRECKER FRONT LIGHT BAR: Austin's final form (3:25 PM CT,
    after a tint wash at 2:40 PM and a 7-segment bar at 2:55 PM)
    is his own standalone bar design — black housing, 12 round
    LED lenses in three sections (4 red · 4 yellow · 4 white) —
    fitted across the FRONT TOP of the cab (canvas x 55-510,
    y 60-114 of 565x1029, off the approved preview
    wrecker-with-light-bar.mp4). Three state layers are rendered
    below (lightbar-wrecker-red/yellow/white.png): housing and
    dark lenses identical, one section lit per state; the app
    cycles the states ~333 ms apart while the hazards run.
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_lamps_routefix import detect, EXCLUDE, TRUCKS, OUTDIR

REAR_CY = 0.62
MID_X = (0.42, 0.58)
MIDDLE_WAIVED = {"top-car-hauler", "top-pete-livestock", "bobtail-pete-livestock"}


def content_box(arr):
    ys, xs = np.where(arr[:, :, 3] > 40)
    return xs.min(), xs.max(), ys.min(), ys.max()


def comps_of(mask, box):
    x0, x1, y0, y1 = box
    cw, ch = x1 - x0 + 1, y1 - y0 + 1
    lab, n = ndimage.label(mask)
    out = []
    for i, sl in enumerate(ndimage.find_objects(lab), start=1):
        ys, xs = sl
        out.append(dict(
            cx=((xs.start + xs.stop - 1) / 2 - x0) / cw,
            cy=((ys.start + ys.stop - 1) / 2 - y0) / ch,
            bw=(xs.stop - xs.start) / cw, bh=(ys.stop - ys.start) / ch,
            comp=(lab[sl] == i), sl=sl, cnt=int((lab[sl] == i).sum())))
    return out


def comp_mask(shape, c):
    m = np.zeros(shape, bool)
    m[c['sl']][c['comp']] = True
    return m


def paint(red_m, amber_m, arr, sigma_frac, halo_alpha):
    """The RouteFix build_layer painting, parameterized."""
    h, w = red_m.shape
    out = np.zeros((h, w, 4), np.float32)
    for mask, (hr, hg, hb) in ((red_m, (255, 42, 30)), (amber_m, (255, 160, 40))):
        if mask.any():
            blur = ndimage.gaussian_filter(mask.astype(np.float32), max(1.2, w * sigma_frac))
            halo_a = np.clip(blur * 1.4, 0, 1) * halo_alpha
            out[:, :, 0] = np.maximum(out[:, :, 0], hr * (halo_a / 255.0))
            out[:, :, 1] = np.maximum(out[:, :, 1], hg * (halo_a / 255.0))
            out[:, :, 2] = np.maximum(out[:, :, 2], hb * (halo_a / 255.0))
            out[:, :, 3] = np.maximum(out[:, :, 3], halo_a)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    if red_m.any():
        hot = np.stack([np.clip(r * 1.35 + 75, 0, 255)[red_m], np.clip(g * 1.9 + 55, 0, 255)[red_m],
                        np.clip(b * 1.9 + 55, 0, 255)[red_m], np.full(int(red_m.sum()), 255.0)], axis=1)
        out[red_m] = hot
    if amber_m.any():
        hot = np.stack([np.clip(r * 1.25 + 70, 0, 255)[amber_m], np.clip(g * 1.45 + 65, 0, 255)[amber_m],
                        np.clip(b * 2.0 + 45, 0, 255)[amber_m], np.full(int(amber_m.sum()), 255.0)], axis=1)
        out[amber_m] = hot
    return Image.fromarray(out.astype(np.uint8), "RGBA")


def fit(name, red, amber, box):
    """Per-rig hand-fit rules. Returns (red, amber, notes)."""
    h, w = red.shape
    notes = []
    if name == 'top-blue-doubles':
        red[int(h * 0.91):, :] = False; amber[int(h * 0.91):, :] = False
        notes.append('dropped y>=0.91: mudflap logos + bottom tape row')
    if name == 'top-car-hauler':
        red[: int(h * 0.86), :] = False; amber[: int(h * 0.86), :] = False
        notes.append('rear band only cy>=0.86: deck cars + frame paint excluded; crossmember trio kept')
    if name == 'top-rv':
        red[int(h * 0.53): int(h * 0.75), :] = False
        amber[int(h * 0.53): int(h * 0.75), :] = False
        notes.append('swoosh band full-width y0.53-0.75 excluded (paint fragments; clusters live at cy>=0.83, top row at 0.50)')
    if name == 'top-wrecker':
        red[: int(h * 0.85), :] = False; amber[: int(h * 0.85), :] = False
        for xa, xb in ((0.115, 0.175), (0.83, 0.885)):
            red[int(h * 0.86): int(h * 0.94), int(w * xa): int(w * xb)] = False
            amber[int(h * 0.86): int(h * 0.94), int(w * xa): int(w * xb)] = False
        notes.append('rear bar band only cy>=0.85 (machinery/hooks excluded); inner/middle lamp pair excluded')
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
    for name in names:
        img = Image.open(os.path.join(TRUCKS, f'{name}.png')).convert('RGBA')
        h, w = img.size[1], img.size[0]
        full = 'livestock' in name
        red, amber, arr = detect(img, rear_frac=0.0 if full else 0.50)
        for (fx0, fy0, fx1, fy1) in EXCLUDE.get(name, []):
            x0, y0, x1, y1 = int(fx0 * w), int(fy0 * h), int(fx1 * w), int(fy1 * h)
            red[y0:y1, x0:x1] = False; amber[y0:y1, x0:x1] = False
        box = content_box(arr)
        red, amber, notes = fit(name, red, amber, box)
        both = red | amber
        fcomps = comps_of(both, box)
        rear = [c for c in fcomps if c['cy'] >= REAR_CY]
        middle = [c for c in rear if MID_X[0] <= c['cx'] <= MID_X[1]]
        left = [c for c in rear if c['cx'] < MID_X[0]]
        right = [c for c in rear if c['cx'] > MID_X[1]]

        hz_r, hz_a = red.copy(), amber.copy()
        mid_px = 0
        if name not in MIDDLE_WAIVED:
            for c in middle:
                m = comp_mask(both.shape, c)
                mid_px += int((both & m).sum())
                hz_r[m] = False; hz_a[m] = False
        paint(hz_r, hz_a, arr, 0.008, 105).save(os.path.join(OUTDIR, f'lamp-{name}.png'))

        for group, tag in ((left, 'l'), (right, 'r')):
            side = np.zeros_like(both)
            for c in group:
                side |= comp_mask(both.shape, c)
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
        print(f"{name}: L={len(left)} R={len(right)} mid_px={mid_px} notes={notes}")

    render_lightbar()
    print('lamp layers + wrecker light bar done')


def render_lightbar():
    """The wrecker's front light bar: 3 state layers (see header)."""
    from PIL import ImageDraw, ImageFilter
    SS = 3
    W, H = 565, 1029
    BX0, BY0, BX1, BY1 = 55, 60, 510, 114
    centers = [BX0 + (BX1 - BX0) * (i + 0.5) / 12 for i in range(12)]
    CY = (BY0 + BY1) / 2
    R_OUT, R_LENS = 19, 15.5
    SECTIONS = [(255, 42, 30), (255, 194, 26), (234, 242, 255)]
    DARK_TINT = [(58, 21, 18), (58, 46, 16), (42, 46, 51)]
    for lit_section, nm in enumerate(('red', 'yellow', 'white')):
        img = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
        glow = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        col = SECTIONS[lit_section]
        gd.rounded_rectangle([(centers[lit_section * 4] - R_OUT * 1.2) * SS,
                              (CY - R_OUT * 1.25) * SS,
                              (centers[lit_section * 4 + 3] + R_OUT * 1.2) * SS,
                              (CY + R_OUT * 1.25) * SS],
                             radius=22 * SS, fill=col + (120,))
        img = Image.alpha_composite(img, glow.filter(ImageFilter.GaussianBlur(10 * SS)))
        d = ImageDraw.Draw(img)
        d.rounded_rectangle([BX0 * SS, BY0 * SS, BX1 * SS, BY1 * SS], radius=10 * SS,
                            fill=(10, 10, 12, 255), outline=(52, 52, 58, 255), width=2 * SS)
        d.line([BX0 * SS, (BY0 + 3) * SS, BX1 * SS, (BY0 + 3) * SS],
               fill=(90, 90, 98, 160), width=1 * SS)
        for i, cx in enumerate(centers):
            sec = i // 4
            cxp, cyp = cx * SS, CY * SS
            d.ellipse([cxp - R_OUT * SS, cyp - R_OUT * SS, cxp + R_OUT * SS, cyp + R_OUT * SS],
                      fill=(16, 16, 18, 255), outline=(64, 64, 70, 255), width=1 * SS)
            if sec == lit_section:
                d.ellipse([cxp - R_LENS * SS, cyp - R_LENS * SS, cxp + R_LENS * SS, cyp + R_LENS * SS],
                          fill=SECTIONS[sec] + (255,))
                r2 = R_LENS * 0.55
                d.ellipse([cxp - r2 * SS, cyp - r2 * SS, cxp + r2 * SS, cyp + r2 * SS],
                          fill=(255, 244, 214, 255))
                r3 = R_LENS * 0.26
                d.ellipse([cxp - r3 * SS, cyp - r3 * SS, cxp + r3 * SS, cyp + r3 * SS],
                          fill=(255, 255, 255, 255))
            else:
                d.ellipse([cxp - R_LENS * SS, cyp - R_LENS * SS, cxp + R_LENS * SS, cyp + R_LENS * SS],
                          fill=DARK_TINT[sec] + (255,), outline=(70, 70, 76, 255), width=1 * SS)
                r2 = R_LENS * 0.4
                d.ellipse([cxp - r2 * SS, cyp - r2 * SS, cxp + r2 * SS, cyp + r2 * SS],
                          fill=(24, 24, 27, 255))
        img.resize((W, H), Image.LANCZOS).save(
            os.path.join(OUTDIR, f'lightbar-wrecker-{nm}.png'))


if __name__ == '__main__':
    main()
