#!/usr/bin/env python3
"""Submit the Build #62 EAS preview build for GeoPro using the stored
custom.expo credential. The surrogate token is passed via env only and
never printed; output is scrubbed.

Same submit pattern as #54-#60: eas.json preview.environment is
temporarily set to 'production' for the submit so the production-env
keys embed; eas.json is reverted immediately after the submit returns,
whatever happens. Build message kept SHORT (the #60 first attempt
failed client-side over EAS's 1024-char build-message limit).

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
     "--platform", "android", "--limit", "20", "--json",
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
        "--message", "Build #62: (1) GPS badge is THE logo - icon, splash, in-app headers. (2) CAT Scale markers only at 27 verified Caseys truck stops (bundled data). (3) App opens centered on GPS location. (4) Nine-dots menu on top: Map/Satellite/Terrain at once, then Route, Saved, My Truck. (5) Four themes: Command Panel, Almost All Map, Stealth Lime, Desert Sunset (looks only).",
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
