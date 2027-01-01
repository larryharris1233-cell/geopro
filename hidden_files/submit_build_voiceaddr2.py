#!/usr/bin/env python3
"""Submit + poll the VoiceAddr2 EAS preview build for Hammer Lane Fresh.
Retry run Dec 31, 2026 (Austin authorized 3:29 PM CT, "Try again in 3hrs").
Token via env only, never printed; all output scrubbed.
Pre-flight build:list first; exactly ONE submission; status trusted
from build:view --json only (never the GraphQL poller).
TWO ITEMS ONLY: (1) Patty & Sandy voices, (2) destination address
on the bottom line."""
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
msg = ("VoiceAddr2 (Austin Dec 31): TWO ITEMS ONLY on VoiceWeighSmoke base. "
       "(1) Patty & Sandy voices, repeat attempt: a voice resolution built on an "
       "empty device voice list is never cached (the empty-list race pinned every "
       "persona to the device default), and Sandy is picked against Patty as a "
       "pair - a different speaker when the device has one, otherwise the "
       "farthest rendition, never the neighbour. Targets: Patty sample 3, Sandy "
       "sample 2 (American English female, two different women). "
       "(2) Bottom address line is destination-keyed: it shows where he is "
       "going, never the street under him; the live-position reverse-geocode "
       "feed is removed. Nothing else touched: no rig anchor, banner/panel, "
       "trailer, turn-zoom, pinch/Resume, weigh, smoke, compass or truck art "
       "changes.")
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
deadline = time.time() + 55 * 60
last = None
while time.time() < deadline:
    view = run_json(EAS + ["build:view", build_id, "--json"], timeout=300)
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
        }, indent=1))
        sys.exit(0 if status == "finished" else 3)
    time.sleep(45)
print("POLL TIMEOUT, last status:", last)
sys.exit(4)
