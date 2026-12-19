#!/usr/bin/env python3
"""Submit the Build #59 EAS preview build for GeoPro using the stored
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
        "--message", 'Build #59: (1) header gap — search box sits a little lower under the Hammer Lane Co header (+8dp). (2) Chevrons EXACTLY 3 by construction: the #58 failure was the render path — position-keyed polylines remounted on every slide/zoom glide and keyed removals intermittently never reached the native map, orphaning stale sets (15+ on I-40). Chevrons now live in three permanent slots, keys never change, coordinates update in place like the route line; unused slots collapse invisible. (3) Interstate shields EXACTLY 2, current interstate only, placed view-relative (~30%/~68% of the visible window from live zoom) so both stay on screen at every zoom; each verified still on this interstate (walk-back); US/state/county badges gone. (4) Bottom bar swap: compass out of bottom-left, trip tab (miles/time/arrival) moves far left, compass becomes the tab fourth page. (5) Tap a popup card title (POI / truck stop / address) to route and start navigation straight there.',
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
