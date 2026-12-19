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


proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build:list",
     "--platform", "android", "--limit", "6", "--json", "--non-interactive"],
    cwd=REPO, env=env, capture_output=True, text=True, timeout=300,
)
out = scrub(proc.stdout or "")
start = out.find("[")
builds = json.loads(out[start:]) if start >= 0 else []
for b in builds:
    print(b.get("id"), "|", b.get("status"), "|", b.get("buildProfile"), "|", (b.get("gitCommitHash") or "")[:9], "|", b.get("createdAt"))
print("stderr tail:", scrub(proc.stderr or "")[-300:])
