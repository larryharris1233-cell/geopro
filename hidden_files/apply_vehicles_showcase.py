#!/usr/bin/env python3
"""SHOWCASE step: splice the generated blocks (vehicles-
blocks.ts) into constants/vehicles.ts at fixed anchors.
Each splice asserts its anchor occurs exactly once.
"""
import re

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
SRC = f"{ROOT}/constants/vehicles.ts"
BLOCKS = f"{ROOT}/hidden_files/showcase_work/vehicles-blocks.ts"

raw = open(BLOCKS).read()
sections = {}
cur = None
for line in raw.splitlines():
    m = re.match(r"// ---- (.+) ----", line)
    if m:
        cur = m.group(1)
        sections[cur] = []
    elif cur:
        sections[cur].append(line)
sections = {k: "\n".join(v).strip("\n") for k, v in sections.items()}

ts = open(SRC).read()


def splice_after(anchor, insert):
    global ts
    assert ts.count(anchor) == 1, f"anchor count {ts.count(anchor)}: {anchor[:60]!r}"
    ts = ts.replace(anchor, anchor + "\n" + insert)


def splice_before(anchor, insert):
    global ts
    assert ts.count(anchor) == 1, f"anchor count {ts.count(anchor)}: {anchor[:60]!r}"
    ts = ts.replace(anchor, insert + "\n" + anchor)


# 1. TruckMake union — new keys before pacman.
splice_before("  | 'pacman';", sections["UNION"])
# 2. isTruckMake — new checks before the pacman check.
splice_before("    value === 'pacman'", sections["IS"])
# 3. TRUCK_MAKES — new entries before the Pac-Man comment block.
splice_before(
    "  // Pac-Man (Austin, Nov 19, 2026; kept Dec 8, 2026): swaps",
    "  // Showcase step (Dec 25, 2026): 25 new trucks join the\n"
    "  // lineup — Austin's five from his photos today first,\n"
    "  // then the 20-truck arsenal batch. Full names, never\n"
    "  // shortened (the showcase picker shows them whole).\n"
    + sections["TRUCK_MAKES"])
# 4. TRUCK_TOP_IMAGES — before the pacman line.
splice_before("  pacman: require('../assets/markers/pacman.png'),",
              sections["TRUCK_TOP_IMAGES"])
# 5. TRUCK_MIRROR_SPOTS — after the wrecker spot.
splice_after("  wrecker: { lx: 0.007, rx: 0.988, y: 0.144 },",
             sections["TRUCK_MIRROR_SPOTS"])
# 6. BOBTAIL_MIRROR_SPOTS — after the volvo-van spot.
splice_after("  'volvo-van': { lx: 0.112, rx: 0.888, y: 0.36 },",
             sections["BOBTAIL_MIRROR_SPOTS"])
# 7. BOBTAIL_TOP_IMAGES — after the volvo-van bobtail.
splice_after("  'volvo-van': require('../assets/trucks/bobtail-volvo-van.png'),",
             sections["BOBTAIL_TOP_IMAGES"])
# 8. TRUCK_LAMP_IMAGES — after the wrecker lamp.
splice_after("  wrecker: require('../assets/trucks/lamps/lamp-top-wrecker.png'),",
             sections["TRUCK_LAMP_IMAGES"])
# 9. BOBTAIL_LAMP_IMAGES — after its volvo-van line.
splice_after("  'volvo-van': require('../assets/trucks/lamps/lamp-bobtail-volvo-van.png'),",
             sections["BOBTAIL_LAMP_IMAGES"])
# 10. TRUCK_SEQ_LAMPS — entries before the table's closing,
# which sits right before the BOBTAIL_SEQ_LAMPS export.
splice_before("};\n\nexport const BOBTAIL_SEQ_LAMPS",
              sections["TRUCK_SEQ_LAMPS"])
# 11. BOBTAIL_SEQ_LAMPS — entries before its closing, right
# before the truckSeqLampImages doc comment.
splice_before("};\n\n/** The turning side's 3 sequential lamp layers",
              sections["BOBTAIL_SEQ_LAMPS"])

open(SRC, "w").write(ts)
print("spliced OK")
