#!/usr/bin/env python3
"""Build #112: ONE EAS submission (preview profile, Android
APK). Token via the verify_build56 bootstrap — env only,
never printed. Prints only the build id; writes it to
build112-id.txt."""
import json
import os
import subprocess
import sys

REPO = "/home/hatch/workspace/trucker-app/geopro"

src = open(os.path.join(REPO, "hidden_files/verify_build56.py")).read()
boot = src.split('env["CI"] = "1"')[0]
ns: dict = {}
exec(boot, ns)
env = ns["env"]
env["CI"] = "1"
# /tmp is a 512 MB tmpfs; the project is ~2.5 GB and the
# EAS CLI stages a shallow git clone of it before upload
# (the first attempt died there, git exit 128, before any
# build existed). Stage on the big disk instead.
env["TMPDIR"] = "/home/hatch/workspace/.tmp-eas/tmp112"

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
open(os.path.join(REPO, "hidden_files/build112-id.txt"), "w").write(build_id + "\n")
print("build id:", build_id)
