#!/usr/bin/env python3
"""Submit + poll the PRECISE step EAS preview build for
Hammer Lane Fresh. Token via env only, never printed; all
output scrubbed. Pre-flight build:list first; exactly ONE
submission; status trusted from build:view --json only."""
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
msg = ("Precise step (Austin Dec 26): the seam redone precise - the split is baked into shaped "
       "cab/trailer layer assets per rig (whole tractor incl. stacks + drive tires rides with the "
       "cab; whole trailer incl. every hauled car rides with the trailer; union == original art, "
       "intersection empty, census in the build record), replacing the runtime straight-row clip "
       "that cut the white hauler's cab in half; trailer drawn Austin's authorized separation gap "
       "behind the cab so the units hinge at the pin without touching through the driving sweep; "
       "opening line is now exactly 'Drive safe. Let's roll.'; turn/hazard signal shows inside "
       "the mirror while sitting and the green arrows come back out for the turn itself - wrecker "
       "exempt, byte-for-byte as shipped. 90 deg hard stop, voice picker, Mile Keeper auto-count, "
       "truck sizes, follow zoom and pinch-hold all held.")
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
