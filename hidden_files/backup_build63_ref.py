#!/usr/bin/env python3
"""Build #63 GitHub backup, step 2: api_push_backup.py already
uploaded all blobs, built the remote tree (verified matching the
local HEAD tree), and created the parentless snapshot commit —
its ref write then failed 422 'not a fast forward', the known
defect (AGENTS.md lesson, Nov 8, 2026). This script force-updates
ONLY the backup branch `master` (never `main`) to that snapshot
commit and reads the ref back, verifying the remote commit's
tree equals the local HEAD tree. Prints status only — never
the token. Modeled on backup_build60_ref.py; SNAPSHOT_COMMIT is
filled in from the api_push_backup.py run for the FINAL HEAD.
"""
import sys, json, subprocess, urllib.request, urllib.error

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

REPO_DIR = "/home/hatch/workspace/trucker-app/geopro"
OWNER, REPO = "larryharris1233-cell", "geopro"
SNAPSHOT_COMMIT = "ba58ee3"  # prefix printed by api_push_backup.py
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
        with urllib.request.urlopen(req, timeout=60) as r:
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

st, resp = call("GET", f"{API}/git/ref/heads/master")
old_ref = resp.get("object", {}).get("sha", "")
print("current master ref:", st, old_ref[:7])

full = None
st, resp = call("GET", f"{API}/git/commits/{SNAPSHOT_COMMIT}")
if st == 200 and resp.get("tree", {}).get("sha") == tree_sha:
    full = resp["sha"]
    print("snapshot commit resolved:", full[:7], "tree matches local")
if not full:
    msg = ("Backup of Hammer Lane Co app source — local master @ "
           + head[:7] + " (build #63, EAS 19617689 FINISHED, APK "
           "verified 206/PK, 166,119,405 bytes; Austin's Dec 14 list: "
           "shutdown hardening, POI tap replaces trip, Casey's pruning, "
           "WEIGH chip up, address bottom-left, checkered finish flag, "
           "fast reroute, transparent temp text, turn-now bell, "
           "long-press pin, two-shield audit, truck-stop card "
           "exclusivity + top dock + swipe dismiss, manual zoom + "
           "RESUME, 2-mi zoom cap). Uploaded via GitHub API; full "
           "commit history remains in the local repo.")
    st, resp = call("POST", f"{API}/git/commits",
                    {"message": msg, "tree": tree_sha,
                     "author": {"name": "Larry Harris",
                                "email": "larryharris1233@gmail.com"}})
    if st != 201:
        print("COMMIT FAIL", st, resp.get("message"))
        sys.exit(1)
    full = resp["sha"]
    print("snapshot commit created:", full[:7])

st, resp = call("PATCH", f"{API}/git/refs/heads/master",
                {"sha": full, "force": True})
print("ref force-write status:", st)
if st not in (200, 201):
    print("REF FAIL", resp.get("message"))
    sys.exit(1)

st, resp = call("GET", f"{API}/git/ref/heads/master")
ref_sha = resp.get("object", {}).get("sha", "")
print("verify ref:", st, ref_sha[:7], "| is snapshot:", ref_sha == full)
st, resp = call("GET", f"{API}/git/commits/{ref_sha}")
remote_tree = resp.get("tree", {}).get("sha", "")
print("verify remote tree:", remote_tree[:7],
      "| matches local:", remote_tree == tree_sha)
print("ref moved:", old_ref[:7], "->", ref_sha[:7])
if ref_sha != full or remote_tree != tree_sha:
    print("VERIFY FAIL")
    sys.exit(1)
print("BACKUP OK")
