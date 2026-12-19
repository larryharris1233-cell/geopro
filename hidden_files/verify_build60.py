#!/usr/bin/env python3
"""Verify the Build #60 EAS build: poll build:view until FINISHED,
then range-GET the APK (expect HTTP 206 + PK zip header), check
the baked app.config keys (43/39/39), and check the JS bundle
carries the #60 feature strings. Token via env only, never
printed. Modeled on verify_build56.py.
"""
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
BUILD_ID = "f0044a53-dd19-4a08-bc75-525df3dc40e2"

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

# Full download for the in-APK config + bundle checks.
apk_path = "/tmp/apk60.apk"
urllib.request.urlretrieve(apk_url, apk_path)
print("apk bytes:", os.path.getsize(apk_path))
with zipfile.ZipFile(apk_path) as z:
    names = z.namelist()
    cfg_name = next(n for n in names if n.endswith("assets/app.config"))
    cfg = json.loads(z.read(cfg_name).decode("utf-8"))
    bundle_name = next(
        (n for n in names if n.endswith(".bundle") or n.endswith("index.android.js")),
        None,
    )
    bundle = z.read(bundle_name).decode("utf-8", "ignore") if bundle_name else ""
extra = (cfg.get("expo") or cfg).get("extra") or cfg.get("extra") or {}
here = extra.get("hereApiKey") or ""
goog = extra.get("googleGeocodeKey") or ""
fs = extra.get("firestoreApiKey") or ""
print("hereApiKey length:", len(here), "(expect 43, non-empty)")
print("googleGeocodeKey length:", len(goog), "(expect 39, non-empty)")
print("firestoreApiKey length:", len(fs), "(expect 39, non-empty)")
assert len(here) == 43 and len(goog) == 39 and len(fs) == 39, "KEY CHECK FAILED"

for needle in [
    "Tap to route there",
    "Blue Beacon truck wash",
    "stripReadoutRight",
    "bluebeacon",
    "WEIGH",
    "hlc-chev-",
]:
    print(f"bundle contains {needle!r}:", needle in bundle)
    assert needle in bundle, f"BUNDLE CHECK FAILED: {needle}"
print("VERIFY OK")
