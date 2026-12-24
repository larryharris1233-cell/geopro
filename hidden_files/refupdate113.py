#!/usr/bin/env python3
"""Build #113: force-update ONLY the master ref to the
backup commit, then read master AND main back. (The stock
script's non-force PATCH 422s on parentless backup
commits — AGENTS.md lesson.) Token via dynamic
credentials, env only, never printed."""
import json
import sys
import urllib.error
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

TOKEN = dc.dynamic_credential_entry("custom.github", "access_token")["surrogate"]
API = "https://api.github.com/repos/larryharris1233-cell/geopro"
NEW = "b4580b4f7ed6bbc27a00223302b2b96e0b9eea57"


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


st, ref = call("GET", f"{API}/git/ref/heads/master")
print("master before:", ref["object"]["sha"], "st", st)
st, ref = call("GET", f"{API}/git/ref/heads/main")
print("main before:", ref["object"]["sha"], "st", st)

st, resp = call("PATCH", f"{API}/git/refs/heads/master",
                {"sha": NEW, "force": True})
print("PATCH master st:", st, resp.get("object", {}).get("sha", resp.get("message")))

st, ref = call("GET", f"{API}/git/ref/heads/master")
print("master after:", ref["object"]["sha"], "| on new commit:", ref["object"]["sha"] == NEW)
st, ref = call("GET", f"{API}/git/ref/heads/main")
print("main after:", ref["object"]["sha"])
