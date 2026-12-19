#!/usr/bin/env python3
"""Verify the Build #83 EAS build: poll build:view until
FINISHED, cross-confirm on build:list, then range-GET the
APK (expect HTTP 206 + PK zip header) and record its byte
size via a Content-Range read. The artifact URL is taken
ONLY from build:view --json. Token via env only, never
printed."""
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
BUILD_ID = "56c95e50-af08-4b2c-8733-d6af0178892c"

entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token = entry["surrogate"]
env = dict(os.environ)
env["EXPO_TOKEN"] = token
env["CI"] = "1"


def scrub(s):
    return re.sub(r"hsurr:\S+", "<redacted>", s or "").replace(token, "<redacted>")


def eas_json(args):
    proc = subprocess.run(
        ["npx", "-y", "eas-cli@latest"] + args,
        cwd=REPO, env=env, capture_output=True, text=True, timeout=300,
    )
    out = proc.stdout or ""
    start = out.find("{")
    if start < 0:
        start = out.find("[")
    if start < 0:
        raise RuntimeError("no JSON in eas output: " + scrub(out)[-500:])
    return json.loads(out[start:])


deadline = time.time() + 3600
info = None
while time.time() < deadline:
    info = eas_json(["build:view", BUILD_ID, "--json"])
    status = info.get("status")
    print("status:", status, flush=True)
    if status == "FINISHED":
        break
    if status in ("ERRORED", "CANCELED"):
        print("BUILD FAILED:", scrub(json.dumps(info))[-1500:])
        sys.exit(2)
    time.sleep(60)

if not info or info.get("status") != "FINISHED":
    print("TIMEOUT waiting for FINISHED")
    sys.exit(3)

url = (info.get("artifacts") or {}).get("buildUrl")
print("commit:", info.get("gitCommitHash"))
print("apk url:", url)

lst = eas_json(["build:list", "--platform", "android", "--limit", "5", "--json"])
match = [b for b in lst if b.get("id") == BUILD_ID]
print("build:list cross-confirm:",
      match[0].get("status") if match else "NOT FOUND")

req = urllib.request.Request(url, headers={"Range": "bytes=0-15"})
with urllib.request.urlopen(req, timeout=120) as resp:
    head = resp.read()
    print("range GET status:", resp.status)
    print("PK header:", head[:2] == b"PK")
    crange = resp.headers.get("Content-Range") or ""
    print("content-range:", crange)
    m = re.search(r"/(\d+)$", crange)
    print("apk bytes:", m.group(1) if m else "unknown")
