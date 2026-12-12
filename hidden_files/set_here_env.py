#!/usr/bin/env python3
"""Set the HERE_API_KEY EAS environment variable for @haulpro-larry/geopro.
Reads the key value from stdin. Never prints the value.
Mirrors the GOOGLE_GEOCODING_API_KEY setup: secret visibility, all environments."""
import json
import sys
import urllib.error
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

KEY_VALUE = sys.stdin.read().strip()
if not KEY_VALUE:
    print("ERROR: no key value on stdin")
    sys.exit(1)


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


# 1) App id + existing env var names/shape
r = gql('query { app { byFullName(fullName: "@haulpro-larry/geopro") { id '
        'environmentVariables { name visibility environments } } } }')
app = ((r.get("data") or {}).get("app") or {}).get("byFullName") or {}
if not app.get("id"):
    print("ERROR: app lookup failed:", json.dumps(r)[:500])
    sys.exit(1)
existing = {v["name"]: v for v in (app.get("environmentVariables") or [])}
print("existing env vars:", sorted(existing.keys()))
ref = existing.get("GOOGLE_GEOCODING_API_KEY") or {}
print("GOOGLE_GEOCODING_API_KEY shape:", json.dumps(ref))

if "HERE_API_KEY" in existing:
    print("HERE_API_KEY already exists — not overwriting.")
    sys.exit(0)

visibility = ref.get("visibility") or "SECRET"
environments = ref.get("environments") or ["PRODUCTION", "PREVIEW", "DEVELOPMENT"]

# 2) Create the variable
mutation = (
    'mutation($appId: ID!, $input: CreateEnvironmentVariableInput!) { '
    'environmentVariable { createEnvironmentVariableForApp(appId: $appId, '
    'environmentVariableData: $input) '
    '{ id name visibility environments } } }')
variables = {
    "appId": app["id"],
    "input": {
        "name": "HERE_API_KEY",
        "value": KEY_VALUE,
        "visibility": visibility,
        "environments": environments,
    },
}
r2 = gql(mutation, variables)
created = (((r2.get("data") or {}).get("environmentVariable") or {})
           .get("createEnvironmentVariableForApp"))
if created:
    print("CREATED:", json.dumps(created))
else:
    print("ERROR: create failed:", json.dumps(r2)[:800])
    sys.exit(1)

# 3) Verify it is listed now
r3 = gql('query { app { byFullName(fullName: "@haulpro-larry/geopro") { '
         'environmentVariables { name } } } }')
names = [v["name"] for v in
         (((r3.get("data") or {}).get("app") or {}).get("byFullName") or {})
         .get("environmentVariables") or []]
print("env vars after:", sorted(names))
print("VERIFIED" if "HERE_API_KEY" in names else "NOT FOUND AFTER CREATE")
