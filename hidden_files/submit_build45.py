#!/usr/bin/env python3
"""Submit the Build #45 EAS preview build for GeoPro using the stored
custom.expo credential. Same pattern as submit_build44.py — token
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
    "--message", "Build #45: Google nav marker bearing now comes from the route at the truck's accepted along-position (route bearing, smoothed) instead of the raw GPS course — #44 road test: course feed read 215 deg while the road bore ~191, and the flat map-space marker faithfully rendered the feed, leaving the truck ~25 deg skewed across the road (invisible on MapLibre, where the same course drives the camera). Pellets: radius keys off the follow driver's zoom for exact MapLibre parity (old bounds formula assumed a 256-dp world and inflated pellets ~1.4x).",
]
proc = subprocess.run(cmd, cwd="/home/hatch/workspace/trucker-app/geopro",
                      env=env, capture_output=True, text=True, timeout=1200)
out = (proc.stdout or "") + "\n" + (proc.stderr or "")
out = re.sub(r"hsurr:\S+", "<redacted>", out)
print(out[-4000:])
print("EXIT:", proc.returncode)
