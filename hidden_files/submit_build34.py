#!/usr/bin/env python3
"""Submit Build #34 to EAS (preview profile, env temporarily production).
Token via the surrogate credential pattern; never printed."""
import os
import subprocess
import sys

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

env = dict(os.environ)
env["EXPO_TOKEN"] = dc.dynamic_credential_entry("custom.expo", "access_token")["surrogate"]
env["CI"] = "1"
p = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build", "--platform", "android",
     "--profile", "preview", "--non-interactive"],
    env=env,
    capture_output=True,
    text=True,
)
print(p.stdout[-4000:])
print(p.stderr[-2000:])
print("EXIT:", p.returncode)
