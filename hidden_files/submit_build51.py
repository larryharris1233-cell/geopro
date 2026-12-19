#!/usr/bin/env python3
"""Submit the Build #51 EAS preview build for GeoPro using the
stored custom.expo credential. Same pattern as
submit_build50fix.py — token comes from the approved
dynamic-credential store, never printed. eas.json
preview.environment is temporarily set to 'production' by the
caller so the production-env keys embed (HERE_API_KEY and the
working Google keys live only there); the caller reverts
eas.json after."""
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
    "--message", "Build #51 (Dec 9, 2026): Dec 8 fixes ship (#51 Pac-Man speed chomp, #53 voices + solid line with chevrons, #54 two LVR truck routes, #55 geocoder fix) + HLC light-streak icon, blue cockpit dash, gold/silver professional markers (Mario karts out, Pac-Man stays), waving destination flags.",
]
proc = subprocess.run(cmd, cwd="/home/hatch/workspace/trucker-app/geopro",
                      env=env, capture_output=True, text=True, timeout=1200)
out = (proc.stdout or "") + "\n" + (proc.stderr or "")
out = re.sub(r"hsurr:\S+", "<redacted>", out)
print(out[-4000:])
print("EXIT:", proc.returncode)
