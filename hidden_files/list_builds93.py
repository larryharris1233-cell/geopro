#!/usr/bin/env python3
"""List the most recent EAS builds to see whether the timed-out
submit actually created a build. Prints id/status/createdAt only."""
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
    ["npx", "-y", "eas-cli@latest", "build:list", "--platform", "android",
     "--limit", "5", "--json", "--non-interactive"],
    cwd=REPO, env=env, capture_output=True, text=True, timeout=300,
)
out = proc.stdout or ""
start = out.find("[")
if start < 0:
    print("NO JSON; tail:", scrub(out)[-500:], scrub(proc.stderr)[-300:])
    sys.exit(1)
data = json.loads(out[start:])
for b in data:
    print(b.get("id"), "|", b.get("status"), "|", b.get("createdAt"),
          "|", b.get("buildProfile"))
