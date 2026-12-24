#!/usr/bin/env python3
"""Submit the Build #67 EAS preview build for GeoPro using the stored
custom.expo credential. The surrogate token is passed via env only and
never printed; output is scrubbed.

Same submit pattern as #54-#66: eas.json preview.environment is
temporarily set to 'production' for the submit so the production-env
keys embed; eas.json is reverted immediately after the submit returns,
whatever happens. Build message kept SHORT (EAS's 1024-char limit).

Also prints the cycle build count first (eas build:list) so the
checklist can record EAS usage for the Dec 7, 2026 - Jan 7, 2027 cycle,
and so an in-flight build would be visible before submitting.
"""
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO = "/home/hatch/workspace/trucker-app/geopro"
EAS_JSON = os.path.join(REPO, "eas.json")

entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token = entry["surrogate"]

env = dict(os.environ)
env["EXPO_TOKEN"] = token
env["CI"] = "1"
env["EAS_NO_VCS"] = "0"


def scrub(s):
    return re.sub(r"hsurr:\S+", "<redacted>", s or "").replace(token, "<redacted>")


# Cycle usage check: list the project's recent builds.
proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build:list",
     "--platform", "android", "--limit", "25", "--json",
     "--non-interactive"],
    cwd=REPO, env=env, capture_output=True, text=True, timeout=600,
)
out = proc.stdout or ""
start = out.find("[")
if start >= 0:
    builds = json.loads(out[start:])
    print("recent builds (newest first):", len(builds))
    for b in builds:
        print(" ", b.get("createdAt"), b.get("status"), b.get("id"))
    inflight = [b for b in builds
                if b.get("status") in ("IN_PROGRESS", "IN_QUEUE", "NEW")]
    if inflight:
        print("ABORT: a build is already in flight:", inflight[0].get("id"))
        sys.exit(1)
else:
    print("build:list unparsable:", scrub(out)[-800:])
    sys.exit(1)

with open(EAS_JSON) as f:
    eas = json.load(f)
eas["build"]["preview"]["environment"] = "production"
with open(EAS_JSON, "w") as f:
    json.dump(eas, f, indent=2)
print("eas.json: preview.environment temporarily set to 'production'")

try:
    cmd = [
        "npx", "-y", "eas-cli@latest", "build",
        "--platform", "android",
        "--profile", "preview",
        "--non-interactive",
        "--no-wait",
        "--message", "Build #67: Street View at destination (thumbnail + full-screen viewer, lights up when the Street View API is enabled); driver-reported diesel prices on truck-stop cards + the 5-mile alert; DOT traffic cameras (5,674 live-verified public feeds) + 511/WZDx incidents on route (IA/IL/MO/IN/KS/KY/MS/GA); weigh stations 36 to 270 from states' published lists (no TN added) + last-reported line; richer route-choice chips (fastest / +min / shortest deltas); Google Places ratings + hours on place cards; stronger lane guidance (keep-left/right + slight turns, 2-mile interstate window, lane-side label); 3,276 bundled interstate mile markers; permanent avoid areas (save from destination/pin cards, auto-reroute around them, managed in More); state-border spoken alert while free-driving too.",
    ]
    proc = subprocess.run(cmd, cwd=REPO,
                          env=env, capture_output=True, text=True, timeout=1200)
    out = (proc.stdout or "") + "\n" + (proc.stderr or "")
    print(scrub(out)[-4000:])
    print("EXIT:", proc.returncode)
finally:
    subprocess.run(["git", "checkout", "--", "eas.json"], cwd=REPO,
                   capture_output=True, text=True)
    with open(EAS_JSON) as f:
        check = json.load(f)
    assert "environment" not in check["build"]["preview"], "eas.json revert failed"
    print("eas.json: reverted (preview has no environment key)")
