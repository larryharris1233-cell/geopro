#!/usr/bin/env python3
"""Submit the Build #47 EAS preview build for GeoPro using the stored
custom.expo credential. Same pattern as submit_build46.py — token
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
    "--message", "Build #47: follow anchor measured off the bottom strip's top edge (marker bottom = strip top - 10dp in BOTH chrome layouts; #46's fixed window fraction buried the truck under the strip in the tab-bar layout); truck bearing now read from the drawn line's head (0.06mi sample) instead of the gated mirror-route sample that never landed on-device (#46 render measured ~32 deg off the road, showing the GPS course); pellets 0.12 -> 0.24mi with the chomp phase on the same constant; karts straightened (art rotated nose-up), bigger (72x116dp both displays), and sliding on Google too (geographic lateral slide; MapLibre WiggleWrap verified intact). Trucks/Pac-Man sizes and upright characters unchanged from #46.",
]
proc = subprocess.run(cmd, cwd="/home/hatch/workspace/trucker-app/geopro",
                      env=env, capture_output=True, text=True, timeout=1200)
out = (proc.stdout or "") + "\n" + (proc.stderr or "")
out = re.sub(r"hsurr:\S+", "<redacted>", out)
print(out[-4000:])
print("EXIT:", proc.returncode)
