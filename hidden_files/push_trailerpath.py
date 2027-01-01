#!/usr/bin/env python3
"""Fresh build FIX GitHub backup, chunked (pattern from
push_fresh3.py). Diffs local blobs against the geopro-fresh
branch's current remote tree (the phase-3 backup commit) —
blobs are content-addressed, so a SHA present in any remote
tree exists server-side. Each invocation uploads at most
BATCH missing blobs and exits; re-run until DONE, then run
--finish for the tree/commit (prints the commit sha; the
ref force-update + readback is done by refupdate_fresh3.py,
which points ONLY the geopro-fresh branch and asserts
master/main unmoved)."""
import base64
import json
import subprocess
import sys
import urllib.error
import urllib.request

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

TOKEN = dc.dynamic_credential_entry("custom.github", "access_token")["surrogate"]
API = "https://api.github.com/repos/larryharris1233-cell/geopro"
REPO_DIR = "/home/hatch/workspace/trucker-app/geopro-fresh"
BATCH = 900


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


def git(*args):
    return subprocess.run(["git", "-C", REPO_DIR] + list(args),
                          capture_output=True, text=True, check=True).stdout


head = git("rev-parse", "HEAD").strip()
tree_sha = git("rev-parse", "HEAD^{tree}").strip()
entries = []
for line in git("ls-tree", "-r", "-z", "HEAD").split("\0"):
    if not line:
        continue
    meta, path = line.split("\t", 1)
    mode, typ, sha = meta.split()
    entries.append({"path": path, "mode": mode, "type": typ, "sha": sha})
blobs = [e for e in entries if e["type"] == "blob"]

if "--finish" in sys.argv:
    # Layer the tree in base_tree chunks (one POST with ~9,800
    # entries 502s at the gateway). Content addressing means
    # the final layered tree must equal the local tree SHA.
    import time
    base = None
    CH = 400
    for i in range(0, len(entries), CH):
        body = {"tree": entries[i:i + CH]}
        if base:
            body["base_tree"] = base
        st, resp = 0, {}
        for attempt in range(4):
            st, resp = call("POST", f"{API}/git/trees", body)
            if st == 201:
                break
            # 422 'base_tree is not a valid tree oid' can hit on
            # eventual consistency — wait and retry the chunk.
            time.sleep(10)
        if st != 201:
            print("TREE FAIL", st, resp.get("message"), "at chunk", i // CH)
            sys.exit(1)
        base = resp["sha"]
        print("chunk", i // CH + 1, "tree", base[:7], flush=True)
    print("remote tree:", base[:7], "| match:", base == tree_sha)
    if base != tree_sha:
        sys.exit(1)
    msg = ("Backup of GeoPro FRESH app source — local main @ "
           + head[:7] + " (fix build: trailer settles to exactly zero when "
           "stopped; speed-gated parked hold — the cold-start twist repeat "
           "failure; white car hauler fringe cleared, wrecker untouched; turn "
           "zoom way in superseding the Dec 26 zoom-out; landscape driving "
           "direction up; speed limit stacked under the speed; speaker-aware "
           "voice ranking — the voices-differ repeat miss; voice/twitch/simple "
           "steps carried, com.geopro.app.fresh). Uploaded via GitHub API; "
           "full commit history remains in the local repo.")
    st, resp = call("POST", f"{API}/git/commits",
                    {"message": msg, "tree": tree_sha,
                     "author": {"name": "Larry Harris",
                                "email": "larryharris1233@gmail.com"}})
    if st != 201:
        print("COMMIT FAIL", st, resp.get("message"))
        sys.exit(1)
    print("commit:", resp["sha"])
    sys.exit(0)

st, ref = call("GET", f"{API}/git/ref/heads/geopro-fresh")
remote_commit = ref["object"]["sha"]
st, rtree = call("GET", f"{API}/git/trees/{remote_commit}?recursive=1")
remote_shas = {t["sha"] for t in rtree.get("tree", []) if t.get("type") == "blob"}
print("remote blobs known:", len(remote_shas), "| truncated:", rtree.get("truncated"))

# Uploaded-but-unreferenced blobs are not in the remote tree,
# so a local state file tracks this run-series' progress.
STATE = REPO_DIR + "/hidden_files/push-trailerpath-uploaded.txt"
done_shas = set()
try:
    with open(STATE) as f:
        done_shas = {ln.strip() for ln in f if ln.strip()}
except FileNotFoundError:
    pass
print("state file shas:", len(done_shas))

missing = [e for e in blobs
           if e["sha"] not in remote_shas and e["sha"] not in done_shas]
print("local blobs:", len(blobs), "| missing:", len(missing))
uploaded = 0
state_f = open(STATE, "a")
for e in missing:
    raw = subprocess.run(["git", "-C", REPO_DIR, "cat-file", "-p", e["sha"]],
                         capture_output=True, check=True).stdout
    st, resp = call("POST", f"{API}/git/blobs",
                    {"content": base64.b64encode(raw).decode(),
                     "encoding": "base64"})
    if st != 201 or resp.get("sha") != e["sha"]:
        print("BLOB FAIL", e["path"], st, resp.get("message"))
        sys.exit(1)
    state_f.write(e["sha"] + "\n")
    state_f.flush()
    uploaded += 1
    if uploaded >= BATCH:
        print(f"PARTIAL: uploaded {uploaded} (batch cap), {len(missing) - uploaded} still missing")
        sys.exit(0)
print(f"DONE: uploaded {uploaded} | all {len(blobs)} local blobs present")
