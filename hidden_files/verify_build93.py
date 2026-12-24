#!/usr/bin/env python3
"""Verify Build #93: poll eas build:view --json until FINISHED
(never the GraphQL poller), then range-GET the APK expecting
HTTP 206 + PK zip header, and print the artifact URL + size.
Token via env only, never printed."""
import json
import os
import re
import subprocess
import sys
import time
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO = "/home/hatch/workspace/trucker-app/geopro"
BUILD_ID = "6cedb4e3-1eb6-4d12-a401-d9c973aad4db"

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
        raise RuntimeError("no JSON from build:view: " + scrub(out)[-400:])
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
        print("BUILD FAILED:", scrub(json.dumps(info))[-1200:])
        sys.exit(1)
    time.sleep(45)

if not info or info.get("status") != "FINISHED":
    print("TIMEOUT waiting for FINISHED")
    sys.exit(1)

url = (info.get("artifacts") or {}).get("buildUrl")
print("APK_URL:", url)
req = urllib.request.Request(url, headers={"Range": "bytes=0-3"})
with urllib.request.urlopen(req, timeout=120) as r:
    head = r.read()
    print("RANGE_GET status:", r.status, "| header bytes:", head[:2])
    assert r.status == 206, "expected HTTP 206"
    assert head[:2] == b"PK", "expected PK zip header"
req = urllib.request.Request(url, method="HEAD")
with urllib.request.urlopen(req, timeout=120) as r:
    print("APK_SIZE:", r.headers.get("Content-Length"))
print("VERIFY OK")
