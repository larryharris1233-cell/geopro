#!/usr/bin/env python3
"""Start the Build #71 EAS build (preview profile, Android) and
wait for it to finish, printing the build record JSON. Token via
env only, never printed. Same credential bootstrap as
verify_build56.py / run_suite69_full.py."""
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO = "/home/hatch/workspace/trucker-app/geopro"

entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token = entry["surrogate"]
env = dict(os.environ)
env["EXPO_TOKEN"] = token
env["CI"] = "1"


def scrub(s):
    return re.sub(r"hsurr:\S+", "<redacted>", s or "").replace(token, "<redacted>")


import time
BUILD_ID = "4526c470-311c-40de-8241-b5eefd744f3d"
for i in range(100):
    proc = subprocess.run(
        ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
        cwd=REPO, env=env, capture_output=True, text=True, timeout=300,
    )
    out = proc.stdout or ""
    try:
        info = json.loads(out[out.find("{"):])
        status = info.get("status")
    except Exception:
        status = "parse-fail"
    print("poll", i, status, flush=True)
    if status in ("FINISHED", "ERRORED", "CANCELED"):
        print("FINAL:", json.dumps(info)[:1500])
        break
    time.sleep(45)
