#!/usr/bin/env python3
"""Introspect the Expo GraphQL EnvironmentVariableMutation type. Prints field names only."""
import json
import sys
import urllib.error
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc


def gql(query):
    req = urllib.request.Request(
        "https://api.expo.dev/graphql",
        data=json.dumps({"query": query}).encode(), method="POST")
    dc.add_surrogate_to_request(req, "custom.expo", entry_name="access_token",
                                allowed_hosts=["api.expo.dev"])
    req.add_header("Content-Type", "application/json")
    req.add_header("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                                 "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return dc.read_json_response(resp)
    except urllib.error.HTTPError as e:
        return {"HTTP": e.code, "body": e.read().decode(errors="replace")[:400]}


r = gql('{ __type(name: "EnvironmentVariableMutation") { fields { name args { name } } } }')
t = ((r.get("data") or {}).get("__type") or {})
if t:
    for f in (t.get("fields") or []):
        print(f["name"], "args:", [a["name"] for a in f.get("args") or []])
else:
    print("introspection failed:", json.dumps(r)[:400])
    # Fallback: list mutation root fields containing 'nvironment'
    r2 = gql('{ __type(name: "Mutation") { fields { name } } }')
    fields = (((r2.get("data") or {}).get("__type") or {}).get("fields") or [])
    print("mutation fields w/ 'nvironment':",
          [f["name"] for f in fields if "nvironment" in f["name"]])
