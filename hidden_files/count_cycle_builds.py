#!/usr/bin/env python3
"""Count EAS builds in the Dec 7, 2026 - Jan 7, 2027 Starter cycle.
Credential bootstrap reused from verify_build56.py (same method as
run_suite*_full.py): no credential literal lives here."""
import json
import os
import subprocess

REPO = "/home/hatch/workspace/trucker-app/geopro"

src = open(os.path.join(REPO, "hidden_files/verify_build56.py")).read()
boot = src.split('env["CI"] = "1"')[0]
ns: dict = {}
exec(boot, ns)
env = ns["env"]

proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build:list",
     "--platform", "android", "--limit", "40", "--json",
     "--non-interactive"],
    capture_output=True, text=True, timeout=600, env=env, cwd=REPO,
)
out = proc.stdout or ""
start = out.find("[")
builds = json.loads(out[start:])
cycle = [b for b in builds if (b.get("createdAt") or "") >= "2026-12-07"]
print("total listed:", len(builds))
print("builds created since 2026-12-07 (this cycle):", len(cycle))
for b in builds[:8]:
    print(" ", b.get("createdAt"), b.get("status"), b.get("id"))
