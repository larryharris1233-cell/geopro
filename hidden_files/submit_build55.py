#!/usr/bin/env python3
"""Submit the Build #55 EAS preview build for GeoPro using the stored
custom.expo credential. The surrogate token is passed via env only and
never printed; output is scrubbed.

Same submit pattern as #54: eas.json
preview.environment is temporarily set to 'production' for the submit
so the production-env keys embed (HERE_API_KEY and the working Google
keys live only there); eas.json is reverted immediately after the
submit returns, whatever happens.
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
        "--message", 'Build #55: route shields use stretch identity (interstate wins on concurrent corridors, e.g. I-75 over US-41) + road names from Google step text; PiP and dot-grid buttons swapped (PiP behavior untouched); chevrons keyed to the live follow zoom (one fixed size, even distance spacing); top status-bar strip reserved so the app starts below the phone clock/battery; turn-banner veer arrow driven by the maneuver; lane strip synthesized from maneuver + road class (the Google Routes REST API returns no lane data) and shown from 1.0 mi out; truck marker snaps to the route through tight loop ramps; live traffic painted ON the route from Google speed-reading intervals; weigh stations on Firestore: the 5-mile notice states OPEN/CLOSED from driver reports only (unknown = UNAVAILABLE, never guessed), a report prompt fires 0.5 mi past the station, and the Weigh tab reads/posts the same reports; voice loader retries and reloads on focus.',
    ]
    proc = subprocess.run(cmd, cwd=REPO,
                          env=env, capture_output=True, text=True, timeout=1200)
    out = (proc.stdout or "") + "\n" + (proc.stderr or "")
    out = re.sub(r"hsurr:\S+", "<redacted>", out)
    out = out.replace(token, "<redacted>")
    print(out[-4000:])
    print("EXIT:", proc.returncode)
finally:
    subprocess.run(["git", "checkout", "--", "eas.json"], cwd=REPO,
                   capture_output=True, text=True)
    with open(EAS_JSON) as f:
        check = json.load(f)
    assert "environment" not in check["build"]["preview"], "eas.json revert failed"
    print("eas.json: reverted (preview has no environment key)")
