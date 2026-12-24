#!/usr/bin/env python3
"""Build #89 APK check, curl edition: build:view for status + URL,
curl range GET (expect 206 + PK), curl download, md5 hunt for the
chime 2A / horn H3 assets inside the APK."""
import hashlib
import json
import os
import re
import subprocess
import sys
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

proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
    cwd=REPO, env=env, capture_output=True, text=True, timeout=300,
)
out = proc.stdout or ""
info = json.loads(out[out.find("{"):])
print("status:", info.get("status"))
apk_url = (info.get("artifacts") or {}).get("buildUrl")
print("APK_URL:", apk_url)
if info.get("status") != "FINISHED" or not apk_url:
    sys.exit(1)

# Range GET via curl: headers to a file, first bytes to another.
subprocess.run(
    ["curl", "-s", "-r", "0-3", "-D", "/tmp/apk89-range-headers.txt",
     "-o", "/tmp/apk89-range.bin", apk_url],
    timeout=300, check=True,
)
headers = open("/tmp/apk89-range-headers.txt").read()
first = open("/tmp/apk89-range.bin", "rb").read()
status_line = headers.splitlines()[0] if headers else ""
cr = re.search(r"(?im)^content-range:\s*(\S+)", headers)
print("range GET:", status_line, "| first bytes:", first[:2],
      "| Content-Range:", cr.group(1) if cr else None)

dst = "/tmp/apk89.apk"
if not (os.path.exists(dst) and os.path.getsize(dst) > 100_000_000):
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
        h = hashlib.md5(z.read(n)).hexdigest()
        if h in want:
            found[want[h]] = n
print("assets found in APK:", found)
print("ALL_ASSETS_OK:", len(found) == 2)
