#!/usr/bin/env python3
"""Verify Build #44 independently of the poller: a second
`eas build:view --json` read, a curl range GET on the APK URL
(expect HTTP 206 + PK zip header — curl, not urllib: the signed
redirect false-negatives urllib, per the Build #40 log), and the
embedded key LENGTHS from the APK's assets/app.config (values
never printed). Same credential pattern as the submit scripts."""
import json
import os
import subprocess
import sys
import zipfile

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

BUILD_ID = "f7eaa8d3-289a-4d24-bbbf-34f13cb86452"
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
    ["curl", "-s", "-o", "/tmp/b44_head.bin", "-w", "%{http_code}",
     "-H", "Range: bytes=0-3", url],
    capture_output=True, text=True, timeout=180,
)
head = open("/tmp/b44_head.bin", "rb").read()
print("RANGE status:", hdr.stdout.strip(), "| header bytes:", head.hex(" "),
      "| PK:", head[:2] == b"PK")

apk_path = "/tmp/build44.apk"
subprocess.run(["curl", "-sL", "-o", apk_path, url], timeout=600, check=True)
print("APK bytes:", os.path.getsize(apk_path))
with zipfile.ZipFile(apk_path) as z:
    names = [n for n in z.namelist() if n.endswith("app.config")]
    print("app.config entries:", names)
    cfg = json.loads(z.read(names[0]))
extra = cfg.get("extra", {})
for k in ["googleMapsKey", "googleRoutesKey", "googleGeocodeKey",
          "hereApiKey", "mapillaryToken"]:
    v = extra.get(k)
    print(f"KEYLEN {k}: {len(v) if isinstance(v, str) else v}")


# Build #44 proof: the markers-nav icons must exist in the APK as
# density buckets (drawable-mdpi/xhdpi/xxhdpi) with the right pixel
# sizes per bucket — that is what makes Android's decodeResource
# render them at true logical size instead of upscaling mdpi ~3x.
import io
from PIL import Image
with zipfile.ZipFile(apk_path) as z:
    names = z.namelist()
    marker_entries = sorted(
        n for n in names if "markersnav" in n.lower()
    )
    print("MARKER drawable entries:", len(marker_entries))
    for n in marker_entries:
        if "pacman" in n and "closed" not in n:
            im = Image.open(io.BytesIO(z.read(n)))
            print("PACMAN bucket:", n, "->", im.size)
    buckets = {}
    for n in marker_entries:
        for b in ("drawable-mdpi", "drawable-xhdpi", "drawable-xxhdpi"):
            if b in n:
                buckets[b] = buckets.get(b, 0) + 1
    print("MARKER buckets:", buckets)
