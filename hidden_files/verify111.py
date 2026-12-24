#!/usr/bin/env python3
"""Build #111 APK verification: range GET (expect HTTP 206 +
PK header), full byte size, and baked app.config key LENGTHS
only (google / hereApiKey / hereTrafficKey — values never
printed). Also confirms the #111 work is in the shipped JS
bundle (crumb + component markers)."""
import json
import os
import subprocess
import sys
import zipfile

URL = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "build111-url.txt")).read().strip()
APK = "/home/hatch/workspace/.tmp-eas/apk111.apk"

r = subprocess.run(
    ["curl", "-s", "-o", "/tmp/r111.bin", "-w", "%{http_code}",
     "-H", "Range: bytes=0-3", URL],
    capture_output=True, text=True, timeout=120)
print("range GET http:", r.stdout.strip())
with open("/tmp/r111.bin", "rb") as f:
    print("first bytes (expect PK):", f.read(2))

subprocess.run(["curl", "-sL", "-o", APK, URL], timeout=1200, check=True)
import os
print("apk bytes:", os.path.getsize(APK))

with zipfile.ZipFile(APK) as z:
    names = z.namelist()
    cfg_name = next(n for n in names if n.endswith("assets/app.config"))
    cfg = json.loads(z.read(cfg_name).decode("utf-8"))
    extra = (cfg.get("expo") or cfg).get("extra") or cfg.get("extra") or {}
    print("key lengths: google", len(extra.get("googleGeocodeKey") or ""),
          "/ hereApiKey", len(extra.get("hereApiKey") or ""),
          "/ hereTrafficKey", len(extra.get("hereTrafficKey") or ""))
    bundle_name = next(
        n for n in names if n.endswith(".hbc") or "index.android.bundle" in n)
    data = z.read(bundle_name)
    for marker in [b"longtask110", b"navrestore111", b"rainbow111",
                   b"geopro.longtask111.v1", b" to Exit "]:
        print("bundle marker", marker.decode(), ":", marker in data)
print("verify done")
