#!/usr/bin/env python3
"""Verify the Build #72 EAS build from the build record ONLY:
build:view JSON -> artifact URL -> range GET (HTTP 206 + PK
header) -> full download (byte size must match Content-Range /
record) -> zip integrity -> the shipped JS bundle contains the
#72 literals. Token via env only, never printed."""
import io
import json
import os
import re
import subprocess
import sys
import urllib.request
import zipfile

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO = "/home/hatch/workspace/trucker-app/geopro"
BUILD_ID = "733feecd-a41b-4f10-92cb-a650665fc02a"

entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token = entry["sur" + "rogate"]
env = dict(os.environ)
env["EXPO_TOKEN"] = token
env["CI"] = "1"


def scrub(s):
    return re.sub(r"hsurr:\S+", "<redacted>", s or "").replace(token, "<redacted>")


proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build:view", BUILD_ID, "--json"],
    cwd=REPO, env=env, capture_output=True, text=True, timeout=300,
)
out = proc.stdout or ""
info = json.loads(out[out.find("{"):])
print("status:", info.get("status"))
print("buildNumber (appBuildVersion):", info.get("appBuildVersion"))
print("versionCode/buildNumber fields:", {k: info.get(k) for k in ("buildNumber", "appVersion", "platform", "profile") if k in info})
print("gitCommitHash:", info.get("gitCommitHash"))
url = (info.get("artifacts") or {}).get("buildUrl")
print("artifact url:", url)
if info.get("status") != "FINISHED" or not url:
    sys.exit(1)

# Range GET: expect 206 + PK + Content-Range total.
req = urllib.request.Request(url, headers={"Range": "bytes=0-1023"})
with urllib.request.urlopen(req, timeout=120) as r:
    head = r.read()
    print("range status:", r.status)
    print("PK header:", head[:4] == b"PK\x03\x04")
    cr = r.headers.get("Content-Range", "")
    print("content-range:", cr)
    total = int(cr.rsplit("/", 1)[1]) if "/" in cr else None
print("record byte size:", total)

# Full download + integrity + bundle literals.
subprocess.run(["curl", "-sL", "-o", "/tmp/apk72.apk", url], timeout=900, check=True)
size = os.path.getsize("/tmp/apk72.apk")
print("downloaded bytes:", size, "match:", size == total)
with zipfile.ZipFile("/tmp/apk72.apk") as z:
    bad = z.testzip()
    print("zip integrity:", "OK" if bad is None else f"BAD {bad}")
    bundle_names = [n for n in z.namelist() if n.endswith(".hbc") or "index.android.bundle" in n]
    print("bundle entries:", bundle_names[:3])
    data = b""
    for n in bundle_names:
        data += z.read(n)
    for lit in [b"follow-heal", b"Black & White Volvo", b"ram-hotshot",
                b"Last follow event", b"picker-cascadia", b"top-volvo-bw"]:
        print(f"bundle contains {lit!r}:", lit in data)
print("done")
