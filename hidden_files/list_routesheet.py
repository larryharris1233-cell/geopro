#!/usr/bin/env python3
"""Pre-flight for the Fresh ROUTESHEET step: list recent EAS
builds for @haulpro-larry/geopro-fresh and print statuses.
Token via env only, never printed."""
import json
import subprocess
import sys

sys.path.insert(0, "/home/hatch/workspace/trucker-app/geopro-fresh/hidden_files")
from eas_env import eas_env

REPO = "/home/hatch/workspace/trucker-app/geopro-fresh"
p = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build:list",
     "--platform", "android", "--limit", "5", "--json", "--non-interactive"],
    capture_output=True, text=True, timeout=600, env=eas_env(), cwd=REPO,
)
out = p.stdout or ""
try:
    builds = json.loads(out[out.find("["):])
    for b in builds:
        print(b.get("id"), b.get("status"), b.get("createdAt"))
except Exception:
    print("LIST PARSE FAILED rc=", p.returncode)
    print((p.stderr or "")[-1000:])
    print(out[-1000:])
    sys.exit(1)
