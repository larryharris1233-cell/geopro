#!/usr/bin/env python3
import json, os, subprocess, sys, time, urllib.request
sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc
entry = dc.dynamic_credential_entry("custom.expo", "access_token")
token=<redacted>
env = dict(os.environ); env["EXPO_TOKEN"] = token; env["CI"] = "1"
BID = "a5b77003-bf90-4b2d-b16c-84055d9669de"
for i in range(60):
    p = subprocess.run(["npx","-y","eas-cli@latest","build:view",BID,"--json"],
                       cwd="/home/hatch/workspace/trucker-app/geopro", env=env,
                       capture_output=True, text=True, timeout=300)
    try:
        d = json.loads(p.stdout)
    except Exception:
        print("poll", i, "unparsable, retrying", flush=True); time.sleep(60); continue
    st = d.get("status")
    print("poll", i, "status:", st, flush=True)
    if st == "FINISHED":
        url = (d.get("artifacts") or {}).get("buildUrl") or (d.get("artifacts") or {}).get("applicationArchiveUrl")
        print("ARTIFACT_URL:", url, flush=True)
        req = urllib.request.Request(url, headers={"Range": "bytes=0-3"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                head = r.read(4)
                print("RANGE_CHECK status:", r.status, "magic:", head, flush=True)
        except Exception as e:
            print("RANGE_CHECK failed:", e, flush=True)
        print("EXPIRES:", d.get("expirationDate"), flush=True)
        break
    if st in ("ERRORED","CANCELED"):
        print("BUILD_FAILED:", json.dumps(d)[:1500], flush=True); break
    time.sleep(60)
else:
    print("POLL_TIMEOUT", flush=True)
