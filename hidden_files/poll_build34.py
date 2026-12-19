#!/usr/bin/env python3
"""Poll Build #34 via the GraphQL app builds LIST (byId is unreliable).
Prints status each round; exits on FINISHED/ERRORED/CANCELED."""
import json
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

BUILD_ID = "d7dff3d4-c1e8-4833-8b12-aa2edb627ad5"
Q = ('query { app { byFullName(fullName: "@haulpro-larry/geopro") '
     '{ builds(limit: 4, offset: 0) { id status artifacts { buildUrl } } } } }')


def gql():
    req = urllib.request.Request(
        "https://api.expo.dev/graphql",
        data=json.dumps({"query": Q}).encode(), method="POST")
    dc.add_surrogate_to_request(req, "custom.expo", entry_name="access_token",
                                allowed_hosts=["api.expo.dev"])
    req.add_header("Content-Type", "application/json")
    req.add_header("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                                 "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
    with urllib.request.urlopen(req, timeout=60) as resp:
        return dc.read_json_response(resp)


for i in range(60):
    try:
        r = gql()
        builds = (r.get("data") or {}).get("app", {}).get("byFullName", {}).get("builds") or []
        b = next((x for x in builds if x.get("id") == BUILD_ID), None)
        status = (b or {}).get("status", "NOT_IN_LIST")
        print(f"[{i}] status={status}", flush=True)
        if status in ("FINISHED", "ERRORED", "CANCELED"):
            print("FINAL:", json.dumps(b))
            break
    except Exception as e:  # noqa: BLE001
        print(f"[{i}] poll error: {e}", flush=True)
    time.sleep(60)
