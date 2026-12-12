#!/usr/bin/env python3
"""Poll Build #33 via the GraphQL builds list (authoritative per
AGENTS.md lessons — the byId query is unreliable; eas build:view
is the cross-check). Prints status lines; exits when FINISHED/ERRORED."""
import json, sys, time, urllib.request, urllib.error
sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

BID = "1b756cb7-376e-4148-be33-7e7d5fdb7d5a"

def gql(q):
    req = urllib.request.Request("https://api.expo.dev/graphql", data=json.dumps({"query": q}).encode(), method="POST")
    dc.add_surrogate_to_request(req, "custom.expo", entry_name="access_token", allowed_hosts=["api.expo.dev"])
    req.add_header("Content-Type", "application/json")
    req.add_header("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
    with urllib.request.urlopen(req, timeout=60) as resp:
        return dc.read_json_response(resp)

deadline = time.time() + 3600
last = None
while time.time() < deadline:
    try:
        r = gql('query { app { byFullName(fullName: "@haulpro-larry/geopro") { builds(limit: 5, offset: 0) { id status platform createdAt artifacts { buildUrl } } } } }')
        builds = (((r.get("data") or {}).get("app") or {}).get("byFullName") or {}).get("builds") or []
        b = next((x for x in builds if x.get("id") == BID), None)
        if b:
            st = b.get("status")
            if st != last:
                print(time.strftime("%H:%M:%S"), "status:", st, "| url:", (b.get("artifacts") or {}).get("buildUrl"), flush=True)
                last = st
            if st in ("FINISHED", "ERRORED", "CANCELED"):
                print("FINAL:", json.dumps(b))
                sys.exit(0 if st == "FINISHED" else 1)
        else:
            print(time.strftime("%H:%M:%S"), "build not in list yet", flush=True)
    except Exception as e:
        print(time.strftime("%H:%M:%S"), "poll error:", repr(e)[:200], flush=True)
    time.sleep(60)
print("TIMEOUT waiting for build")
sys.exit(2)
