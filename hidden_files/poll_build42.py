#!/usr/bin/env python3
"""Poll Build #42 until it leaves the queue/build states. Status
source of truth is `eas build:view --json` (per the Build #38/#41
lessons — never the GraphQL byId poller). Token from the approved
dynamic-credential store, never printed."""
import json
import os
import subprocess
import sys
import time

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

BUILD_ID = "f3cbdc13-4034-43f0-977a-9cdc40c30e77"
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
        status = data.get("status")
    except Exception:
        status = f"unparseable: {(proc.stdout or '')[:200]}"
    if status != last:
        print("STATUS:", status, flush=True)
        last = status
    if status in ("FINISHED", "ERRORED", "CANCELED"):
        print("FINAL:", status)
        print("buildUrl:", data.get("artifacts", {}).get("buildUrl"))
        print("expirationDate:", data.get("expirationDate"))
        break
    time.sleep(45)
else:
    print("POLL TIMEOUT, last status:", last)
