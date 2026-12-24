#!/usr/bin/env python3
"""Dec 18, 2026 sweep, phase 3 (Austin's added criterion, 5:40 PM CT):
highway adjacency for every bundled truck stop (and rest area).

The stops that matter are the ones right next to the highway a
driver is traveling on. For each record in the refreshed
data/truckStops.json (and data/restAreas.json), compute the
distance to the nearest Interstate / US-highway centerline in OSM
and the ref of that highway:

- geometry: per-tile (same 60-tile CONUS grid as the sweep)
  Overpass fetch of highway=motorway and highway=trunk ways, plus
  highway=primary ways whose ref is a US route; `out geom`.
  Checkpointed in sweep2026-12-18-highways.json (resumable).
- distance: point-to-segment minimum over the fetched polylines
  (spatial grid index, 3x3 cell neighborhood), in miles.
- class: "adjacent" <= 0.5 mi, "near" <= 2 mi, "off-highway" > 2 mi.

Output: hidden_files/sweep2026-12-18-highway-distance.json with a
per-record map {id: {ref, distanceMi, class}} plus summary counts
and the off-highway lists. Bundle record schemas are NOT changed —
this sidecar is what an app-side announcement rule would consume.

Known limits: distance is to the OSM centerline (a frontage-road
stop reads a few hundred feet); US routes tagged below trunk with
no US ref match in a tile would be missed; tiles that fail after
all retries leave their records unclassified (reported).
"""
import gzip
import io
import json
import math
import sys
import time
import urllib.request
import urllib.parse

ROOT = "/home/hatch/workspace/trucker-app/geopro"
STOPS_PATH = f"{ROOT}/data/truckStops.json"
REST_PATH = f"{ROOT}/data/restAreas.json"
HWY_PROGRESS = f"{ROOT}/hidden_files/sweep2026-12-18-highways.json"
OUT_PATH = f"{ROOT}/hidden_files/sweep2026-12-18-highway-distance.json"

ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]
UA = {"User-Agent": "HammerLaneCo-sweep2026/1.0 (OSM truck stop + rest area completeness)"}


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


def hwy_query(s, w, n, e):
    return f"""[out:json][timeout:240];
(
  way["highway"="motorway"]({s},{w},{n},{e});
  way["highway"="trunk"]({s},{w},{n},{e});
  way["highway"="primary"]["ref"~"^US[ -]"]({s},{w},{n},{e});
);
out geom tags;"""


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


def fetch_geometry():
    try:
        with open(HWY_PROGRESS) as f:
            progress = json.load(f)
    except Exception:
        progress = {}
    consec_fail = 0
    for (s, w, n, e) in all_tiles():
        key = f"{s},{w}"
        if key in progress:
            continue
        print(f"hwy tile {key} …", flush=True)
        try:
            els = post_overpass(hwy_query(s, w, n, e), 300)
        except Exception as exc:  # noqa: BLE001
            print(f"hwy tile {key} FAILED: {exc}", flush=True)
            consec_fail += 1
            if consec_fail >= 4:
                print("HARD STOP: 4 consecutive failed tiles", flush=True)
                break
            continue
        consec_fail = 0
        segs = []
        for el in els:
            geom = el.get("geometry") or []
            if len(geom) < 2:
                continue
            tags = el.get("tags") or {}
            ref = (tags.get("ref") or tags.get("name") or tags.get("highway") or "").strip()
            pts = [(round(p["lat"], 5), round(p["lon"], 5)) for p in geom]
            segs.append({"ref": ref, "pts": pts})
        progress[key] = segs
        with open(HWY_PROGRESS, "w") as f:
            json.dump(progress, f)
        print(f"hwy tile {key}: {len(segs)} ways", flush=True)
        time.sleep(6)
    return progress


CELL = 0.25  # degrees, spatial index cell


def build_index(progress):
    index = {}
    total_pts = 0
    for segs in progress.values():
        for seg in segs:
            pts = seg["pts"]
            total_pts += len(pts)
            # index the way under every cell its vertices touch;
            # queries search the 3x3 neighborhood, which covers any
            # segment long enough to matter at these cell sizes for
            # nearest-centerline purposes in practice (motorway/trunk
            # vertices are dense, a few hundred feet apart).
            cells = set()
            for (la, lo) in pts:
                cells.add((math.floor(la / CELL), math.floor(lo / CELL)))
            for c in cells:
                index.setdefault(c, []).append(seg)
    print(f"indexed segments from {total_pts} vertices", flush=True)
    return index


def seg_dist_mi(plat, plon, a, b):
    # equirectangular local projection, miles
    kx = 69.0 * math.cos(math.radians(plat))
    ky = 69.0
    ax, ay = (a[1] - plon) * kx, (a[0] - plat) * ky
    bx, by = (b[1] - plon) * kx, (b[0] - plat) * ky
    dx, dy = bx - ax, by - ay
    L2 = dx * dx + dy * dy
    if L2 == 0:
        return math.hypot(ax, ay)
    t = max(0.0, min(1.0, -(ax * dx + ay * dy) / L2))
    return math.hypot(ax + t * dx, ay + t * dy)


def nearest(index, lat, lon):
    ci, cj = math.floor(lat / CELL), math.floor(lon / CELL)
    seen = set()
    best, best_ref = float("inf"), ""
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            for seg in index.get((ci + di, cj + dj), []):
                if id(seg) in seen:
                    continue
                seen.add(id(seg))
                pts = seg["pts"]
                for i in range(len(pts) - 1):
                    d = seg_dist_mi(lat, lon, pts[i], pts[i + 1])
                    if d < best:
                        best, best_ref = d, seg["ref"]
    return best, best_ref


def classify(d):
    if d <= 0.5:
        return "adjacent"
    if d <= 2.0:
        return "near"
    return "off-highway"


def main():
    progress = fetch_geometry()
    tiles_done = len(progress)
    index = build_index(progress)
    out = {"tilesFetched": tiles_done, "records": {}, "restRecords": {}}
    from collections import Counter
    counts = Counter()
    off = []
    for path, key in ((STOPS_PATH, "records"), (REST_PATH, "restRecords")):
        with open(path) as f:
            recs = json.load(f)
        for r in recs:
            d, ref = nearest(index, r["latitude"], r["longitude"])
            if d == float("inf"):
                cls = "unknown"
            else:
                cls = classify(d)
            out[key][r["id"]] = {
                "ref": ref, "distanceMi": (None if d == float("inf") else round(d, 2)),
                "class": cls,
            }
            if key == "records":
                counts[cls] += 1
                if cls == "off-highway":
                    off.append({"id": r["id"], "name": r["name"], "city": r["city"],
                                "state": r["state"], "chain": r["chain"],
                                "distanceMi": round(d, 2), "nearestRef": ref,
                                "latitude": r["latitude"], "longitude": r["longitude"]})
    off.sort(key=lambda x: -x["distanceMi"])
    out["truckClassCounts"] = dict(counts)
    out["offHighwayTruckStops"] = off
    with open(OUT_PATH, "w") as f:
        json.dump(out, f, indent=1)
    print(json.dumps({"tilesFetched": tiles_done, "truckClassCounts": dict(counts),
                      "offHighwayCount": len(off)}, indent=1), flush=True)


if __name__ == "__main__":
    main()
