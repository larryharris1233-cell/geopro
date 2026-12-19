#!/usr/bin/env python3
"""Submit Build #81 to EAS (preview profile, Android APK) and
poll build:view until FINISHED. Token via env only, never
printed. Prints the build id and, when finished, the APK URL
from build:view --json ONLY."""
import json
import os
import re
import subprocess
import sys
import time

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO = "/home/hatch/workspace/trucker-app/geopro"

entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token = entry["surrogate"]
env = dict(os.environ)
env["EXPO_TOKEN"] = token
env["CI"] = "1"
# Build #81: /tmp is a 512 MB tmpfs (ENOSPC on the project
# tarball in #80) — TMPDIR lives on the home filesystem.
env["TMPDIR"] = os.path.expanduser("~/.tmp-eas")
os.makedirs(env["TMPDIR"], exist_ok=True)


def scrub(s):
    return re.sub(r"hsurr:\S+", "<redacted>", s or "").replace(token, "<redacted>")


def run(args, timeout=600):
    proc = subprocess.run(
        args, cwd=REPO, env=env, capture_output=True, text=True, timeout=timeout
    )
    return proc


def build_view(build_id):
    proc = run(
        ["npx", "-y", "eas-cli@latest", "build:view", build_id, "--json"],
        timeout=300,
    )
    out = proc.stdout or ""
    start = out.find("{")
    if start < 0:
        return None
    return json.loads(out[start:])


def main():
    proc = run(
        [
            "npx", "-y", "eas-cli@latest", "build",
            "--platform", "android",
            "--profile", "preview",
            "--non-interactive",
            "--no-wait",
            "--json",
        ],
        timeout=900,
    )
    out = (proc.stdout or "") + (proc.stderr or "")
    start = out.find("[")
    build_id = None
    if start >= 0:
        try:
            arr = json.loads(out[start:out.rfind("]") + 1])
            if arr and arr[0].get("id"):
                build_id = arr[0]["id"]
        except Exception:
            pass
    if not build_id:
        m = re.search(r"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})", out)
        if m:
            build_id = m.group(1)
    print("submit rc:", proc.returncode)
    print("build id:", build_id)
    if not build_id:
        print(scrub(out)[-3000:])
        sys.exit(1)
    deadline = time.time() + 3600
    while time.time() < deadline:
        info = build_view(build_id)
        if info:
            status = info.get("status")
            print("status:", status, flush=True)
            if status == "FINISHED":
                url = (info.get("artifacts") or {}).get("buildUrl")
                print("APK_URL:", url)
                sys.exit(0)
            if status in ("ERRORED", "CANCELED"):
                print("build failed:", scrub(json.dumps(info))[-2000:])
                sys.exit(2)
        time.sleep(45)
    print("poll timeout")
    sys.exit(3)


if __name__ == "__main__":
    main()
