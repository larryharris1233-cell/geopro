#!/usr/bin/env python3
"""Verify the Build #94 EAS build via `eas build:view --json`
ONLY (never the GraphQL poller), then verify the APK artifact
with a live range GET (expect HTTP 206 + PK zip header) and a
HEAD for full size. Prints status/id/url/size only — the token
never leaves env."""
import json
import os
import re
import subprocess
import sys
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO = "/home/hatch/workspace/trucker-app/geopro"
BUILD_ID = "78ee9566-5f52-4c0c-b270-40568c93a5a1"
entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token = entry["surrogate"]
env = dict(os.environ)
env["EXPO_TOKEN"] = token
env["CI"] = "1"


def scrub(s):
    return re.sub(r"hsurr:\S+", "<redacted>", s or "").replace(token, "<redacted>")


proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
    cwd=REPO, env=env, capture_output=True, text=True, timeout=300,
)
out = proc.stdout or ""
start = out.find("{")
if start < 0:
    print("NO JSON; tail:", scrub(out)[-500:], scrub(proc.stderr)[-300:])
    sys.exit(1)
info = json.loads(out[start:])
print("BUILD:", info.get("id"), "| status:", info.get("status"),
      "| profile:", info.get("buildProfile"))
url = (info.get("artifacts") or {}).get("buildUrl")
print("APK URL:", url)
if info.get("status") != "FINISHED" or not url:
    sys.exit(0)

req = urllib.request.Request(url, headers={"Range": "bytes=0-3"})
with urllib.request.urlopen(req, timeout=120) as r:
    head = r.read()
    print("RANGE GET status:", r.status, "| first bytes:", head[:2])
req = urllib.request.Request(url, method="HEAD")
with urllib.request.urlopen(req, timeout=120) as r:
    print("APK size bytes:", r.headers.get("Content-Length"))
