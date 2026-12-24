#!/usr/bin/env python3
"""Submit the ONE EAS preview build for GeoPro build #86 using
the stored custom.expo credential. The surrogate token is
passed via env only and never printed; output is scrubbed.
TMPDIR is on the home filesystem (~/.tmp-eas) — /tmp is a
512 MB tmpfs and EAS project upload dies there (ENOSPC)."""
import os
import re
import subprocess
import sys

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token = entry["surrogate"]

env = dict(os.environ)
env["EXPO_TOKEN"] = token
env["CI"] = "1"
env["EAS_NO_VCS"] = "0"
env["TMPDIR"] = os.path.expanduser("~/.tmp-eas")

cmd = [
    "npx", "-y", "eas-cli@latest", "build",
    "--platform", "android",
    "--profile", "preview",
    "--non-interactive",
    "--no-wait",
    "--message", "Build #86: turn package — nav-start facing root-cause fix (camera course seeded + standstill alignment), tick-rate facing for flat full-90 turns, smooth glide with ease-in/out, bigger turn-card text, blinking turn-card arrow, and the realism package (turn signals at 0.02 mi on cab+trailer, brake lights, hazards, cab steer/lean lead, pull-away stack puff, headlight glow, ground shadow, idle shake, trailer side markers, signal click)",
]
proc = subprocess.run(cmd, cwd="/home/hatch/workspace/trucker-app/geopro",
                      env=env, capture_output=True, text=True, timeout=1200)
out = (proc.stdout or "") + "\n" + (proc.stderr or "")
out = re.sub(r"hsurr:\S+", "<redacted>", out)
out = out.replace(token, "<redacted>")
print(out[-4000:])
print("EXIT:", proc.returncode)
