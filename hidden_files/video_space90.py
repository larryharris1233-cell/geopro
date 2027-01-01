#!/usr/bin/env python3
"""SPACE TO 90 turn video (Dec 27, 2026) — Austin judges by
eye: a wide, gentle interstate-style turn rendered with
the REAL shipped split layers and the REAL follow-the-
leader geometry, the MOVED pivot as the tracking point.

Route (the GPS anchor's path): 30 m straight, a 110 m
radius left arc sweeping 50 deg, 30 m straight out —
about 156 m in ~9 s. The kingpin is derived from the
anchor exactly as app/(tabs)/map.tsx derives it
(pin = anchor advanced along the cab heading by
(kingpinFrac + slideFrac - 0.16) * rigM — the slide
included), and the trailer is stepped with
constants/geo's model (1 m jitter floor, 90 deg clamp)
replicated in a flat meter frame. Kingpin-to-axle
length L is the trailer's own and does not change.

Drawing: heading-up camera, pin anchored on screen,
whole rig in frame. The trailer layer is rotated about
its own kingpin landmark (which sits ON the moved pin)
by the model's trailer heading; the cab layer rides
with its kingpin landmark on the same pin. Trailer
under, cab over — the marker's order. An assertion
checks the drawn trailer axle landmark against the
model's axle position on sample frames.

Output: MP4 (H.264, yuv420p), 720x1280, 24 fps, ~9 s.

Run from the project root:
  python3 hidden_files/video_slide.py <workdir> [rig ...]
"""
import json
import math
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser(
    "~/workspace/goals/geopro-trucker-app/hidden_files/space90_work")
RIGS = sys.argv[2:] or ["white-car-hauler"]
HF = os.path.expanduser("~/workspace/goals/geopro-trucker-app/hidden_files")
SLIDE = json.load(open(os.path.join(HF, "space90_work/sweep-space90.json")))

RIG_M = 72 * 0.3048
AXLE_FRAC = 0.84
ANCHOR_FRAC = 0.16
FPS = 24
DUR_S = 9.0
SW = 32.0                      # world texture px per meter
FRAME_W, FRAME_H = 720, 1280
ANCHOR = (360, 430)            # pin position on screen


# ---------- flat-frame trailer model (geo.ts replica) --
def wrap180(d):
    return (d + 180.0) % 360.0 - 180.0


def bearing(a, b):
    return math.degrees(math.atan2(b[0] - a[0], b[1] - a[1])) % 360.0


def offset(p, brg, d):
    r = math.radians(brg)
    return (p[0] + d * math.sin(r), p[1] + d * math.cos(r))


def dist(a, b):
    return math.hypot(b[0] - a[0], b[1] - a[1])


def step_model(state, pin, L):
    if dist(state["pin"], pin) < 1.0:
        return state
    heading = bearing(state["axle"], pin)
    return {"axle": offset(pin, heading + 180.0, L),
            "heading": heading, "pin": pin}


def clamp_model(state, cab_h, L):
    delta = wrap180(state["heading"] - cab_h)
    if abs(delta) <= 90.0:
        return state
    heading = (cab_h + math.copysign(90.0, delta)) % 360.0
    return {"axle": offset(state["pin"], heading + 180.0, L),
            "heading": heading, "pin": state["pin"]}


# ---------- route --------------------------------------
def build_route():
    """Anchor path: list of (pos, heading) every ~0.25 m.
    30 m north, 110 m-radius left arc (50 deg), 30 m out."""
    pts = []
    # entry straight: (0,-30) -> (0,0), heading 0 (north)
    d = 0.0
    while d < 30.0:
        pts.append(((0.0, -30.0 + d), 0.0))
        d += 0.25
    # arc: center (-110, 0); point = C + 110*(sin th, cos th),
    # th from 90 deg down to 40 deg; heading = (-cos th, sin th)
    arc_len = 110.0 * math.radians(50.0)
    d = 0.0
    while d < arc_len:
        th = math.radians(90.0) - d / 110.0
        pos = (-110.0 + 110.0 * math.sin(th), 110.0 * math.cos(th))
        hd = math.degrees(math.atan2(-math.cos(th), math.sin(th))) % 360.0
        pts.append((pos, hd))
        d += 0.25
    # exit straight: heading 50 deg west of north
    hd = (0.0 - 50.0) % 360.0
    start = pts[-1][0]
    d = 0.25
    while d < 30.0:
        pts.append((offset(start, hd, d), hd))
        d += 0.25
    total = 30.0 + arc_len + 30.0
    return pts, total


# ---------- ground texture ------------------------------
X0, X1, Y0, Y1 = -160.0, 40.0, -60.0, 135.0


def tex_px(p):
    return ((p[0] - X0) * SW, (Y1 - p[1]) * SW)


def make_ground(route_pts):
    w = int((X1 - X0) * SW)
    h = int((Y1 - Y0) * SW)
    rng = np.random.default_rng(7)
    small = rng.random((h // 24 + 2, w // 24 + 2)).astype(np.float32)
    base = np.array(Image.fromarray(
        (small * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC),
        dtype=np.float32) / 255.0
    v = 0.72 + base * 0.20
    fine = rng.random((h, w)).astype(np.float32) * 0.05
    v = v + fine
    img = np.zeros((h, w, 3), dtype=np.uint8)
    img[:, :, 0] = np.clip(v * 168, 0, 255)
    img[:, :, 1] = np.clip(v * 148, 0, 255)
    img[:, :, 2] = np.clip(v * 108, 0, 255)
    tex = Image.fromarray(img, "RGB").convert("RGBA")
    # road ribbon along the anchor path, extended past
    # both ends so the rig never sits past the road's
    # beginning (its tail hangs ~15 m behind the anchor)
    ext = []
    p0, hd0 = route_pts[0]
    for dback in range(45, 0, -1):
        ext.append((offset(p0, hd0 + 180.0, float(dback)), hd0))
    ext.extend(route_pts)
    plast, hdlast = route_pts[-1]
    for dfwd in range(1, 46):
        ext.append((offset(plast, hdlast, float(dfwd)), hdlast))
    dr = ImageDraw.Draw(tex)
    line = [tex_px(p) for p, _ in ext[::4]]
    dr.line(line, fill=(96, 96, 100, 255), width=int(7.4 * SW),
            joint="curve")
    # centerline dashes
    acc = 0.0
    prev = ext[0][0]
    dash_on = True
    seg = []
    for p, _ in ext:
        acc += dist(prev, p)
        prev = p
        if acc >= 3.0:
            if dash_on and len(seg) > 1:
                dr.line([tex_px(q) for q in seg],
                        fill=(210, 200, 150, 255), width=5)
            seg = []
            acc = 0.0
            dash_on = not dash_on
        seg.append(p)
    return tex


# ---------- per-rig run ---------------------------------
def render_rig(make, tex, route_pts, total_len):
    e = SLIDE[make]
    w, h = e["art_size"]
    pin_x, pin_y = e["kingpin"]
    slide_px = e["slidePx"]
    pin_frac = pin_y / h
    slide_frac = slide_px / h
    L = (AXLE_FRAC - pin_frac) * RIG_M
    pin_off = (pin_frac + slide_frac - ANCHOR_FRAC) * RIG_M

    cab = Image.open(os.path.join(
        ROOT, "assets/trucks/split", f"top-{make}-cab.png")).convert("RGBA")
    trl = Image.open(os.path.join(
        ROOT, "assets/trucks/split", f"top-{make}-trailer.png")).convert("RGBA")
    frm = Image.open(os.path.join(
        ROOT, "assets/trucks/split", f"top-{make}-frame.png")).convert("RGBA")
    f = SW * RIG_M / h
    cab_s = cab.resize((round(w * f), round(h * f)), Image.LANCZOS)
    trl_s = trl.resize((round(w * f), round(h * f)), Image.LANCZOS)
    frm_s = frm.resize((round(w * f), round(h * f)), Image.LANCZOS)
    lm_cab = (pin_x * f, pin_y * f)
    lm_trl = (pin_x * f, pin_y * f)

    # trailer canvas: landmark pinned at (400, 150)
    CV = 820
    LM = (400, 150)
    trl_canvas = Image.new("RGBA", (CV, CV), (0, 0, 0, 0))
    trl_canvas.alpha_composite(
        trl_s, (round(LM[0] - lm_trl[0]), round(LM[1] - lm_trl[1])))

    # simulate: state at each route sample
    states = []
    pin0 = offset(route_pts[0][0], route_pts[0][1], pin_off)
    st = {"axle": offset(pin0, route_pts[0][1] + 180.0, L),
          "heading": route_pts[0][1], "pin": pin0}
    states.append(st)
    for pos, hd in route_pts[1:]:
        pin = offset(pos, hd, pin_off)
        st = step_model(st, pin, L)
        st = clamp_model(st, hd, L)
        states.append(st)

    n_frames = int(FPS * DUR_S)
    step_m = 0.25
    frames_dir = os.path.join(WORK, f"frames-{make}")
    os.makedirs(frames_dir, exist_ok=True)
    checked = []
    for i in range(n_frames):
        d = total_len * i / (n_frames - 1)
        k = min(int(d / step_m), len(route_pts) - 2)
        frac = (d - k * step_m) / step_m
        (p0, h0), (p1, h1) = route_pts[k], route_pts[k + 1]
        apos = (p0[0] + (p1[0] - p0[0]) * frac,
                p0[1] + (p1[1] - p0[1]) * frac)
        cab_h = (h0 + wrap180(h1 - h0) * frac) % 360.0
        pin = offset(apos, cab_h, pin_off)
        th0, th1 = states[k]["heading"], states[k + 1]["heading"]
        trl_h = (th0 + wrap180(th1 - th0) * frac) % 360.0

        # ground: crop around pin, rotate heading-up
        cx, cy = tex_px(pin)
        half = 880
        crop = tex.crop((int(cx - half), int(cy - half),
                         int(cx + half), int(cy + half)))
        crop = crop.rotate(cab_h, resample=Image.BICUBIC,
                           center=(half, half))
        frame = crop.crop((half - ANCHOR[0], half - ANCHOR[1],
                           half - ANCHOR[0] + FRAME_W,
                           half - ANCHOR[1] + FRAME_H)).convert("RGB")
        frame = frame.convert("RGBA")

        # frame: heading-up with the cab, its moved-pin
        # point on the anchor — drawn FIRST (under the
        # trailer, the marker's new order)
        frame.alpha_composite(
            frm_s, (round(ANCHOR[0] - lm_cab[0]),
                    round(ANCHOR[1] - (lm_cab[1] + slide_px * f))))
        # trailer: rotate canvas about its landmark
        delta = wrap180(trl_h - cab_h)
        rot = trl_canvas.rotate(-delta, resample=Image.BICUBIC,
                                center=LM)
        frame.alpha_composite(rot, (ANCHOR[0] - LM[0], ANCHOR[1] - LM[1]))
        # cab: heading-up, the moved pin (pin_y + slide
        # in cab-art coords) on the anchor
        frame.alpha_composite(
            cab_s, (round(ANCHOR[0] - lm_cab[0]),
                    round(ANCHOR[1] - (lm_cab[1] + slide_px * f))))

        # assertion on sample frames: drawn axle landmark
        # vs the model's axle, in screen coords
        if i in (0, n_frames // 2, n_frames - 1):
            axle = offset(pin, trl_h + 180.0, L)
            fwd = (math.sin(math.radians(cab_h)),
                   math.cos(math.radians(cab_h)))
            rgt = (math.cos(math.radians(cab_h)),
                   -math.sin(math.radians(cab_h)))
            vx, vy = axle[0] - pin[0], axle[1] - pin[1]
            sx = ANCHOR[0] + (vx * rgt[0] + vy * rgt[1]) * SW
            sy = ANCHOR[1] - (vx * fwd[0] + vy * fwd[1]) * SW
            # drawn: landmark + R(-delta) applied to the
            # art pin->axle vector (0, (AXLE_FRAC-pin_frac)*h*f)
            av = (0.0, (AXLE_FRAC - pin_frac) * h * f)
            a = math.radians(-delta)
            # PIL rotate(a) maps (0,1)->(sin a, cos a); the
            # full map is [[cos a, sin a], [-sin a, cos a]]
            dx = av[0] * math.cos(a) + av[1] * math.sin(a)
            dy = -av[0] * math.sin(a) + av[1] * math.cos(a)
            err = math.hypot(ANCHOR[0] + dx - sx, ANCHOR[1] + dy - sy)
            checked.append((i, round(err, 2)))

        dr = ImageDraw.Draw(frame)
        label = (f"{make} - SPACE TO 90 - fifth wheel slid "
                 f"{slide_px}px ({e['slidePctOfLength']}% of length)"
                 + ("" if e["zeroed"]
                    else " - DOES NOT fully clear"))
        dr.rectangle([8, FRAME_H - 34, 8 + 9 * len(label), FRAME_H - 10],
                     fill=(15, 15, 20))
        dr.text((14, FRAME_H - 28), label, fill=(255, 255, 120))
        frame.convert("RGB").save(
            os.path.join(frames_dir, f"frame_{i:03d}.png"))

    out = os.path.join(WORK, f"turn90-{make}.mp4")
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-framerate", str(FPS),
         "-i", os.path.join(frames_dir, "frame_%03d.png"),
         "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20",
         "-movflags", "+faststart", out], check=True)
    print(f"{make}: slide {slide_px}px, L {L:.2f} m, "
          f"axle-draw check (frame, err px): {checked} -> {out}")


def main():
    route_pts, total_len = build_route()
    tex = make_ground(route_pts)
    for make in RIGS:
        render_rig(make, tex, route_pts, total_len)


if __name__ == "__main__":
    main()
