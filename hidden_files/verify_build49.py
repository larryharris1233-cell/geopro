#!/usr/bin/env python3
"""Verify Build #49 independently of the poller: a second
`eas build:view --json` read, a curl range GET on the APK URL
(expect HTTP 206 + PK zip header — curl, not urllib: the signed
redirect false-negatives urllib, per the Build #40 log), the
embedded key LENGTHS from the APK's assets/app.config (values
never printed), and a content check that all 39 regenerated
markers-nav PNGs (13 icons x 3 scales, Build #49 sizes) are
present in the APK pixel-identical to source (decoded-pixel
hashes — Android's resource pipeline may recompress the PNG
bytes, so compare pixels, not files; same approach as #44).
Same credential pattern as the submit scripts."""
import hashlib
import io
import json
import os
import subprocess
import sys
import zipfile

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc
from PIL import Image

BUILD_ID = "105683b9-e78d-47bd-b5af-ec33daaf189a"
env = dict(os.environ)
env["EXPO_TOKEN"] = dc.dynamic_credential_entry("custom.expo", "access_token")["surrogate"]
env["CI"] = "1"

proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
    cwd="/home/hatch/workspace/trucker-app/geopro",
    env=env, capture_output=True, text=True, timeout=300,
)
data = json.loads(proc.stdout)
print("VIEW2 status:", data.get("status"))
print("VIEW2 expirationDate:", data.get("expirationDate"))
url = data.get("artifacts", {}).get("buildUrl")
print("VIEW2 buildUrl:", url)

# Range GET via curl: expect 206 + PK header.
hdr = subprocess.run(
    ["curl", "-sL", "-o", "/tmp/b49_head.bin", "-w", "%{http_code}",
     "-H", "Range: bytes=0-3", url],
    capture_output=True, text=True, timeout=180,
)
head = open("/tmp/b49_head.bin", "rb").read()
print("RANGE status:", hdr.stdout.strip(), "| header bytes:", head.hex(" "),
      "| PK:", head[:2] == b"PK")

apk_path = "/tmp/build49.apk"
subprocess.run(["curl", "-sL", "-o", apk_path, url], timeout=600, check=True)
print("APK bytes:", os.path.getsize(apk_path))
with zipfile.ZipFile(apk_path) as z:
    names = [n for n in z.namelist() if n.endswith("app.config")]
    print("app.config entries:", names)
    cfg = json.loads(z.read(names[0]))
    # Pixel-hash every PNG inside the APK once.
    apk_pixels = {}
    for n in z.namelist():
        if n.lower().endswith(".png"):
            try:
                im = Image.open(io.BytesIO(z.read(n))).convert("RGBA")
            except Exception:
                continue
            h = hashlib.sha256(im.tobytes()).hexdigest()
            apk_pixels.setdefault((im.size, h), 0)
            apk_pixels[(im.size, h)] += 1
extra = cfg.get("extra", {})
for k in ["googleMapsKey", "googleRoutesKey", "googleGeocodeKey",
          "hereApiKey", "mapillaryToken"]:
    v = extra.get(k)
    print(f"KEYLEN {k}: {len(v) if isinstance(v, str) else v}")

# All 39 markers-nav source PNGs must appear in the APK
# pixel-identical (size + decoded-pixel hash).
SRC = "/home/hatch/workspace/trucker-app/geopro/assets/markers-nav"
missing = []
found = 0
for fn in sorted(os.listdir(SRC)):
    if not fn.endswith(".png"):
        continue
    im = Image.open(os.path.join(SRC, fn)).convert("RGBA")
    h = hashlib.sha256(im.tobytes()).hexdigest()
    if (im.size, h) in apk_pixels:
        found += 1
    else:
        missing.append(f"{fn} {im.size}")
print(f"MARKERS in APK: {found}/39 pixel-identical")
if missing:
    print("MARKERS MISSING:", missing)
