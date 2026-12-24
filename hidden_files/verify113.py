#!/usr/bin/env python3
"""Build #113 APK verification: range GET (expect HTTP 206 +
PK header), full byte size, and baked app.config key LENGTHS
only (google / hereApiKey / hereTrafficKey — values never
printed). Also confirms the #113 work is in the shipped JS
bundle (new option keys, GPS-weak + parking strings, the
reroute why-sentence) and that kept #112 work (stall log,
rainbow, restore anchor) survived."""
import json
import os
import subprocess
import sys
import zipfile

URL = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "build113-url.txt")).read().strip()
APK = "/home/hatch/workspace/.tmp-eas/apk113.apk"

r = subprocess.run(
    ["curl", "-s", "-o", "/tmp/r113.bin", "-w", "%{http_code}",
     "-H", "Range: bytes=0-3", URL],
    capture_output=True, text=True, timeout=120)
print("range GET http:", r.stdout.strip())
with open("/tmp/r113.bin", "rb") as f:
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
    bundle_names = [
        n for n in names if n.endswith(".hbc") or "index.android.bundle" in n]
    data = b"".join(z.read(n) for n in bundle_names)
    print("bundle files scanned:", len(bundle_names))
    for marker in [b"longtask110", b"rainbow111", b"geopro.longtask111.v1", b"headingTape113", b"weighChip113", b"GPS weak", b"Next parking", b"You are off the route. Rerouting to your destination.", b"Heading tape on map", b"restore-anchor112"]:
        print("bundle marker", marker.decode(), ":", marker in data)
print("verify done")
