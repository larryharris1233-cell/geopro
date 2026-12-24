#!/usr/bin/env python3
"""Build #97 rev 2 (corrected): check build:list, submit exactly ONE EAS preview build,
poll build:view --json until FINISHED, then verify the APK with a live
range GET (expect HTTP 206 + PK header) and record its byte size.
Token via dynamic_credentials env only, never printed."""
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

src = open(os.path.join(REPO, "hidden_files/verify_build56.py")).read()
boot = src.split('env["CI"] = "1"')[0]
ns: dict = {}
exec(boot, ns)
env = ns["env"]
env["TMPDIR"] = TMPD
token = env.get("EXPO_TOKEN", "")


def scrub(s):
    return re.sub(r"hsurr:\S+", "<redacted>", s or "").replace(token, "<redacted>")


def eas(args, timeout=600):
    proc = subprocess.run(
        ["npx", "-y", "eas-cli@latest"] + args,
        cwd=REPO, env=env, capture_output=True, text=True, timeout=timeout,
    )
    return proc


def parse_json(out):
    starts = [i for i in (out.find("{"), out.find("[")) if i >= 0]
    if not starts:
        raise RuntimeError("no JSON: " + scrub(out)[-800:])
    val, _ = json.JSONDecoder().raw_decode(out[min(starts):])
    return val


# 1) build:list check — refuse to submit if anything is in flight
proc = eas(["build:list", "--json", "--limit", "3"], timeout=300)
lst = parse_json(proc.stdout)
items = lst if isinstance(lst, list) else lst.get("builds", [])
for b in items:
    print("recent build:", b.get("id"), b.get("status"), b.get("createdAt"), flush=True)
inflight = [b for b in items if b.get("status") in ("IN_QUEUE", "IN_PROGRESS", "NEW")]
if inflight:
    print("ABORT: a build is already in flight:", [b.get("id") for b in inflight])
    sys.exit(2)

# 2) submit exactly ONE build
proc = eas(
    ["build", "--platform", "android", "--profile", "preview",
     "--non-interactive", "--no-wait", "--json"],
    timeout=1200,
)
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
    print("no build id in:", scrub(json.dumps(submitted))[-800:])
    sys.exit(1)

with open(os.path.join(REPO, "hidden_files/build97b-id.txt"), "w") as f:
    f.write(build_id + "\n")


def build_view():
    p = eas(["build:view", build_id, "--json"], timeout=300)
    return parse_json(p.stdout)


deadline = time.time() + 2700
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

url = (info.get("artifacts") or {}).get("buildUrl")
print("apk url:", url, flush=True)

# byte size via HEAD-ish range request + verify 206/PK on a small range GET
req = urllib.request.Request(url, headers={"Range": "bytes=0-3"})
with urllib.request.urlopen(req, timeout=120) as resp:
    code = resp.status
    head = resp.read()
    crange = resp.headers.get("Content-Range", "")
print("range GET status:", code, "header:", head[:4], "content-range:", crange, flush=True)
total = None
if "/" in crange:
    try:
        total = int(crange.split("/")[-1])
    except ValueError:
        total = None
print("apk bytes:", total, flush=True)
ok = code == 206 and head[:2] == b"PK"
print("APK VERIFIED" if ok else "APK VERIFICATION FAILED", flush=True)
with open(os.path.join(REPO, "hidden_files/build97b-result.json"), "w") as f:
    json.dump({"id": build_id, "url": url, "bytes": total,
               "range_status": code, "pk": head[:2] == b"PK"}, f, indent=1)
sys.exit(0 if ok else 1)
