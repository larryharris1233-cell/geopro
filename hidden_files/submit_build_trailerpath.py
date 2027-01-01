#!/usr/bin/env python3
"""Submit + poll the TRAILERPATH build EAS preview build
for Hammer Lane Fresh. Token via env only, never printed;
all output scrubbed. Pre-flight build:list first; exactly
ONE submission; status trusted from build:view --json only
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
msg = ("Trailerpath build (Austin Dec 28, #1 order 5:59 PM + compass approval "
       "6:33 PM): ITEM 1 trailer stays on the road before, during and after "
       "the turn — REPEAT of the Dec 27 catch. Dense position watch while "
       "navigating (250 ms / 1 m, ~3.4 m fixes at 30 mph; standard cadence "
       "parked/idle) and stepTrailerPath records an ARC between fixes from "
       "the bearing change (tangent-crossing Bezier, chord fallback "
       "unchanged). The tangent-at-axle pose was tested in sim and rejected "
       "with numbers (drawn rear 4-6 m off the road); hinge-line heading "
       "unchanged — the path it derives from is what got faithful. Sim: "
       "recorded path max dev 1.23->0.46 m (R=12), 0.93->0.14 m (R=20); "
       "axle 0.98->0.42 / 0.54->0.12. Parked settle-to-zero unregressed. "
       "ITEM 2 compass dial see-through: white face gone, transparent "
       "center, thin 1.5 dp soft-white ring; needle, letter, north-up tap "
       "and accent lock ring unchanged. Fix build items carried whole.")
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
    if (status or "").lower() in ("finished", "errored", "canceled"):
        art = (view.get("artifacts") or {})
        print("BUILD_ID:", build_id)
        print("STATUS:", status)
        print("ARTIFACT_URL:", art.get("buildUrl") or art.get("applicationArchiveUrl"))
        print("APP_VERSION:", view.get("appVersion"), "| build profile:", view.get("buildProfile"))
        sys.exit(0 if (status or "").lower() == "finished" else 3)
    time.sleep(45)

print("TIMEOUT waiting for build", build_id, "last status:", last)
sys.exit(4)
