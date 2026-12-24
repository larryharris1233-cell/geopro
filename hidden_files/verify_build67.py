#!/usr/bin/env python3
"""Verify the Build #67 EAS build: poll build:view until FINISHED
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
BUILD_ID = "f9e0d6ca-b7a8-4714-a4d7-a1c956466ac9"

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
apk_path = "/tmp/apk67.apk"
proc = subprocess.run(
    ["curl", "-sL", "-r", "0-3", "-o", "/tmp/apk67-head.bin",
     "-w", "%{http_code}", apk_url],
    capture_output=True, text=True, timeout=300,
)
code = proc.stdout.strip()
with open("/tmp/apk67-head.bin", "rb") as f:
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
    # Build #67 items, as literal strings in the shipped bundle:
    "OPEN STREET VIEW",            # item 1: Street View button
    "Report diesel price",         # item 2: report-price action
    "Never route me here",         # item 9: avoid-area save action
    "RIGHT LANE",                  # item 7: lane-side label
    "last reported",               # item 4: weigh last-reported line
    "Welcome to",                  # item 10: state-border alert text
    "Traffic camera",              # item 3: camera fallback name
    # (Item 8's bundled mile-marker data is verified below by
    # float64 constant scan - Hermes stores JSON numbers as
    # binary doubles, not text, so a string needle cannot
    # match them.)
    # (Item 3's camera data is verified below by host-count +
    # float64 scans - the POI id is a template string built at
    # runtime, so no literal 'dotcam-...' text exists.)
    "geopro.avoidAreas.v1",        # item 9: avoid-area storage key
    "geopro.fuelPrices.v1",        # item 2: fuel-price cache key
    # Earlier-build sanity strings (must still ship):
    "Tap to reload voices",        # #66: voice-list reload fallback
    "The next weigh station ahead is OPEN",  # #64: chip OPEN a11y label
    "Pin this spot",              # #63 sanity: pin flow still shipped
    "ts-cat-3144",                # #63 sanity: Casey's data still shipped
    "Command Panel",              # #62 sanity: themes still shipped
    "Patty",                      # #61 sanity: voice names still shipped
]:
    found = needle in bundle or needle in bundle16
    print(f"bundle contains {needle!r}:", found)
    assert found, f"BUNDLE CHECK FAILED: {needle}"

# Item 3 data proof: camera image hosts appear once per
import struct as _struct
# bundled record (AL 640 algotraffic, GA 1280 navigator,
# Austin 823 austinmobility), and IL/IA camera coordinates
# appear as float64 constant pairs.
import json as _json
_cams = _json.load(open("/home/hatch/workspace/trucker-app/geopro/data/trafficCams.json"))["cameras"]
for _host, _expect in [
    ("api.algotraffic.com", 640),
    ("snapshot.navigator.dot.ga.gov", 1280),
    ("cctv.austinmobility.io", 823),
]:
    _n = bundle.count(_host)
    print(f"bundle camera host {_host}: {_n} (expect {_expect})")
    assert _n == _expect, f"BUNDLE CHECK FAILED: camera host {_host}"
for _st in ("IL", "IA"):
    _c = next(c for c in _cams if c["state"] == _st)
    _pat = _struct.pack("<d", _c["latitude"]) + _struct.pack("<d", _c["longitude"])
    print(f"bundle carries {_st} camera float64 pair:", _pat in raw)
    assert _pat in raw, f"BUNDLE CHECK FAILED: {_st} camera data"

# Item 8 data proof: the bundled mile-marker JSON numbers are
# Hermes binary double constants. I-29 mile 0 (40.583991,
# -95.652214) - the first record of data/mileMarkers.json -
# must appear as adjacent float64 constants in the bundle.
import struct as _struct
_pat = _struct.pack("<d", 40.583991) + _struct.pack("<d", -95.652214)
print("bundle carries bundled mile-marker data (I-29 MM0 float64 pair):", _pat in raw)
assert _pat in raw, "BUNDLE CHECK FAILED: mile-marker data"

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
    mark = " <-- THIS BUILD (#67)" if b.get("id") == BUILD_ID else ""
    print(f"  cycle {i}: {b.get('createdAt')} {b.get('status')} {b.get('id')}{mark}")

print("VERIFY OK")
