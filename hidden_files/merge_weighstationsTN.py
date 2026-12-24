#!/usr/bin/env python3
"""Dec 15, 2026 addendum: add Tennessee weigh stations back in
(Austin reversed his Dec 12 'skip Tennessee' ruling).

Station EXISTENCE/route/mile-marker source: Tennessee Highway
Patrol's official scale-complex list
(https://www.tn.gov/safety/tnhp/cvemain/cv-scale-complexes.html)
— THP publishes NO coordinates. Coordinates: FHWA/USDOT BTS
National Transportation Atlas Database (NTAD) Truck Stop
Parking layer (the same official source as the 4 TN records
Build #57 added), features typed 'Weigh Scale Complex' whose
route+milepost match a THP-listed complex.

Dedupe (same rules as Build #67): drop if <= 0.5 mi from an
existing record; directional pairs >= 0.05 mi apart kept as
separate records. Nothing already bundled is removed or moved.

Also generates the Firestore seed supplement
(firestore-seed/batchWriteTN.json). NOTE: the seed covers
ALL 8 TN stations, not just the 4 new ones — ws-033..036
(the Build #57 TN stations) are in neither batchWrite.json
(32 writes, ws-001..032) nor batchWrite67.json (234 writes),
so without this they would never reach Firestore. batchWrite
updates are upserts by document name, so re-writing them is
harmless if they already exist server-side.
"""
import json, math

REPO = "/home/hatch/workspace/trucker-app/geopro"
SEED = "/home/hatch/workspace/trucker-app/firestore-seed"
PROJECT = "haulpro-510903"

def hav(a, b):
    R = 3958.8
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    dp = math.radians(b[0] - a[0])
    dl = math.radians(b[1] - a[1])
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))

with open(f"{REPO}/data/weighStations.json") as f:
    existing = json.load(f)
with open(f"{REPO}/hidden_files/weighstationsTN-candidates.json") as f:
    candidates = json.load(f)

existing_ids = {s["id"] for s in existing}
tn_before = [s for s in existing if s["state"] == "TN"]
added = []
for s in candidates:
    assert s["id"] not in existing_ids, f"dup id {s['id']}"
    assert s["state"] == "TN"
    # Tennessee bounding-box sanity check (same as #67).
    assert 34.9 < s["latitude"] < 36.7, s["name"]
    assert -90.4 < s["longitude"] < -81.6, s["name"]
    for e in existing:
        d = hav((s["latitude"], s["longitude"]), (e["latitude"], e["longitude"]))
        assert d > 0.5, f"{s['name']} too close to {e['id']} ({d:.3f} mi)"
    added.append(s)

merged = existing + added
with open(f"{REPO}/data/weighStations.json", "w") as f:
    json.dump(merged, f, separators=(",", ":"), sort_keys=True)

writes = []
tn_all = [s for s in merged if s["state"] == "TN"]
for s in tn_all:
    fields = {
        "id": {"stringValue": s["id"]},
        "name": {"stringValue": s["name"]},
        "interstate": {"stringValue": s["interstate"]},
        "state": {"stringValue": s["state"]},
        "latitude": {"doubleValue": s["latitude"]},
        "longitude": {"doubleValue": s["longitude"]},
        "status": {"stringValue": "unavailable"},
        "mileMarker": {"stringValue": s["mileMarker"]},
    }
    writes.append({
        "update": {
            "name": f"projects/{PROJECT}/databases/(default)/documents/stations/{s['id']}",
            "fields": fields,
        }
    })
with open(f"{SEED}/batchWriteTN.json", "w") as f:
    json.dump({"writes": writes}, f, indent=1)

print("existing total:", len(existing), "| TN before:", len(tn_before))
print("added:", [(s["id"], s["name"]) for s in added])
print("total after merge:", len(merged), "| TN after:", len(tn_before) + len(added))
print("seed writes (all TN):", len(writes))
