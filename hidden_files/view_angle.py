#!/usr/bin/env python3
"""Submit + poll the PICKER REVERT step EAS preview build for Hammer Lane Fresh.
The surrogate token is passed via env only and never printed; all
output is scrubbed. Pre-flight build:list first; exactly ONE
submission; status trusted from build:view --json only."""
import json
import os
import re
import subprocess
import sys
import time

sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
import dynamic_credentials as dc

entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token = entry["surrogate"]

env = dict(os.environ)
env["EXPO_TOKEN"] = token
env["CI"] = "1"
# /tmp is a 512M tmpfs and the eas-cli shallow clone of this
# project does not fit in it (first submission attempt died
# on exactly that) — put the CLI's temp work on the big disk.
env["TMPDIR"] = "/home/hatch/workspace/.tmp-eas"

CWD = "/home/hatch/workspace/trucker-app/geopro-fresh"
EAS = ["npx", "-y", "eas-cli@latest"]

def run_json(cmd, timeout=300):
    proc = subprocess.run(cmd, cwd=CWD, env=env, capture_output=True, text=True, timeout=timeout)
    out = (proc.stdout or "") + "\n" + (proc.stderr or "")
    out = out.replace(token, "<redacted>")
    starts = [i for i in (out.find("{"), out.find("[")) if i >= 0]
    obj, _ = json.JSONDecoder().raw_decode(out[min(starts):])
    return obj

view = run_json(EAS + ["build:view", "a57ab33c-a05d-4958-a311-8bffa1ab2a2b", "--json"])
print("STATUS:", view.get("status"))
art = view.get("artifacts") or {}
print("ARTIFACT_URL:", art.get("buildUrl") or art.get("applicationArchiveUrl"))
print("APP_VERSION:", view.get("appVersion"), "| profile:", view.get("buildProfile"))
