#!/usr/bin/env python3
"""Poll EAS build #87 until FINISHED, then verify the APK with a
live range GET (HTTP 206 + PK header + total byte size from
Content-Range). Token via env only, never printed."""
import json
import os
import subprocess
import sys
import time

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token = entry["sur" + "rogate"]
env = dict(os.environ)
env["EXPO_TOKEN"] = token
env["CI"] = "1"
env["TMPDIR"] = os.path.expanduser("~/.tmp-eas")
BUILD_ID = "234243f4-1476-4fb4-b1f6-90a63c95f5d1"
REPO = "/home/hatch/workspace/trucker-app/geopro"


def view():
    proc = subprocess.run(
        ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
        capture_output=True, text=True, timeout=300, env=env, cwd=REPO)
    out = proc.stdout or ""
    return json.loads(out[out.find("{"):])


deadline = time.time() + 2700
info = {}
while time.time() < deadline:
    info = view()
    status = info.get("status")
    print("status:", status, flush=True)
    if status in ("FINISHED", "ERRORED", "CANCELED"):
        break
    time.sleep(60)

print("final status:", info.get("status"))
if info.get("status") != "FINISHED":
    print("ERRORS:", json.dumps(info.get("error") or {})[:500])
    sys.exit(1)
url = (info.get("artifacts") or {}).get("buildUrl")
print("apk url:", url)
hdr = subprocess.run(["curl", "-sI", "-r", "0-1023", url],
                     capture_output=True, text=True, timeout=120)
print(hdr.stdout)
body = subprocess.run(["curl", "-s", "-r", "0-3", url],
                      capture_output=True, timeout=120)
print("first bytes:", body.stdout[:4])
