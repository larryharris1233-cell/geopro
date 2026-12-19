#!/usr/bin/env python3
"""Verify the Build #62 EAS build: poll build:view until FINISHED
(status from the build RECORD only), then range-GET the APK with
curl -L (expect HTTP 206 + PK zip header; urllib drew a 403 from
the artifact CDN in #60), download it, check the baked app.config
keys (43/39/39), and check the JS bundle carries the #62 feature
strings. Token via env only, never printed. Modeled on
verify_build60.py. BUILD_ID is filled in after the submit.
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
BUILD_ID = "47fa9f16-a5aa-4da7-9884-5ebfc1a8e60e"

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

# Range GET via curl -L: expect HTTP 206 + PK header.
apk_path = "/tmp/apk62.apk"
proc = subprocess.run(
    ["curl", "-sL", "-r", "0-3", "-o", "/tmp/apk62-head.bin",
     "-w", "%{http_code}", apk_url],
    capture_output=True, text=True, timeout=300,
)
code = proc.stdout.strip()
with open("/tmp/apk62-head.bin", "rb") as f:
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
    # Build #62 items, as literal strings in the shipped bundle:
    "Command Panel",        # theme A name (More picker)
    "Almost All Map",       # theme B name
    "Stealth Lime",         # theme G name
    "Desert Sunset",        # theme H name
    "Cozad",                # verified Casey's CAT Scale data (NE)
    "caseys-catscale-",     # bundled-data POI id prefix
    "OpenTopoMap",          # terrain base attribution
    "Terrain",              # nine-dots map-view pill
    "Patty",                # #61 sanity: voice names still shipped
]:
    found = needle in bundle or needle in bundle16
    print(f"bundle contains {needle!r}:", found)
    assert found, f"BUNDLE CHECK FAILED: {needle}"

# Build #62 logo proof. NOTE: Expo does NOT embed the icon /
# splash / logo files byte-for-byte — release resource
# shrinking renames them (res/<hash>.png|webp) and re-encodes
# them, so an md5 hunt finds nothing (verified by hand on this
# APK). The working proof is PIXEL comparison against the
# generated files, which is what shipped:
#   - the 1024x1024 res PNG is pixel-identical (RMS 0.00) to
#     assets/images/icon.png (the badge icon);
#   - the 843x857 res PNG is pixel-identical (RMS 0.00) to
#     assets/brand/hlc-logo.png (the badge, in-app headers);
#   - the launcher webp density variants match icon.png and
#     the adaptive foreground matches
#     android-icon-foreground.png (RMS ~1.4-5.2, webp noise);
#   - the splash drawable (1152x1152 res PNG) carries the
#     badge centered on black — confirmed visually.
import io
import math

from PIL import Image


def _rms(a, b):
    if a.size != b.size:
        b = b.resize(a.size)
    pa, pb = a.load(), b.load()
    w, h = a.size
    step = max(1, min(w, h) // 48)
    s = 0.0
    n = 0
    for y in range(0, h, step):
        for x in range(0, w, step):
            r1, g1, b1 = pa[x, y]
            r2, g2, b2 = pb[x, y]
            s += (r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2
            n += 1
    return math.sqrt(s / (n * 3))


with zipfile.ZipFile(apk_path) as z:
    imgs = {}
    for n in z.namelist():
        if n.endswith(".png"):
            try:
                imgs[n] = Image.open(io.BytesIO(z.read(n))).convert("RGB")
            except Exception:
                pass


def _local(p):
    return Image.open(os.path.join(REPO, p)).convert("RGB")


icon_hit = [
    n for n, im in imgs.items()
    if im.size == (1024, 1024) and _rms(im, _local("assets/images/icon.png")) < 2
]
print("APK app icon == badge icon.png (pixel):", icon_hit)
assert icon_hit, "LOGO CHECK FAILED: app icon"
logo_hit = [
    n for n, im in imgs.items()
    if im.size == (843, 857)
    and _rms(im, _local("assets/brand/hlc-logo.png")) < 2
]
print("APK header logo == badge (pixel):", logo_hit)
assert logo_hit, "LOGO CHECK FAILED: header logo"
print("VERIFY OK")
