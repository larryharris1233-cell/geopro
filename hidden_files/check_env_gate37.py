#!/usr/bin/env python3
"""Build #37 item-5 gate: check the EAS environment (production) for
GOOGLE_ROUTES_API_KEY (must exist) and GOOGLE_MAPS_API_KEY (must have
been updated 2026-11-22). Names, visibility, environments and
timestamps only — values are never requested or printed."""
import json
import sys
import urllib.error
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc


def gql(query, variables=None):
    payload = {"query": query}
    if variables:
        payload["variables"] = variables
    req = urllib.request.Request(
        "https://api.expo.dev/graphql",
        data=json.dumps(payload).encode(), method="POST")
    dc.add_surrogate_to_request(req, "custom.expo", entry_name="access_token",
                                allowed_hosts=["api.expo.dev"])
    req.add_header("Content-Type", "application/json")
    req.add_header("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                                 "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return dc.read_json_response(resp)
    except urllib.error.HTTPError as e:
        return {"HTTP": e.code, "body": e.read().decode(errors="replace")[:500]}


r = gql('query { app { byFullName(fullName: "@haulpro-larry/geopro") { id '
        'environmentVariables { name visibility environments createdAt updatedAt } } } }')
app = ((r.get("data") or {}).get("app") or {}).get("byFullName") or {}
if not app.get("id"):
    print("ERROR: app lookup failed:", json.dumps(r)[:600])
    sys.exit(1)
vars_ = {v["name"]: v for v in (app.get("environmentVariables") or [])}
for name in ("GOOGLE_MAPS_API_KEY", "GOOGLE_ROUTES_API_KEY",
             "GOOGLE_GEOCODING_API_KEY", "HERE_API_KEY"):
    v = vars_.get(name)
    if v is None:
        print(f"{name}: MISSING")
    else:
        print(f"{name}: present | visibility={v.get('visibility')} | "
              f"environments={v.get('environments')} | "
              f"createdAt={v.get('createdAt')} | updatedAt={v.get('updatedAt')}")
print("ALL NAMES:", sorted(vars_.keys()))
