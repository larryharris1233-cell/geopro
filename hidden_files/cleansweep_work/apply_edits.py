#!/usr/bin/env python3
"""Clean Sweep: apply the audited lamp-map edits.

Removals zero the exact component pixels (label maps from the
extraction) plus sub-threshold halo fringe. Additions stamp
glows with gen_lamps_angle.paint(). Seq layers inherit hazard
removals by centroid proximity. Wrecker files are never opened
for writing. A pre-edit md5 manifest is verified at the end so
untouched files (incl. all approved rigs) prove byte-identical.
"""
import hashlib
import importlib.util
import json
import os

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
TRUCKS = os.path.join(ROOT, "assets/trucks")
LAMPS = os.path.join(TRUCKS, "lamps")
WORK = os.path.join(ROOT, "hidden_files/cleansweep_work")

spec = importlib.util.spec_from_file_location(
    'gl', os.path.join(ROOT, 'hidden_files/gen_lamps_angle.py'))
gl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gl)

with open(os.path.join(WORK, "blobs.json")) as f:
    BLOBS = json.load(f)

# ---------------- removal spec (hazard blob ids) ----------------
REMOVE_IDS = {
    'top-cascadia': [59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70,
                     73, 74, 75, 76, 79, 82, 83, 85, 86, 88, 90, 91,
                     92, 93, 95, 96, 97, 98, 99],
    'top-teal-flatbed': [21, 22, 24, 25],
    'top-volvo-red': [47, 57, 58, 59, 60, 61, 64, 65],
    'top-blue-doubles': [61, 62, 63, 64, 67, 73, 74],
    'top-volvo-van': [38, 44, 49, 50, 54],
    'top-volvo-bw': [6, 35, 36],
    'top-rv': [20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32,
               33, 34, 35],
    'top-purple-bulk': [38, 39, 40],
    'top-ram-hotshot': [23, 25, 35, 36, 39, 43, 44, 48, 49],
    'top-car-hauler': [29, 31, 40, 43, 45, 58, 60, 73, 74, 79, 80,
                       83, 84, 85, 88, 91, 92, 94, 96, 101, 102, 103,
                       104, 105, 107, 125, 126, 141, 142, 143, 145,
                       149, 150, 151, 153, 155, 156, 157],
    'top-white-car-hauler': [5],
    'bobtail-cascadia': [18],
    'bobtail-volvo-red': [30, 31, 34, 35, 36, 37],
    'bobtail-volvo-bw': [7, 8, 9, 10, 11, 18],
    'bobtail-car-hauler': [34, 35, 36, 41, 42, 43, 44, 45, 50],
    'bobtail-pete-grain': [14, 15, 16, 17, 18, 19],
    'bobtail-blue-doubles': [20, 21, 22, 23, 24, 25],
}
# log-truck: geometric rule (log bundle), rear bar lamp 51 kept
_lt = BLOBS['top-log-truck']
_LW, _LH = _lt['size']
REMOVE_IDS['top-log-truck'] = [
    b['id'] for b in _lt['blobs']
    if 60 < b['cx'] < 585 and 0.13 * _LH < b['cy'] < 0.875 * _LH
    and b['id'] != 51]
# bobtail-log-truck: hose-bay box rule
_bl = BLOBS['bobtail-log-truck']
_BW, _BH = _bl['size']
REMOVE_IDS['bobtail-log-truck'] = [
    b['id'] for b in _bl['blobs']
    if 0.36 * _BW < b['cx'] < 0.64 * _BW
    and 0.36 * _BH < b['cy'] < 0.58 * _BH]

# ---------------- additions (cx, cy, r, kind) ----------------
ADD = {
    'top-pete-livestock': [
        (576, 1575, 38, 'red'), (588, 1785, 38, 'red'),
        (598, 1985, 38, 'red'), (610, 2185, 38, 'red')],
    'top-cascadia': [
        (61, 970, 13, 'amber'), (592, 1430, 13, 'amber')],
    'top-white-car-hauler': [
        (216, 108, 6, 'amber'), (262, 108, 6, 'amber'),
        (287, 108, 6, 'amber'), (312, 108, 6, 'amber'),
        (349, 108, 6, 'amber'),
        (95, 142, 5, 'amber'), (467, 152, 5, 'amber'),
        (491, 690, 27, 'red'), (510, 780, 7, 'amber'),
        (54, 781, 7, 'amber'), (516, 1002, 11, 'amber'),
        (496, 1023, 5, 'red'), (20, 1048, 9, 'amber'),
        (9, 1067, 7, 'red'), (518, 1148, 16, 'red'),
        (545, 1279, 7, 'amber'), (23, 1429, 4, 'amber'),
        (26, 1472, 6, 'red'), (544, 1480, 29, 'red'),
        (25, 1507, 29, 'red'), (535, 1515, 4, 'amber'),
        (534, 1522, 4, 'white'), (498, 1634, 6, 'white'),
        (500, 1655, 7, 'white'), (504, 1704, 6, 'white'),
        (304, 1748, 7, 'amber'), (281, 1749, 7, 'amber')],
}
# extra seq-only removal points (hazard keeps these lamps)
SEQ_ONLY_REMOVE = {
    'top-white-car-hauler': [(162, 1564), (401, 1563)],
}


def md5(path):
    with open(path, 'rb') as f:
        return hashlib.md5(f.read()).hexdigest()


def components(img):
    """Recompute blob components exactly as the extraction did;
    returns list of (cx, cy, label_value)."""
    a = np.asarray(img)
    alpha = a[..., 3]
    lab, n = ndimage.label(alpha > 12)
    out = []
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        if len(xs) < 8:
            continue
        wts = alpha[ys, xs].astype(np.float64)
        out.append((float((xs * wts).sum() / wts.sum()),
                    float((ys * wts).sum() / wts.sum()), i))
    return lab, out


def remove_blobs(path, points):
    """Zero every component whose centroid is within 3px of a
    point in `points` (list of (cx, cy)); returns count."""
    img = Image.open(path).convert('RGBA')
    arr = np.asarray(img).copy()
    lab, comps = components(img)
    kill = set()
    for (cx, cy, lv) in comps:
        if any((cx - px) ** 2 + (cy - py) ** 2 < 9 for (px, py)
               in points):
            kill.add(lv)
    if not kill:
        return 0
    mask = np.isin(lab, list(kill))
    fringe = ndimage.binary_dilation(mask, iterations=3) \
        & (arr[..., 3] <= 12) & (arr[..., 3] > 0)
    arr[mask] = 0
    arr[fringe] = 0
    Image.fromarray(arr, 'RGBA').save(path)
    return len(kill)


def add_blobs(path, adds):
    img = Image.open(path).convert('RGBA')
    for (cx, cy, r, kind) in adds:
        g, ox, oy = gl.paint(cx, cy, r, kind)
        tile = Image.fromarray(
            np.clip(g, 0, 255).astype(np.uint8), 'RGBA')
        img.alpha_composite(tile, (max(0, ox), max(0, oy)))
    img.save(path)
    return len(adds)


def main():
    manifest = {}
    for fn in sorted(os.listdir(LAMPS)):
        manifest[fn] = md5(os.path.join(LAMPS, fn))
    json.dump(manifest, open(os.path.join(
        WORK, "md5-before.json"), "w"), indent=0)

    log = []
    removed_points = {}  # name -> [(cx, cy)]
    for name, ids in sorted(REMOVE_IDS.items()):
        pts = []
        byid = {b['id']: b for b in BLOBS[name]['blobs']}
        for i in ids:
            assert i in byid, f"{name} blob {i} missing"
            pts.append((byid[i]['cx'], byid[i]['cy']))
        removed_points[name] = pts
        n = remove_blobs(os.path.join(LAMPS, f"lamp-{name}.png"), pts)
        log.append(f"{name}: removed {n} hazard blobs "
                   f"(spec {len(ids)})")
    # seq propagation
    for name, pts in sorted(removed_points.items()):
        extra = SEQ_ONLY_REMOVE.get(name, [])
        allpts = pts + extra
        for side in 'lr':
            for step in (1, 2, 3):
                sp = os.path.join(
                    LAMPS, f"seq-{name}-{side}{step}.png")
                if os.path.exists(sp):
                    n = remove_blobs(sp, allpts)
                    if n:
                        log.append(f"  seq-{name}-{side}{step}: "
                                   f"removed {n}")
    if 'top-white-car-hauler' in SEQ_ONLY_REMOVE and \
            'top-white-car-hauler' not in removed_points:
        pass  # handled above (it is in REMOVE_IDS)
    for name, adds in sorted(ADD.items()):
        n = add_blobs(os.path.join(LAMPS, f"lamp-{name}.png"), adds)
        log.append(f"{name}: added {n} hazard blobs")
    for line in log:
        print(line, flush=True)
    # verify untouched set
    changed = []
    for fn, h in manifest.items():
        now = md5(os.path.join(LAMPS, fn))
        if now != h:
            changed.append(fn)
    print("CHANGED FILES:", len(changed))
    for fn in changed:
        print("  ", fn)
    json.dump(changed, open(os.path.join(
        WORK, "changed-files.json"), "w"), indent=1)


if __name__ == '__main__':
    main()
