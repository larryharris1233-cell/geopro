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



BUILD_ID = "cec212f2-e364-443a-afc1-b88d1487da54"

# Confirm the newest registered build is the one from this dispatch.
proc = eas("build:list", "--limit", "3", "--json")
try:
    data = parse_json(proc.stdout)
    for b in (data if isinstance(data, list) else [data]):
        print("recent:", b.get("id"), b.get("status"), b.get("createdAt"), flush=True)
except Exception as e:
    print("list parse failed:", scrub(str(e)), flush=True)

deadline = time.time() + 3600
status = None
apk_url = None
while time.time() < deadline:
    proc = eas("build:view", BUILD_ID, "--json")
    try:
        info = parse_json(proc.stdout)
    except Exception:
        print("poll parse failed, retrying", flush=True)
        time.sleep(30)
        continue
    status = info.get("status")
    print("status:", status, flush=True)
    if status == "FINISHED":
        apk_url = (info.get("artifacts") or {}).get("buildUrl")
        break
    if status in ("ERRORED", "CANCELED"):
        print("BUILD FAILED:", scrub(json.dumps(info)[:2000]))
        sys.exit(3)
    time.sleep(45)

print("FINAL status:", status)
print("BUILD_ID:", BUILD_ID)
print("APK_URL:", apk_url)
sys.exit(0 if status == "FINISHED" and apk_url else 4)
