#!/usr/bin/env python3
"""build:view --json for one build id (argv[1]). Token via env
only, output scrubbed. Status trusted from build:view only."""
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
    EAS + ["build:view", sys.argv[1], "--json"],
    cwd=CWD, env=env, capture_output=True, text=True, timeout=300)
out = scrub((proc.stdout or "") + "\n" + (proc.stderr or ""))
starts = [i for i in (out.find("{"), out.find("[")) if i >= 0]
if not starts:
    print("NO JSON:\n", out[-2000:])
    sys.exit(1)
view, _ = json.JSONDecoder().raw_decode(out[min(starts):])
print(json.dumps({
    "id": view.get("id"),
    "status": view.get("status"),
    "platform": view.get("platform"),
    "profile": (view.get("buildProfile")),
    "appVersion": view.get("appVersion"),
    "gitCommitHash": view.get("gitCommitHash"),
    "createdAt": view.get("createdAt"),
    "completedAt": view.get("completedAt"),
    "artifacts": view.get("artifacts"),
    "error": view.get("error"),
}, indent=1))
