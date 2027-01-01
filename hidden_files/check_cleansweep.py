#!/usr/bin/env python3
"""Clean Sweep census: (1) every lamp file referenced by
vehicles.ts exists; (2) files outside the edited set are
byte-identical to the pre-edit md5 manifest (covers the
wrecker hands-off rule and the approved rigs); (3) for every
edited hazard layer, each audited removal is absent and each
kept lamp is still present (component match vs the pre-edit
extraction); additions are present at their stamp points."""
import hashlib
import json
import os
import re
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAMPS = os.path.join(ROOT, "assets/trucks/lamps")
WORK = os.path.join(ROOT, "hidden_files/cleansweep_work")

EXPECTED_CHANGED = {
    'lamp-bobtail-blue-doubles.png', 'lamp-bobtail-car-hauler.png',
    'lamp-bobtail-cascadia.png', 'lamp-bobtail-log-truck.png',
    'lamp-bobtail-pete-grain.png', 'lamp-bobtail-volvo-bw.png',
    'lamp-bobtail-volvo-red.png', 'lamp-top-blue-doubles.png',
    'lamp-top-car-hauler.png', 'lamp-top-cascadia.png',
    'lamp-top-log-truck.png', 'lamp-top-pete-livestock.png',
    'lamp-top-purple-bulk.png', 'lamp-top-ram-hotshot.png',
    'lamp-top-rv.png', 'lamp-top-teal-flatbed.png',
    'lamp-top-volvo-bw.png', 'lamp-top-volvo-red.png',
    'lamp-top-volvo-van.png', 'lamp-top-white-car-hauler.png',
    'seq-bobtail-blue-doubles-l1.png',
    'seq-bobtail-blue-doubles-l2.png',
    'seq-bobtail-blue-doubles-r1.png',
    'seq-bobtail-blue-doubles-r2.png',
    'seq-bobtail-volvo-bw-l1.png',
    'seq-top-blue-doubles-r1.png',
    'seq-top-white-car-hauler-l1.png',
    'seq-top-white-car-hauler-r1.png',
}
# extra log-truck removals applied in the follow-up pass
EXTRA_REMOVED = {'top-log-truck': [42, 43, 44, 45]}


def md5(path):
    with open(path, 'rb') as f:
        return hashlib.md5(f.read()).hexdigest()


def centroids(path):
    a = np.asarray(Image.open(path).convert('RGBA'))
    alpha = a[..., 3]
    lab, n = ndimage.label(alpha > 12)
    out = []
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        if len(xs) < 8:
            continue
        w = alpha[ys, xs].astype(np.float64)
        out.append((float((xs * w).sum() / w.sum()),
                    float((ys * w).sum() / w.sum())))
    return out


def near(pts, x, y, rad=26):
    return any((x - px) ** 2 + (y - py) ** 2 < rad * rad
               for (px, py) in pts)


def main():
    ok = True
    src = open(os.path.join(ROOT, "constants/vehicles.ts")).read()
    refs = sorted(set(re.findall(
        r"trucks/lamps/([a-z0-9\-]+\.png)", src)))
    missing = [r for r in refs
               if not os.path.exists(os.path.join(LAMPS, r))]
    print(f"vehicles.ts lamp refs: {len(refs)}, missing: {missing}")
    if missing:
        ok = False
    before = json.load(open(os.path.join(WORK, "md5-before.json")))
    changed = {fn for fn, h in before.items()
               if md5(os.path.join(LAMPS, fn)) != h}
    print(f"lamp files: {len(before)}, changed: {len(changed)}")
    if changed != EXPECTED_CHANGED:
        print("  UNEXPECTED changed:", sorted(
            changed - EXPECTED_CHANGED))
        print("  MISSING changed:", sorted(
            EXPECTED_CHANGED - changed))
        ok = False
    wrecker = [f for f in before if 'wrecker' in f]
    wbad = [f for f in wrecker if f in changed]
    print(f"wrecker files: {len(wrecker)}, changed: {wbad}")
    if wbad:
        ok = False

    # structural per-rig check against the audit spec
    spec_ns = {}
    spec_src = open(os.path.join(WORK, "apply_edits.py")).read()
    head = spec_src.split("def md5")[0]
    head = head.replace(
        'with open(os.path.join(WORK, "blobs.json")) as f:\n'
        '    BLOBS = json.load(f)',
        'BLOBS = json.load(open(os.path.join(WORK, "blobs.json")))')
    exec(head, spec_ns)
    REMOVE_IDS = spec_ns['REMOVE_IDS']
    ADD = spec_ns['ADD']
    BLOBS = json.load(open(os.path.join(WORK, "blobs.json")))
    for name in sorted(set(REMOVE_IDS) | set(ADD)):
        removed = set(REMOVE_IDS.get(name, []))
        removed |= set(EXTRA_REMOVED.get(name, []))
        cur = centroids(os.path.join(LAMPS, f"lamp-{name}.png"))
        old = BLOBS[name]['blobs']
        bad_gone = [i for i in removed
                    if near(cur, *[(b['cx'], b['cy']) for b in old
                                   if b['id'] == i][0], rad=10)]
        lost = [b['id'] for b in old
                if b['id'] not in removed
                and not near(cur, b['cx'], b['cy'])]
        adds = ADD.get(name, [])
        adds_missing = [(x, y) for (x, y, r, k) in adds
                        if not near(cur, x, y, rad=30)]
        status = "✓" if not (bad_gone or lost or adds_missing) \
            else "FAIL"
        if status == "FAIL":
            ok = False
        print(f"  {name}: removed {len(removed)} absent="
              f"{not bad_gone}, kept lost={lost}, "
              f"adds missing={adds_missing} {status}")
    print("CLEAN SWEEP CENSUS:", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
