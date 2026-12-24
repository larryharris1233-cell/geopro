#!/usr/bin/env python3
"""Submit the ONE EAS preview build for GeoPro build #88 using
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
    "--message", "Build #88: HEADLINE turn auto-zoom reroute loop fixed (approach shield on the rerouter keyed to route geometry, wrong-way signals suppressed inside 0.5 mi of a maneuver, crawl-speed snap kept through turns), audio focus leak fixed (one live focus request, release on every terminal path, expo-audio duckOthers at startup), banner signs (EXIT box + interstate/US shield, cab-GPS style), drawn brand badges for truck-stop POIs, TRAILER RIGS ONLY constant 1.5x at every zoom (bobtails + single-units untouched per Austin correction) + follow framing priced off the full rig length so the whole trailer incl. tail lights clears the bottom bar",
]
proc = subprocess.run(cmd, cwd="/home/hatch/workspace/trucker-app/geopro",
                      env=env, capture_output=True, text=True, timeout=1200)
out = (proc.stdout or "") + "\n" + (proc.stderr or "")
out = re.sub(r"hsurr:\S+", "<redacted>", out)
out = out.replace(token, "<redacted>")
print(out[-4000:])
print("EXIT:", proc.returncode)
