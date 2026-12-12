#!/usr/bin/env python3
"""Submit the Build #48 EAS preview build for GeoPro using the stored
custom.expo credential. Same pattern as submit_build47.py — token
comes from the approved dynamic-credential store, never printed.
eas.json preview.environment is temporarily set to 'production' by
the caller so HERE_API_KEY embeds (it lives only in the production
environment); the caller reverts eas.json after."""
import os
import re
import subprocess
import sys

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

env = dict(os.environ)
env["EXPO_TOKEN"] = dc.dynamic_credential_entry("custom.expo", "access_token")["surrogate"]
env["CI"] = "1"
env["EAS_NO_VCS"] = "0"

cmd = [
    "npx", "-y", "eas-cli@latest", "build",
    "--platform", "android",
    "--profile", "preview",
    "--non-interactive",
    "--no-wait",
    "--message", "Build #48: kart art restored upright everywhere (picker + both maps) — #47 rotated the rear-view sprites 90 CW on a false premise, laying every driver sideways in the picker; original art restored byte-exact and Google sets regenerated at 72x116dp. Truck parked bearing ladder: road bearing > GPS course only while moving > upright 0 when stopped with neither (was stuck at a stale ~45 deg lot course). Follow anchor sign fix: #47's strip shift was negated and clamped to zero, icon sat at 0.50H at cruise; now the strip-measured low anchor (bottom = strip top - 10dp) holds on every follow tick.",
]
proc = subprocess.run(cmd, cwd="/home/hatch/workspace/trucker-app/geopro",
                      env=env, capture_output=True, text=True, timeout=1200)
out = (proc.stdout or "") + "\n" + (proc.stderr or "")
out = re.sub(r"hsurr:\S+", "<redacted>", out)
print(out[-4000:])
print("EXIT:", proc.returncode)
