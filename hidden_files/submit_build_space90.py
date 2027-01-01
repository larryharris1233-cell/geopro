#!/usr/bin/env python3
"""Submit + poll the SPACE TO 90 step EAS preview build for
Hammer Lane Fresh. Token via env only, never printed; all
output scrubbed. Pre-flight build:list first; exactly ONE
submission; status trusted from build:view --json only
(build:view takes NO --non-interactive in this eas-cli
version — that flag killed the slidefill poller)."""
import json
import re
import subprocess
import sys
import time

sys.path.insert(0, "/home/hatch/workspace/trucker-app/geopro-fresh/hidden_files")
from eas_env import eas_env

env = eas_env()
token = env.get("EXPO_TOKEN", "")
CWD = "/home/hatch/workspace/trucker-app/geopro-fresh"
EAS = ["npx", "-y", "eas-cli@latest"]


def scrub(s: str) -> str:
    s = re.sub(r"hsurr:\S+", "<redacted>", s or "")
    return s.replace(token, "<redacted>") if token else s


def run(cmd, timeout=600):
    proc = subprocess.run(cmd, cwd=CWD, env=env, capture_output=True, text=True, timeout=timeout)
    return proc.returncode, scrub((proc.stdout or "") + "\n" + (proc.stderr or ""))


def run_json(cmd, timeout=600):
    rc, out = run(cmd, timeout)
    starts = [i for i in (out.find("{"), out.find("[")) if i >= 0]
    if not starts:
        print("NO JSON in output:\n", out[-2000:])
        sys.exit(1)
    obj, _ = json.JSONDecoder().raw_decode(out[min(starts):])
    return obj


# ---- pre-flight: nothing in flight ----
builds = run_json(EAS + ["build:list", "--platform", "android", "--limit", "8", "--json", "--non-interactive"])
active = [b for b in builds if b.get("status") in ("new", "in-queue", "in-progress", "pending-cancel")]
print("pre-flight: recent builds:", [(b.get("id", "")[:8], b.get("status")) for b in builds[:4]])
if active:
    print("ABORT: a build is already in flight:", [(b.get("id"), b.get("status")) for b in active])
    sys.exit(2)

# ---- exactly one submission ----
msg = ("Space to 90 step (Austin Dec 27): the fifth wheel slide is re-sized per rig to clear "
       "the FULL turn to a dead 90 deg - least slide with zero drawn cab/trailer overlap "
       "0-90 deg from the shipped layers (136/120/228/300/172/276/188/128/104/320/360/196/"
       "108/340 px). The rejected frame fill is OUT of the cab layers (restored to the "
       "pre-fill originals; the cab/trailer partition census is exact again) and the "
       "junction is now its OWN layer drawn UNDER the trailer - two frame rails with open "
       "ground between them, crossmembers, fifth wheel plate at the pin - so the trailer "
       "sits ON the frame and can only cover the junction art, never be covered by it. "
       "Wrecker, dump truck, tour bus and RV untouched. Opening line, mirror signals, "
       "Pac-Man arrows, 90 deg stop, Mile Keeper, voice picker, brands A-Z and the IFTA "
       "delete+restart all held.")
assert len(msg) < 1024, len(msg)
rc, out = run(EAS + ["build", "--platform", "android", "--profile", "preview",
                     "--non-interactive", "--no-wait", "--json", "--message", msg], timeout=1200)
starts = [i for i in (out.find("{"), out.find("[")) if i >= 0]
if not starts:
    print("SUBMIT OUTPUT (no JSON):\n", out[-3000:])
    sys.exit(1)
submitted, _ = json.JSONDecoder().raw_decode(out[min(starts):])
if isinstance(submitted, dict):
    submitted = [submitted]
build_id = submitted[0]["id"]
print("submitted build:", build_id)

# ---- poll build:view --json until terminal ----
deadline = time.time() + 50 * 60
last = None
while time.time() < deadline:
    view = run_json(EAS + ["build:view", build_id, "--json"], timeout=300)
    status = view.get("status")
    if status != last:
        print("status:", status, flush=True)
        last = status
    if status in ("finished", "errored", "canceled"):
        art = (view.get("artifacts") or {})
        print("BUILD_ID:", build_id)
        print("STATUS:", status)
        print("ARTIFACT_URL:", art.get("buildUrl") or art.get("applicationArchiveUrl"))
        print("APP_VERSION:", view.get("appVersion"), "| build profile:", view.get("buildProfile"))
        sys.exit(0 if status == "finished" else 3)
    time.sleep(45)

print("TIMEOUT waiting for build", build_id, "last status:", last)
sys.exit(4)
