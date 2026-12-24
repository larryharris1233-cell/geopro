#!/usr/bin/env python3
"""Submit the ONE EAS preview build for GeoPro build #87 using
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
    "--message", "Build #87: turn redo — ONE CLOCK (follow camera targets the tick facing while the snap is live), facing/trailer re-keyed to the badge's own along-position, route-bearing fallback before raw course, fifth-wheel anchor on both displays (MapLibre stage 292, Google fwCoord = tracked point), turn chime 2A, arrival horn H3 at pickups and deliveries, banner-to-top cover, realism audit fixes (Google light overlay, bigger signal/brake dots, brake threshold 1.5 mph, stronger shadow/glow/shake/steer, click 0.45)",
]
proc = subprocess.run(cmd, cwd="/home/hatch/workspace/trucker-app/geopro",
                      env=env, capture_output=True, text=True, timeout=1200)
out = (proc.stdout or "") + "\n" + (proc.stderr or "")
out = re.sub(r"hsurr:\S+", "<redacted>", out)
out = out.replace(token, "<redacted>")
print(out[-4000:])
print("EXIT:", proc.returncode)
