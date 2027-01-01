#!/usr/bin/env python3
"""Submit + poll the CLEAN SWEEP step EAS preview build for
Hammer Lane Fresh. The surrogate token is passed via env only
and never printed; all output is scrubbed. Pre-flight
build:list first; exactly ONE submission; status trusted from
build:view --json only."""
import json
import os
import re
import subprocess
import sys
import time

sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
import dynamic_credentials as dc

entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token = entry["surrogate"]

env = dict(os.environ)
env["EXPO_TOKEN"] = token
env["CI"] = "1"
env["TMPDIR"] = "/home/hatch/workspace/.tmp-eas"

CWD = "/home/hatch/workspace/trucker-app/geopro-fresh"
EAS = ["npx", "-y", "eas-cli@latest"]


def scrub(s: str) -> str:
    s = re.sub(r"hsurr:\S+", "<redacted>", s or "")
    return s.replace(token, "<redacted>")


def run(cmd, timeout=600):
    proc = subprocess.run(cmd, cwd=CWD, env=env,
                          capture_output=True, text=True,
                          timeout=timeout)
    return proc.returncode, scrub(
        (proc.stdout or "") + "\n" + (proc.stderr or ""))


def run_json(cmd, timeout=600):
    rc, out = run(cmd, timeout)
    starts = [i for i in (out.find("{"), out.find("[")) if i >= 0]
    if not starts:
        print("NO JSON in output:\n", out[-2000:])
        sys.exit(1)
    obj, _ = json.JSONDecoder().raw_decode(out[min(starts):])
    return obj


# ---- pre-flight: nothing in flight ----
builds = run_json(EAS + ["build:list", "--platform", "android",
                         "--limit", "8", "--json",
                         "--non-interactive"])
active = [b for b in builds if b.get("status") in (
    "new", "in-queue", "in-progress", "pending-cancel")]
print("pre-flight: recent builds:",
      [(b.get("id", "")[:8], b.get("status")) for b in builds[:4]])
if active:
    print("ABORT: a build is already in flight:",
          [(b.get("id"), b.get("status")) for b in active])
    sys.exit(2)

# ---- exactly one submission ----
msg = ("Clean Sweep step: lamp-map audit of all 17 vehicles — flash "
       "points only on real lamps (door faces, loads, hoses, tank "
       "glints removed; missing side markers added incl. livestock "
       "right rail and Cascadia rails; White Car Hauler gains frame/"
       "cab lamps, only the blue car's taillights flash among hauled "
       "cars; wrecker and Austin-approved rigs byte-identical)")
rc, out = run(EAS + ["build", "--platform", "android",
                     "--profile", "preview", "--non-interactive",
                     "--no-wait", "--json", "--message", msg],
              timeout=1200)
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
deadline = time.time() + 45 * 60
last = None
while time.time() < deadline:
    view = run_json(EAS + ["build:view", build_id, "--json"],
                    timeout=300)
    status = view.get("status")
    if status != last:
        print("status:", status, flush=True)
        last = status
    if status in ("finished", "errored", "canceled"):
        art = (view.get("artifacts") or {})
        print("BUILD_ID:", build_id)
        print("STATUS:", status)
        print("ARTIFACT_URL:",
              art.get("buildUrl") or art.get("applicationArchiveUrl"))
        print("APP_VERSION:", view.get("appVersion"),
              "| build profile:", view.get("buildProfile"))
        sys.exit(0 if status == "finished" else 3)
    time.sleep(45)

print("TIMEOUT waiting for build", build_id, "last status:", last)
sys.exit(4)
