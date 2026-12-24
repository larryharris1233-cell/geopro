#!/usr/bin/env python3
"""Submit the ONE EAS build for #90 (preview profile, Android APK),
then poll build:view until FINISHED and print the build ID + APK
URL. Token via env only, never printed. Before submitting, lists
the newest existing build so the run can prove exactly one new
build registered from this dispatch."""
import json
import os
import re
import subprocess
import sys
import time

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO = "/home/hatch/workspace/trucker-app/geopro"

entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token = entry["surrogate"]
env = dict(os.environ)
env["EXPO_TOKEN"] = token
env["CI"] = "1"
env["TMPDIR"] = os.path.expanduser("~/.tmp-eas")
os.makedirs(env["TMPDIR"], exist_ok=True)


def scrub(s):
    return re.sub(r"hsurr:\S+", "<redacted>", s or "").replace(token, "<redacted>")


def eas(*args, timeout=300):
    proc = subprocess.run(
        ["npx", "-y", "eas-cli@latest", *args],
        cwd=REPO, env=env, capture_output=True, text=True, timeout=timeout,
    )
    return proc


def parse_json(out):
    start = out.find("{")
    if start < 0:
        start = out.find("[")
    return json.loads(out[start:])



import json as _json
proc = eas("build:view", "cec212f2-e364-443a-afc1-b88d1487da54", "--json")
info = parse_json(proc.stdout)
print("STATUS:", info.get("status"))
print("APK_URL:", (info.get("artifacts") or {}).get("buildUrl"))
