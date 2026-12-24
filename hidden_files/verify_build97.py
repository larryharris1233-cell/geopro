#!/usr/bin/env python3
"""Build #97 verify: poll build:view --json for the already-submitted
build until FINISHED, then range-GET the APK (expect HTTP 206 + PK)
and record byte size. Token via env only, never printed."""
import json
import os
import subprocess
import sys
import time
import urllib.request

REPO = "/home/hatch/workspace/trucker-app/geopro"
BUILD_ID = "95cc43f5-a079-4294-8991-02a14ed76868"

src = open(os.path.join(REPO, "hidden_files/verify_build56.py")).read()
boot = src.split('env["CI"] = "1"')[0]
ns: dict = {}
exec(boot, ns)
env = ns["env"]
env["TMPDIR"] = "/home/hatch/workspace/.tmp-eas"


def build_view():
    p = subprocess.run(
        ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
        capture_output=True, text=True, timeout=300, env=env, cwd=REPO)
    out = p.stdout
    val, _ = json.JSONDecoder().raw_decode(out[out.find("{"):])
    return val


deadline = time.time() + 2400
info = None
while time.time() < deadline:
    info = build_view()
    status = info.get("status")
    print("status:", status, flush=True)
    if status == "FINISHED":
        break
    if status in ("ERRORED", "CANCELED"):
        print("BUILD FAILED")
        sys.exit(1)
    time.sleep(45)

if not info or info.get("status") != "FINISHED":
    print("TIMEOUT waiting for FINISHED")
    sys.exit(1)

url = (info.get("artifacts") or {}).get("buildUrl")
print("apk url:", url, flush=True)
req = urllib.request.Request(url, headers={"Range": "bytes=0-3"})
with urllib.request.urlopen(req, timeout=120) as resp:
    code = resp.status
    head = resp.read()
    crange = resp.headers.get("Content-Range", "")
print("range GET status:", code, "header:", head[:4],
      "content-range:", crange, flush=True)
total = None
if "/" in crange:
    try:
        total = int(crange.split("/")[-1])
    except ValueError:
        total = None
print("apk bytes:", total, flush=True)
ok = code == 206 and head[:2] == b"PK"
print("APK VERIFIED" if ok else "APK VERIFICATION FAILED", flush=True)
with open(os.path.join(REPO, "hidden_files/build97-result.json"), "w") as f:
    json.dump({"id": BUILD_ID, "url": url, "bytes": total,
               "range_status": code, "pk": head[:2] == b"PK"}, f, indent=1)
sys.exit(0 if ok else 1)
