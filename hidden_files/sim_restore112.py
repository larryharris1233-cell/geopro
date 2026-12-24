#!/usr/bin/env python3
"""Build #112 (Item 11 follow-up): simulation of the #111 restore
fault Austin hit driving home Dec 24, 2026 (~3:34–4:00 AM CT),
and of the #112 cure.

Field readings (his screenshots): MI LEFT 84.4 before the app
close → 119.9 right after the restore → 130.4 → 143.2 → 146.7,
while his true remaining distance fell from ~87 to ~45 mi.

The mechanism this sim models is the one convicted by code
reading (handleNavFix in app/(tabs)/map.tsx):
  remainMi = distMi(truck, steps[idx+1].start) + sum(steps[idx+2:])
  advance  = only when distMi(truck, steps[idx+1].start) < 0.03
A step-start point ALREADY PASSED can never come back inside
0.03 mi, so a stale index (maneuver crossed while the app was
closed) strands the step for the rest of the trip and remainMi
CLIMBS ~1:1 with every mile driven away from the passed point.

The sim drives a straight 96.8-mi route (his Olathe → home plan)
with a plausible step pattern. The truck is at along = 12.4 mi
(remaining exactly 84.4, his pre-close reading) when the app
closes on step idx; it crosses the next step's start (13.2 mi)
while closed; the app reopens at along = 15.0 mi.

OLD = #111 rules (stored step trusted, 0.03-mi advance only).
NEW = #112 rules (restore re-anchors the step from the truck's
projected along-position; per-fix position catch-up steps a
stale index up whenever the accepted along-position is >0.05 mi
past the next step's start).

The sim does NOT reproduce the initial +35.5 jump to 119.9 —
that leg is attributed to a re-plan fired off the stale
geometry in the first minutes after the restore (the #112
restore also re-bases the reroute clock so the anchor settles
first). What the sim proves is the CLIMB signature and that the
new rules make the readout position-based and self-healing.
"""
import sys

TOTAL = 96.8
# Step lengths (mi) — long highway stretches, shorter near home.
LENS = [4.1, 3.3, 5.8, 2.6, 7.4, 1.9, 6.2, 4.7, 3.8, 8.1, 2.2, 5.5,
        4.4, 6.8, 3.1, 5.2, 4.9, 3.6, 2.8, 4.2, 3.9, 2.3]
scale = TOTAL / sum(LENS)
LENS = [round(l * scale, 3) for l in LENS]
LENS[-1] = round(LENS[-1] + (TOTAL - sum(LENS)), 3)
STARTS = []
acc = 0.0
for l in LENS:
    STARTS.append(acc)
    acc += l
N = len(LENS)


def step_containing(along):
    idx = 0
    for s in range(N):
        if STARTS[s] <= along:
            idx = s
        else:
            break
    return idx


def remain(idx, along):
    """The handleNavFix formula on a straight route, transcribed
    exactly: remainMi = d, then the loop adds steps[s].miles for
    s = idx+1 .. end (the loop starts at idx+1, not idx+2)."""
    if idx >= N - 1:
        return max(0.0, TOTAL - along)
    d = abs(along - STARTS[idx + 1])
    return d + sum(LENS[idx + 1:])


def drive(idx, along_from, along_to, new_rules, anchor_at_restore=False):
    """Step the truck in 0.25-mi fixes; return {along: remain}."""
    out = {}
    along = along_from
    if new_rules and anchor_at_restore:
        idx = step_containing(along)
    while along <= along_to + 1e-9:
        # remainMi is computed from the index at the top of the fix
        out[round(along, 2)] = remain(idx, along)
        # then the advance rules run (same fix, after the readout)
        if idx < N - 1:
            d = abs(along - STARTS[idx + 1])
            if new_rules and d >= 0.03 and along > STARTS[idx + 1] + 0.05:
                idx += 1  # #112 position catch-up (silent)
            elif d < 0.03:
                idx += 1  # the standing 0.03-mi advance
        along += 0.25
    return out


fails = []

# Pre-close state: truck at 12.4 mi, remaining exactly 84.4.
idx_close = step_containing(12.4)
pre = remain(idx_close, 12.4)
print(f"pre-close: idx={idx_close} remain={pre:.1f} (field: 84.4)")
if abs(pre - 84.4) > 1.5:
    fails.append("pre-close remain does not reproduce 84.4")

# The next step's start (13.2-ish) is crossed while the app is closed.
print(f"next step start after close point: {STARTS[idx_close + 1]:.1f} mi")

# OLD rules from the reopen (along 15.0) to along 51.8 (true remain 45.0).
old = drive(idx_close, 15.0, 51.8, new_rules=False)
old_first = old[15.0]
old_last = old[51.75]
climb = old_last - old_first
driven = 51.75 - 15.0
print(f"OLD: remain at reopen={old_first:.1f}, at true-remain-45 point={old_last:.1f}")
print(f"OLD: climb={climb:.1f} mi over {driven:.1f} mi driven (field: +26.8 over ~42 mi, ~1:1)")
if not (climb > 0.8 * driven):
    fails.append("OLD rules do not reproduce the climb")
if not (old_last > 45.0 + 20):
    fails.append("OLD rules do not reproduce the large overstatement")

# NEW rules: restore re-anchors from position; catch-up guards the rest.
new = drive(idx_close, 15.0, 51.8, new_rules=True, anchor_at_restore=True)
new_first = new[15.0]
new_last = new[51.75]
true_first = TOTAL - 15.0
true_last = TOTAL - 51.75
print(f"NEW: remain at reopen={new_first:.1f} (true {true_first:.1f}), at end={new_last:.1f} (true {true_last:.1f})")
if abs(new_first - true_first) > max(LENS) :
    fails.append("NEW remain at reopen is not position-based")
if abs(new_last - true_last) > 2.0:
    fails.append("NEW remain at true-45 point does not read ~45")
# NEW must never climb: no 5-mi window may gain more than 0.5 mi.
keys = sorted(new)
worst_gain = 0.0
for i, k in enumerate(keys):
    for k2 in keys[i + 1:]:
        if k2 - k <= 5.0:
            worst_gain = max(worst_gain, new[k2] - new[k])
print(f"NEW: worst 5-mi-window gain={worst_gain:.2f} mi (must be <= 0.5)")
if worst_gain > 0.5:
    fails.append("NEW rules still climb")

# NEW without the restore anchor (catch-up alone, e.g. a mid-trip
# fix gap): a stale index must still walk home within ~2 mi.
stale = drive(idx_close, 15.0, 20.0, new_rules=True, anchor_at_restore=False)
caught = stale[20.0]
print(f"NEW catch-up only: remain at along 20.0 = {caught:.1f} (true {TOTAL - 20.0:.1f})")
if abs(caught - (TOTAL - 20.0)) > 2.0:
    fails.append("catch-up alone does not heal a stale index")

if fails:
    print("SIM RESULT: FAIL")
    for f in fails:
        print("  -", f)
    sys.exit(1)
print("SIM RESULT: PASS — old rules climb ~1:1 (the field fault); "
      "new rules stay position-based and never climb")
