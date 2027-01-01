#!/usr/bin/env python3
"""Poll the routesheet EAS build via build:view --json only.
Prints status (and the APK URL when finished)."""
import json
import subprocess
import sys

sys.path.insert(0, "/home/hatch/workspace/trucker-app/geopro-fresh/hidden_files")
from eas_env import eas_env

REPO = "/home/hatch/workspace/trucker-app/geopro-fresh"
bid = open(REPO + "/hidden_files/fresh-routesheet-build-id.txt").read().strip()
p = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build:view", bid, "--json"],
    capture_output=True, text=True, timeout=600, env=eas_env(), cwd=REPO,
)
out = p.stdout or ""
try:
    b = json.loads(out[out.find("{"):])
    print("STATUS:", b.get("status"))
    arts = b.get("artifacts") or {}
    if arts.get("buildUrl"):
        print("APK:", arts["buildUrl"])
    if b.get("error"):
        print("ERROR:", json.dumps(b["error"])[:500])
except Exception:
    print("VIEW PARSE FAILED rc=", p.returncode)
    print((p.stderr or "")[-500:])
    print(out[-500:])
