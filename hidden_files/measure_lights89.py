#!/usr/bin/env python3
"""Build #89 (item 5): MEASURED light anchors for the nav marker.

For every vehicle art set, find the vehicle's real light positions
in the art itself:

- FRONT pair (headlights / front turn signals): amber-dominant or
  bright-neutral pixel clusters in the front band (top 22% of the
  art's alpha silhouette), split left/right of the silhouette
  center. A cluster that spans most of the band's width is body
  paint, not lights, and is rejected. Fallback when no cluster
  qualifies: the silhouette's own front corners (measured from the
  art, inset 5.5% of its width / 4.5% of its height) — still the
  vehicle's own geometry, never the marker frame's corners.
- REAR pair (tail / brake lights): red-dominant clusters in the
  rear band (bottom 20% of the silhouette), same split/fallback.
- SIDE markers: at fixed fractions of the silhouette's length
  (0.30 / 0.62 amber, 0.90 red), x = the silhouette's actual edge
  at that row (inset ~1.5% of canvas width) — the art's real
  width at that point, not a frame constant.

Outputs:
- light-anchors89.json (the raw measurements + provenance)
- light-anchors89.ts   (the tables map.tsx / navOptions consume)
- light-anchors89-contact.png (every art with its anchors drawn
  on, for visual verification)

Coordinate spaces (documented at each table in the .ts):
- articulated pieces: fractions of the piece canvas (the marker's
  pivot layers map the piece canvas linearly onto 92 x pieceH dp).
- rigid one-piece art: final 92x150 FRAME dp, contain-mapped from
  the master through the same transform the marker renders.
- bobtail masters: fractions of the master's alpha bbox (the
  bobtail branch's art box estimates that bbox in the frame).
"""
import json
import os

import numpy as np
from PIL import Image, ImageDraw

GEOPRO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
NAV = os.path.join(GEOPRO, 'assets', 'markers-nav')
TRUCKS = os.path.join(GEOPRO, 'assets', 'trucks')
OUT = os.path.dirname(os.path.abspath(__file__))

ARTICULATED = [
    'cascadia', 'volvo-red', 'teal-flatbed', 'log-truck', 'green-tanker',
    'car-hauler', 'purple-bulk', 'blue-doubles', 'volvo-bw', 'ram-hotshot',
    'pete-livestock', 'pete-grain', 'volvo-van',
]
RIGID = ['rv', 'tour-bus', 'dump-truck', 'wrecker']
BOBTAILS = ARTICULATED  # the same 13 makes carry bobtail masters


def load_rgba(path):
    im = Image.open(path).convert('RGBA')
    return np.asarray(im).astype(np.int32), im


def alpha_bbox(a):
    ys, xs = np.nonzero(a[..., 3] > 40)
    return int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())


def cluster(mask, min_px):
    ys, xs = np.nonzero(mask)
    if len(xs) < min_px:
        return None
    return float(xs.mean()), float(ys.mean()), len(xs)


def distrust_lopsided_center(pair, bb):
    """One side detected, the other not — and the detected point
    sits in the middle 30% of the silhouette (a center marker-light
    bar, not a corner light): the pair would read lopsided (one
    dot on the corner, one near the centerline). Distrust the
    center detection and give that side the silhouette-corner
    fallback too, so the pair stays a pair. When BOTH sides
    detect (e.g. the Ram hotshot cab, whose front light bar
    genuinely spans the middle), both stand."""
    x0, _, x1, _ = bb
    bw = x1 - x0 + 1
    det = [i for i, p in enumerate(pair) if p[2] == 'detected']
    if len(det) != 1:
        return pair
    i = det[0]
    rel = (pair[i][0] - x0) / bw
    if abs(rel - 0.5) < 0.15:
        j = 1 - i
        # Mirror the other side about the silhouette center, so
        # the pair keeps one height and equal inset.
        pair[i] = (x0 + x1 - pair[j][0], pair[j][1], 'fallback-center-distrust', pair[i][3])
    return pair


def front_pair(a, bb):
    x0, y0, x1, y1 = bb
    bw, bh = x1 - x0 + 1, y1 - y0 + 1
    band_h = max(2, int(round(bh * 0.22)))
    sub = a[y0:y0 + band_h, x0:x1 + 1]
    r, g, b, al = sub[..., 0], sub[..., 1], sub[..., 2], sub[..., 3]
    amber = (al > 40) & (r >= 150) & (g >= 60) & (g <= 205) & (b <= 115) & ((r - b) >= 80)
    bright = (al > 40) & (r >= 195) & (g >= 195) & (b >= 185) & ((np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)) <= 48)
    cand = amber | bright
    mid = bw // 2
    out = []
    for side, sl in (('l', slice(0, mid)), ('r', slice(mid, bw))):
        m = cand[:, sl]
        n = int(m.sum())
        # A cluster spanning >55% of the half-band's width is the
        # body/fascia paint, not a light.
        cols = np.nonzero(m.any(axis=0))[0]
        span = (cols.max() - cols.min() + 1) if len(cols) else 0
        if n >= 6 and span <= 0.55 * (mid if side == 'l' else bw - mid):
            ys, xs = np.nonzero(m)
            out.append((x0 + (xs.mean() + (0 if side == 'l' else mid)), y0 + ys.mean(), 'detected', n))
        else:
            fx = x0 + 0.055 * bw if side == 'l' else x1 - 0.055 * bw
            out.append((fx, y0 + 0.045 * bh, 'fallback-silhouette', n))
    return distrust_lopsided_center(out, bb)


def rear_pair(a, bb):
    x0, y0, x1, y1 = bb
    bw, bh = x1 - x0 + 1, y1 - y0 + 1
    band_h = max(2, int(round(bh * 0.20)))
    sub = a[y1 - band_h + 1:y1 + 1, x0:x1 + 1]
    r, g, b, al = sub[..., 0], sub[..., 1], sub[..., 2], sub[..., 3]
    red = (al > 40) & (r >= 110) & ((r - g) >= 50) & ((r - b) >= 50)
    mid = bw // 2
    out = []
    for side, sl in (('l', slice(0, mid)), ('r', slice(mid, bw))):
        m = red[:, sl]
        n = int(m.sum())
        if n >= 6:
            ys, xs = np.nonzero(m)
            out.append((x0 + (xs.mean() + (0 if side == 'l' else mid)), (y1 - band_h + 1) + ys.mean(), 'detected', n))
        else:
            fx = x0 + 0.055 * bw if side == 'l' else x1 - 0.055 * bw
            out.append((fx, y1 - 0.04 * bh, 'fallback-silhouette', n))
    return distrust_lopsided_center(out, bb)


def side_points(a, bb, fracs):
    """At each length fraction, the silhouette's left/right edge x."""
    x0, y0, x1, y1 = bb
    bh = y1 - y0 + 1
    alpha = a[..., 3] > 40
    pts = []
    for f in fracs:
        y = int(round(y0 + f * (bh - 1)))
        row = None
        for dy in (0, -1, 1, -2, 2, -3, 3):
            yy = min(max(y + dy, 0), a.shape[0] - 1)
            xs = np.nonzero(alpha[yy])[0]
            if len(xs):
                row = (int(xs.min()), int(xs.max()), yy)
                break
        if row is None:
            continue
        pts.append({'yFrac': f, 'xl': row[0], 'xr': row[1], 'y': row[2]})
    return pts


results = {'articulated': {}, 'rigid': {}, 'bobtail': {}}
contact = []  # (image, [(x, y, color)], label)


def note_contact(im, pts, label):
    contact.append((im.copy(), pts, label))


# ---------- articulated pieces (fractions of the piece canvas) ----------
for make in ARTICULATED:
    entry = {}
    cab_path = os.path.join(NAV, f'{make}-cab.png')
    a, im = load_rgba(cab_path)
    H, W = a.shape[:2]
    bb = alpha_bbox(a)
    fp = front_pair(a, bb)
    entry['cab'] = {
        'front': [[round(x / W, 4), round(y / H, 4)] for x, y, _, _ in fp],
        'frontSrc': [s for _, _, s, _ in fp],
        'canvas': [W, H], 'bbox': bb,
    }
    note_contact(im, [(fp[0][0], fp[0][1], 'orange'), (fp[1][0], fp[1][1], 'orange')], f'{make} cab')

    tr_path = os.path.join(NAV, f'{make}-trailer.png')
    a, im = load_rgba(tr_path)
    H, W = a.shape[:2]
    bb = alpha_bbox(a)
    rp = rear_pair(a, bb)
    sides = side_points(a, bb, [0.30, 0.62, 0.90])
    inset = max(1.0, 0.015 * W)
    entry['trailer'] = {
        'rear': [[round(x / W, 4), round(y / H, 4)] for x, y, _, _ in rp],
        'rearSrc': [s for _, _, s, _ in rp],
        'sideAmber': [
            {'y': round(p['y'] / H, 4), 'xl': round((p['xl'] + inset) / W, 4), 'xr': round((p['xr'] - inset) / W, 4)}
            for p in sides if p['yFrac'] in (0.30, 0.62)
        ],
        'sideRed': [
            {'y': round(p['y'] / H, 4), 'xl': round((p['xl'] + inset) / W, 4), 'xr': round((p['xr'] - inset) / W, 4)}
            for p in sides if p['yFrac'] == 0.90
        ],
        'canvas': [W, H], 'bbox': bb,
    }
    pts = [(rp[0][0], rp[0][1], 'red'), (rp[1][0], rp[1][1], 'red')]
    for p in sides:
        pts += [(p['xl'] + inset, p['y'], 'cyan'), (p['xr'] - inset, p['y'], 'cyan')]
    note_contact(im, pts, f'{make} trailer')

    if make == 'blue-doubles':
        t2_path = os.path.join(NAV, 'blue-doubles-trailer2.png')
        a, im = load_rgba(t2_path)
        H, W = a.shape[:2]
        bb = alpha_bbox(a)
        rp = rear_pair(a, bb)
        sides = side_points(a, bb, [0.30, 0.62, 0.90])
        inset = max(1.0, 0.015 * W)
        entry['trailer2'] = {
            'rear': [[round(x / W, 4), round(y / H, 4)] for x, y, _, _ in rp],
            'rearSrc': [s for _, _, s, _ in rp],
            'sideAmber': [
                {'y': round(p['y'] / H, 4), 'xl': round((p['xl'] + inset) / W, 4), 'xr': round((p['xr'] - inset) / W, 4)}
                for p in sides if p['yFrac'] in (0.30, 0.62)
            ],
            'sideRed': [
                {'y': round(p['y'] / H, 4), 'xl': round((p['xl'] + inset) / W, 4), 'xr': round((p['xr'] - inset) / W, 4)}
                for p in sides if p['yFrac'] == 0.90
            ],
            'canvas': [W, H], 'bbox': bb,
        }
        pts = [(rp[0][0], rp[0][1], 'red'), (rp[1][0], rp[1][1], 'red')]
        for p in sides:
            pts += [(p['xl'] + inset, p['y'], 'cyan'), (p['xr'] - inset, p['y'], 'cyan')]
        note_contact(im, pts, 'blue-doubles trailer2')
    results['articulated'][make] = entry

# ---------- rigid one-piece art (final frame dp via contain) ----------
for make in RIGID:
    path = os.path.join(TRUCKS, f'top-{make}.png')
    a, im = load_rgba(path)
    H, W = a.shape[:2]
    bb = alpha_bbox(a)
    fp = front_pair(a, bb)
    rp = rear_pair(a, bb)
    sides = side_points(a, bb, [0.35, 0.62, 0.88])
    s = min(92 / W, 150 / H)
    ox, oy = (92 - W * s) / 2, (150 - H * s) / 2
    inset = max(1.0, 0.015 * W)

    def dp(x, y):
        return [round(ox + x * s, 2), round(oy + y * s, 2)]

    results['rigid'][make] = {
        'front': [dp(x, y) for x, y, _, _ in fp],
        'frontSrc': [src for _, _, src, _ in fp],
        'rear': [dp(x, y) for x, y, _, _ in rp],
        'rearSrc': [src for _, _, src, _ in rp],
        'sideAmber': [dp(p['xl'] + inset, p['y']) + dp(p['xr'] - inset, p['y']) for p in sides if p['yFrac'] in (0.35, 0.62)],
        'sideRed': [dp(p['xl'] + inset, p['y']) + dp(p['xr'] - inset, p['y']) for p in sides if p['yFrac'] == 0.88],
        'canvas': [W, H], 'bbox': bb,
        'contain': {'scale': round(s, 5), 'ox': round(ox, 2), 'oy': round(oy, 2)},
    }
    pts = [(fp[0][0], fp[0][1], 'orange'), (fp[1][0], fp[1][1], 'orange'),
           (rp[0][0], rp[0][1], 'red'), (rp[1][0], rp[1][1], 'red')]
    for p in sides:
        pts += [(p['xl'] + inset, p['y'], 'cyan'), (p['xr'] - inset, p['y'], 'cyan')]
    note_contact(im, pts, f'{make} rigid')

# ---------- bobtail masters (fractions of the alpha bbox) ----------
for make in BOBTAILS:
    path = os.path.join(TRUCKS, f'bobtail-{make}.png')
    a, im = load_rgba(path)
    H, W = a.shape[:2]
    bb = alpha_bbox(a)
    x0, y0, x1, y1 = bb
    bw, bh = x1 - x0 + 1, y1 - y0 + 1
    fp = front_pair(a, bb)
    rp = rear_pair(a, bb)
    results['bobtail'][make] = {
        'front': [[round((x - x0) / bw, 4), round((y - y0) / bh, 4)] for x, y, _, _ in fp],
        'frontSrc': [src for _, _, src, _ in fp],
        'rear': [[round((x - x0) / bw, 4), round((y - y0) / bh, 4)] for x, y, _, _ in rp],
        'rearSrc': [src for _, _, src, _ in rp],
        'canvas': [W, H], 'bbox': bb,
        'canvasAspect': round(W / H, 4),
    }
    note_contact(im, [(fp[0][0], fp[0][1], 'orange'), (fp[1][0], fp[1][1], 'orange'),
                      (rp[0][0], rp[0][1], 'red'), (rp[1][0], rp[1][1], 'red')], f'{make} bobtail')

with open(os.path.join(OUT, 'light-anchors89.json'), 'w') as f:
    json.dump(results, f, indent=1)

# ---------- contact sheet ----------
cols = 4
cell_w, cell_h = 260, 300
rows = (len(contact) + cols - 1) // cols
sheet = Image.new('RGB', (cols * cell_w, rows * cell_h), (24, 24, 24))
dr = ImageDraw.Draw(sheet)
for i, (img, pts, label) in enumerate(contact):
    cx, cy = (i % cols) * cell_w, (i // cols) * cell_h
    thumb = img.copy()
    thumb.thumbnail((cell_w - 10, cell_h - 30))
    sheet.paste(thumb, (cx + 5, cy + 22), thumb)
    sx = thumb.width / img.width
    sy = thumb.height / img.height
    for (x, y, color) in pts:
        px, py = cx + 5 + x * sx, cy + 22 + y * sy
        dr.ellipse([px - 4, py - 4, px + 4, py + 4], outline=color, width=2)
    dr.text((cx + 6, cy + 5), label, fill=(255, 255, 255))
sheet.save(os.path.join(OUT, 'light-anchors89-contact.png'))

# ---------- provenance summary ----------
det = fb = 0
for group in results.values():
    for entry in group.values():
        for piece in entry.values():
            if isinstance(piece, dict):
                for k in ('frontSrc', 'rearSrc'):
                    for s in piece.get(k, []):
                        if s == 'detected':
                            det += 1
                        else:
                            fb += 1
print(f'pairs detected: {det}, fallback: {fb}')
print('ram-hotshot bobtail canvas aspect:', results['bobtail']['ram-hotshot']['canvasAspect'])
for make, e in results['articulated'].items():
    print(make, 'cab front', e['cab']['front'], e['cab']['frontSrc'],
          '| trailer rear', e['trailer']['rear'], e['trailer']['rearSrc'])
for make, e in results['rigid'].items():
    print(make, 'front', e['front'], e['frontSrc'], '| rear', e['rear'], e['rearSrc'])
for make, e in results['bobtail'].items():
    print(make, 'bobtail front', e['front'], e['frontSrc'], '| rear', e['rear'], e['rearSrc'])
