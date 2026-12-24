#!/usr/bin/env python3
"""Build #97 rev 3: wait for rev 2 (448cd165) to leave IN_PROGRESS,
then submit exactly ONE corrected build (key wiring: hereTrafficKey
falls back to the existing HERE_API_KEY; preview profile reads the
production EAS environment where that key lives), poll build:view
--json until FINISHED, verify the APK by range GET (206 + PK) via
curl (urllib dropped the connection last time), record the result.
Token via env only, never printed."""
import json
import os
import re
import subprocess
import sys
import time
import urllib.request

REPO = "/home/hatch/workspace/trucker-app/geopro"
TMPD = "/home/hatch/workspace/.tmp-eas"
os.makedirs(TMPD, exist_ok=True)
REV2 = "448cd165-9c3a-4443-a8b8-65b3d84b9c6d"

src = open(os.path.join(REPO, "hidden_files/verify_build56.py")).read()
boot = src.split('env["CI"] = "1"')[0]
ns: dict = {}
exec(boot, ns)
env = ns["env"]
env["CI"] = "1"
env["TMPDIR"] = TMPD
token = env.get("EXPO_TOKEN", "")


def scrub(s):
    return re.sub(r"hsurr:\S+", "<redacted>", s or "").replace(token, "<redacted>")


def eas(args, timeout=600):
    return subprocess.run(["npx", "-y", "eas-cli@latest"] + args,
                          cwd=REPO, env=env, capture_output=True,
                          text=True, timeout=timeout)


def parse_json(out):
    starts = [i for i in (out.find("{"), out.find("[")) if i >= 0]
    if not starts:
        raise RuntimeError("no JSON: " + scrub(out)[-800:])
    val, _ = json.JSONDecoder().raw_decode(out[min(starts):])
    return val


def view(bid):
    return parse_json(eas(["build:view", bid, "--json"], timeout=300).stdout)


# 0) wait for rev 2 to finish (it is superseded, but the
# one-build-in-flight discipline stands)
deadline = time.time() + 2400
while time.time() < deadline:
    st = view(REV2).get("status")
    print("rev2 status:", st, flush=True)
    if st in ("FINISHED", "ERRORED", "CANCELED"):
        break
    time.sleep(45)
else:
    print("ABORT: rev2 never left in-flight")
    sys.exit(2)

# 1) build:list sanity — nothing else in flight
lst = parse_json(eas(["build:list", "--json", "--limit", "3"],
                     timeout=300).stdout)
items = lst if isinstance(lst, list) else lst.get("builds", [])
inflight = [b for b in items
            if b.get("status") in ("IN_QUEUE", "IN_PROGRESS", "NEW")]
if inflight:
    print("ABORT: build in flight:", [b.get("id") for b in inflight])
    sys.exit(2)

# 2) submit exactly ONE build
proc = eas(["build", "--platform", "android", "--profile", "preview",
            "--non-interactive", "--no-wait", "--json"], timeout=1200)
print("submit rc:", proc.returncode, flush=True)
try:
    submitted = parse_json(proc.stdout)
except Exception:
    print("submit stdout tail:", scrub(proc.stdout)[-1200:])
    print("submit stderr tail:", scrub(proc.stderr)[-1200:])
    sys.exit(1)
builds = submitted if isinstance(submitted, list) else [submitted]
build_id = builds[0].get("id")
print("submitted build id:", build_id, flush=True)
if not build_id:
    sys.exit(1)
with open(os.path.join(REPO, "hidden_files/build97c-id.txt"), "w") as f:
    f.write(build_id + "\n")

# 3) poll to FINISHED
deadline = time.time() + 2700
info = None
while time.time() < deadline:
    info = view(build_id)
    status = info.get("status")
    print("status:", status, flush=True)
    if status == "FINISHED":
        break
    if status in ("ERRORED", "CANCELED"):
        print("BUILD FAILED:", scrub(json.dumps(info))[-1200:])
        sys.exit(1)
    time.sleep(45)
if not info or info.get("status") != "FINISHED":
    print("TIMEOUT waiting for FINISHED")
    sys.exit(1)

url = (info.get("artifacts") or {}).get("buildUrl")
print("apk url:", url, flush=True)

# 4) verify: curl range GET (follows the artifact redirects)
hdr = subprocess.run(
    ["curl", "-sL", "-r", "0-3", "-D", "-", "-o", "/tmp/range97c.bin", url],
    capture_output=True, text=True, timeout=180)
head = open("/tmp/range97c.bin", "rb").read()
code = None
total = None
for line in hdr.stdout.splitlines():
    if line.startswith("HTTP/"):
        code = int(line.split()[1])
    if line.lower().startswith("content-range:"):
        try:
            total = int(line.split("/")[-1])
        except ValueError:
            pass
print("range GET status:", code, "header:", head[:4],
      "apk bytes:", total, flush=True)
ok = code == 206 and head[:2] == b"PK"
print("APK VERIFIED" if ok else "APK VERIFICATION FAILED", flush=True)
with open(os.path.join(REPO, "hidden_files/build97c-result.json"), "w") as f:
    json.dump({"id": build_id, "url": url, "bytes": total,
               "range_status": code, "pk": head[:2] == b"PK"}, f, indent=1)
sys.exit(0 if ok else 1)
