#!/usr/bin/env python3
"""Dec 16, 2026 sweep (Austin's order): finish the owed truck-stop
tiles from the Build #66/#67 pass and sweep rest areas nationally.

Truck stops: the 27 tiles listed as failed in refresh66-summary.json
are re-fetched with the SAME query and merge rules as
refresh_truckstops66.py (OSM-id match, or within 0.15 mi under a
matching name), plus Build #76 name hygiene: bay/pump/island/dock/
lane/scale labels and bare fuel labels ("Diesel", "Truck Fuel")
are never used as names — brand tag if truthful, else "Truck stop".
No existing record is altered or removed; coordinates of existing
records are never touched.

Rest areas: highway=rest_area over the same 60-tile CONUS grid.
Rest areas are NOT in any bundled dataset today — the app fetches
them live from Overpass (constants/poi.ts, category 'rest'). This
pass stages them as data/restAreas.json in the bundled record
style so a future build CAN bundle them; wiring the app to read
the bundle is a code change, out of scope here (see the report).

Rate limits: 6 s between requests, retries alternate endpoints
with 20/60/120 s backoff; 4 consecutive fully-failed tiles =
hard stop with partial progress checkpointed and reported.
Checkpoint: hidden_files/sweep2026-progress.json (resumable:
rerun the script and it skips finished tiles).
"""
import json
import math
import re
import sys
import time
import urllib.request
import urllib.error
import urllib.parse
from collections import Counter

ROOT = "/home/hatch/workspace/trucker-app/geopro"
STOPS_PATH = f"{ROOT}/data/truckStops.json"
REST_PATH = f"{ROOT}/data/restAreas.json"
PROGRESS_PATH = f"{ROOT}/hidden_files/sweep2026-progress.json"
SUMMARY_PATH = f"{ROOT}/hidden_files/sweep2026-summary.json"
OLD_SUMMARY = f"{ROOT}/hidden_files/refresh66-summary.json"

ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]
UA = {"User-Agent": "HammerLaneCo-sweep2026/1.0 (OSM truck stop + rest area completeness)"}

sys.path.insert(0, f"{ROOT}/hidden_files")
from refresh_truckstops66 import CHAINS, STATE_BOXES, chain_for, state_for, hav_mi  # noqa: E402

JUNK_NAME = re.compile(
    r"^(bay|pump|island|dock|lane|scale|fuel\s*island|diesel|truck\s*fuel|fuel|gas|car\s*wash)\s*\d*$",
    re.I,
)


def clean_name(tags):
    name = (tags.get("name") or "").strip()
    brand = (tags.get("brand") or "").strip()
    if name and not JUNK_NAME.match(name):
        return name
    if brand and not JUNK_NAME.match(brand):
        return brand
    return "Truck stop"


def post_overpass(ql, client_timeout):
    body = ("data=" + urllib.parse.quote(ql)).encode()
    last_err = None
    for attempt, backoff in enumerate((0, 20, 60, 120)):
        if backoff:
            time.sleep(backoff)
        ep = ENDPOINTS[attempt % len(ENDPOINTS)]
        try:
            req = urllib.request.Request(ep, data=body, headers=UA)
            with urllib.request.urlopen(req, timeout=client_timeout) as resp:
                return json.loads(resp.read().decode()).get("elements", [])
        except Exception as e:  # noqa: BLE001
            last_err = e
            print(f"    attempt {attempt} via {ep}: {e}", flush=True)
    raise RuntimeError(str(last_err))


def truck_query(s, w, n, e):
    return f"""[out:json][timeout:240];
(
  nwr["amenity"="fuel"]["hgv"~"yes|designated"]({s},{w},{n},{e});
  nwr["amenity"="fuel"]["truck_fuel"="yes"]({s},{w},{n},{e});
  nwr["highway"="services"]({s},{w},{n},{e});
  nwr["amenity"="fuel"]["brand"~"Pilot|Flying J|Love's|Love|Loves|TravelCenters of America|Petro|Sapp Bros|Road Ranger",i]({s},{w},{n},{e});
  nwr["amenity"="fuel"]["name"~"truck stop|truck plaza|travel plaza|travel center|truckstop",i]({s},{w},{n},{e});
);
out center tags;"""


def rest_query(s, w, n, e):
    return f"""[out:json][timeout:120];
(
  nwr["highway"="rest_area"]({s},{w},{n},{e});
);
out center tags;"""


def all_tiles():
    tiles = []
    lat = 24.0
    while lat < 50.0:
        lng = -125.0
        while lng < -66.0:
            tiles.append((lat, lng, min(lat + 5.0, 50.0), min(lng + 6.0, -66.0)))
            lng += 6.0
        lat += 5.0
    return tiles


def main():
    with open(OLD_SUMMARY) as f:
        owed = json.load(f)["failedTiles"]
    with open(STOPS_PATH) as f:
        stops = json.load(f)

    progress = {}
    try:
        with open(PROGRESS_PATH) as f:
            progress = json.load(f)
    except Exception:
        progress = {}
    progress.setdefault("truck", {})
    progress.setdefault("rest", {})

    def save_progress():
        with open(PROGRESS_PATH, "w") as f:
            json.dump(progress, f)

    tiles_by_key = {f"{t[0]},{t[1]}": t for t in all_tiles()}

    # ---- Phase 1: owed truck-stop tiles -------------------------------
    consec_fail = 0
    truck_done, truck_failed = [], []
    for key in owed:
        if key in progress["truck"]:
            truck_done.append(key)
            continue
        s, w, n, e = tiles_by_key[key]
        print(f"truck tile {key} …", flush=True)
        try:
            els = post_overpass(truck_query(s, w, n, e), 300)
        except Exception as exc:  # noqa: BLE001
            print(f"truck tile {key} FAILED: {exc}", flush=True)
            truck_failed.append(key)
            consec_fail += 1
            if consec_fail >= 4:
                print("HARD STOP: 4 consecutive failed tiles", flush=True)
                save_progress()
                write_summary(stops, progress, truck_done, truck_failed, hard_stop=True)
                return
            continue
        consec_fail = 0
        progress["truck"][key] = els
        save_progress()
        truck_done.append(key)
        print(f"truck tile {key}: {len(els)} elements", flush=True)
        time.sleep(6)

    # ---- Phase 2: rest-area sweep, all 60 tiles -----------------------
    consec_fail = 0
    rest_done, rest_failed = [], []
    for key, (s, w, n, e) in tiles_by_key.items():
        if key in progress["rest"]:
            rest_done.append(key)
            continue
        print(f"rest tile {key} …", flush=True)
        try:
            els = post_overpass(rest_query(s, w, n, e), 180)
        except Exception as exc:  # noqa: BLE001
            print(f"rest tile {key} FAILED: {exc}", flush=True)
            rest_failed.append(key)
            consec_fail += 1
            if consec_fail >= 4:
                print("HARD STOP: 4 consecutive failed tiles", flush=True)
                save_progress()
                write_summary(stops, progress, truck_done, truck_failed,
                              rest_done, rest_failed, hard_stop=True)
                return
            continue
        consec_fail = 0
        progress["rest"][key] = els
        save_progress()
        rest_done.append(key)
        print(f"rest tile {key}: {len(els)} elements", flush=True)
        time.sleep(6)

    write_summary(stops, progress, truck_done, truck_failed, rest_done, rest_failed)


def write_summary(stops, progress, truck_done, truck_failed,
                  rest_done=None, rest_failed=None, hard_stop=False):
    # ---- Merge truck stops -------------------------------------------
    by_id = {}
    for s in stops:
        m = re.match(r"^ts-osm-([nwr])(\d+)$", s.get("id", ""))
        if m:
            by_id[(m.group(1), int(m.group(2)))] = s
    grid = {}
    for s in stops:
        k = (round(s["latitude"] * 20), round(s["longitude"] * 20))
        grid.setdefault(k, []).append(s)

    def already_bundled(kind, oid, lat, lng, name):
        if (kind, oid) in by_id:
            return "id"
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for s in grid.get((round(lat * 20) + dx, round(lng * 20) + dy), []):
                    if hav_mi(lat, lng, s["latitude"], s["longitude"]) <= 0.15:
                        sn = (s.get("name") or "").lower()
                        nn = (name or "").lower()
                        if sn and nn and (sn in nn or nn in sn or sn == "truck stop"):
                            return "proximity"
        return None

    found = {}
    for els in progress["truck"].values():
        for el in els:
            found[(el["type"][0], el["id"])] = el

    added, dup_id, dup_prox = [], 0, 0
    for (kind, oid), el in sorted(found.items()):
        tags = el.get("tags") or {}
        lat = el.get("lat") or (el.get("center") or {}).get("lat")
        lng = el.get("lon") or (el.get("center") or {}).get("lon")
        if lat is None or lng is None:
            continue
        name = clean_name(tags)
        why = already_bundled(kind, oid, float(lat), float(lng), name)
        if why == "id":
            dup_id += 1
            continue
        if why == "proximity":
            dup_prox += 1
            continue
        st = state_for(float(lat), float(lng), tags)
        if not st:
            continue
        amenities = ["diesel"]
        if (tags.get("hgv") in ("yes", "designated")
                or tags.get("truck_fuel") == "yes"
                or tags.get("capacity:truck") or tags.get("parking") == "yes"
                or tags.get("highway") == "services"):
            amenities.append("parking")
        rec = {
            "amenities": amenities,
            "chain": chain_for(name, tags.get("brand") or ""),
            "city": (tags.get("addr:city") or "").strip(),
            "exit": "",
            "id": f"ts-osm-{kind}{oid}",
            "interstate": "",
            "latitude": round(float(lat), 6),
            "longitude": round(float(lng), 6),
            "name": name,
            "phone": (tags.get("phone") or tags.get("contact:phone") or "").strip(),
            "state": st,
        }
        cap = tags.get("capacity:truck") or tags.get("capacity:hgv")
        if cap and re.match(r"^\d+$", str(cap)):
            rec["spots"] = int(cap)
        added.append(rec)

    merged = stops + added
    with open(STOPS_PATH, "w") as f:
        json.dump(merged, f, separators=(",", ":"), sort_keys=True)

    # ---- Build rest-area dataset --------------------------------------
    rfound = {}
    for els in progress.get("rest", {}).values():
        for el in els:
            rfound[(el["type"][0], el["id"])] = el
    rest_recs, rest_dup = [], 0
    for (kind, oid), el in sorted(rfound.items()):
        tags = el.get("tags") or {}
        lat = el.get("lat") or (el.get("center") or {}).get("lat")
        lng = el.get("lon") or (el.get("center") or {}).get("lon")
        if lat is None or lng is None:
            continue
        lat, lng = float(lat), float(lng)
        name = (tags.get("name") or "").strip()
        if not name or JUNK_NAME.match(name):
            name = "Rest area"
        # Proximity dedupe: same name within 0.03 mi = same place
        # mapped twice. Opposite-direction areas sit farther apart
        # than that in practice and stay separate records.
        dup = False
        for r in rest_recs:
            if r["name"] == name and hav_mi(lat, lng, r["latitude"], r["longitude"]) <= 0.03:
                dup = True
                break
        if dup:
            rest_dup += 1
            continue
        st = state_for(lat, lng, tags)
        if not st:
            continue
        rest_recs.append({
            "city": (tags.get("addr:city") or "").strip(),
            "id": f"ra-osm-{kind}{oid}",
            "latitude": round(lat, 6),
            "longitude": round(lng, 6),
            "name": name,
            "road": (tags.get("ref") or "").strip(),
            "state": st,
        })
    rest_recs.sort(key=lambda r: (r["state"], r["name"], r["latitude"]))
    with open(REST_PATH, "w") as f:
        json.dump(rest_recs, f, separators=(",", ":"), sort_keys=True)

    summary = {
        "hardStop": hard_stop,
        "truckTilesDone": truck_done,
        "truckTilesFailed": truck_failed,
        "restTilesDone": rest_done or [],
        "restTilesFailed": rest_failed or [],
        "truckElementsFound": len(found),
        "truckAdded": len(added),
        "truckDupById": dup_id,
        "truckDupByProximity": dup_prox,
        "truckTotalBefore": len(stops),
        "truckTotalAfter": len(merged),
        "truckAddedByState": dict(Counter(r["state"] for r in added).most_common()),
        "restElementsFound": len(rfound),
        "restRecords": len(rest_recs),
        "restDupProximity": rest_dup,
        "restByState": dict(Counter(r["state"] for r in rest_recs).most_common()),
        "restIN": [f"{r['name']} ({r['latitude']},{r['longitude']})"
                   for r in rest_recs if r["state"] == "IN"],
        "truckAddedInterstateCorridor": [
            f"{r['name']} — {r['city'] or ''} {r['state']} ({r['latitude']},{r['longitude']})"
            for r in added
            if r["state"] in ("IN", "IL", "KY", "OH", "MI", "PA", "NY", "WV")
        ][:60],
    }
    with open(SUMMARY_PATH, "w") as f:
        json.dump(summary, f, indent=1)
    print(json.dumps({k: v for k, v in summary.items()
                      if k not in ("truckTilesDone", "restTilesDone")}, indent=1), flush=True)


if __name__ == "__main__":
    main()
