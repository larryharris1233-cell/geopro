#!/usr/bin/env python3
"""Run suite54 for build #113 with live keys pulled from the #98
APK's baked app.config (same established method as run_suite58 — keys are read
into env only, never printed). The Expo credential bootstrap is
reused from verify_build56.py so no credential literal lives
here."""
import json
import os
import subprocess
import sys
import zipfile

REPO = "/home/hatch/workspace/trucker-app/geopro"

src = open(os.path.join(REPO, "hidden_files/verify_build56.py")).read()
boot = src.split('env["CI"] = "1"')[0]
ns: dict = {}
exec(boot, ns)
env = ns["env"]

proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build:view",
     open(os.path.join(REPO, "hidden_files/build98-id.txt")).read().strip(), "--json"],
    capture_output=True, text=True, timeout=300, env=env, cwd=REPO,
)
out = proc.stdout
info = json.loads(out[out.find("{"):])
url = (info.get("artifacts") or {}).get("buildUrl")
print("fresh apk url obtained:", bool(url))
subprocess.run(["curl", "-sL", "-o", "/home/hatch/workspace/.tmp-eas/apk98-keys.apk", url],
               timeout=620, check=True)
print("apk bytes:", os.path.getsize("/home/hatch/workspace/.tmp-eas/apk98-keys.apk"))
with zipfile.ZipFile("/home/hatch/workspace/.tmp-eas/apk98-keys.apk") as z:
    cfg_name = next(n for n in z.namelist() if n.endswith("assets/app.config"))
    cfg = json.loads(z.read(cfg_name).decode("utf-8"))
extra = (cfg.get("expo") or cfg).get("extra") or cfg.get("extra") or {}
env["GOOGLE_GEOCODING_API_KEY"] = extra.get("googleGeocodeKey") or ""
env["HERE_API_KEY"] = extra.get("hereApiKey") or ""
print("keys loaded: google", len(env["GOOGLE_GEOCODING_API_KEY"]),
      "here", len(env["HERE_API_KEY"]))
print("hereTrafficKey len (expect 43 - live since #97):",
      len(extra.get("hereTrafficKey") or ""))
proc = subprocess.run(["node", "hidden_files/test_geocode_suite54.js"],
                      env=env, capture_output=True, text=True,
                      timeout=1500, cwd=REPO)
tail = (proc.stdout + proc.stderr)
print(tail[-24000:])
print("suite exit:", proc.returncode)
sys.exit(0 if proc.returncode == 0 else 1)
