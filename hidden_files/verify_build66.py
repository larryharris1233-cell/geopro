#!/usr/bin/env python3
"""Verify the Build #66 EAS build: poll build:view until FINISHED
(status from the build RECORD only), then range-GET the APK with
curl -L (expect HTTP 206 + PK zip header), download it, check the
baked app.config keys (43/39/39), check the JS bundle carries the
#65 feature strings plus earlier-build sanity strings, and count
the Dec 7, 2026 - Jan 7, 2027 Starter cycle builds. Token via env
only, never printed. Modeled on verify_build64.py. The build was
submitted by the prior worker (submit_build66.py) at
2026-12-14T23:31:28Z and adopted here — no duplicate submission.
"""
import json
import os
import re
import subprocess
import sys
import time
import zipfile

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO = "/home/hatch/workspace/trucker-app/geopro"
BUILD_ID = "c10a4df9-0ce6-4a65-97e2-aa45b37f0ab7"

entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token = entry["surrogate"]
env = dict(os.environ)
env["EXPO_TOKEN"] = token
env["CI"] = "1"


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


deadline = time.time() + 3000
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

print("build createdAt:", info.get("createdAt"))
print("build completedAt:", info.get("completedAt"))
print("build gitCommitHash:", info.get("gitCommitHash"))
artifacts = info.get("artifacts") or {}
apk_url = artifacts.get("buildUrl") or artifacts.get("applicationArchiveUrl")
print("build id:", info.get("id"))
print("apk url:", apk_url)
if not apk_url:
    print("NO APK URL in artifacts:", scrub(json.dumps(info))[-1000:])
    sys.exit(1)

# Range GET via curl -L: expect HTTP 206 + PK header.
apk_path = "/tmp/apk66.apk"
proc = subprocess.run(
    ["curl", "-sL", "-r", "0-3", "-o", "/tmp/apk66-head.bin",
     "-w", "%{http_code}", apk_url],
    capture_output=True, text=True, timeout=300,
)
code = proc.stdout.strip()
with open("/tmp/apk66-head.bin", "rb") as f:
    head = f.read()
print("range GET status:", code, "first bytes:", head[:2])
assert code == "206" and head[:2] == b"PK", "range GET check failed"

# Full download for byte size + in-APK config/bundle checks.
subprocess.run(["curl", "-sL", "-o", apk_path, apk_url],
               check=True, timeout=900)
print("apk bytes:", os.path.getsize(apk_path))
with zipfile.ZipFile(apk_path) as z:
    names = z.namelist()
    cfg_name = next(n for n in names if n.endswith("assets/app.config"))
    cfg = json.loads(z.read(cfg_name).decode("utf-8"))
    bundle_name = next(
        (n for n in names if n.endswith(".bundle") or n.endswith("index.android.js")),
        None,
    )
    raw = z.read(bundle_name) if bundle_name else b""
    bundle = raw.decode("utf-8", "ignore")
    bundle16 = raw.decode("utf-16-le", "ignore")
extra = (cfg.get("expo") or cfg).get("extra") or cfg.get("extra") or {}
here = extra.get("hereApiKey") or ""
goog = extra.get("googleGeocodeKey") or ""
fs = extra.get("firestoreApiKey") or ""
print("hereApiKey length:", len(here), "(expect 43, non-empty)")
print("googleGeocodeKey length:", len(goog), "(expect 39, non-empty)")
print("firestoreApiKey length:", len(fs), "(expect 39, non-empty)")
assert len(here) == 43 and len(goog) == 39 and len(fs) == 39, "KEY CHECK FAILED"

for needle in [
    # Build #66 items, as literal strings in the shipped bundle:
    "Tap to reload voices",        # item 3: voice-list reload fallback
    "Repeat the last direction out loud",  # item 4: speaker glyph target
    "stopCard shared",             # item 1: heartbeat session context
    "Tobo",                        # item 6: new bundled stop (Tobo's 66 Travel Plaza, AR)
    "geopro.firstLaunchEpoch.v1",  # #65 item 6: first-launch audit storage key
    "First launch of build",       # #65 item 6: diagnostics line prefix
    # Earlier-build sanity strings (must still ship):
    "The next weigh station ahead is OPEN",  # #64: chip OPEN a11y label
    "Pin this spot",              # #63 sanity: pin flow still shipped
    "ts-cat-3144",                # #63 sanity: Casey's data still shipped
    "Command Panel",              # #62 sanity: themes still shipped
    "Patty",                      # #61 sanity: voice names still shipped
]:
    found = needle in bundle or needle in bundle16
    print(f"bundle contains {needle!r}:", found)
    assert found, f"BUNDLE CHECK FAILED: {needle}"

# Cycle count: builds created in the Dec 7, 2026 - Jan 7, 2027 window.
proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build:list",
     "--platform", "android", "--limit", "40", "--json",
     "--non-interactive"],
    cwd=REPO, env=env, capture_output=True, text=True, timeout=600,
)
out = proc.stdout or ""
start = out.find("[")
builds = json.loads(out[start:])
cycle = [b for b in builds
         if "2026-12-07" <= (b.get("createdAt") or "") < "2027-01-07"]
print("cycle builds (Dec 7 2026 - Jan 7 2027):", len(cycle))
for i, b in enumerate(reversed(cycle), 1):
    mark = " <-- THIS BUILD (#65)" if b.get("id") == BUILD_ID else ""
    print(f"  cycle {i}: {b.get('createdAt')} {b.get('status')} {b.get('id')}{mark}")

print("VERIFY OK")
