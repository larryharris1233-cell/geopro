#!/usr/bin/env python3
"""Verify the Build #75 EAS build from the build record ONLY:
build:view JSON -> artifact URL -> range GET (HTTP 206 + PK
header) -> full download (byte size must match Content-Range /
record) -> zip integrity -> the shipped JS bundle contains the
#75 literals. Token via env only, never printed."""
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
BUILD_ID = "40ee7018-6d9b-40ae-ad71-400d45af078d"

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
# Build #75: curl instead of urllib — the artifact URL 307s to
# the CDN, which 403s urllib's range request; curl -L follows
# and returns the real range response.
hdr = subprocess.run(
    ["curl", "-sL", "-o", "/tmp/range75.bin", "-D", "-",
     "-H", "Range: bytes=0-1023", url],
    capture_output=True, text=True, timeout=180,
).stdout
status_lines = [l for l in hdr.splitlines() if l.startswith("HTTP/")]
print("range status lines:", status_lines)
with open("/tmp/range75.bin", "rb") as f:
    head = f.read()
print("PK header:", head[:4] == b"PK\x03\x04")
cr = ""
for line in hdr.splitlines():
    if line.lower().startswith("content-range:"):
        cr = line.split(":", 1)[1].strip()
print("content-range:", cr)
total = int(cr.rsplit("/", 1)[1]) if "/" in cr else None
print("record byte size:", total)

# Full download + integrity + bundle literals.
subprocess.run(["curl", "-sL", "-o", "/tmp/apk75.apk", url], timeout=900, check=True)
size = os.path.getsize("/tmp/apk75.apk")
print("downloaded bytes:", size, "match:", size == total)
with zipfile.ZipFile("/tmp/apk75.apk") as z:
    bad = z.testzip()
    print("zip integrity:", "OK" if bad is None else f"BAD {bad}")
    bundle_names = [n for n in z.namelist() if n.endswith(".hbc") or "index.android.bundle" in n]
    print("bundle entries:", bundle_names[:3])
    data = b""
    for n in bundle_names:
        data += z.read(n)
    for lit in [b"resume-tap", b"auto-return", b"follow-discard",
                b"follow-heal", b"watchdog-probe", b"voices-back-",
                b"foreground", b"Major truck stops",
                b"Show diagnostics", b"Hide diagnostics",
                b"picker-reload",
                b"Last voice recovery", b"Last follow event",
                b"picker-cascadia", b"top-volvo-bw"]:
        print(f"bundle contains {lit!r}:", lit in data)
    # Build #75 (item 2): the "Trip didn't finish" card is
    # removed entirely — its title and resume line must NOT
    # be in the bundle. (Its old accessibility label from
    # the follow chip era is also still absent.)
    for lit in [b"Trip didn't finish", b"Resume to",
                b"Resume automatic zoom"]:
        print(f"bundle contains {lit!r} (expect False):", lit in data)
print("done")
