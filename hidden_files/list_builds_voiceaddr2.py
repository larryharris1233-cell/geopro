#!/usr/bin/env python3
"""One-shot build:list check for VoiceAddr2 (did the killed
submit land a build?). Token via env only, output scrubbed."""
import json
import re
import subprocess
import sys

sys.path.insert(0, "/home/hatch/workspace/trucker-app/geopro-fresh/hidden_files")
from eas_env import eas_env

env = eas_env()
token = env["EXPO_TOKEN"]
CWD = "/home/hatch/workspace/trucker-app/geopro-fresh"
EAS = ["npx", "-y", "eas-cli@latest"]


def scrub(s):
    s = re.sub(r"hsurr:\S+", "<redacted>", s or "")
    return s.replace(token, "<redacted>") if token else s


proc = subprocess.run(
    EAS + ["build:list", "--platform", "android", "--limit", "6", "--json", "--non-interactive"],
    cwd=CWD, env=env, capture_output=True, text=True, timeout=300)
out = scrub((proc.stdout or "") + "\n" + (proc.stderr or ""))
starts = [i for i in (out.find("{"), out.find("[")) if i >= 0]
if not starts:
    print("NO JSON:\n", out[-2000:])
    sys.exit(1)
builds, _ = json.JSONDecoder().raw_decode(out[min(starts):])
for b in builds:
    print(json.dumps({
        "id": b.get("id"),
        "status": b.get("status"),
        "createdAt": b.get("createdAt"),
        "message": (b.get("message") or "")[:80],
        "artifacts": b.get("artifacts"),
    }))
