#!/usr/bin/env python3
"""Build #104 verify: poll eas build:view --json until FINISHED
(never a poller URL), range-GET the APK (206 + PK + total
size), then read the baked app.config key LENGTHS only.
Modeled on verify_build56.py; APK downloads to the big
disk, not /tmp. Build id read from build104-id.txt."""
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
import zipfile

REPO = "/home/hatch/workspace/trucker-app/geopro"
BUILD_ID = open(os.path.join(REPO, "hidden_files/build104-id.txt")).read().strip()

src = open(os.path.join(REPO, "hidden_files/verify_build56.py")).read()
boot = src.split('env["CI"] = "1"')[0]
ns: dict = {}
exec(boot, ns)
env = ns["env"]
token = ns["token"]


def scrub(s):
    return re.sub(r"hsurr:\S+", "<redacted>", s or "").replace(token, "<redacted>")


def build_view():
    proc = subprocess.run(
        ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
        cwd=REPO, env=env, capture_output=True, text=True, timeout=300,
    )
    out = proc.stdout or ""
    start = out.find("{")
    if start < 0:
        raise RuntimeError("no JSON from build:view: " + scrub(out)[-500:])
    return json.loads(out[start:])


deadline = time.time() + 2400
info = None
while time.time() < deadline:
    info = build_view()
    status = info.get("status")
    print("status:", status, flush=True)
    if status == "FINISHED":
        break
    if status in ("ERRORED", "CANCELED"):
        print("BUILD FAILED:", scrub(json.dumps(info))[-1500:])
        sys.exit(1)
    time.sleep(45)

if not info or info.get("status") != "FINISHED":
    print("TIMEOUT waiting for FINISHED")
    sys.exit(1)

artifacts = info.get("artifacts") or {}
apk_url = artifacts.get("buildUrl") or artifacts.get("applicationArchiveUrl")
print("build id:", info.get("id"))
print("apk url:", apk_url)
if not apk_url:
    print("NO APK URL in artifacts:", scrub(json.dumps(info))[-1000:])
    sys.exit(1)

# Range GET: expect 206 + PK header + total size from Content-Range.
req = urllib.request.Request(apk_url, headers={"Range": "bytes=0-3"})
with urllib.request.urlopen(req, timeout=120) as r:
    head = r.read()
    crange = r.headers.get("Content-Range", "")
    print("range GET status:", r.status, "first bytes:", head[:2],
          "content-range:", crange)
    assert r.status == 206 and head[:2] == b"PK", "range GET check failed"

# Full download for the in-APK config check (big disk).
apk_path = "/home/hatch/workspace/.tmp-eas/apk104.apk"
os.makedirs(os.path.dirname(apk_path), exist_ok=True)
urllib.request.urlretrieve(apk_url, apk_path)
print("apk bytes:", os.path.getsize(apk_path))
with zipfile.ZipFile(apk_path) as z:
    names = z.namelist()
    cfg_name = next(n for n in names if n.endswith("assets/app.config"))
    cfg = json.loads(z.read(cfg_name).decode("utf-8"))
extra = (cfg.get("expo") or cfg).get("extra") or cfg.get("extra") or {}
goog = extra.get("googleGeocodeKey") or ""
here = extra.get("hereApiKey") or ""
htraf = extra.get("hereTrafficKey") or ""
print("googleGeocodeKey length:", len(goog), "(expect 39)")
print("hereApiKey length:", len(here), "(expect 43)")
print("hereTrafficKey length:", len(htraf), "(expect 43)")
assert len(goog) == 39 and len(here) == 43 and len(htraf) == 43, "KEY CHECK FAILED"
print("VERIFY OK")
