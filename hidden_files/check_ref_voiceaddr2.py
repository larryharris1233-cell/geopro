#!/usr/bin/env python3
"""READ-ONLY: print geopro-fresh / master / main ref SHAs and the
geopro-fresh commit's tree, to verify the backup state."""
import json
import sys
import urllib.error
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

_entry = dc.dynamic_credential_entry("custom.github", "access_token")
TOKEN = _entry["surrogate"]
API = "https://api.github.com/repos/larryharris1233-cell/geopro"


def call(method, url):
    req = urllib.request.Request(
        url, method=method,
        headers={"Authorization": "Bearer " + TOKEN,
                 "Accept": "application/vnd.github+json",
                 "User-Agent": "HammerLaneCo/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or "{}")
        except Exception:
            return e.code, {}


for name in ("geopro-fresh", "master", "main"):
    st, resp = call("GET", f"{API}/git/ref/heads/{name}")
    sha = resp.get("object", {}).get("sha") if st == 200 else None
    print(name, st, sha)
    if name == "geopro-fresh" and sha:
        st2, c = call("GET", f"{API}/git/commits/{sha}")
        print("  commit tree:", c.get("tree", {}).get("sha"))
        print("  commit msg:", (c.get("message") or "")[:100])
