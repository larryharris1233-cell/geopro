#!/usr/bin/env python3
"""Submit the Build #44 EAS preview build for GeoPro using the stored
custom.expo credential. Same pattern as submit_build43.py — token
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
    "--message", "Build #44: nav marker icons ship as density asset sets (1x/@2x/@3x) — #43's lone scale-1 files landed in drawable-mdpi and decodeResource upscaled them ~3x into a giant half-screen Pac-Man; markers now render at true logical size (58x94dp trucks/Pac-Man, 88x143dp karts). Google dots line fixed: pellets were 24-METER native circles (~1px at cruise) vs MapLibre's 4-9px pixel circles — radius now computed in meters from live zoom",
]
proc = subprocess.run(cmd, cwd="/home/hatch/workspace/trucker-app/geopro",
                      env=env, capture_output=True, text=True, timeout=1200)
out = (proc.stdout or "") + "\n" + (proc.stderr or "")
out = re.sub(r"hsurr:\S+", "<redacted>", out)
print(out[-4000:])
print("EXIT:", proc.returncode)
