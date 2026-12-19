#!/usr/bin/env python3
"""Build #67 (item 4): merge the verified weigh-station
candidates (hidden_files/weighstations67-candidates.json,
from states' published lists) into data/weighStations.json,
and generate the Firestore seed supplement for the new
stations.

Exclusions:
- The Cumberland Gap Tunnel record (ws id in the candidate
  file, KY-labeled, coordinates 36.6037,-83.6844 right on the
  KY/TN line) — dropped under Austin's standing no-Tennessee
  ruling; flagged in the child's notes and the checklist.
Nothing already bundled is removed or moved.
"""
import json

REPO = "/home/hatch/workspace/trucker-app/geopro"
SEED = "/home/hatch/workspace/trucker-app/firestore-seed"
PROJECT = "haulpro-510903"

with open(f"{REPO}/data/weighStations.json") as f:
    existing = json.load(f)
with open(f"{REPO}/hidden_files/weighstations67-candidates.json") as f:
    candidates = json.load(f)

existing_ids = {s["id"] for s in existing}
added, dropped = [], []
for s in candidates:
    if "Cumberland Gap" in s["name"]:
        dropped.append(s)
        continue
    assert s["id"] not in existing_ids, f"dup id {s['id']}"
    assert s["state"] != "TN", f"TN station slipped in: {s['name']}"
    added.append(s)

merged = existing + added
with open(f"{REPO}/data/weighStations.json", "w") as f:
    json.dump(merged, f, separators=(",", ":"), sort_keys=True)

writes = []
for s in added:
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
with open(f"{SEED}/batchWrite67.json", "w") as f:
    json.dump({"writes": writes}, f, indent=1)

from collections import Counter
print("existing:", len(existing))
print("added:", len(added), dict(Counter(s["state"] for s in added)))
print("dropped:", [(s["name"], s["id"]) for s in dropped])
print("total after merge:", len(merged))
print("seed writes:", len(writes))
