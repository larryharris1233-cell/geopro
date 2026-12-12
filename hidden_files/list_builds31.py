import json, sys, urllib.request, urllib.error
sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc
q = '''query { app { byFullName(fullName: "@haulpro-larry/geopro") { id builds(limit: 6, offset: 0) { id status platform createdAt artifacts { buildUrl } } } } }'''
req = urllib.request.Request("https://api.expo.dev/graphql", data=json.dumps({"query": q}).encode(), method="POST")
dc.add_surrogate_to_request(req, "custom.expo", entry_name="access_token", allowed_hosts=["api.expo.dev"])
req.add_header("Content-Type", "application/json")
req.add_header("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
try:
    with urllib.request.urlopen(req, timeout=60) as resp:
        r = dc.read_json_response(resp)
    print(json.dumps(r, indent=1)[:3000])
except urllib.error.HTTPError as e:
    print("HTTP", e.code, e.read()[:500])
