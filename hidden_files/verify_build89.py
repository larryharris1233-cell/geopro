#!/usr/bin/env python3
"""Verify the Build #89 EAS build (c9a2ccef-2f49-4990-825d-98adf5dd20cb):
poll build:view until FINISHED, range-GET the APK (expect HTTP 206 +
PK header + total size), download it, and confirm the chime 2A and
horn H3 assets are inside by content md5 against the source files in
~/workspace/trucker-app/chimes/. Token via env only, never printed."""
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
import zipfile

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO = "/home/hatch/workspace/trucker-app/geopro"
BUILD_ID = "c9a2ccef-2f49-4990-825d-98adf5dd20cb"

entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token = entry["surrogate"]
env = dict(os.environ)
env["EXPO_TOKEN"] = token
env["CI"] = "1"


def scrub(s):
    return re.sub(r"hsurr:\S+", "<redacted>", s or "").replace(token, "<redacted>")


def build_view():
    proc = subprocess.run(
        ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
        cwd=REPO, env=env, capture_output=True, text=True, timeout=300,
    )
    out = proc.stdout or ""
    return json.loads(out[out.find("{"):])


info = None
deadline = time.time() + 3600
while time.time() < deadline:
    info = build_view()
    status = info.get("status")
    print("status:", status, flush=True)
    if status == "FINISHED":
        break
    if status in ("ERRORED", "CANCELED"):
        print("BUILD FAILED:", scrub(json.dumps(info)[:2000]))
        sys.exit(3)
    time.sleep(45)

apk_url = (info.get("artifacts") or {}).get("buildUrl")
print("BUILD_ID:", BUILD_ID)
print("APK_URL:", apk_url)
if not apk_url:
    sys.exit(4)

# Range GET: expect 206 + PK header + Content-Range total.
req = urllib.request.Request(apk_url, headers={"Range": "bytes=0-3"})
with urllib.request.urlopen(req, timeout=120) as r:
    head = r.read()
    print("range GET status:", r.status, "| header bytes:", head[:2],
          "| Content-Range:", r.headers.get("Content-Range"))

# Full download + asset hash check.
dst = "/tmp/apk89.apk"
subprocess.run(["curl", "-sL", "-o", dst, apk_url], timeout=900, check=True)
print("apk bytes:", os.path.getsize(dst))

want = {}
for name in ("chime-2a-warm-low.wav", "horn-h3-trucky-beep.wav"):
    p = os.path.expanduser(f"~/workspace/trucker-app/chimes/{name}")
    with open(p, "rb") as f:
        want[hashlib.md5(f.read()).hexdigest()] = name
print("source md5s:", {v: k for k, v in want.items()})

found = {}
with zipfile.ZipFile(dst) as z:
    for n in z.namelist():
        if n.endswith("/"):
            continue
        data = z.read(n)
        h = hashlib.md5(data).hexdigest()
        if h in want:
            found[want[h]] = n
print("assets found in APK:", found)
print("ALL_ASSETS_OK:", len(found) == 2)
