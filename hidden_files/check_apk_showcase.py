#!/usr/bin/env python3
"""SHOWCASE step: in-APK asset census. Every source asset
under assets/trucks/ (art, pickers, lamps) must appear
inside the APK matched by (dimensions, decoded-pixel
hash) — the facingseq step's method. Prints counts and
any misses.
"""
import hashlib
import io
import os
import sys
import zipfile

from PIL import Image

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
APK = sys.argv[1] if len(sys.argv) > 1 else "/home/hatch/workspace/.tmp-eas/showcase.apk"


def sig(data: bytes):
    # Normalize the way the bundler does: RGB under fully
    # transparent pixels is zeroed on the way into the APK
    # (the menudash step's winstrobe note), so zero it on
    # both sides before hashing.
    im = Image.open(io.BytesIO(data)).convert("RGBA")
    px = bytearray(im.tobytes())
    for i in range(0, len(px), 4):
        if px[i + 3] == 0:
            px[i] = px[i + 1] = px[i + 2] = 0
    return (im.size, hashlib.sha256(bytes(px)).hexdigest())


z = zipfile.ZipFile(APK)
apk_sigs = {}
for n in z.namelist():
    if n.lower().endswith(".png"):
        try:
            apk_sigs.setdefault(sig(z.read(n)), []).append(n)
        except Exception:
            pass
print(f"APK png signatures: {len(apk_sigs)}")

total = matched = 0
misses = []
base = os.path.join(ROOT, "assets/trucks")
for dirpath, _, files in os.walk(base):
    for f in sorted(files):
        if not f.endswith(".png"):
            continue
        total += 1
        s = sig(open(os.path.join(dirpath, f), "rb").read())
        if s in apk_sigs:
            matched += 1
        else:
            misses.append(os.path.relpath(os.path.join(dirpath, f), ROOT))
print(f"source truck assets: {total}, matched in APK: {matched}")
for m in misses:
    print("MISS:", m)
sys.exit(1 if misses else 0)
