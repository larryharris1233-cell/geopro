#!/usr/bin/env python3
"""Verify the Build #57fix EAS build: poll build:view until FINISHED,
then range-GET the APK (expect HTTP 206 + PK zip header) and check
the baked app.config inside the APK carries a non-empty hereApiKey
(43) and googleGeocodeKey (39). Token via env only, never printed.
"""
import io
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
BUILD_ID = "9402252d-4e6f-46b9-8806-108a453472d4"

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
    start = out.find("{")
    if start < 0:
        raise RuntimeError("no JSON from build:view: " + scrub(out)[-500:])
    return json.loads(out[start:])


deadline = time.time() + 1800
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

# Range GET via curl -L: expect 206 + PK header (the artifacts
# URL 307-redirects; bare urllib has 403'd on it before).
proc = subprocess.run(
    ["curl", "-sL", "-o", "/tmp/apk57fix_head.bin", "-w", "%{http_code}",
     "-r", "0-3", apk_url],
    capture_output=True, text=True, timeout=300,
)
code = (proc.stdout or "").strip()
head = open("/tmp/apk57fix_head.bin", "rb").read()
print("range GET status:", code, "first bytes:", head[:2])
assert code == "206" and head[:2] == b"PK", "range GET check failed"

# Full download for the in-APK config check.
apk_path = "/tmp/apk57fix.apk"
subprocess.run(["curl", "-sL", "-o", apk_path, apk_url],
               capture_output=True, text=True, timeout=900, check=True)
print("apk bytes:", os.path.getsize(apk_path))
with zipfile.ZipFile(apk_path) as z:
    names = z.namelist()
    cfg_name = next(n for n in names if n.endswith("assets/app.config"))
    cfg = json.loads(z.read(cfg_name).decode("utf-8"))
extra = (cfg.get("expo") or cfg).get("extra") or cfg.get("extra") or {}
here = extra.get("hereApiKey") or ""
goog = extra.get("googleGeocodeKey") or ""
fs = extra.get("firestoreApiKey") or ""
print("hereApiKey length:", len(here), "(expect 43, non-empty)")
print("googleGeocodeKey length:", len(goog), "(expect 39, non-empty)")
print("firestoreApiKey length:", len(fs), "(expect 39, non-empty)")
assert len(here) == 43 and len(goog) == 39 and len(fs) == 39, "KEY CHECK FAILED"
print("VERIFY OK")
