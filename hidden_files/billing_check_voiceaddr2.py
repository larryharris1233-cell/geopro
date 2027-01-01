#!/usr/bin/env python3
"""Expo billing gate check for the VoiceAddr2 build (Austin $120 stop rule).
Token via eas_env only, never printed; output scrubbed."""
import json
import re
import sys
import urllib.request

sys.path.insert(0, "/home/hatch/workspace/trucker-app/geopro-fresh/hidden_files")
from eas_env import eas_env

env = eas_env()
token = env.get("EXPO_TOKEN", "")


def scrub(s):
    s = re.sub(r"hsurr:\S+", "<redacted>", s or "")
    return s.replace(token, "<redacted>") if token else s


def gql(query, variables=None):
    body = json.dumps({"query": query, "variables": variables or {}}).encode()
    req = urllib.request.Request(
        "https://api.expo.dev/graphql",
        data=body,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        print("HTTP", e.code, scrub(e.read().decode("utf-8", "replace")[:800]))
        sys.exit(2)


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "introspect"
    if mode == "introspect":
        q = '{ __type(name: "BillingPeriodUsage") { fields { name type { name kind ofType { name } } } } }'
        print(json.dumps(gql(q), indent=1)[:3000])
    elif mode == "account-fields":
        q = '{ __type(name: "Account") { fields { name args { name type { name kind ofType { name } } } } } }'
        out = gql(q)
        fields = (out.get("data") or {}).get("__type", {}).get("fields") or []
        for f in fields:
            if "bill" in f["name"].lower() or "usage" in f["name"].lower():
                print(json.dumps(f))
