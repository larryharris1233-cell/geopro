#!/usr/bin/env python3
"""Build #64 GitHub backup: api_push_backup.py uploaded all 492
blobs (486 existed, 6 new) but its single-shot POST /git/trees
timed out on GitHub's side (422 'request timed out... build
the tree incrementally' — new failure mode, Dec 14, 2026).
This script finishes the job the way GitHub's error suggests:
build the tree in chunks with base_tree (content-addressed —
the final tree sha must equal the local HEAD tree), create the
parentless snapshot commit, force-update ONLY the backup
branch `master` (never `main`), and read the ref back,
verifying the remote commit's tree equals the local HEAD tree.
Prints status only — never the token.
"""
import sys, json, subprocess, urllib.request, urllib.error

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO_DIR = "/home/hatch/workspace/trucker-app/geopro"
OWNER, REPO = "larryharris1233-cell", "geopro"
TOKEN = dc.dynamic_credential_entry("custom.github", "access_token")["surrogate"]
API = f"https://api.github.com/repos/{OWNER}/{REPO}"


def call(method, url, body=None):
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
            return e.code, json.loads(e.read().decode() or "{}")
        except Exception:
            return e.code, {}


def git(*args):
    return subprocess.run(["git", "-C", REPO_DIR] + list(args),
                          capture_output=True, text=True, check=True).stdout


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

# Incremental tree build: chunks of 80 over base_tree.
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

msg = ("Backup of Hammer Lane Co app source — local master @ "
       + head[:7] + " (build #64). Uploaded via GitHub API; full commit "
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

st, resp = call("GET", f"{API}/git/ref/heads/master")
old = resp.get("object", {}).get("sha", "") if st == 200 else ""
print("old master:", old[:7] if old else "(none)")
st, resp = call("PATCH", f"{API}/git/refs/heads/master",
                {"sha": commit_sha, "force": True})
print("force-update status:", st)
if st not in (200, 201):
    print("REF FAIL", resp.get("message"))
    sys.exit(1)

st, resp = call("GET", f"{API}/git/ref/heads/master")
now = resp.get("object", {}).get("sha", "")
print("readback master:", now[:7], "| == snapshot commit:", now == commit_sha)
st, resp = call("GET", f"{API}/git/commits/{now}")
remote_tree = resp.get("tree", {}).get("sha", "")
print("remote commit tree:", remote_tree[:7], "| == local tree:", remote_tree == tree_sha)
print("BACKUP OK" if now == commit_sha and remote_tree == tree_sha else "BACKUP INCOMPLETE")
