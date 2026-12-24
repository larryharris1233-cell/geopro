import json, subprocess, sys, urllib.request

PROJECT = "haulpro-510903"
BASE_FS = f"https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents"
BASE_RULES = f"https://firebaserules.googleapis.com/v1/projects/{PROJECT}"

def token():
    return subprocess.check_output(["gcloud", "auth", "print-access-token"]).decode().strip()

def call(method, url, tok, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={
        "Authorization": f"Bearer {tok}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as r:
            return json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        print("HTTP_ERROR", e.code, e.read().decode()[:500]); sys.exit(1)

tok = token()
rules_src = open("firestore.rules").read()
rs = call("POST", f"{BASE_RULES}/rulesets", tok,
          {"source": {"files": [{"content": rules_src, "name": "firestore.rules"}]}})
print("RULESET_CREATED", rs.get("name"))
rel = call("PATCH", f"{BASE_RULES}/releases/cloud.firestore", tok,
           {"release": {"name": f"projects/{PROJECT}/releases/cloud.firestore", "rulesetName": rs["name"]}})
print("RULES_PUBLISHED", rel.get("rulesetName"))

payload = json.load(open("batchWrite.json"))
res = call("POST", f"{BASE_FS}:batchWrite", tok, payload)
print("BATCHWRITE_DONE", len(res.get("writeResults", [])))

lst = call("GET", f"{BASE_FS}/stations?pageSize=100", tok)
docs = lst.get("documents", [])
print("SEED_COUNT", len(docs))
print("ALL_DONE")
