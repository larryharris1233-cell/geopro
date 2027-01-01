#!/usr/bin/env python3
"""Billing gate re-check for VoiceAddr2 retry (Dec 31, 2026).
Token via eas_env only, never printed; output scrubbed."""
import json
import re
import sys
import urllib.request

sys.path.insert(0, "/home/hatch/workspace/trucker-app/geopro-fresh/hidden_files")
from eas_env import eas_env

env = eas_env()
token = env["EXPO_TOKEN"]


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
    mode = sys.argv[1] if len(sys.argv) > 1 else "me"
    if mode == "me":
        q = "{ me { id username accounts { id name } } }"
        print(scrub(json.dumps(gql(q), indent=1))[:2000])
    elif mode == "fieldtype":
        q = ('{ __type(name: "Account") { fields { name type { name kind ofType { name kind ofType { name } } } } } }')
        out = gql(q)
        for f in (out.get("data") or {}).get("__type", {}).get("fields") or []:
            if f["name"] in ("billingPeriodUsage", "billingPeriod", "billing"):
                print(json.dumps(f))
    elif mode == "roots":
        q = '{ __type(name: "RootQuery") { fields { name } } }'
        out = gql(q)
        names = [f["name"] for f in (out.get("data") or {}).get("__type", {}).get("fields") or []]
        print([n for n in names if "ccount" in n or "ser" in n])
    elif mode == "bill":
        q = """
        query($id: String!, $date: DateTime!) {
          account {
            byId(accountId: $id) {
            name
            billingPeriodUsage(date: $date) {
              billingPeriodStart billingPeriodEnd planCode
              totalCostCents usageCostCents usageCostAfterCreditCents recurringCostCents
            }
            }
          }
        }"""
        for aid in ("1938d4d6-d681-4e02-99bf-59198fca1d4e",
                    "c4ade33d-6f9c-4e55-9813-8f3eb4871782"):
            out = gql(q, {"id": aid, "date": "2026-12-31T12:00:00Z"})
            print(scrub(json.dumps(out, indent=1))[:1500])
    elif mode == "usage":
        # introspect the usage object type fields
        tname = sys.argv[2]
        q = '{ __type(name: "%s") { fields { name type { name kind ofType { name } } } } }' % tname
        print(scrub(json.dumps(gql(q), indent=1))[:3000])
