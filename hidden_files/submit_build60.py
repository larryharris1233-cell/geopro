#!/usr/bin/env python3
"""Submit the Build #60 EAS preview build for GeoPro using the stored
custom.expo credential. The surrogate token is passed via env only and
never printed; output is scrubbed.

Same submit pattern as #54-#59: eas.json
preview.environment is temporarily set to 'production' for the submit
so the production-env keys embed (HERE_API_KEY and the working Google
keys live only there); eas.json is reverted immediately after the
submit returns, whatever happens.

Also prints the cycle build count first (eas build:list) so the
checklist can record EAS usage for the Dec 7, 2026 - Jan 7, 2027
cycle.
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
        "--message", 'Build #60: (1) BOTTOM BAR v2 - both ends of the nav strip are push-to-change readout cards, each settable independently (miles/time/arrive/compass); speed + LIMIT in the middle. (2) EVERY POI one-push-to-route: the ahead-notice dock is now a push button routing to the announced place, and POI map markers route on tap too. (3) Blue Beacon truck washes added as a POI category. (4) Weigh switch impossible to miss: always-visible WEIGH ON/OFF chip on the map (red when OFF) + dash cell. No station data changes (Austin ruled TN adds out). (5) Shield art: single-view interstate face, red crown as its own top border - fixes one slot rendering as a plain blue box in #59 field use.',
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
