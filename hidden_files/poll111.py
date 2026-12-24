#!/usr/bin/env python3
"""Build #111: poll eas build:view --json ONLY (never the
GraphQL poller) until FINISHED/ERRORED, then print status +
artifact URL. Token via the verify_build56 bootstrap."""
import json
import os
import subprocess
import sys
import time

REPO = "/home/hatch/workspace/trucker-app/geopro"
BUILD_ID = open(os.path.join(REPO, "hidden_files/build111-id.txt")).read().strip()

src = open(os.path.join(REPO, "hidden_files/verify_build56.py")).read()
boot = src.split('env["CI"] = "1"')[0]
ns: dict = {}
exec(boot, ns)
env = ns["env"]
env["CI"] = "1"

deadline = time.time() + 3000
last = None
while time.time() < deadline:
    proc = subprocess.run(
        ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
        capture_output=True, text=True, timeout=300, env=env, cwd=REPO,
    )
    out = proc.stdout or ""
    try:
        info = json.loads(out[out.find("{"):])
    except Exception:
        print("view parse failed, retrying")
        time.sleep(60)
        continue
    status = info.get("status")
    if status != last:
        print("status:", status, flush=True)
        last = status
    if status in ("FINISHED", "ERRORED", "CANCELED"):
        print("final status:", status)
        print("artifacts:", json.dumps(info.get("artifacts") or {}))
        if status != "FINISHED":
            print("error:", json.dumps(info.get("error") or {})[:1500])
        sys.exit(0 if status == "FINISHED" else 1)
    time.sleep(75)
print("POLL TIMEOUT — last status:", last)
sys.exit(2)
