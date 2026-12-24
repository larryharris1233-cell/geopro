#!/usr/bin/env python3
"""Submit the Build #58 EAS preview build for GeoPro using the stored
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
        "--message", 'Build #58: chevrons hard-capped at 4 (separation vs every placed chevron, quantized keys, final-approach off); voice speaks the FULL maneuver (exit number/road name + following maneuver, e.g. In one mile, take exit 43, then turn left) on every rung; missed-call fix (Google enum decides eligibility: forks, slight turns, onto-road keeps get calls; TURN_SLIGHT steps no longer dropped at parse); banner maneuver at fixed full size, signs-for tail on a sub-line; PiP bigger (10:12 + expanded aspect); theme foundation in More (Hammer Lane base + Pac-Man theme with dots and four ghosts; per-piece overrides for route color, banner color, text size, marker, voice; reset); voice fallback spreads picks across distinct stems when no genders labelled; audio-focus hardening (delayed gain, focus-change re-assert); crash recorder keeps stack + last 5 errors; nav lookahead shortened (highway 8.5 to 4.5 mi, mid 5.0 to 3.0) and turn-zoom stages strengthened (new +3.8 stage inside 0.25 mi, target capped 17.5).',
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
