#!/usr/bin/env python3
"""Point ONLY the geopro-fresh branch at the backup commit
(created by push_trackcompass3.py --finish; pass its sha as argv[1]).
Creates the ref if absent, force-updates it if present.
Reads back the ref, and prints master + main SHAs before
and after to prove they were not touched."""
import json
import sys
import urllib.error
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

_entry = dc.dynamic_credential_entry("custom.github", "access_token")
TOKEN = _entry["surrogate"]
API = "https://api.github.com/repos/larryharris1233-cell/geopro"
COMMIT = sys.argv[1]
BRANCH = "geopro-fresh"


def call(method, url, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(
        url, data=data, method=method,
        headers={"Authorization": "Bearer " + TOKEN,
                 "Accept": "application/vnd.github+json",
                 "User-Agent": "HammerLaneCo/1.0",
                 "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or "{}")
        except Exception:
            return e.code, {}


def ref_sha(name):
    st, resp = call("GET", f"{API}/git/ref/heads/{name}")
    if st == 200:
        return resp["object"]["sha"]
    return None


before = {n: ref_sha(n) for n in ("master", "main", BRANCH)}
print("before:", before)

if before[BRANCH] is None:
    st, resp = call("POST", f"{API}/git/refs",
                    {"ref": f"refs/heads/{BRANCH}", "sha": COMMIT})
    print("create ref:", st)
else:
    st, resp = call("PATCH", f"{API}/git/refs/heads/{BRANCH}",
                    {"sha": COMMIT, "force": True})
    print("force-update ref:", st)
if st not in (200, 201):
    print("REF FAIL:", resp.get("message"))
    sys.exit(1)

after = {n: ref_sha(n) for n in ("master", "main", BRANCH)}
print("after:", after)
assert after[BRANCH] == COMMIT, "readback mismatch on geopro-fresh"
assert after["master"] == before["master"], "MASTER MOVED — unexpected"
assert after["main"] == before["main"], "MAIN MOVED — unexpected"
print("VERIFIED: geopro-fresh ->", COMMIT[:7], "| master/main untouched")
