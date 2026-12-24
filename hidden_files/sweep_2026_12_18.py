#!/usr/bin/env python3
"""Dec 18, 2026 sweep (Austin's order): FRESH nationwide truck-stop
sweep + finish the 19 owed rest-area tiles.

Why: Austin passed a TA (TravelCenters of America) on I-40 near
Alma/Van Buren AR (exit 12 for I-49, ~35.528,-94.068) on Dec 18 that
the app did not show — believed newer and missing from our data.

Method: same tooling as the Dec 16 sweep (sweep_2026_12_16.py):
- Truck stops: the #66 query (amenity=fuel with hgv/truck_fuel,
  highway=services, major-brand regex, truck-stop name regex) over
  ALL 60 CONUS grid tiles, fresh (Dec 16 only re-fetched the 27
  tiles owed from #66; this run re-checks everything).
- Merge rules identical: OSM-id match, else within 0.15 mi under a
  matching name; Build #76 name hygiene (no bay/pump/island/dock/
  lane/scale or bare fuel labels — brand tag if truthful, else
  "Truck stop"). No existing record is altered or removed;
  coordinates of existing records are never touched.
- Additions get the polygon fix-up (Census point-in-polygon via
  sweep2026_fixup.fix_records) before staging — box-state is only
  a first pass, non-US additions are dropped.
- Rest areas: the 19 tiles still owed in sweep2026-progress.json
  (60-tile grid minus the 41 done) fetched with the same
  highway=rest_area query; candidate records deduped against the
  existing bundle by OSM id and by same-name within 0.03 mi
  (Dec rule), fix-up applied to additions only.
- "No longer resolve": bundled ts-osm-* ids whose coordinates fall
  inside a COMPLETED truck tile but which the fresh fetch did not
  return are collected, then bulk-checked against OSM with
  nwr(id:...) queries to split "deleted from OSM" vs "still in
  OSM but no longer matches the sweep query".

Data only: writes the refreshed data/truckStops.json and
data/restAreas.json in place (the December staging location) plus
dated checkpoint/summary files. No app code, no build, no
Firestore deploy. Pre-sweep copies of both data files are backed
up alongside the summary.

Rate limits (standing rule): 6 s between requests, retries rotate
endpoints with 20/60/120 s backoff; 4 consecutive fully-failed
tiles hard-stop the PHASE (the other phase still runs) with
progress checkpointed.
Checkpoint: hidden_files/sweep2026-12-18-progress.json (resumable).

Restart note (Dec 18 evening): the first launch completed 15
truck tiles, then large-tile responses kept truncating
(IncompleteRead at 40–130 KB) on every endpoint. The run was
restarted from its checkpoint with one transport tweak — requests
now send Accept-Encoding: gzip and decompress — same endpoints,
same queries, same pacing, same merge rules.
"""
import gzip
import io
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
PROGRESS_PATH = f"{ROOT}/hidden_files/sweep2026-12-18-progress.json"
SUMMARY_PATH = f"{ROOT}/hidden_files/sweep2026-12-18-summary.json"
OLD_PROGRESS = f"{ROOT}/hidden_files/sweep2026-progress.json"
BACKUP_STOPS = f"{ROOT}/hidden_files/truckStops.pre-sweep-2026-12-18.json"
BACKUP_REST = f"{ROOT}/hidden_files/restAreas.pre-sweep-2026-12-18.json"

ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]
UA = {"User-Agent": "HammerLaneCo-sweep2026/1.0 (OSM truck stop + rest area completeness)"}

sys.path.insert(0, f"{ROOT}/hidden_files")
from refresh_truckstops66 import CHAINS, STATE_BOXES, chain_for, state_for, hav_mi  # noqa: E402
from sweep2026_fixup import fix_records  # noqa: E402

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
            hdrs = dict(UA)
            hdrs["Accept-Encoding"] = "gzip"
            req = urllib.request.Request(ep, data=body, headers=hdrs)
            with urllib.request.urlopen(req, timeout=client_timeout) as resp:
                raw = resp.read()
                if resp.headers.get("Content-Encoding") == "gzip":
                    raw = gzip.GzipFile(fileobj=io.BytesIO(raw)).read()
                return json.loads(raw.decode()).get("elements", [])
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


def fetch_phase(progress, section, keys, tiles_by_key, query_fn, timeout, save):
    done, failed = [], []
    consec_fail = 0
    hard_stop = False
    for key in keys:
        if key in progress[section]:
            done.append(key)
            continue
        s, w, n, e = tiles_by_key[key]
        print(f"{section} tile {key} …", flush=True)
        try:
            els = post_overpass(query_fn(s, w, n, e), timeout)
        except Exception as exc:  # noqa: BLE001
            print(f"{section} tile {key} FAILED: {exc}", flush=True)
            failed.append(key)
            consec_fail += 1
            if consec_fail >= 4:
                print(f"HARD STOP ({section}): 4 consecutive failed tiles", flush=True)
                hard_stop = True
                save()
                break
            continue
        consec_fail = 0
        progress[section][key] = els
        save()
        done.append(key)
        print(f"{section} tile {key}: {len(els)} elements", flush=True)
        time.sleep(6)
    return done, failed, hard_stop


def main():
    with open(STOPS_PATH) as f:
        stops = json.load(f)
    with open(REST_PATH) as f:
        rest_existing = json.load(f)
    # Backups capture the pristine pre-sweep files on the FIRST
    # launch only — a resume rerun must not overwrite them with
    # already-merged data.
    import os
    if not os.path.exists(BACKUP_STOPS):
        with open(BACKUP_STOPS, "w") as f:
            json.dump(stops, f, separators=(",", ":"), sort_keys=True)
    if not os.path.exists(BACKUP_REST):
        with open(BACKUP_REST, "w") as f:
            json.dump(rest_existing, f, separators=(",", ":"), sort_keys=True)

    with open(OLD_PROGRESS) as f:
        old_progress = json.load(f)
    rest_done_before = set(old_progress.get("rest", {}).keys())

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

    tiles = all_tiles()
    tiles_by_key = {f"{t[0]},{t[1]}": t for t in tiles}
    all_keys = list(tiles_by_key.keys())
    rest_owed = [k for k in all_keys if k not in rest_done_before]
    print(f"truck tiles to fetch: {len(all_keys)}; rest owed tiles: {len(rest_owed)}: {rest_owed}", flush=True)

    # ---- Phase 1: fresh truck-stop sweep, all 60 tiles ---------------
    truck_done, truck_failed, truck_hard = fetch_phase(
        progress, "truck", all_keys, tiles_by_key, truck_query, 300, save_progress)

    # ---- Phase 2: the 19 owed rest-area tiles -------------------------
    rest_done, rest_failed, rest_hard = fetch_phase(
        progress, "rest", rest_owed, tiles_by_key, rest_query, 180, save_progress)

    write_summary(stops, rest_existing, progress, truck_done, truck_failed,
                  rest_done, rest_failed, truck_hard, rest_hard, tiles_by_key)


def write_summary(stops, rest_existing, progress, truck_done, truck_failed,
                  rest_done, rest_failed, truck_hard, rest_hard, tiles_by_key):
    # ---- Merge truck stops (Dec rules) -------------------------------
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

    added_raw, dup_id, dup_prox = [], 0, 0
    added_osm = []  # parallel OSM tag info for the report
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
        added_raw.append(rec)
        added_osm.append({
            "id": rec["id"], "brand": (tags.get("brand") or "").strip(),
            "ref": (tags.get("ref") or "").strip(),
            "osmHighway": tags.get("highway") or "", "osmAmenity": tags.get("amenity") or "",
        })

    kept_added, dropped_truck, corr_truck = fix_records(added_raw, "truck additions (Dec 18)")
    kept_ids = {r["id"] for r in kept_added}
    added_osm = [a for a in added_osm if a["id"] in kept_ids]

    # ---- Manual addition: Workman's TA Travel Center, Mulberry AR ----
    # The TA Austin passed on I-40 (exit 24, AR-215, Mulberry) on
    # Dec 18, 2026. Newly opened (Dec 2026); NOT in OSM as a TA —
    # the complex is mapped only as Phillips 66 / Valero car-fuel
    # ways (1083664900/1083664902/1083664903) with no hgv/truck_fuel/
    # services tagging, so no Overpass sweep can find it. Record
    # built from Austin's photo + location and the OSM fuel-cluster
    # centroid; pin is the complex's fuel-canopy position.
    manual = [{
        "amenities": ["diesel", "parking"],
        "chain": "TA",
        "city": "Mulberry",
        "exit": "Exit 24",
        "id": "ts-manual-workmans-ta-mulberry-ar",
        "interstate": "I-40",
        "latitude": 35.512906,
        "longitude": -94.114104,
        "name": "Workman's TA Travel Center",
        "phone": "",
        "state": "AR",
    }, {
        # QuikTrip, 6601 E 32nd St, Joplin MO (store 7061) — Austin's
        # Dec 18, 8:55 PM CT verification target. CONFIRMED in OSM as
        # way 1336363914 (highway=services, hgv=yes, brand QuikTrip)
        # and present in this sweep's own fetch of tile 34.0,-95.0.
        # The normal merge still rejects it: the bundle's record at
        # the site, ts-osm-n12360628897, came from an UNNAMED fuel
        # node (12360628897, the diesel island ~185 ft away) and got
        # the fallback name "Truck stop", and the December proximity
        # rule treats any element near a "Truck stop" record as a
        # duplicate — so the app shows an anonymous "Truck stop"
        # there and no QuikTrip (Austin: nearest QT shown 83 mi
        # away in OK while he sat at this one). FORCED past the
        # proximity guard on purpose; the generic node record is
        # NOT removed (December rule: existing records untouched) —
        # retiring it is a cleanup decision flagged in the report.
        "amenities": ["diesel", "parking"],
        "chain": "QuikTrip",
        "city": "Joplin",
        "exit": "",
        "id": "ts-manual-quiktrip-joplin-mo",
        "interstate": "",
        "latitude": 37.055342,
        "longitude": -94.423328,
        "name": "QuikTrip",
        "phone": "+1 417-626-8690",
        "state": "MO",
        "_force": True,
    }]
    existing_ids = {s["id"] for s in stops} | kept_ids
    manual = [m for m in manual
              if m["id"] not in existing_ids
              and (m.pop("_force", False)
                   or not any(hav_mi(m["latitude"], m["longitude"],
                                     s["latitude"], s["longitude"]) <= 0.15
                              for s in stops + kept_added))]
    kept_added = kept_added + manual
    merged = stops + kept_added
    with open(STOPS_PATH, "w") as f:
        json.dump(merged, f, separators=(",", ":"), sort_keys=True)

    # ---- "No longer resolve": bundled ids inside completed tiles -----
    completed = [tiles_by_key[k] for k in truck_done]
    def in_completed(lat, lng):
        return any(s <= lat < n and w <= lng < e for (s, w, n, e) in completed)
    missing = []
    for (kind, oid), s in sorted(by_id.items()):
        if (kind, oid) in found:
            continue
        if in_completed(s["latitude"], s["longitude"]):
            missing.append((kind, oid, s))
    print(f"bundled ids not returned by fresh fetch (in completed tiles): {len(missing)}", flush=True)

    still_exists, deleted = [], []
    by_kind = {}
    for kind, oid, s in missing:
        by_kind.setdefault(kind, []).append((oid, s))
    for kind, items in by_kind.items():
        type_name = {"n": "node", "w": "way", "r": "relation"}[kind]
        for i in range(0, len(items), 500):
            chunk = items[i:i + 500]
            ids = ",".join(str(o) for o, _ in chunk)
            ql = f"[out:json][timeout:120];{type_name}(id:{ids});out ids;"
            try:
                els = post_overpass(ql, 180)
            except Exception as exc:  # noqa: BLE001
                print(f"id-check chunk failed ({type_name} @{i}): {exc}", flush=True)
                continue
            alive = {el["id"] for el in els}
            for oid, s in chunk:
                (still_exists if oid in alive else deleted).append(
                    {"id": s["id"], "name": s["name"], "city": s["city"],
                     "state": s["state"], "latitude": s["latitude"],
                     "longitude": s["longitude"]})
            time.sleep(6)

    # ---- Rest-area additions from the owed tiles ----------------------
    rfound = {}
    for els in progress.get("rest", {}).values():
        for el in els:
            rfound[(el["type"][0], el["id"])] = el
    rest_by_id = {}
    for r in rest_existing:
        m = re.match(r"^ra-osm-([nwr])(\d+)$", r.get("id", ""))
        if m:
            rest_by_id[(m.group(1), int(m.group(2)))] = r
    rest_candidates, rest_dup_id, rest_dup_prox = [], 0, 0
    pool = list(rest_existing)  # dedupe additions against bundle + each other
    for (kind, oid), el in sorted(rfound.items()):
        tags = el.get("tags") or {}
        lat = el.get("lat") or (el.get("center") or {}).get("lat")
        lng = el.get("lon") or (el.get("center") or {}).get("lon")
        if lat is None or lng is None:
            continue
        lat, lng = float(lat), float(lng)
        if (kind, oid) in rest_by_id:
            rest_dup_id += 1
            continue
        name = (tags.get("name") or "").strip()
        if not name or JUNK_NAME.match(name):
            name = "Rest area"
        dup = False
        for r in pool:
            if r["name"] == name and hav_mi(lat, lng, r["latitude"], r["longitude"]) <= 0.03:
                dup = True
                break
        if dup:
            rest_dup_prox += 1
            continue
        st = state_for(lat, lng, tags)
        if not st:
            continue
        rec = {
            "city": (tags.get("addr:city") or "").strip(),
            "id": f"ra-osm-{kind}{oid}",
            "latitude": round(lat, 6),
            "longitude": round(lng, 6),
            "name": name,
            "road": (tags.get("ref") or "").strip(),
            "state": st,
        }
        rest_candidates.append(rec)
        pool.append(rec)
    kept_rest, dropped_rest, corr_rest = fix_records(rest_candidates, "rest additions (Dec 18)")
    merged_rest = rest_existing + kept_rest
    merged_rest.sort(key=lambda r: (r["state"], r["name"], r["latitude"]))
    with open(REST_PATH, "w") as f:
        json.dump(merged_rest, f, separators=(",", ":"), sort_keys=True)

    summary = {
        "date": "2026-12-18",
        "truckHardStop": truck_hard,
        "restHardStop": rest_hard,
        "truckTilesDone": truck_done,
        "truckTilesFailed": truck_failed,
        "restTilesDone": rest_done,
        "restTilesFailed": rest_failed,
        "truckElementsFound": len(found),
        "truckAddedPreFixup": len(added_raw),
        "truckAdded": len(kept_added),
        "truckAddedDroppedNonUS": [f"{r['name']} ({r['latitude']},{r['longitude']}) was '{r['state']}'" for r in dropped_truck],
        "truckAddedStateCorrected": corr_truck,
        "truckDupById": dup_id,
        "truckDupByProximity": dup_prox,
        "truckTotalBefore": len(stops),
        "truckTotalAfter": len(merged),
        "truckAddedByState": dict(Counter(r["state"] for r in kept_added).most_common()),
        "truckAddedRecords": [
            {**r, "osm": next((a for a in added_osm if a["id"] == r["id"]), {})}
            for r in kept_added
        ],
        "manualAdditions": manual,
        "noLongerResolveChecked": len(missing),
        "noLongerInOSM": deleted,
        "stillInOSMNotMatchingQuery": still_exists,
        "restElementsFound": len(rfound),
        "restAddedPreFixup": len(rest_candidates),
        "restAdded": len(kept_rest),
        "restAddedDroppedNonUS": [f"{r['name']} ({r['latitude']},{r['longitude']}) was '{r['state']}'" for r in dropped_rest],
        "restAddedStateCorrected": corr_rest,
        "restDupById": rest_dup_id,
        "restDupByProximity": rest_dup_prox,
        "restTotalBefore": len(rest_existing),
        "restTotalAfter": len(merged_rest),
        "restAddedByState": dict(Counter(r["state"] for r in kept_rest).most_common()),
        "restAddedRecords": kept_rest,
    }
    with open(SUMMARY_PATH, "w") as f:
        json.dump(summary, f, indent=1)
    print(json.dumps({k: v for k, v in summary.items()
                      if k not in ("truckTilesDone", "restTilesDone",
                                   "truckAddedRecords", "restAddedRecords",
                                   "noLongerInOSM", "stillInOSMNotMatchingQuery")},
                     indent=1), flush=True)
    print(f"noLongerInOSM: {len(deleted)}; stillInOSMNotMatchingQuery: {len(still_exists)}", flush=True)


if __name__ == "__main__":
    main()
