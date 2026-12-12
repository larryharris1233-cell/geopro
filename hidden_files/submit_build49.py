#!/usr/bin/env python3
"""Submit the Build #49 EAS preview build for GeoPro using the stored
custom.expo credential. Same pattern as submit_build48.py — token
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
    "--message", "Build #49: top-left stack fix — Elev/SAT stack drops below the destination chip (bannerBottom +42 when the chip renders) so the address and elevation both read clean; temperature pill moves out of the bottom dock into the stack under the SAT line, clear of the low nav marker for good. No marker, anchor, or asset changes.",
]
proc = subprocess.run(cmd, cwd="/home/hatch/workspace/trucker-app/geopro",
                      env=env, capture_output=True, text=True, timeout=1200)
out = (proc.stdout or "") + "\n" + (proc.stderr or "")
out = re.sub(r"hsurr:\S+", "<redacted>", out)
print(out[-4000:])
print("EXIT:", proc.returncode)
