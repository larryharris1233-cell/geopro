#!/usr/bin/env python3
"""TN addendum GitHub backup (Dec 15, 2026). The stock api_push_backup.py run
(Dec 14, 2026) snapshotted the pre-checklist HEAD
cab3af2 and died on a network error during its blob-existence
GET loop — no tree, commit, or ref update came out of it. This
script does the whole job against the CURRENT local HEAD:
(1) ensure every HEAD blob exists on GitHub (GET, POST the
missing ones from git cat-file, with retries); (2) build the
tree incrementally in chunks over base_tree (the #64 lesson —
the single-shot tree POST timed out with a 422); the final
tree sha must equal the local HEAD tree; (3) create the
parentless snapshot commit; (4) force-update ONLY the backup
branch `master` (never `main`); (5) read the ref back and
verify the remote commit's tree equals the local HEAD tree.
Prints status only — never the token.
"""
import base64
import json
import subprocess
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO_DIR = "/home/hatch/workspace/trucker-app/geopro"
OWNER, REPO = "larryharris1233-cell", "geopro"
TOKEN = dc.dynamic_credential_entry("custom.github", "access_token")["surrogate"]
API = f"https://api.github.com/repos/{OWNER}/{REPO}"


def call(method, url, body=None, tries=4):
    last = None
    for attempt in range(tries):
        req = urllib.request.Request(
            url,
            method=method,
            data=json.dumps(body).encode() if body is not None else None,
            headers={"Authorization": "Bearer " + TOKEN,
                     "Accept": "application/vnd.github+json",
                     "Content-Type": "application/json",
                     "User-Agent": "HammerLaneCo/1.0"},
        )
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.status, json.loads(r.read().decode() or "{}")
        except urllib.error.HTTPError as e:
            try:
                resp = json.loads(e.read().decode() or "{}")
            except Exception:
                resp = {}
            if e.code in (404, 422) or attempt == tries - 1:
                return e.code, resp
            last = (e.code, resp)
        except Exception as e:  # network error — retry
            last = (None, {"message": str(e)})
            if attempt == tries - 1:
                return None, last[1]
        time.sleep(3 * (attempt + 1))
    return last


def git(*args, binary=False):
    out = subprocess.run(["git", "-C", REPO_DIR] + list(args),
                         capture_output=True, check=True).stdout
    return out if binary else out.decode()


head = git("rev-parse", "HEAD").strip()
tree_sha = git("rev-parse", "HEAD^{tree}").strip()
print("local HEAD:", head[:7], "tree:", tree_sha[:7])

entries = []
for line in git("ls-tree", "-r", "-z", "HEAD").split("\0"):
    if not line:
        continue
    meta, path = line.split("\t", 1)
    mode, typ, sha = meta.split()
    entries.append({"path": path, "mode": mode, "type": typ, "sha": sha})
print("tree entries:", len(entries))

# (1) Ensure blobs exist.
missing = 0
for e in entries:
    if e["type"] != "blob":
        continue
    st, _ = call("GET", f"{API}/git/blobs/{e['sha']}")
    if st == 200:
        continue
    if st != 404:
        print("BLOB CHECK FAIL", e["path"], st)
        sys.exit(1)
    content = git("cat-file", "-p", e["sha"], binary=True)
    st, resp = call("POST", f"{API}/git/blobs",
                    {"content": base64.b64encode(content).decode(),
                     "encoding": "base64"})
    if st != 201 or resp.get("sha") != e["sha"]:
        print("BLOB UPLOAD FAIL", e["path"], st, resp.get("message"))
        sys.exit(1)
    missing += 1
print("blobs uploaded (were missing):", missing)

# (2) Incremental tree build: chunks of 80 over base_tree.
base = None
CHUNK = 80
for i in range(0, len(entries), CHUNK):
    chunk = entries[i:i + CHUNK]
    body = {"tree": chunk}
    if base:
        body["base_tree"] = base
    st, resp = call("POST", f"{API}/git/trees", body)
    if st != 201:
        print("TREE CHUNK FAIL at", i, st, resp.get("message"))
        sys.exit(1)
    base = resp["sha"]
    print(f"  chunk {i // CHUNK + 1}: tree {base[:7]}")
print("remote tree:", base[:7], "| match local:", base == tree_sha)
if base != tree_sha:
    print("TREE MISMATCH — aborting before commit")
    sys.exit(1)

# (3) Snapshot commit.
msg = ("Backup of Hammer Lane Co app source — local master @ "
       + head[:7] + " (TN weigh-station addendum, Dec 15 2026). Uploaded via GitHub API; full commit "
       "history remains in the local repo.")
st, resp = call("POST", f"{API}/git/commits",
                {"message": msg, "tree": tree_sha,
                 "author": {"name": "Larry Harris",
                            "email": "larryharris1233@gmail.com"}})
if st != 201:
    print("COMMIT FAIL", st, resp.get("message"))
    sys.exit(1)
commit_sha = resp["sha"]
print("commit:", commit_sha[:7])

# (4) Force-update ONLY master.
st, resp = call("GET", f"{API}/git/ref/heads/master")
old = resp.get("object", {}).get("sha", "") if st == 200 else ""
print("old master:", old[:7] if old else "(none)")
st, resp = call("PATCH", f"{API}/git/refs/heads/master",
                {"sha": commit_sha, "force": True})
print("force-update status:", st)
if st not in (200, 201):
    print("REF FAIL", resp.get("message"))
    sys.exit(1)

# (5) Readback verification.
st, resp = call("GET", f"{API}/git/ref/heads/master")
now = resp.get("object", {}).get("sha", "")
print("readback master:", now[:7], "| == snapshot commit:", now == commit_sha)
st, resp = call("GET", f"{API}/git/commits/{now}")
remote_tree = resp.get("tree", {}).get("sha", "")
print("remote commit tree:", remote_tree[:7], "| == local tree:", remote_tree == tree_sha)
print("BACKUP OK" if now == commit_sha and remote_tree == tree_sha else "BACKUP INCOMPLETE")
