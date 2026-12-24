#!/usr/bin/env python3
"""Submit the ONE EAS preview build for GeoPro build #84 using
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
    "--message", "Build #84: facing lock at nav start (route bearing while navigating and stopped/creeping — the #83-source fix that missed the #83 APK) + wrecker flashing amber light bar fixed (flash runs parked or rolling on both displays; strobe glow re-baked visible at marker scale)",
]
proc = subprocess.run(cmd, cwd="/home/hatch/workspace/trucker-app/geopro",
                      env=env, capture_output=True, text=True, timeout=1200)
out = (proc.stdout or "") + "\n" + (proc.stderr or "")
out = re.sub(r"hsurr:\S+", "<redacted>", out)
out = out.replace(token, "<redacted>")
print(out[-4000:])
print("EXIT:", proc.returncode)
