#!/usr/bin/env python3
"""Patch pass for sweep_startover.py's first run: the
minimizer fallback for rigs with no zeroing setback read
worst35 through a shifted() that returned an empty mask
at dy=0, recording a bogus (0 px gap, 0 overlap). This
script recomputes ONLY those entries with the corrected
shifted(): the full gap ladder (8 px steps to the 10%
cap, 2 deg sampling), recording the minimizer (ties:
smaller gap) and the worst35 at the cap itself. All
other values in sweep-natural.json are untouched — they
were computed from the unshifted masks directly.

Run from the project root:
  python3 hidden_files/fix_minimizer_startover.py <workdir>
"""
import importlib.util
import json
import os
import sys

spec = importlib.util.spec_from_file_location(
    "sw", os.path.join(os.path.dirname(os.path.abspath(__file__)),
                       "sweep_startover.py"))
sw = importlib.util.module_from_spec(spec)
sys.argv = ["fix", sys.argv[1] if len(sys.argv) > 1 else "/tmp"]
spec.loader.exec_module(sw)

WORK = sys.argv[1]
path = os.path.join(WORK, "sweep-natural.json")
data = json.load(open(path))

for make, entry in data.items():
    so = entry.get("setbackOption") or {}
    if entry["worst35"] == 0 or so.get("zeroingGapPx") is not None:
        continue
    w, h = entry["art_size"]
    pin_x, pin_y = entry["kingpin"]
    cab_m = sw.load_mask(make, "cab")
    trl_m = sw.load_mask(make, "trailer")
    half = int(max(760, pin_y + 120))
    cap = int(0.10 * h)
    best = None
    at_cap = None
    g = 0
    while g <= cap:
        r = sw.sweep(cab_m, sw.shifted(trl_m, g), pin_x, pin_y,
                     half, 35.0, 2.0)
        wv = sw.worst_le(r, 35.0)
        if best is None or wv < best[1]:
            best = (g, wv)
        if g == cap - (cap % 8) or (cap % 8 == 0 and g == cap):
            at_cap = wv
        g += 8
    if cap % 8 != 0:
        r = sw.sweep(cab_m, sw.shifted(trl_m, cap), pin_x, pin_y,
                     half, 35.0, 2.0)
        at_cap = sw.worst_le(r, 35.0)
        if at_cap < best[1]:
            best = (cap, at_cap)
    so["minimizerGapPx"] = best[0]
    so["minimizerWorst35"] = best[1]
    so["worst35AtCap"] = at_cap
    so["minimizerNote"] = ("corrected in the patch pass — the "
                            "first run's minimizer read an empty "
                            "mask at gap 0 (shifted() bug); ladder "
                            "at 2 deg sampling, 8 px steps")
    entry["setbackOption"] = so
    print(make, "minimizer", best, "atCap", at_cap)

with open(path, "w") as f:
    json.dump(data, f, indent=1)
print("patched", path)
