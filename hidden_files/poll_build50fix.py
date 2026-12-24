#!/usr/bin/env python3
"""Poll the Build #50 follow-up build via `eas build:view --json`
until FINISHED/ERRORED. Same credential pattern as the submit
scripts; token never printed. BUILD_ID is filled in from the
submit output before running."""
import json
import os
import subprocess
import sys
import time

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

BUILD_ID = "5e2a617f-a95a-4bbe-8cc5-6d7dd883ed11"
env = dict(os.environ)
env["EXPO_TOKEN"] = dc.dynamic_credential_entry("custom.expo", "access_token")["surrogate"]
env["CI"] = "1"

deadline = time.time() + 2400
last = None
while time.time() < deadline:
    proc = subprocess.run(
        ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
        cwd="/home/hatch/workspace/trucker-app/geopro",
        env=env, capture_output=True, text=True, timeout=300,
    )
    try:
        data = json.loads(proc.stdout)
    except Exception:
        print("POLL parse failure, retrying", flush=True)
        time.sleep(60)
        continue
    status = data.get("status")
    if status != last:
        print("STATUS:", status, flush=True)
        last = status
    if status in ("FINISHED", "ERRORED", "CANCELED"):
        print("FINAL status:", status)
        print("expirationDate:", data.get("expirationDate"))
        print("buildUrl:", data.get("artifacts", {}).get("buildUrl"))
        sys.exit(0 if status == "FINISHED" else 1)
    time.sleep(60)
print("POLL deadline exceeded")
sys.exit(2)
