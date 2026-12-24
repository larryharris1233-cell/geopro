#!/usr/bin/env python3
"""Verify the Build #100 EAS build: poll build:view --json until
FINISHED, then range-GET the APK (expect HTTP 206 + PK zip
header) and check the baked app.config inside the APK carries
the expected key lengths (google 39 / hereApiKey 43 /
hereTrafficKey 43 — the #97 state). Token via the
verify_build56.py credential bootstrap, env only, never
printed. Build id read from hidden_files/build100-id.txt."""
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
import zipfile

REPO = "/home/hatch/workspace/trucker-app/geopro"
BUILD_ID = open(os.path.join(REPO, "hidden_files/build100-id.txt")).read().strip()

src = open(os.path.join(REPO, "hidden_files/verify_build56.py")).read()
boot = src.split('env["CI"] = "1"')[0]
ns: dict = {}
exec(boot, ns)
env = ns["env"]
token = env.get("EXPO_TOKEN", "")


def scrub(s):
    return re.sub(r"hsurr:\S+", "<redacted>", s or "").replace(token, "<redacted>")


def build_view():
    proc = subprocess.run(
        ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
        cwd=REPO, env=env, capture_output=True, text=True, timeout=300,
    )
    out = proc.stdout or ""
    start = out.find("{")
    if start < 0:
        raise RuntimeError("no JSON from build:view: " + scrub(out)[-500:])
    return json.loads(out[start:])


deadline = time.time() + 2400
info = None
while time.time() < deadline:
    info = build_view()
    status = info.get("status")
    print("status:", status, flush=True)
    if status == "FINISHED":
        break
    if status in ("ERRORED", "CANCELED"):
        print("BUILD FAILED:", scrub(json.dumps(info))[-1500:])
        sys.exit(1)
    time.sleep(45)

if not info or info.get("status") != "FINISHED":
    print("TIMEOUT waiting for FINISHED")
    sys.exit(1)

artifacts = info.get("artifacts") or {}
apk_url = artifacts.get("buildUrl") or artifacts.get("applicationArchiveUrl")
print("build id:", info.get("id"))
print("apk url:", apk_url)
if not apk_url:
    print("NO APK URL in artifacts:", scrub(json.dumps(info))[-1000:])
    sys.exit(1)

# Range GET: expect 206 + PK header.
req = urllib.request.Request(apk_url, headers={"Range": "bytes=0-3"})
with urllib.request.urlopen(req, timeout=120) as r:
    head = r.read()
    print("range GET status:", r.status, "first bytes:", head[:2])
    assert r.status == 206 and head[:2] == b"PK", "range GET check failed"

# Full download for the in-APK config check.
apk_path = "/home/hatch/workspace/.tmp-eas/apk100.apk"
os.makedirs(os.path.dirname(apk_path), exist_ok=True)
urllib.request.urlretrieve(apk_url, apk_path)
print("apk bytes:", os.path.getsize(apk_path))
with zipfile.ZipFile(apk_path) as z:
    names = z.namelist()
    cfg_name = next(n for n in names if n.endswith("assets/app.config"))
    cfg = json.loads(z.read(cfg_name).decode("utf-8"))
extra = (cfg.get("expo") or cfg).get("extra") or cfg.get("extra") or {}
here = extra.get("hereApiKey") or ""
goog = extra.get("googleGeocodeKey") or ""
traffic = extra.get("hereTrafficKey") or ""
print("hereApiKey length:", len(here), "(expect 43)")
print("googleGeocodeKey length:", len(goog), "(expect 39)")
print("hereTrafficKey length:", len(traffic), "(expect 43)")
assert len(here) == 43 and len(goog) == 39 and len(traffic) == 43, "KEY CHECK FAILED"
print("VERIFY OK")
