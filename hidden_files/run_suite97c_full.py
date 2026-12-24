#!/usr/bin/env python3
"""Run suite54 for build #97 with live keys pulled from the #97
APK's baked app.config (same established method as run_suite58 — keys are read
into env only, never printed). The Expo credential bootstrap is
reused from verify_build56.py so no credential literal lives
here."""
import json
import os
import subprocess
import sys
import zipfile

REPO = "/home/hatch/workspace/trucker-app/geopro"

src = open(os.path.join(REPO, "hidden_files/verify_build56.py")).read()
boot = src.split('env["CI"] = "1"')[0]
ns: dict = {}
exec(boot, ns)
env = ns["env"]

proc = subprocess.run(
    ["npx", "-y", "eas-cli@latest", "build:view",
     open(os.path.join(REPO, "hidden_files/build97c-id.txt")).read().strip(), "--json"],
    capture_output=True, text=True, timeout=300, env=env, cwd=REPO,
)
out = proc.stdout
info = json.loads(out[out.find("{"):])
url = (info.get("artifacts") or {}).get("buildUrl")
print("fresh apk url obtained:", bool(url))
subprocess.run(["curl", "-sL", "-o", "/home/hatch/workspace/.tmp-eas/apk97c.apk", url],
               timeout=620, check=True)
print("apk bytes:", os.path.getsize("/home/hatch/workspace/.tmp-eas/apk97c.apk"))
with zipfile.ZipFile("/home/hatch/workspace/.tmp-eas/apk97c.apk") as z:
    cfg_name = next(n for n in z.namelist() if n.endswith("assets/app.config"))
    cfg = json.loads(z.read(cfg_name).decode("utf-8"))
extra = (cfg.get("expo") or cfg).get("extra") or cfg.get("extra") or {}
env["GOOGLE_GEOCODING_API_KEY"] = extra.get("googleGeocodeKey") or ""
env["HERE_API_KEY"] = extra.get("hereApiKey") or ""
print("keys loaded: google", len(env["GOOGLE_GEOCODING_API_KEY"]),
      "here", len(env["HERE_API_KEY"]))
print("hereTrafficKey len (expect 0 - no key created yet):",
      len(extra.get("hereTrafficKey") or ""))
proc = subprocess.run(["node", "hidden_files/test_geocode_suite54.js"],
                      env=env, capture_output=True, text=True,
                      timeout=1500, cwd=REPO)
tail = (proc.stdout + proc.stderr)
print(tail[-24000:])
print("suite exit:", proc.returncode)
sys.exit(0 if proc.returncode == 0 else 1)

# Build #97 rev 3 addendum: prove the EXISTING HERE_API_KEY (now
# baked as hereTrafficKey via the production environment) actually
# authenticates against the HERE Traffic Flow API v7. Key stays in
# env/memory only — prints status, counts, jam range. Never the key.
import urllib.request as _u
_key = extra.get("hereTrafficKey") or ""
print("hereTrafficKey len:", len(_key))
if _key:
    _url = ("https://data.traffic.hereapi.com/v7/flow"
            "?in=bbox:-86.25,39.70,-86.05,39.90"
            "&locationReferencing=shape&apiKey=" + _key)
    try:
        with _u.urlopen(_url, timeout=30) as _r:
            _data = json.loads(_r.read().decode())
        _segs = 0
        _jams = []
        for _res in _data.get("results", []):
            _loc = _res.get("location", {}) or {}
            _links = (_loc.get("shape", {}) or {}).get("links", []) or []
            _segs += len(_links)
            _jf = (_res.get("currentFlow", {}) or {}).get("jamFactor")
            if isinstance(_jf, (int, float)):
                _jams.append(_jf)
        print("HERE traffic auth test: HTTP 200, links:", _segs,
              "jam samples:", len(_jams),
              "jam min/max:", (min(_jams), max(_jams)) if _jams else None)
    except Exception as _e:
        _code = getattr(_e, "code", None)
        print("HERE traffic auth test FAILED:", type(_e).__name__, _code)
