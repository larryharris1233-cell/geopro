#!/usr/bin/env python3
"""Build #101 EAS runner. Reuses the Expo credential bootstrap
from verify_build56.py (token goes into env only, never
printed). Usage:
  eas101.py list                 -> eas build:list (latest 5)
  eas101.py submit               -> eas build --platform android
                                   --profile preview --non-interactive
  eas101.py view <build-id>      -> eas build:view <id> --json
TMPDIR is staged on the big disk (the project outgrew /tmp).
"""
import os
import subprocess
import sys

REPO = "/home/hatch/workspace/trucker-app/geopro"
TMP = "/home/hatch/workspace/.tmp-eas"
os.makedirs(TMP, exist_ok=True)

src = open(os.path.join(REPO, "hidden_files/verify_build56.py")).read()
boot = src.split('env["CI"] = "1"')[0]
ns: dict = {}
exec(boot, ns)
env = ns["env"]
env["TMPDIR"] = TMP

cmd = sys.argv[1]
if cmd == "list":
    args = ["npx", "-y", "eas-cli@latest", "build:list",
            "--platform", "android", "--limit", "5", "--json",
            "--non-interactive"]
elif cmd == "submit":
    args = ["npx", "-y", "eas-cli@latest", "build",
            "--platform", "android", "--profile", "preview",
            "--non-interactive", "--no-wait"]
elif cmd == "view":
    args = ["npx", "-y", "eas-cli@latest", "build:view",
            sys.argv[2], "--json"]
else:
    raise SystemExit("unknown command")

proc = subprocess.run(args, env=env, cwd=REPO)
sys.exit(proc.returncode)
