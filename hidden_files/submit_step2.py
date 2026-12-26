#!/usr/bin/env python3
"""Fresh build STEP 2 (weather + compass, stops-dup fix,
search-fit fix): ONE EAS submission (preview profile,
Android APK) for @haulpro-larry/geopro-fresh.
Token via env only, never printed. Prints only the build id."""
import json
import subprocess
import sys

sys.path.insert(0, "/home/hatch/workspace/trucker-app/geopro-fresh/hidden_files")
from eas_env import eas_env

REPO = "/home/hatch/workspace/trucker-app/geopro-fresh"
env = eas_env()

proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build",
     "--platform", "android", "--profile", "preview",
     "--non-interactive", "--no-wait", "--json"],
    capture_output=True, text=True, timeout=1500, env=env, cwd=REPO,
)
out = proc.stdout or ""
try:
    info = json.loads(out[out.find("["):])
    build = info[0] if isinstance(info, list) else info
    build_id = build.get("id")
except Exception:
    build_id = None
if not build_id:
    print("SUBMIT FAILED rc=", proc.returncode)
    print((proc.stderr or "")[-2000:])
    print(out[-2000:])
    sys.exit(1)
open(REPO + "/hidden_files/fresh-step2-build-id.txt", "w").write(build_id + "\n")
print("build id:", build_id)
