#!/usr/bin/env python3
"""Build #103 GitHub backup, fast path (script cloned from backup102_fast.py). Run 1 of backup_build89.py
verified every HEAD blob exists on GitHub (18 missing ones were
uploaded) but died on a GitHub 422 timeout at the first tree
chunk; run 2 was SIGTERM'd during the (slow) blob re-check loop.
This pass skips the blob loop, builds the tree incrementally in
chunks of 40 with retries on the timeout-422, creates the
parentless snapshot commit, force-updates ONLY master, and
reads the ref back to verify the remote tree == local HEAD tree.
Prints status only — never the token."""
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
entry = dc.dynamic_credential_entry("custom.github", "access_token")
TOKEN = entry["surrogate"]
API = f"https://api.github.com/repos/{OWNER}/{REPO}"


def call(method, url, body=None, tries=6):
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
            msg = resp.get("message", "")
            # The 422 "request timed out" is transient — retry it.
            if (e.code == 422 and "timed out" in msg) or e.code >= 500:
                last = (e.code, resp)
                time.sleep(5 * (attempt + 1))
                continue
            return e.code, resp
        except Exception as e:
            last = (None, {"message": str(e)})
            time.sleep(5 * (attempt + 1))
    return last


def git(*args):
    return subprocess.run(["git", "-C", REPO_DIR] + list(args),
                          capture_output=True, check=True).stdout.decode()


head = git("rev-parse", "HEAD").strip()
tree_sha = git("rev-parse", "HEAD^{tree}").strip()
print("local HEAD:", head[:7], "tree:", tree_sha[:7], flush=True)

entries = []
for line in git("ls-tree", "-r", "-z", "HEAD").split("\0"):
    if not line:
        continue
    meta, path = line.split("\t", 1)
    mode, typ, sha = meta.split()
    entries.append({"path": path, "mode": mode, "type": typ, "sha": sha})
print("tree entries:", len(entries), flush=True)


# Upload any HEAD blob the remote does not already hold.
st, resp = call("GET", f"{API}/git/ref/heads/master")
old = resp.get("object", {}).get("sha", "") if st == 200 else ""
st, resp = call("GET", f"{API}/git/commits/{old}")
remote_tree_sha = (resp.get("tree") or {}).get("sha", "") if st == 200 else ""
remote_shas = set()
if remote_tree_sha:
    st, resp = call("GET", f"{API}/git/trees/{remote_tree_sha}?recursive=1")
    for t in resp.get("tree", []):
        if t.get("type") == "blob":
            remote_shas.add(t["sha"])
print("remote master:", old[:7], "remote blobs:", len(remote_shas), flush=True)
missing = [e for e in entries if e["sha"] not in remote_shas]
print("blobs to upload:", len(missing), flush=True)
import base64
for e in missing:
    # Build #95 resume (run 1 was SIGTERM'd at ~25 min with
    # 1,886/2,938 blobs up): a blob already on GitHub — even
    # one no commit references yet — answers GET with 200
    # and needs no re-upload.
    st0, _r0 = call("GET", f"{API}/git/blobs/{e['sha']}", tries=2)
    if st0 == 200:
        print("  present", e["path"], flush=True)
        continue
    raw = subprocess.run(["git", "-C", REPO_DIR, "cat-file", "blob", e["sha"]],
                         capture_output=True, check=True).stdout
    st, resp = call("POST", f"{API}/git/blobs",
                    {"content": base64.b64encode(raw).decode(), "encoding": "base64"})
    if st != 201 or resp.get("sha") != e["sha"]:
        print("BLOB FAIL", e["path"], st, resp.get("message"), flush=True)
        sys.exit(1)
    print("  uploaded", e["path"], flush=True)
print("all blobs present", flush=True)

base = None
CHUNK = 40
for i in range(0, len(entries), CHUNK):
    chunk = entries[i:i + CHUNK]
    body = {"tree": chunk}
    if base:
        body["base_tree"] = base
    st, resp = call("POST", f"{API}/git/trees", body)
    if st != 201:
        print("TREE CHUNK FAIL at", i, st, resp.get("message"), flush=True)
        sys.exit(1)
    base = resp["sha"]
    print(f"  chunk {i // CHUNK + 1}: tree {base[:7]}", flush=True)
print("remote tree:", base[:7], "| match local:", base == tree_sha, flush=True)
if base != tree_sha:
    print("TREE MISMATCH — aborting before commit")
    sys.exit(1)

msg = ("Backup of Hammer Lane Co app source — local master @ "
       + head[:7] + " (build #104). Uploaded via GitHub API; full commit "
       "history remains in the local repo.")
st, resp = call("POST", f"{API}/git/commits",
                {"message": msg, "tree": tree_sha,
                 "author": {"name": "Larry Harris",
                            "email": "larryharris1233@gmail.com"}})
if st != 201:
    print("COMMIT FAIL", st, resp.get("message"))
    sys.exit(1)
commit_sha = resp["sha"]
print("commit:", commit_sha[:7], flush=True)

st, resp = call("GET", f"{API}/git/ref/heads/master")
old = resp.get("object", {}).get("sha", "") if st == 200 else ""
print("master before:", old[:7], flush=True)
st, resp = call("PATCH", f"{API}/git/refs/heads/master",
                {"sha": commit_sha, "force": True})
if st != 200:
    print("REF UPDATE FAIL", st, resp.get("message"))
    sys.exit(1)
print("master updated:", old[:7], "->", commit_sha[:7], flush=True)

st, resp = call("GET", f"{API}/git/ref/heads/master")
now = resp.get("object", {}).get("sha", "") if st == 200 else ""
st2, resp2 = call("GET", f"{API}/git/commits/{now}")
remote_tree = (resp2.get("tree") or {}).get("sha", "") if st2 == 200 else ""
print("READBACK master:", now[:7], "| == snapshot commit:", now == commit_sha,
      "| remote tree == local tree:", remote_tree == tree_sha, flush=True)
