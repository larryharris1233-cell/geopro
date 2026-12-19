#!/usr/bin/env python3
"""Submit the Build #56 EAS preview build for GeoPro using the stored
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
        "--message", 'Build #56: voice picker falls back to real device voice names when no gender-labelled voices exist; PiP chrome hiding fixed (physical screen size in the native window state plus a layout-level minimized detector) with PiP behavior otherwise untouched; span-aware POI declutter with wide-zoom badge caps; POI category switches added to More -> Navigation on the shared saved prefs; smaller brand header and a clear gap above the search card (status-bar strip kept); Silver Semi retired from the truck picker (saved picks migrate to Gold); Pac-Man dots mode runs the free-running speed chomp between pellets and still bites each pellet.',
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
