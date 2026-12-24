#!/usr/bin/env python3
"""Submit Build #33 (preview profile, Android) via eas-cli with the
stored Expo credential as EXPO_TOKEN. eas.json's preview profile
temporarily carries "environment": "production" so the build
resolves the production env vars (HERE_API_KEY exists only
there). Never prints credential values."""
import os
import subprocess
import sys

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

env = dict(os.environ)
env["EXPO_TOKEN"] = dc.dynamic_credential_entry("custom.expo", "access_token")["surrogate"]
env["CI"] = "1"
CWD = "/home/hatch/workspace/trucker-app/geopro"

proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build", "--profile", "preview",
     "--platform", "android", "--non-interactive", "--no-wait"],
    cwd=CWD, env=env, capture_output=True, text=True, timeout=1200)
sys.stdout.write(proc.stdout)
sys.stderr.write(proc.stderr)
print("EXIT:", proc.returncode)
