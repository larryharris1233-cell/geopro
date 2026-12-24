#!/usr/bin/env python3
"""Verify the Build #69 EAS build from the build record only:
build:view --json for status + artifact URL, then a range GET
(expect HTTP 206 + PK zip header) and the total size from
Content-Range. Token via env only, never printed."""
import json
import os
import re
import subprocess
import sys
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO = "/home/hatch/workspace/trucker-app/geopro"
BUILD_ID = "eb337483-9548-460a-9492-ee6150c62561"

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
print("platform/profile:", info.get("platform"), info.get("buildProfile"))
url = (info.get("artifacts") or {}).get("buildUrl")
print("buildUrl:", url)

req = urllib.request.Request(url, headers={"Range": "bytes=0-3"})
with urllib.request.urlopen(req, timeout=120) as r:
    head = r.read()
    print("range GET status:", r.status)
    print("first bytes:", head)
    print("content-range:", r.headers.get("Content-Range"))
