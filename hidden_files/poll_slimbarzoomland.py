#!/usr/bin/env python3
"""Poll the already-submitted SlimBarZoomLand build af4051ed via
build:view --json only. Read-only: never submits anything."""
import json
import re
import subprocess
import sys
import time

sys.path.insert(0, "/home/hatch/workspace/trucker-app/geopro-fresh/hidden_files")
from eas_env import eas_env

env = eas_env()
token = env["EXPO_TOKEN"]
CWD = "/home/hatch/workspace/trucker-app/geopro-fresh"
EAS = ["npx", "-y", "eas-cli@latest"]
BUILD_ID = "af4051ed-93ea-4b5f-aba8-97451bfcdaf3"


def scrub(s: str) -> str:
    s = re.sub(r"hsurr:\S+", "<redacted>", s or "")
    return s.replace(token, "<redacted>") if token else s


def run_json(cmd, timeout=300):
    proc = subprocess.run(cmd, cwd=CWD, env=env, capture_output=True, text=True, timeout=timeout)
    out = scrub((proc.stdout or "") + "\n" + (proc.stderr or ""))
    starts = [i for i in (out.find("{"), out.find("[")) if i >= 0]
    if not starts:
        print("NO JSON in output:\n", out[-2000:], flush=True)
        sys.exit(1)
    obj, _ = json.JSONDecoder().raw_decode(out[min(starts):])
    return obj


deadline = time.time() + 50 * 60
last = None
while time.time() < deadline:
    view = run_json(EAS + ["build:view", BUILD_ID, "--json"])
    status = view.get("status")
    if status != last:
        print("status:", status, flush=True)
        last = status
    if status in ("finished", "errored", "canceled"):
        print("TERMINAL:", json.dumps({
            "id": view.get("id"),
            "status": status,
            "artifacts": view.get("artifacts"),
            "error": view.get("error"),
            "expiresAt": view.get("expiresAt"),
            "sdkVersion": view.get("sdkVersion"),
            "appVersion": view.get("appVersion"),
            "gitCommitHash": view.get("gitCommitHash"),
        }, indent=1), flush=True)
        sys.exit(0 if status == "finished" else 3)
    time.sleep(45)
print("POLL TIMEOUT, last status:", last, flush=True)
sys.exit(4)
