#!/usr/bin/env python3
"""Transfer the API keys baked into Build #113's APK into
EAS env vars on the NEW project (@haulpro-larry/geopro-fresh).

Method: the #113 APK's assets/app.config is read with ZIP
range requests (central directory + the one entry) — the
659 MB APK is never downloaded whole. Values live only in
this process's memory and in the GraphQL mutation body;
only names + lengths are printed.
"""
import io
import json
import struct
import sys
import urllib.request
import zlib

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc

APK_URL = "https://expo.dev/artifacts/eas/N7rOD3G2fJ9sP-ngNXsSAkQrvM80yJrCnZYfZXXuN1o.apk"
NEW_APP = "@haulpro-larry/geopro-fresh"


UA = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")


def range_get(url, start, end):
    import subprocess
    proc = subprocess.run(
        ["curl", "-sL", "-A", UA, "-r", f"{start}-{end}", "-w", "\n%{http_code}", url],
        capture_output=True, timeout=180)
    body, _, code = proc.stdout.rpartition(b"\n")
    assert code.strip() == b"206", f"range GET status {code!r}"
    return body


def apk_total_size(url):
    import subprocess
    proc = subprocess.run(
        ["curl", "-sIL", "-A", UA, url],
        capture_output=True, text=True, timeout=120)
    length = None
    for line in proc.stdout.splitlines():
        if line.lower().startswith("content-length:"):
            length = int(line.split(":", 1)[1].strip())
    assert length, "no content-length from HEAD"
    return length


def read_app_config(url):
    total = apk_total_size(url)
    tail_len = min(total, 300000)
    tail = range_get(url, total - tail_len, total - 1)
    eocd = tail.rfind(b"PK\x05\x06")
    assert eocd >= 0, "EOCD not found"
    cd_size, cd_off = struct.unpack_from("<II", tail, eocd + 12)
    cd = range_get(url, cd_off, cd_off + cd_size - 1)
    pos = 0
    entry = None
    while pos < len(cd) - 4:
        sig = cd[pos:pos + 4]
        if sig != b"PK\x01\x02":
            break
        (method, csize, lhoff) = struct.unpack_from("<HxxII", cd, pos + 10)[0], \
            struct.unpack_from("<I", cd, pos + 20)[0], \
            struct.unpack_from("<I", cd, pos + 42)[0]
        nlen, elen, clen = struct.unpack_from("<HHH", cd, pos + 28)
        name = cd[pos + 46:pos + 46 + nlen].decode("utf-8", "replace")
        if name.endswith("assets/app.config"):
            entry = (method, csize, lhoff)
            break
        pos += 46 + nlen + elen + clen
    assert entry, "assets/app.config not in central directory"
    method, csize, lhoff = entry
    head = range_get(url, lhoff, lhoff + 30 + 4096 - 1)
    nlen, elen = struct.unpack_from("<HH", head, 26)
    data_off = lhoff + 30 + nlen + elen
    raw = range_get(url, data_off, data_off + csize - 1)
    if method == 8:
        raw = zlib.decompress(raw, -15)
    cfg = json.loads(raw.decode("utf-8"))
    return (cfg.get("expo") or cfg).get("extra") or {}


def gql(query, variables=None):
    payload = {"query": query}
    if variables:
        payload["variables"] = variables
    req = urllib.request.Request(
        "https://api.expo.dev/graphql",
        data=json.dumps(payload).encode(), method="POST")
    dc.add_surrogate_to_request(req, "custom.expo", entry_name="access_token",
                                allowed_hosts=["api.expo.dev"])
    req.add_header("Content-Type", "application/json")
    req.add_header("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                                 "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
    with urllib.request.urlopen(req, timeout=60) as resp:
        return dc.read_json_response(resp)


def main():
    extra = read_app_config(APK_URL)
    # Only the keys the FRESH app actually reads in phase 1.
    # EXPO_PUBLIC_FIRESTORE_API_KEY was attempted and Expo
    # refused it (EXPO_PUBLIC_ vars can't be SECRET) — the
    # fresh app doesn't use Firestore in phase 1 (live weigh
    # status is held), so it is deliberately not transferred.
    # MAPILLARY / STREETVIEW / EIA keys are likewise unused
    # by any fresh phase-1 code path.
    mapping = {
        "GOOGLE_ROUTES_API_KEY": extra.get("googleRoutesKey"),
        "GOOGLE_GEOCODING_API_KEY": extra.get("googleGeocodeKey"),
        "HERE_API_KEY": extra.get("hereTrafficKey") or extra.get("hereApiKey"),
        "GOOGLE_MAPS_API_KEY": extra.get("googleMapsKey"),
    }
    r = gql('query { app { byFullName(fullName: "%s") { id '
            'environmentVariables { name } } } }' % NEW_APP)
    app = ((r.get("data") or {}).get("app") or {}).get("byFullName") or {}
    if not app.get("id"):
        print("ERROR: new app lookup failed:", json.dumps(r)[:400])
        sys.exit(1)
    existing = {v["name"] for v in (app.get("environmentVariables") or [])}
    print("new app id ok; existing vars:", sorted(existing))

    mutation = (
        'mutation($appId: ID!, $input: CreateEnvironmentVariableInput!) { '
        'environmentVariable { createEnvironmentVariableForApp(appId: $appId, '
        'environmentVariableData: $input) { id name } } }')
    for name, value in mapping.items():
        if not value:
            print(f"SKIP {name}: empty in #113 config")
            continue
        if name in existing:
            print(f"SKIP {name}: already on new project (len {len(value)} source)")
            continue
        r2 = gql(mutation, {
            "appId": app["id"],
            "input": {
                "name": name,
                "value": value,
                "visibility": "SECRET",
                "environments": ["PRODUCTION", "PREVIEW", "DEVELOPMENT"],
            },
        })
        created = (((r2.get("data") or {}).get("environmentVariable") or {})
                   .get("createEnvironmentVariableForApp"))
        if created:
            print(f"CREATED {name} (value length {len(value)})")
        else:
            print(f"ERROR creating {name}:", json.dumps(r2)[:400])
            sys.exit(1)
    print("TRANSFER DONE")


if __name__ == "__main__":
    main()
