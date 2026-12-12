#!/usr/bin/env python3
"""Submit the Build #54 EAS preview build for GeoPro using the stored
custom.expo credential. The surrogate token is passed via env only and
never printed; output is scrubbed.

Same submit pattern as #53 (which fixed #52's defect): eas.json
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
        "--message", "Build #54: GOOGLE-FIRST address resolution (Austin's directive) — Google's top result is primary, sanity-checked; picker (never a silent pin) when close candidates disagree on city/state; other engines only as fallback; no town-centroid pins for street queries. Also: gold/silver marker 180-degree forward-offset fix + Google nav-marker redraw registration, dash windshield 0.36 -> 0.58 with smaller wheel, Pac-Man chomp scales with speed, PiP button restored to a clear slot (was overlapped by the rail toggle), premature 'Entering <state>' clause stripped from banner/voice until the actual crossing, in-nav alert prompts docked compactly under the top-left stack (never full-screen), weigh dataset + White Springs FL and Valdosta GA on I-75 (the missed-prompt root cause was dataset coverage). Suite54: full #53 regression set + F2/EFG family + 2 new rural addresses.",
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
