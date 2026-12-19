#!/usr/bin/env python3
"""Poll EAS Build #32 via the GraphQL app builds list (the build-byId
query returned UNKNOWN for a valid ID during the Build #31 run, so
status comes from the list; eas build:view is the cross-check).
Never prints credential values."""
import json
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

BUILD_ID = "f9f50062-ea72-42fa-8d34-84e39760500c"
QUERY = ('query { app { byFullName(fullName: "@haulpro-larry/geopro") '
         '{ builds(limit: 4, offset: 0) { id status platform createdAt '
         'artifacts { buildUrl } } } } }')


def gql():
    req = urllib.request.Request(
        "https://api.expo.dev/graphql",
        data=json.dumps({"query": QUERY}).encode(), method="POST")
    dc.add_surrogate_to_request(req, "custom.expo", entry_name="access_token",
                                allowed_hosts=["api.expo.dev"])
    req.add_header("Content-Type", "application/json")
    req.add_header("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) "
                                 "AppleWebKit/537.36 (KHTML, like Gecko) "
                                 "Chrome/120.0.0.0 Safari/537.36")
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return dc.read_json_response(resp)
    except urllib.error.HTTPError as e:
        return {"HTTP": e.code}


for i in range(45):
    r = gql()
    builds = ((r.get("data") or {}).get("app") or {}).get(
        "byFullName", {}).get("builds") or []
    mine = next((b for b in builds if b.get("id") == BUILD_ID), None)
    if mine is None:
        print(f"[{i}] build not in list yet", flush=True)
        time.sleep(60)
        continue
    status = mine.get("status", "UNKNOWN")
    print(f"[{i}] status={status}", flush=True)
    if status == "FINISHED":
        url = (mine.get("artifacts") or {}).get("buildUrl")
        print("ARTIFACT_URL:", url, flush=True)
        req = urllib.request.Request(url, headers={"Range": "bytes=0-3"})
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                head = resp.read(4)
                print("RANGE_CHECK status:", resp.status,
                      "magic:", list(head), flush=True)
        except Exception as e:
            print("RANGE_CHECK failed:", e, flush=True)
        break
    if status in ("ERRORED", "CANCELED"):
        print("BUILD_FAILED:", json.dumps(mine)[:1200], flush=True)
        break
    time.sleep(60)
else:
    print("POLL_TIMEOUT", flush=True)
