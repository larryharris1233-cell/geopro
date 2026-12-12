#!/usr/bin/env python3
"""Poll one EAS build via `eas build:view --json` until it reaches a
terminal status. Same credential pattern as submit_build36.py —
token from the dynamic-credential store, never printed."""
import json
import os
import re
import subprocess
import sys
import time

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

BUILD_ID = sys.argv[1]
env = dict(os.environ)
env["EXPO_TOKEN"] = dc.dynamic_credential_entry("custom.expo", "access_token")["surrogate"]
env["CI"] = "1"

deadline = time.time() + 3600
last = None
while time.time() < deadline:
    proc = subprocess.run(
        ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
        cwd="/home/hatch/workspace/trucker-app/geopro",
        env=env, capture_output=True, text=True, timeout=300,
    )
    out = proc.stdout or ""
    try:
        data = json.loads(out)
    except Exception:
        print("view parse failed:", re.sub(r"hsurr:\S+", "<redacted>", (out + proc.stderr)[-500:]), flush=True)
        time.sleep(60)
        continue
    status = data.get("status")
    if status != last:
        print("STATUS:", status, flush=True)
        last = status
    if status in ("FINISHED", "ERRORED", "CANCELED"):
        print("FINAL_JSON:", json.dumps({
            "id": data.get("id"),
            "status": status,
            "artifacts": data.get("artifacts"),
            "expirationDate": data.get("expirationDate"),
            "error": data.get("error"),
        }), flush=True)
        sys.exit(0 if status == "FINISHED" else 2)
    time.sleep(60)
print("POLL TIMEOUT", flush=True)
sys.exit(3)
