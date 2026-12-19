#!/usr/bin/env python3
"""Submit the Build #46 EAS preview build for GeoPro using the stored
custom.expo credential. Same pattern as submit_build45.py — token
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
    "--message", "Build #46: nav icons shrink to ~2/3 on both displays (Google PNG density sets regenerated: trucks 38x62dp, Pac-Man canvas 48x62dp with offset ~-4.7dp baked in, karts 58x94dp; MapLibre stage scales by the same factor) and character icons (Pac-Man, karts) go upright - Google rotation 0 + billboard (flat=false), MapLibre spin applies to trucks only; trucks keep the #45 flat route-bearing rotation exactly. Follow camera anchor drops low: aheadCenter shift 0.10 -> 0.275 of window height, so the icon rides just above the bottom strip with more road ahead visible; zoom math untouched, watchdog floor widened to 0.88h.",
]
proc = subprocess.run(cmd, cwd="/home/hatch/workspace/trucker-app/geopro",
                      env=env, capture_output=True, text=True, timeout=1200)
out = (proc.stdout or "") + "\n" + (proc.stderr or "")
out = re.sub(r"hsurr:\S+", "<redacted>", out)
print(out[-4000:])
print("EXIT:", proc.returncode)
