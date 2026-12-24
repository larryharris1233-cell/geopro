#!/usr/bin/env python3
"""Build #95 (item 3): assemble the re-measured lamp anchors
and render the verification sheets.

Every value below was read off the art itself in this session
(roofline band crops + visual grounding on annotated strips —
see measure_lights95.py and the #95 report). Conventions match
the consumers exactly:
- TRUCK cabFront / trailerRear / trailer2Rear: fractions of
  the piece canvas (MapLibre PieceLights94 + the Google twin
  generator both read them that way).
- BOBTAIL front / rear: fractions of the icon file's alpha
  bbox (PIL getbbox on the 1x file — the generator's own
  convention); the reads were taken as canvas fractions on
  the @3x file and are converted here.
- RIGID front / rear: 92x150 frame dp; the reads were taken
  as fractions of the master in assets/trucks and converted
  through the same contain-fit the rigid branch renders.

Outputs anchors95.json (the values that go into
constants/navOptions.ts) and verification sheets in
/tmp/art95/verify/ with glow stamps drawn at the FINAL
anchors — the per-vehicle visual check the item requires.
"""
import json
import math
import os

from PIL import Image, ImageDraw

REPO = "/home/hatch/workspace/trucker-app/geopro"
NAV = os.path.join(REPO, "assets/markers-nav")
TRUCKS = os.path.join(REPO, "assets/trucks")
OUT = "/tmp/art95/verify"
os.makedirs(OUT, exist_ok=True)

# ---- cab pieces: the roof clearance-marker row's outermost
# lamps (band-crop / grounding reads, this session).
CAB = {
    "cascadia": ([0.405, 0.318], [0.585, 0.318]),
    "volvo-red": ([0.412, 0.210], [0.556, 0.210]),
    "teal-flatbed": ([0.332, 0.535], [0.668, 0.535]),
    "log-truck": ([0.385, 0.397], [0.615, 0.397]),
    "green-tanker": ([0.436, 0.397], [0.558, 0.397]),
    "car-hauler": ([0.407, 0.181], [0.578, 0.181]),
    "purple-bulk": ([0.419, 0.189], [0.588, 0.189]),
    "blue-doubles": ([0.405, 0.660], [0.570, 0.660]),
    "volvo-bw": ([0.415, 0.331], [0.575, 0.331]),
    "ram-hotshot": ([0.419, 0.068], [0.600, 0.068]),
    "pete-livestock": ([0.425, 0.445], [0.575, 0.445]),
    "pete-grain": ([0.410, 0.428], [0.590, 0.428]),
    "volvo-van": ([0.435, 0.132], [0.586, 0.132]),
}
# ---- trailer pieces: taillight-cluster centers (grounding
# reads on the bottom strips, converted to canvas fractions).
TRAILER = {
    "cascadia": ([0.320, 0.852], [0.682, 0.852]),
    "volvo-red": ([0.294, 0.896], [0.695, 0.896]),
    "teal-flatbed": ([0.178, 0.768], [0.827, 0.767]),
    "log-truck": ([0.199, 0.812], [0.800, 0.812]),
    "green-tanker": ([0.215, 0.817], [0.790, 0.818]),
    "car-hauler": ([0.313, 0.930], [0.686, 0.929]),
    "purple-bulk": ([0.234, 0.842], [0.767, 0.842]),
    "blue-doubles": ([0.360, 0.948], [0.605, 0.948]),
    "volvo-bw": ([0.322, 0.871], [0.679, 0.871]),
    "ram-hotshot": ([0.075, 0.922], [0.928, 0.921]),
    "pete-livestock": ([0.282, 0.872], [0.710, 0.872]),
    "pete-grain": ([0.256, 0.837], [0.732, 0.837]),
    "volvo-van": ([0.256, 0.851], [0.749, 0.851]),
}
TRAILER2 = {
    "blue-doubles": ([0.317, 0.801], [0.680, 0.801]),
}
# ---- bobtail icons: CANVAS fractions as read; converted to
# bbox fractions below.
BOB_CANVAS = {
    "cascadia": {"front": ([0.237, 0.107], [0.764, 0.107]), "rear": ([0.440, 0.806], [0.560, 0.806])},
    "volvo-red": {"front": ([0.301, 0.137], [0.698, 0.137]), "rear": ([0.400, 0.777], [0.598, 0.777])},
    "teal-flatbed": {"front": ([0.325, 0.150], [0.674, 0.150]), "rear": ([0.102, 0.816], [0.898, 0.816])},
    "log-truck": {"front": ([0.238, 0.160], [0.762, 0.160]), "rear": ([0.119, 0.805], [0.881, 0.805])},
    # green-tanker front corrected on the marked visor crop:
    # seven fixtures span 0.222..0.702 (the grounding read had
    # landed on inner fixtures).
    "green-tanker": {"front": ([0.222, 0.114], [0.702, 0.114]), "rear": ([0.067, 0.808], [0.931, 0.808])},
    "car-hauler": {"front": ([0.236, 0.206], [0.766, 0.206]), "rear": ([0.078, 0.817], [0.918, 0.817])},
    "purple-bulk": {"front": ([0.210, 0.230], [0.832, 0.230]), "rear": ([0.065, 0.760], [0.930, 0.760])},
    "blue-doubles": {"front": ([0.262, 0.147], [0.736, 0.148]), "rear": ([0.067, 0.807], [0.933, 0.807])},
    "volvo-bw": {"front": ([0.251, 0.147], [0.748, 0.147]), "rear": ([0.173, 0.744], [0.827, 0.744])},
    # ram rear corrected on the rear crop: the vertical LED
    # taillights center at canvas y 0.518, not 0.561.
    "ram-hotshot": {"front": ([0.340, 0.173], [0.660, 0.173]), "rear": ([0.100, 0.518], [0.885, 0.518])},
    "pete-livestock": {"front": ([0.234, 0.267], [0.767, 0.267]), "rear": ([0.067, 0.678], [0.934, 0.678])},
    "pete-grain": {"front": ([0.288, 0.236], [0.711, 0.236]), "rear": ([0.078, 0.769], [0.921, 0.769])},
    "volvo-van": {"front": ([0.259, 0.313], [0.734, 0.312]), "rear": ([0.370, 0.734], [0.628, 0.734])},
}
# ---- rigid masters: CANVAS fractions as read; converted to
# frame dp below.
RIGID_CANVAS = {
    # rv + tour-bus front: the only front lamps are the small
    # inset corner markers — positions settled by direct pixel
    # measurement of the lit amber cores (the bus grounding
    # had found the REAR clearance row; an eyeballed crop
    # correction overshot to the body corners and was itself
    # corrected by the pixel read). rv rear verified on the
    # rear crop (vertical LED strips center 0.067/0.930 x,
    # 0.812 y — the grounding was right).
    "rv": {"front": ([0.183, 0.029], [0.803, 0.028]), "rear": ([0.068, 0.812], [0.925, 0.812])},
    "tour-bus": {"front": ([0.229, 0.037], [0.774, 0.038]), "rear": ([0.069, 0.860], [0.930, 0.860])},
    "dump-truck": {"front": ([0.311, 0.045], [0.687, 0.045]), "rear": ([0.089, 0.896], [0.911, 0.896])},
    "wrecker": {"front": ([0.247, 0.149], [0.738, 0.149]), "rear": ([0.130, 0.910], [0.868, 0.910])},
}

anchors = {"truck": {}, "bobtail": {}, "rigid": {}}
for make, pair in CAB.items():
    anchors["truck"].setdefault(make, {})["cabFront"] = {
        "l": pair[0], "r": pair[1]}
for make, pair in TRAILER.items():
    anchors["truck"].setdefault(make, {})["trailerRear"] = {
        "l": pair[0], "r": pair[1]}
for make, pair in TRAILER2.items():
    anchors["truck"].setdefault(make, {})["trailer2Rear"] = {
        "l": pair[0], "r": pair[1]}

for make, parts in BOB_CANVAS.items():
    p = os.path.join(NAV, f"bobtail-{make}.png")
    with Image.open(p) as im:
        bb = im.convert("RGBA").getbbox()
        W, H = im.size
    bx, by, bx2, by2 = bb
    bw, bh = bx2 - bx, by2 - by

    def conv(pt):
        return [round((pt[0] * W - bx) / bw, 4),
                round((pt[1] * H - by) / bh, 4)]

    anchors["bobtail"][make] = {
        k: {"l": conv(v[0]), "r": conv(v[1])} for k, v in parts.items()
    }

for make, parts in RIGID_CANVAS.items():
    p = os.path.join(TRUCKS, f"top-{make}.png")
    with Image.open(p) as im:
        W, H = im.size
    aspect = W / H
    art_w = min(92.0, 150.0 * aspect)
    art_h = art_w / aspect
    left = (92.0 - art_w) / 2.0
    top = (150.0 - art_h) / 2.0

    def conv(pt):
        return [round(left + pt[0] * art_w, 2),
                round(top + pt[1] * art_h, 2)]

    anchors["rigid"][make] = {
        k: {"l": conv(v[0]), "r": conv(v[1])} for k, v in parts.items()
    }

with open(os.path.join(REPO, "hidden_files/anchors95.json"), "w") as f:
    json.dump(anchors, f, indent=1)
print(json.dumps(anchors, indent=1))


# ---- verification sheets ------------------------------------
HEAD_RGB = (255, 206, 132)
TAIL_RGB = (255, 64, 52)


def stamp(img, cx, cy, diameter, rgb, peak=200):
    r = diameter / 2.0
    size = max(2, int(math.ceil(diameter)))
    s = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = s.load()
    for y in range(size):
        for x in range(size):
            d = math.hypot(x + 0.5 - r, y + 0.5 - r) / r
            if d >= 1.0:
                continue
            a = int(peak * (1.0 - d) ** 1.4)
            px[x, y] = (rgb[0], rgb[1], rgb[2], a)
    img.alpha_composite(s, (int(round(cx - r)), int(round(cy - r))))


def sheet(items, path, cols=4, cell_w=300):
    """items: list of (label, PIL image). Tiles into a sheet."""
    rows = math.ceil(len(items) / cols)
    cell_h = max(int(cell_w * im.height / im.width) for _, im in items)
    sheet_img = Image.new("RGB", (cols * cell_w, rows * (cell_h + 18)), (24, 26, 30))
    d = ImageDraw.Draw(sheet_img)
    for i, (label, im) in enumerate(items):
        cx = (i % cols) * cell_w
        cy = (i // cols) * (cell_h + 18)
        t = im.copy()
        t.thumbnail((cell_w, cell_h))
        sheet_img.paste(t, (cx, cy + 18))
        d.text((cx + 4, cy + 4), label, fill=(255, 255, 120))
    sheet_img.save(path)


def with_glows(src_path, pts, bg=(38, 41, 48, 255)):
    im = Image.open(src_path).convert("RGBA")
    W, H = im.size
    base = Image.new("RGBA", (W, H), bg)
    base.alpha_composite(im)
    for (fx, fy, dia, rgb) in pts:
        stamp(base, fx * W, fy * H, dia, rgb)
    return base.convert("RGB")


cab_items = []
for make, pair in CAB.items():
    p = os.path.join(NAV, f"{make}-cab@3x.png")
    with Image.open(p) as im:
        W = im.size[0]
    pts = [(pair[0][0], pair[0][1], 0.17 * W, HEAD_RGB),
           (pair[1][0], pair[1][1], 0.17 * W, HEAD_RGB)]
    cab_items.append((make + " cab", with_glows(p, pts)))
sheet(cab_items, os.path.join(OUT, "cabs.png"))

tr_items = []
for make, pair in TRAILER.items():
    p = os.path.join(NAV, f"{make}-trailer@3x.png")
    with Image.open(p) as im:
        W = im.size[0]
    pts = [(pair[0][0], pair[0][1], 0.145 * W, TAIL_RGB),
           (pair[1][0], pair[1][1], 0.145 * W, TAIL_RGB)]
    tr_items.append((make + " trailer", with_glows(p, pts)))
sheet(tr_items, os.path.join(OUT, "trailers.png"))

bob_items = []
for make in BOB_CANVAS:
    p = os.path.join(NAV, f"bobtail-{make}@3x.png")
    a = anchors["bobtail"][make]
    with Image.open(p) as im:
        bb = im.convert("RGBA").getbbox()
        W, H = im.size
    bx, by, bx2, by2 = bb
    bw, bh = bx2 - bx, by2 - by

    def to_canvas(pt):
        return [(bx + pt[0] * bw) / W, (by + pt[1] * bh) / H]

    fl, fr = to_canvas(a["front"]["l"]), to_canvas(a["front"]["r"])
    rl, rr = to_canvas(a["rear"]["l"]), to_canvas(a["rear"]["r"])
    pts = [(fl[0], fl[1], 0.17 * W, HEAD_RGB), (fr[0], fr[1], 0.17 * W, HEAD_RGB),
           (rl[0], rl[1], 0.15 * W, TAIL_RGB), (rr[0], rr[1], 0.15 * W, TAIL_RGB)]
    bob_items.append((make + " bobtail", with_glows(p, pts)))
sheet(bob_items, os.path.join(OUT, "bobtails.png"))

rig_items = []
for make in RIGID_CANVAS:
    p = os.path.join(TRUCKS, f"top-{make}.png")
    src = RIGID_CANVAS[make]
    pts = [(src["front"][0][0], src["front"][0][1], 60, HEAD_RGB),
           (src["front"][1][0], src["front"][1][1], 60, HEAD_RGB),
           (src["rear"][0][0], src["rear"][0][1], 55, TAIL_RGB),
           (src["rear"][1][0], src["rear"][1][1], 55, TAIL_RGB)]
    rig_items.append((make, with_glows(p, pts)))
sheet(rig_items, os.path.join(OUT, "rigids.png"), cols=2, cell_w=330)
print("sheets done")
