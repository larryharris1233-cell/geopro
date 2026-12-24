#!/usr/bin/env python3
"""Verify Build #105: poll eas build:view --json until FINISHED,
range-GET the APK (expect HTTP 206 + PK header), then read the
baked app.config key LENGTHS from the downloaded APK (values
never printed). Token via the verify_build56 bootstrap, env only.
"""
import json
import os
import subprocess
import sys
import time
import zipfile

REPO = "/home/hatch/workspace/trucker-app/geopro"
BUILD_ID = "0f4f8899-8a9d-4e6a-b400-d74660658b19"
TMP = "/home/hatch/workspace/.tmp-eas"
os.makedirs(TMP, exist_ok=True)

src = open(os.path.join(REPO, "hidden_files/verify_build56.py")).read()
boot = src.split('env["CI"] = "1"')[0]
ns: dict = {}
exec(boot, ns)
env = ns["env"]
env["TMPDIR"] = TMP


def build_view():
    proc = subprocess.run(
        ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
        cwd=REPO, env=env, capture_output=True, text=True, timeout=300,
    )
    out = proc.stdout or ""
    start = out.find("{")
    if start < 0:
        raise RuntimeError("no JSON from build:view")
    return json.loads(out[start:])


deadline = time.time() + 2400
info = None
while time.time() < deadline:
    info = build_view()
    status = info.get("status")
    print("status:", status, flush=True)
    if status in ("FINISHED", "ERRORED", "CANCELED"):
        break
    time.sleep(60)

if not info or info.get("status") != "FINISHED":
    print("NOT FINISHED:", info.get("status") if info else None)
    sys.exit(1)

url = (info.get("artifacts") or {}).get("buildUrl")
print("buildUrl:", url)

# Range GET: expect HTTP 206 + PK zip header.
proc = subprocess.run(
    ["curl", "-sL", "-o", "/tmp/apk105-head.bin", "-w", "%{http_code}",
     "-r", "0-3", url],
    capture_output=True, text=True, timeout=300,
)
code = proc.stdout.strip()
head = open("/tmp/apk105-head.bin", "rb").read(4)
print("range GET http:", code, "header:", head)
assert code == "206" and head[:2] == b"PK", "range check FAILED"

# Full download for the baked-key length check.
apk = os.path.join(TMP, "apk105.apk")
subprocess.run(["curl", "-sL", "-o", apk, url], timeout=1200, check=True)
print("apk bytes:", os.path.getsize(apk))
with zipfile.ZipFile(apk) as z:
    cfg_name = next(n for n in z.namelist() if n.endswith("assets/app.config"))
    cfg = json.loads(z.read(cfg_name).decode("utf-8"))
extra = (cfg.get("expo") or cfg).get("extra") or cfg.get("extra") or {}
print("key lengths: googleGeocodeKey", len(extra.get("googleGeocodeKey") or ""),
      "| hereApiKey", len(extra.get("hereApiKey") or ""),
      "| hereTrafficKey", len(extra.get("hereTrafficKey") or ""))
print("VERIFY105 DONE")
