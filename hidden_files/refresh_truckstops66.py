#!/usr/bin/env python3
"""Build #66, item 6: truck-stop data completeness pass.

Austin passed a long-established truck stop on I-49 / US-71 south of
Fort Smith, AR (Dec 14, 2026) that never appeared in the app. The
bundled set (data/truckStops.json, OSM-derived, 6,253 records) holds
only 92 Arkansas stops — visibly thin next to OK (271) / TX (708) —
so this pass re-asks OpenStreetMap, CONUS-wide in bbox tiles, for
every element that reads as a truck stop and is NOT already bundled:

  - amenity=fuel with hgv=yes/designated or truck_fuel=yes
  - highway=services (motorway service areas)
  - amenity=fuel whose brand/name is a known truck-stop chain
  - amenity=fuel whose name says truck stop / truck plaza /
    travel plaza / travel center

New elements are merged in the bundled record format (same fields,
same chain names, compact JSON, sorted keys like the current file).
An element is "already bundled" when its OSM id matches a bundled
ts-osm-* id, or when a bundled stop sits within 0.15 mi under a
matching name (the same-place test the #64 fuel split uses).

Nothing already bundled is removed or altered. The Casey's CAT-scale
set (data/caseysCatScales.json) and the #63 Casey's pruning are NOT
touched by this script.

Output: data/truckStops.json (merged), plus a summary JSON next to
this script: refresh66-summary.json.
"""
import json
import math
import re
import sys
import time
import urllib.request
import urllib.error
import urllib.parse

ROOT = "/home/hatch/workspace/trucker-app/geopro"
STOPS_PATH = f"{ROOT}/data/truckStops.json"
SUMMARY_PATH = f"{ROOT}/hidden_files/refresh66-summary.json"
PROGRESS_PATH = f"{ROOT}/hidden_files/refresh66-progress.json"

ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]
UA = {"User-Agent": "HammerLaneCo-build66-refresh/1.0 (OSM truck stop completeness)"}

CHAINS = [
    ("Pilot", re.compile(r"\bpilot\b", re.I)),
    ("Flying J", re.compile(r"flying\s*j", re.I)),
    ("Love's", re.compile(r"love'?s\b", re.I)),
    ("TA", re.compile(r"\bta\b.*(travel|truck)|\btravelcenters\b", re.I)),
    ("Petro", re.compile(r"\bpetro\b", re.I)),
    ("Sapp Bros", re.compile(r"sapp\s*bros", re.I)),
    ("QuikTrip", re.compile(r"quiktrip|\bqt\b", re.I)),
    ("Kwik Trip", re.compile(r"kwik\s*trip", re.I)),
    ("Maverik", re.compile(r"maverik", re.I)),
    ("Buc-ee's", re.compile(r"buc-?ee", re.I)),
    ("Casey's", re.compile(r"casey'?s", re.I)),
    ("Road Ranger", re.compile(r"road\s*ranger", re.I)),
]

# Rough state bounding boxes (lng/lat) for the state field when the
# element carries no addr:state. Smallest containing box wins, which
# resolves most border overlaps; the state field is display-only.
STATE_BOXES = {
    "AL": (-88.5, 30.1, -84.9, 35.1), "AK": (-170, 51, -130, 71.5),
    "AZ": (-114.9, 31.3, -109.0, 37.1), "AR": (-94.7, 33.0, -89.6, 36.6),
    "CA": (-124.5, 32.5, -114.1, 42.1), "CO": (-109.1, 36.9, -102.0, 41.1),
    "CT": (-73.8, 40.9, -71.8, 42.1), "DE": (-75.8, 38.4, -75.0, 39.9),
    "FL": (-87.7, 24.4, -79.8, 31.2), "GA": (-85.7, 30.3, -80.7, 35.1),
    "ID": (-117.3, 41.9, -111.0, 49.1), "IL": (-91.6, 36.9, -87.5, 42.6),
    "IN": (-88.2, 37.7, -84.8, 41.9), "IA": (-96.7, 40.3, -91.0, 43.6),
    "KS": (-102.1, 36.9, -94.6, 40.1), "KY": (-89.6, 36.6, -82.6, 39.2),
    "LA": (-94.1, 28.9, -88.9, 33.1), "ME": (-71.2, 43.0, -66.9, 47.6),
    "MD": (-79.6, 37.8, -75.0, 40.0), "MA": (-73.6, 41.2, -69.9, 42.9),
    "MI": (-90.6, 41.7, -82.4, 48.3), "MN": (-97.3, 43.4, -89.5, 49.4),
    "MS": (-91.7, 30.1, -88.1, 35.0), "MO": (-95.9, 35.9, -89.1, 40.7),
    "MT": (-116.1, 44.3, -104.0, 49.1), "NE": (-104.1, 39.9, -95.3, 43.1),
    "NV": (-120.1, 34.9, -114.0, 42.1), "NH": (-72.6, 42.7, -70.6, 45.4),
    "NJ": (-75.6, 38.9, -73.9, 41.4), "NM": (-109.1, 31.3, -103.0, 37.1),
    "NY": (-79.8, 40.4, -71.8, 45.1), "NC": (-84.4, 33.7, -75.4, 36.7),
    "ND": (-104.1, 45.9, -96.9, 49.1), "OH": (-85.0, 38.4, -80.5, 42.1),
    "OK": (-103.1, 33.6, -94.4, 37.1), "OR": (-124.6, 41.9, -116.5, 46.3),
    "PA": (-80.6, 39.7, -74.7, 42.3), "RI": (-71.9, 41.3, -71.1, 42.1),
    "SC": (-83.4, 32.0, -78.5, 35.3), "SD": (-104.1, 42.4, -96.4, 45.95),
    "TN": (-90.4, 34.9, -81.6, 36.7), "TX": (-106.7, 25.8, -93.5, 36.6),
    "UT": (-114.1, 36.9, -109.0, 42.1), "VT": (-73.5, 42.7, -71.4, 45.1),
    "VA": (-83.8, 36.5, -75.4, 39.6), "WA": (-124.8, 45.5, -116.9, 49.1),
    "WV": (-82.7, 37.2, -77.7, 40.7), "WI": (-93.0, 42.4, -86.8, 47.1),
    "WY": (-111.1, 40.9, -104.0, 45.1), "DC": (-77.2, 38.8, -76.9, 39.1),
}


def state_for(lat, lng, tags):
    st = (tags.get("addr:state") or "").strip().upper()
    if len(st) == 2 and st in STATE_BOXES:
        return st
    best, best_area = "", None
    for code, (w, s, e, n) in STATE_BOXES.items():
        if w <= lng <= e and s <= lat <= n:
            area = (e - w) * (n - s)
            if best_area is None or area < best_area:
                best, best_area = code, area
    return best


def chain_for(name, brand):
    text = f"{brand} {name}"
    for chain, rx in CHAINS:
        if rx.search(text):
            return chain
    return "Independent"


def hav_mi(a_lat, a_lng, b_lat, b_lng):
    p = math.pi / 180
    h = (math.sin((b_lat - a_lat) * p / 2) ** 2
         + math.cos(a_lat * p) * math.cos(b_lat * p)
         * math.sin((b_lng - a_lng) * p / 2) ** 2)
    return 3958.8 * 2 * math.asin(math.sqrt(h))


def fetch_tile(south, west, north, east):
    ql = f"""[out:json][timeout:240];
(
  nwr["amenity"="fuel"]["hgv"~"yes|designated"]({south},{west},{north},{east});
  nwr["amenity"="fuel"]["truck_fuel"="yes"]({south},{west},{north},{east});
  nwr["highway"="services"]({south},{west},{north},{east});
  nwr["amenity"="fuel"]["brand"~"Pilot|Flying J|Love's|Love|Loves|TravelCenters of America|Petro|Sapp Bros|Road Ranger",i]({south},{west},{north},{east});
  nwr["amenity"="fuel"]["name"~"truck stop|truck plaza|travel plaza|travel center|truckstop",i]({south},{west},{north},{east});
);
out center tags;"""
    body = ("data=" + urllib.parse.quote(ql)).encode()
    last_err = None
    for attempt in range(3):
        for ep in ENDPOINTS:
            try:
                req = urllib.request.Request(ep, data=body, headers=UA)
                with urllib.request.urlopen(req, timeout=300) as resp:
                    return json.loads(resp.read().decode()).get("elements", [])
            except Exception as e:  # noqa: BLE001
                last_err = e
                print(f"  tile {south},{west} attempt {attempt} via {ep}: {e}", flush=True)
                time.sleep(5)
    raise RuntimeError(f"tile {south},{west} failed: {last_err}")


def main():
    with open(STOPS_PATH) as f:
        stops = json.load(f)
    by_id = {}
    for s in stops:
        m = re.match(r"^ts-osm-([nwr])(\d+)$", s.get("id", ""))
        if m:
            by_id[(m.group(1), int(m.group(2)))] = s
    # Coarse spatial index of existing stops for the same-place test.
    grid = {}
    for s in stops:
        key = (round(s["latitude"] * 20), round(s["longitude"] * 20))
        grid.setdefault(key, []).append(s)

    def already_bundled(kind, oid, lat, lng, name):
        if (kind, oid) in by_id:
            return True
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for s in grid.get((round(lat * 20) + dx, round(lng * 20) + dy), []):
                    if hav_mi(lat, lng, s["latitude"], s["longitude"]) <= 0.15:
                        sn = (s.get("name") or "").lower()
                        nn = (name or "").lower()
                        if sn and nn and (sn in nn or nn in sn or sn == "truck stop"):
                            return True
        return False

    # CONUS tiles, 6 x 5 degrees. Order: the I-49 / US-71 corridor
    # tiles first (Austin's Dec 14 report), then the freight-dense
    # middle latitudes, then the rest — so a partial run still
    # covers the ground that matters most.
    tiles = []
    lat = 24.0
    while lat < 50.0:
        lng = -125.0
        while lng < -66.0:
            tiles.append((lat, lng, min(lat + 5.0, 50.0), min(lng + 6.0, -66.0)))
            lng += 6.0
        lat += 5.0

    def tile_rank(t):
        s, w = t[0], t[1]
        corridor = 34.0 <= s < 39.0 and -101.0 <= w < -89.0
        middle = 29.0 <= s < 44.0
        return (0 if corridor else 1 if middle else 2, s, w)

    tiles.sort(key=tile_rank)

    progress = {}
    if len(sys.argv) > 1 and sys.argv[1] == "resume":
        try:
            with open(PROGRESS_PATH) as f:
                progress = json.load(f)
        except Exception:
            progress = {}

    found = {}  # (kind, id) -> element
    failed_tiles = []
    for i, (s, w, n, e) in enumerate(tiles):
        key = f"{s},{w}"
        if key in progress:
            for el in progress[key]:
                found[(el["type"][0], el["id"])] = el
            continue
        if "merge" in sys.argv:
            # Merge-only mode: build from whatever the checkpoint
            # already holds; unfetched tiles are coverage gaps
            # named in the summary, fetched by a later resume.
            failed_tiles.append(key)
            continue
        try:
            els = fetch_tile(s, w, n, e)
        except Exception as exc:  # noqa: BLE001 — one bad tile must
            # not kill the whole pass; it stays OUT of the
            # checkpoint so a later resume retries it, and the
            # summary names it as a coverage gap.
            print(f"tile {key} FAILED, continuing: {exc}", flush=True)
            failed_tiles.append(key)
            continue
        progress[key] = els
        with open(PROGRESS_PATH, "w") as f:
            json.dump(progress, f)
        for el in els:
            found[(el["type"][0], el["id"])] = el
        print(f"tile {i + 1}/{len(tiles)} {key}: {len(els)} elements, total {len(found)}", flush=True)
        time.sleep(2)

    added = []
    skipped_dup = 0
    for (kind, oid), el in sorted(found.items()):
        tags = el.get("tags") or {}
        lat = el.get("lat") or (el.get("center") or {}).get("lat")
        lng = el.get("lon") or (el.get("center") or {}).get("lon")
        if lat is None or lng is None:
            continue
        name = (tags.get("name") or tags.get("brand") or "Truck stop").strip()
        if already_bundled(kind, oid, lat, lng, name):
            skipped_dup += 1
            continue
        st = state_for(float(lat), float(lng), tags)
        if not st:
            # Outside every US state box (Baja / Canada fringe
            # tiles) — the bundled set is US-only; skip it.
            continue
        amenities = ["diesel"]
        if (tags.get("hgv") in ("yes", "designated")
                or tags.get("truck_fuel") == "yes"
                or tags.get("capacity:truck") or tags.get("parking") == "yes"
                or el.get("type") and tags.get("highway") == "services"):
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

    from collections import Counter
    summary = {
        "failedTiles": failed_tiles,
        "elementsFound": len(found),
        "added": len(added),
        "skippedAsDuplicates": skipped_dup,
        "totalBefore": len(stops),
        "totalAfter": len(merged),
        "addedByState": dict(Counter(r["state"] for r in added).most_common()),
        "arAdded": [r["name"] for r in added if r["state"] == "AR"],
        "corridorAdded": [
            f"{r['name']} ({r['latitude']},{r['longitude']})"
            for r in added
            if 34.8 < r["latitude"] < 36.6 and -94.7 < r["longitude"] < -93.5
        ],
    }
    with open(SUMMARY_PATH, "w") as f:
        json.dump(summary, f, indent=1)
    print(json.dumps(summary, indent=1))


if __name__ == "__main__":
    main()
