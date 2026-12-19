#!/usr/bin/env python3
"""Poll Build #41 via `eas build:view --json` until FINISHED/ERRORED.
Same credential pattern as the submit scripts; prints status lines
only (no secrets)."""
import json
import os
import subprocess
import sys
import time

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

BUILD_ID = "d89b2a97-15c0-4359-8d5e-a0eacaf96e7e"
env = dict(os.environ)
env["EXPO_TOKEN"] = dc.dynamic_credential_entry("custom.expo", "access_token")["surrogate"]
env["CI"] = "1"

for attempt in range(40):
    proc = subprocess.run(
        ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
        cwd="/home/hatch/workspace/trucker-app/geopro",
        env=env, capture_output=True, text=True, timeout=300,
    )
    try:
        data = json.loads(proc.stdout)
    except Exception:
        print(f"[{attempt}] unparseable view output, retrying")
        time.sleep(30)
        continue
    status = data.get("status")
    print(f"[{attempt}] status: {status}", flush=True)
    if status in ("FINISHED", "ERRORED", "CANCELED"):
        print("FINAL status:", status)
        print("expirationDate:", data.get("expirationDate"))
        print("buildUrl:", data.get("artifacts", {}).get("buildUrl"))
        break
    time.sleep(45)
