#!/usr/bin/env python3
"""Submit the Build #94 EAS build (preview, Android APK) and print
ONLY the build id. Token via dynamic_credentials into env only,
never printed (the verify_build56.py pattern)."""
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
# The project tree is ~755 MB and /tmp is a 512 MB tmpfs —
# the CLI's shallow clone ENOSPC'd there twice. Stage the
# clone on the big disk instead.
env["TMPDIR"] = "/home/hatch/workspace/.eas-tmp94"


def scrub(s):
    return re.sub(r"hsurr:\S+", "<redacted>", s or "").replace(token, "<redacted>")


proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build", "--platform", "android",
     "--profile", "preview", "--non-interactive", "--json"],
    cwd=REPO, env=env, capture_output=True, text=True, timeout=1200,
)
out = proc.stdout or ""
start = out.find("[")
if start < 0:
    start = out.find("{")
if start < 0:
    print("NO JSON from eas build; stderr tail:", scrub(proc.stderr)[-800:])
    sys.exit(1)
try:
    data = json.loads(out[start:])
except Exception:
    print("UNPARSEABLE eas output tail:", scrub(out)[-800:])
    sys.exit(1)
builds = data if isinstance(data, list) else [data]
for b in builds:
    print("BUILD_ID:", b.get("id"), "| status:", b.get("status"))
