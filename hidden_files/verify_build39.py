#!/usr/bin/env python3
"""Verify Build #39 independently of the poller: a second
`eas build:view --json` read, a live range GET on the APK URL
(expect HTTP 206 + PK zip header), and the embedded key
LENGTHS from the APK's assets/app.config (values never
printed). Same credential pattern as the submit/poll scripts."""
import json
import os
import re
import subprocess
import sys
import urllib.request
import zipfile

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

BUILD_ID = "83bd2368-c9c9-46d2-92cc-84254dd01a17"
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

req = urllib.request.Request(url, headers={"Range": "bytes=0-3"})
with urllib.request.urlopen(req, timeout=120) as r:
    head = r.read()
    print("RANGE status:", r.status, "| header bytes:", head.hex(" "),
          "| PK:", head[:2] == b"PK")

apk_path = "/tmp/build39.apk"
urllib.request.urlretrieve(url, apk_path)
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
