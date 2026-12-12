#!/usr/bin/env python3
"""Cancel one EAS build. Same credential pattern — token from the
dynamic-credential store, never printed."""
import os
import re
import subprocess
import sys

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

env = dict(os.environ)
env["EXPO_TOKEN"] = dc.dynamic_credential_entry("custom.expo", "access_token")["surrogate"]
env["CI"] = "1"
proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build:cancel", sys.argv[1]],
    cwd="/home/hatch/workspace/trucker-app/geopro",
    env=env, capture_output=True, text=True, timeout=300,
)
out = re.sub(r"hsurr:\S+", "<redacted>", (proc.stdout or "") + "\n" + (proc.stderr or ""))
print(out[-1500:])
print("EXIT:", proc.returncode)
