#!/usr/bin/env python3
"""Submit the Build #65 EAS preview build for GeoPro using the stored
custom.expo credential. The surrogate token is passed via env only and
never printed; output is scrubbed.

Same submit pattern as #54-#64: eas.json preview.environment is
temporarily set to 'production' for the submit so the production-env
keys embed; eas.json is reverted immediately after the submit returns,
whatever happens. Build message kept SHORT (EAS's 1024-char limit).

Also prints the cycle build count first (eas build:list) so the
checklist can record EAS usage for the Dec 7, 2026 - Jan 7, 2027 cycle.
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
else:
    print("build:list unparsable:", scrub(out)[-800:])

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
        "--message", "Build #65: truck faces direction of travel at all times (displacement heading under 3 mph, unified facing rule, Google camera reality check); wrong-way/on-line reroute signals fire; pinch zoom exact-read, zero creep, zoom out to 9; Places OFF means off (no navigating exception); truck-stop card hides tab bar too; WEIGH chip back to left stack; voice picker survives cold TTS (settled retries, no repoint on partial lineup) + first-launch audit; final-approach zoom backed off with turn-visibility floor; back button exits app cleanly from every tab.",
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
