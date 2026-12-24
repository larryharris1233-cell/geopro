#!/usr/bin/env python3
"""Submit the Build #36 EAS preview build for GeoPro using the stored
custom.expo credential. Same pattern as the earlier submit_build_*.py
scripts — token comes from the approved dynamic-credential store,
never printed. eas.json preview.environment is temporarily set to
'production' by the caller so HERE_API_KEY embeds (it lives only in
the production environment); the caller reverts eas.json after."""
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
    "--message", "Build #36 FINAL: Google Maps display (react-native-maps + live traffic, key-gated, MapLibre fallback) + #35 road-test fixes + Illinois six-county truck speed cap + map-screen back button stops routing and exits (supersedes canceled d87fe882 + 9498bca3)",
]
proc = subprocess.run(cmd, cwd="/home/hatch/workspace/trucker-app/geopro",
                      env=env, capture_output=True, text=True, timeout=1200)
out = (proc.stdout or "") + "\n" + (proc.stderr or "")
out = re.sub(r"hsurr:\S+", "<redacted>", out)
print(out[-4000:])
print("EXIT:", proc.returncode)
