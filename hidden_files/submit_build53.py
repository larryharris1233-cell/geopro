#!/usr/bin/env python3
"""Submit the Build #53 EAS preview build for GeoPro using the stored
custom.expo credential. The surrogate token is passed via env only and
never printed; output is scrubbed.

Build #53 fix vs #52's submit: eas.json preview.environment is
temporarily set to 'production' for the submit (the #51 pattern) so
the production-env keys embed — HERE_API_KEY and the working Google
keys live only there. Build #52 skipped this step, so its shipped
APK carried an EMPTY hereApiKey and the HERE geocode tier (and the
HERE routing engine) were inert on the phone. eas.json is reverted
immediately after the submit returns, whatever happens.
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
        "--message", "Build #53: fix the Dec 10 field failure — comma-less/no-ZIP typed addresses ('19744 mccurdy rd Hughesville mo') now parse street and city apart, the house number can no longer poison the ZIP, numbered streets (SE 10 Rd) get a street core, consensus pick hardened (entrance-grade leader vs tight rooftop pair), raw-address street fallback before any town-centroid pin, and the production-env keys (HERE) bake in again as in #51. Extended geocode suite: 9 addresses x 3 typed forms x 2 engines, 54/54 exact.",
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
