#!/usr/bin/env python3
"""Build #37 item-5 gate watcher: poll the EAS environment every 5
minutes for up to 30 minutes. Gate passes when GOOGLE_ROUTES_API_KEY
exists AND GOOGLE_MAPS_API_KEY's updatedAt is on/after 2026-11-22.
Logs one line per check; exits 0 on pass, 2 on timeout."""
import json
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc


def check():
    req = urllib.request.Request(
        "https://api.expo.dev/graphql",
        data=json.dumps({"query": 'query { app { byFullName(fullName: "@haulpro-larry/geopro") { '
                                  'environmentVariables { name updatedAt } } } }'}).encode(),
        method="POST")
    dc.add_surrogate_to_request(req, "custom.expo", entry_name="access_token",
                                allowed_hosts=["api.expo.dev"])
    req.add_header("Content-Type", "application/json")
    req.add_header("User-Agent", "Mozilla/5.0")
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            r = dc.read_json_response(resp)
    except urllib.error.HTTPError as e:
        return None, f"HTTP {e.code}"
    vs = ((r.get("data") or {}).get("app") or {}).get("byFullName", {}).get("environmentVariables") or []
    routes = any(v["name"].endswith("ROUTES_API_KEY") for v in vs)
    maps_upd = None
    for v in vs:
        if v["name"].endswith("MAPS_API_KEY"):
            maps_upd = v.get("updatedAt")
    maps_today = bool(maps_upd) and maps_upd >= "2026-11-22"
    return (routes and maps_today), f"routes={routes} maps_updated={maps_upd} maps_today={maps_today}"


deadline = time.time() + 1800
while True:
    ok, info = check()
    print(f"{time.strftime('%H:%M:%S')} gate_ok={ok} {info}", flush=True)
    if ok:
        print("GATE PASSED", flush=True)
        sys.exit(0)
    if time.time() >= deadline:
        print("GATE TIMEOUT after 30 min", flush=True)
        sys.exit(2)
    time.sleep(300)
