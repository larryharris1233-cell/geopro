#!/usr/bin/env python3
"""Sweep 2026 fix-up: state assignment by Census polygons.

The sweep merge reused refresh66's smallest-bounding-box state
heuristic, which mislabels border points (northern Kentucky came
out "IN") and lets Canadian points inside a US state's box (Ontario
service centres inside NY's box) into the set. This pass reassigns
the state of ONLY the records the Dec 16 sweep added (ids absent
from git HEAD's truckStops.json, and every restAreas.json record —
that file is entirely new), using the app's own Census polygons
(constants/usStates.ts, point-in-polygon):

- point inside a state polygon -> that state (corrects the field)
- point inside NO US polygon -> checked against a 25 km buffer of
  the box-assigned state's polygon (coarse 3-decimal polygons clip
  border/coast points); inside the buffer keeps the record with
  the box state, outside it the record is non-US and is dropped.

Pre-existing records are never touched. Outputs corrected files
plus hidden_files/sweep2026-fixup.json with the counts.
"""
import json
import math
import re
import subprocess

ROOT = "/home/hatch/workspace/trucker-app/geopro"


def load_polygons():
    src = open(f"{ROOT}/constants/usStates.ts").read()
    m = re.search(r"US_STATES[^=]*=\s*(\[.*\]);?\s*$", src, re.S)
    return json.loads(m.group(1))


STATES = load_polygons()


def point_in_ring(lng, lat, ring):
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if ((yi > lat) != (yj > lat)) and (
            lng < (xj - xi) * (lat - yi) / (yj - yi) + xi
        ):
            inside = not inside
        j = i
    return inside


def polygon_state(lng, lat):
    for st in STATES:
        for poly in st["polygons"]:
            # polygons: [ [ring, hole...], ... ] per interface
            if point_in_ring(lng, lat, poly[0]):
                if not any(point_in_ring(lng, lat, hole) for hole in poly[1:]):
                    return st["abbr"]
    return None


def dist_to_state_km(lng, lat, abbr):
    st = next(s for s in STATES if s["abbr"] == abbr)
    best = float("inf")
    coslat = math.cos(math.radians(lat))
    for poly in st["polygons"]:
        for ring in poly:
            for x, y in ring:
                d = math.hypot((x - lng) * 111.32 * coslat, (y - lat) * 110.57)
                if d < best:
                    best = d
    return best


def fix_records(records, label):
    kept, dropped, corrected = [], [], 0
    for r in records:
        true_state = polygon_state(r["longitude"], r["latitude"])
        if true_state:
            if r["state"] != true_state:
                corrected += 1
                r = {**r, "state": true_state}
            kept.append(r)
        elif r["state"] and dist_to_state_km(r["longitude"], r["latitude"], r["state"]) <= 25:
            kept.append(r)  # coarse-polygon clip; box state stands
        else:
            dropped.append(r)
    print(f"{label}: kept {len(kept)}, state-corrected {corrected}, dropped non-US {len(dropped)}")
    for r in dropped[:15]:
        print(f"  dropped: {r['name']} ({r['latitude']},{r['longitude']}) was '{r['state']}'")
    return kept, dropped, corrected


def main():
    head = subprocess.run(
        ["git", "show", "HEAD:data/truckStops.json"],
        cwd=ROOT, capture_output=True, text=True, check=True,
    ).stdout
    old_ids = {s["id"] for s in json.loads(head)}

    stops = json.load(open(f"{ROOT}/data/truckStops.json"))
    existing = [s for s in stops if s["id"] in old_ids]
    added = [s for s in stops if s["id"] not in old_ids]
    assert len(existing) + len(added) == len(stops)
    kept_added, dropped_truck, corr_truck = fix_records(added, "truck additions")
    merged = existing + kept_added
    with open(f"{ROOT}/data/truckStops.json", "w") as f:
        json.dump(merged, f, separators=(",", ":"), sort_keys=True)

    rest = json.load(open(f"{ROOT}/data/restAreas.json"))
    kept_rest, dropped_rest, corr_rest = fix_records(rest, "rest areas")
    kept_rest.sort(key=lambda r: (r["state"], r["name"], r["latitude"]))
    with open(f"{ROOT}/data/restAreas.json", "w") as f:
        json.dump(kept_rest, f, separators=(",", ":"), sort_keys=True)

    from collections import Counter
    out = {
        "truckAddedBeforeFixup": len(added),
        "truckAddedKept": len(kept_added),
        "truckDroppedNonUS": [f"{r['name']} ({r['latitude']},{r['longitude']})" for r in dropped_truck],
        "truckStateCorrected": corr_truck,
        "truckTotalAfter": len(merged),
        "truckAddedByState": dict(Counter(r["state"] for r in kept_added).most_common()),
        "restBeforeFixup": len(rest),
        "restKept": len(kept_rest),
        "restDroppedNonUS": [f"{r['name']} ({r['latitude']},{r['longitude']})" for r in dropped_rest],
        "restStateCorrected": corr_rest,
        "restByState": dict(Counter(r["state"] for r in kept_rest).most_common()),
        "restIN": [f"{r['name']} ({r['latitude']},{r['longitude']})"
                   for r in kept_rest if r["state"] == "IN"],
    }
    with open(f"{ROOT}/hidden_files/sweep2026-fixup.json", "w") as f:
        json.dump(out, f, indent=1)
    print(json.dumps({k: v for k, v in out.items() if not isinstance(v, list) or len(str(v)) < 400}, indent=1))


if __name__ == "__main__":
    main()
