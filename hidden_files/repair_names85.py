#!/usr/bin/env python3
"""Build #85 (item 3): the 896 name repairs Austin approved
Dec 19, 2026. The Dec 18 sweep found 896 bundled records
named only "Truck stop" that shadow a named OSM element
nearby (the Joplin QuikTrip pattern: the named way was
dropped as a duplicate of the unnamed node). This pass puts
the real name (and brand -> chain) onto the bundled record
the app actually shows, per hidden_files/
sweep2026-12-18-shadowed.json, and retires the generic
node at the Joplin QuikTrip site (the forced manual
QuikTrip record stands there now).

Rules:
- Only a record whose current name is generic ('Truck stop'
  or empty) is renamed; a record already carrying a real
  name is skipped and logged.
- Duplicate targets (one pin shadowing two named elements)
  take the CLOSEST element's name.
- chain: the element's brand, normalized to the dataset's
  own spellings ('Sapp Bros.' -> 'Sapp Bros'); brandless
  entries fall back to a known-chain prefix match on the
  name, else the chain is left as-is.
- The Joplin generic node ts-osm-n12360628897 is removed
  AFTER repairs (it is itself one of the shadow targets).
Writes hidden_files/name-repairs85-log.json with every
applied/skipped change.
"""
import json
import os

ROOT = "/home/hatch/workspace/trucker-app/geopro"
DATA = os.path.join(ROOT, "data/truckStops.json")
SHADOWED = os.path.join(ROOT, "hidden_files/sweep2026-12-18-shadowed.json")
LOG = os.path.join(ROOT, "hidden_files/name-repairs85-log.json")
JOPLIN_GENERIC_ID = "ts-osm-n12360628897"

KNOWN_CHAINS = [
    "Love's", "Pilot", "Flying J", "QuikTrip", "Kwik Trip",
    "Petro", "TA", "Maverik", "Casey's", "Buc-ee's",
    "Sapp Bros", "Road Ranger",
]


def norm_chain(brand: str) -> str:
    b = (brand or "").strip()
    if b == "Sapp Bros.":
        return "Sapp Bros"
    return b


def chain_for(name: str, brand: str) -> str | None:
    b = norm_chain(brand)
    if b:
        return b
    for c in KNOWN_CHAINS:
        if name.startswith(c):
            return c
    return None


def main() -> None:
    stops = json.load(open(DATA))
    shadowed = json.load(open(SHADOWED))
    by_id = {s["id"]: s for s in stops}

    # Closest named element per target pin.
    best: dict[str, dict] = {}
    for e in shadowed:
        cur = best.get(e["shadowedBy"])
        if cur is None or e["distMi"] < cur["distMi"]:
            best[e["shadowedBy"]] = e

    applied, skipped = [], []
    for target_id, e in sorted(best.items()):
        rec = by_id.get(target_id)
        if rec is None:
            skipped.append({"id": target_id, "why": "target record not in bundle",
                            "name": e["name"]})
            continue
        cur_name = (rec.get("name") or "").strip()
        if cur_name and cur_name.lower() != "truck stop":
            skipped.append({"id": target_id, "why": f"already named {cur_name!r}",
                            "name": e["name"]})
            continue
        old_chain = rec.get("chain")
        rec["name"] = e["name"]
        ch = chain_for(e["name"], e.get("brand", ""))
        if ch:
            rec["chain"] = ch
        applied.append({"id": target_id, "name": e["name"],
                        "brand": e.get("brand", ""), "chain": rec.get("chain"),
                        "oldChain": old_chain, "element": e["element"],
                        "distMi": e["distMi"]})

    # Retire the Joplin generic node — the named manual
    # QuikTrip record stands at the site.
    before = len(stops)
    stops = [s for s in stops if s["id"] != JOPLIN_GENERIC_ID]
    joplin_removed = before - len(stops)

    with open(DATA, "w") as f:
        json.dump(stops, f, separators=(",", ":"), sort_keys=True)

    log = {
        "shadowedEntries": len(shadowed),
        "uniqueTargets": len(best),
        "applied": applied,
        "skipped": skipped,
        "joplinGenericRemoved": joplin_removed,
        "totalRecordsAfter": len(stops),
    }
    with open(LOG, "w") as f:
        json.dump(log, f, indent=1)
    print(f"applied={len(applied)} skipped={len(skipped)} "
          f"joplinRemoved={joplin_removed} totalAfter={len(stops)}")
    for s in skipped:
        print("SKIP:", s)


if __name__ == "__main__":
    main()
