#!/usr/bin/env python3
"""Submit the ONE EAS build for #91 (preview profile, Android APK),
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


# 1) Newest build before this dispatch.
proc = eas("build:list", "--limit", "1", "--json")
try:
    newest = parse_json(proc.stdout)
    if isinstance(newest, list):
        newest = newest[0] if newest else {}
    print("newest build BEFORE #91 submit:", newest.get("id"), newest.get("status"))
except Exception as e:
    print("build:list before failed:", scrub(str(e)), scrub(proc.stdout[-500:]))

# 2) Submit the one build.
print("submitting #91 build (preview, android, non-interactive)...", flush=True)
proc = eas(
    "build", "--platform", "android", "--profile", "preview",
    "--non-interactive", "--json", "--no-wait",
    timeout=1800,
)
out = (proc.stdout or "") + (proc.stderr or "")
try:
    info = parse_json(proc.stdout)
    if isinstance(info, list):
        info = info[0]
    build_id = info["id"]
except Exception:
    print("SUBMIT OUTPUT (scrubbed):")
    print(scrub(out[-4000:]))
    sys.exit(2)
print("submitted build id:", build_id, flush=True)

# 3) Poll until FINISHED / ERRORED.
deadline = time.time() + 3600
status = None
apk_url = None
while time.time() < deadline:
    proc = eas("build:view", build_id, "--json")
    try:
        info = parse_json(proc.stdout)
    except Exception:
        print("poll parse failed, retrying:", scrub((proc.stdout or "")[-300:]), flush=True)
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
print("BUILD_ID:", build_id)
print("APK_URL:", apk_url)
sys.exit(0 if status == "FINISHED" and apk_url else 4)
