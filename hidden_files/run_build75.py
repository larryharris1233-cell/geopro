#!/usr/bin/env python3
"""Start the Build #75 EAS build (preview profile, Android) and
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


proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build",
     "--profile", "preview", "--platform", "android",
     "--non-interactive", "--json"],
    cwd=REPO, env=env, capture_output=True, text=True, timeout=3300,
)
out = scrub(proc.stdout or "")
err = scrub(proc.stderr or "")
print("eas exit:", proc.returncode)
start = out.find("[")
if start < 0:
    start = out.find("{")
print("STDOUT:", out[start:] if start >= 0 else out[-4000:])
print("STDERR tail:", err[-2000:])
sys.exit(0 if proc.returncode == 0 else 1)
