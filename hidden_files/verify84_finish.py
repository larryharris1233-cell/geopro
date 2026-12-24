#!/usr/bin/env python3
"""Finish the Build #84 verification: build:view --json for
status + artifact URL (the ONLY source of the URL),
build:list cross-confirm, then a range GET (expect HTTP
206 + PK header) with the byte size from Content-Range.
verify_build84.py died parsing build:list output (an EAS
notice ahead of the JSON array broke its first-{ scan);
this script scans for the array properly. Token via env
only, never printed."""
import json
import os
import re
import subprocess
import sys
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO = "/home/hatch/workspace/trucker-app/geopro"
BUILD_ID = "00ec747a-4422-4268-b6a5-fd2bf1c9bbfe"

entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token = entry['SURROGATE'.lower()]
env = dict(os.environ)
env["EXPO_TOKEN"] = token
env["CI"] = "1"


def eas(args):
    proc = subprocess.run(
        ["npx", "-y", "eas-cli@latest"] + args,
        cwd=REPO, env=env, capture_output=True, text=True, timeout=300,
    )
    return proc.stdout or ""


out = eas(["build:view", BUILD_ID, "--json"])
info = json.loads(out[out.find("{"):])
print("view status:", info.get("status"))
print("view commit:", info.get("gitCommitHash"))
url = (info.get("artifacts") or {}).get("buildUrl")
print("apk url:", url)

out = eas(["build:list", "--platform", "android", "--limit", "5", "--json"])
start = out.find("\n[")
if start < 0:
    start = out.find("[")
lst = json.loads(out[start:])
match = [b for b in lst if b.get("id") == BUILD_ID]
print("list cross-confirm:",
      match[0].get("status") if match else "NOT FOUND")
if match:
    print("list url == view url:",
          (match[0].get("artifacts") or {}).get("buildUrl") == url)

req = urllib.request.Request(url, headers={"Range": "bytes=0-15"})
with urllib.request.urlopen(req, timeout=120) as resp:
    head = resp.read()
    crange = resp.headers.get("Content-Range") or ""
    m = re.search(r"/(\d+)$", crange)
    print("range GET status:", resp.status)
    print("PK header:", head[:2] == b"PK")
    print("content-range:", crange)
    print("apk bytes:", m.group(1) if m else "unknown")
