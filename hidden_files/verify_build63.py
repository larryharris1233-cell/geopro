#!/usr/bin/env python3
"""Verify the Build #63 EAS build: poll build:view until FINISHED
(status from the build RECORD only), then range-GET the APK with
curl -L (expect HTTP 206 + PK zip header; urllib drew a 403 from
the artifact CDN in #60), download it, check the baked app.config
keys (43/39/39), and check the JS bundle carries the #62 feature
strings. Token via env only, never printed. Modeled on
verify_build62.py. BUILD_ID is filled in after the submit.
"""
import json
import os
import re
import subprocess
import sys
import time
import zipfile

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO = "/home/hatch/workspace/trucker-app/geopro"
BUILD_ID = "19617689-c783-49ac-92cf-1aca22c87849"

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

# Range GET via curl -L: expect HTTP 206 + PK header.
apk_path = "/tmp/apk63.apk"
proc = subprocess.run(
    ["curl", "-sL", "-r", "0-3", "-o", "/tmp/apk63-head.bin",
     "-w", "%{http_code}", apk_url],
    capture_output=True, text=True, timeout=300,
)
code = proc.stdout.strip()
with open("/tmp/apk63-head.bin", "rb") as f:
    head = f.read()
print("range GET status:", code, "first bytes:", head[:2])
assert code == "206" and head[:2] == b"PK", "range GET check failed"

# Full download for byte size + in-APK config/bundle checks.
subprocess.run(["curl", "-sL", "-o", apk_path, apk_url],
               check=True, timeout=900)
print("apk bytes:", os.path.getsize(apk_path))
with zipfile.ZipFile(apk_path) as z:
    names = z.namelist()
    cfg_name = next(n for n in names if n.endswith("assets/app.config"))
    cfg = json.loads(z.read(cfg_name).decode("utf-8"))
    bundle_name = next(
        (n for n in names if n.endswith(".bundle") or n.endswith("index.android.js")),
        None,
    )
    raw = z.read(bundle_name) if bundle_name else b""
    bundle = raw.decode("utf-8", "ignore")
    bundle16 = raw.decode("utf-16-le", "ignore")
extra = (cfg.get("expo") or cfg).get("extra") or cfg.get("extra") or {}
here = extra.get("hereApiKey") or ""
goog = extra.get("googleGeocodeKey") or ""
fs = extra.get("firestoreApiKey") or ""
print("hereApiKey length:", len(here), "(expect 43, non-empty)")
print("googleGeocodeKey length:", len(goog), "(expect 39, non-empty)")
print("firestoreApiKey length:", len(fs), "(expect 39, non-empty)")
assert len(here) == 43 and len(goog) == 39 and len(fs) == 39, "KEY CHECK FAILED"

for needle in [
    # Build #63 items, as literal strings in the shipped bundle:
    "Pin this spot",              # item 10: long-press choice card
    "Navigate here",              # item 10: choice card button
    "find it anytime in Saved places",  # item 10: pin confirmation
    "auto zoom",                  # item 14: RESUME button sublabel
    "Previous trip ended when the app closed",  # item 1: heartbeat detection
    "Background location not granted at nav start",  # item 1: bg record
    "ts-cat-3144",                # item 3: Pleasanton KS Casey's (CAT data)
    "Command Panel",              # #62 sanity: themes still shipped
    "Patty",                      # #61 sanity: voice names still shipped
]:
    found = needle in bundle or needle in bundle16
    print(f"bundle contains {needle!r}:", found)
    assert found, f"BUNDLE CHECK FAILED: {needle}"


print("VERIFY OK")
