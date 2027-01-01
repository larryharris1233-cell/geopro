#!/usr/bin/env python3
"""OPTION E follow-model check (Dec 27, 2026).

What a moved pivot does to the follow-the-leader model
(constants/geo.ts stepTrailerModel +
clampTrailerArticulation, replicated exactly in a flat
meter frame — the same frame the test suite's own
meter conversions use).

The standard test turn (tests/trailer.test.ts): 60 m
straight, a 90 deg left turn at 25 m radius around
C=(60,25), 60 m straight out.

Three runs per rig:
  REF     — the test's own setup: the KINGPIN is driven
            along the route (baseline from the record).
  NATURAL — the app's real setup at natural hitch: the
            GPS anchor point (the 0.16-frac point of the
            rig) is driven along the route and the
            kingpin is derived from it exactly as
            app/(tabs)/map.tsx derives it:
            pin = offset(anchor, cabHeading,
                           (kingpinFrac - 0.16) * rigM).
  SLIDE   — same, with the pivot slid rearward by the
            rig's measured least slide: the pin offset
            grows by slideM; the kingpin-to-axle length L
            does NOT change (L is a property of the
            trailer; the slide moves where the trailer
            hitches, not the trailer).

Rig length: the default 72 ft profile (21.9456 m), the
profile the test suite uses. Slide px -> m via the art:
slideFrac = slidePx / artHeight; slideM = slideFrac *
rigM.

Reads slide_work/sweep-slide.json for the per-rig
least slide. Prints a table; the caller pastes the
numbers into the report.
"""
import json
import math
import os

HF = os.path.expanduser("~/workspace/goals/geopro-trucker-app/hidden_files")
SLIDE = json.load(open(os.path.join(HF, "slide_work/sweep-slide.json")))

RIG_M = 72 * 0.3048
AXLE_FRAC = 0.84
ANCHOR_FRAC = 0.16


def wrap180(d):
    return (d + 180.0) % 360.0 - 180.0


def bearing(a, b):
    return math.degrees(math.atan2(b[0] - a[0], b[1] - a[1])) % 360.0


def offset(p, brg_deg, d):
    r = math.radians(brg_deg)
    return (p[0] + d * math.sin(r), p[1] + d * math.cos(r))


def dist(a, b):
    return math.hypot(b[0] - a[0], b[1] - a[1])


def init_state(pin, cab_heading, L):
    return {"axle": offset(pin, cab_heading + 180.0, L),
            "heading": cab_heading % 360.0, "pin": pin}


def step(state, pin, L):
    if dist(state["pin"], pin) < 1.0:
        return state
    heading = bearing(state["axle"], pin)
    return {"axle": offset(pin, heading + 180.0, L),
            "heading": heading, "pin": pin}


def clamp(state, cab_heading, L):
    delta = wrap180(state["heading"] - cab_heading)
    if abs(delta) <= 90.0:
        return state
    heading = (cab_heading + math.copysign(90.0, delta)) % 360.0
    return {"axle": offset(state["pin"], heading + 180.0, L),
            "heading": heading, "pin": state["pin"]}


def route():
    pts = []
    for x in range(0, 61):
        pts.append((float(x), 0.0))
    arc_start = len(pts) - 1  # index of (60,0)
    for i in range(1, 46):
        t = i / 45.0
        pts.append((60 + 25 * math.sin(t * math.pi / 2),
                    25 - 25 * math.cos(t * math.pi / 2)))
    arc_end = len(pts) - 1
    for y in range(26, 86):
        pts.append((85.0, float(y)))
    return pts, arc_start, arc_end


C = (60.0, 25.0)


def run(pts, arc_start, arc_end, pin_of, L):
    """pin_of(i, cab_heading) -> kingpin point for path index i."""
    state = init_state(pin_of(0, 90.0), 90.0, L)
    peak = 0.0
    axle_min_r = math.inf
    pin_r_sum = 0.0
    pin_r_n = 0
    exit_artic = 0.0
    for i in range(1, len(pts)):
        cab_h = bearing(pts[i - 1], pts[i])
        pin = pin_of(i, cab_h)
        state = step(state, pin, L)
        state = clamp(state, cab_h, L)
        artic = abs(wrap180(state["heading"] - cab_h))
        if arc_start <= i <= arc_end:
            peak = max(peak, artic)
            axle_min_r = min(axle_min_r, dist(state["axle"], C))
            pin_r_sum += dist(pin, C)
            pin_r_n += 1
        if i == len(pts) - 1:
            exit_artic = artic
    return {
        "peakArticDeg": round(peak, 2),
        "axleMinRadiusM": round(axle_min_r, 2),
        "offTrackingVsRouteM": round(25.0 - axle_min_r, 2),
        "pinMeanRadiusM": round(pin_r_sum / pin_r_n, 2) if pin_r_n else None,
        "exitArticDeg": round(exit_artic, 2),
    }


def main():
    pts, arc_start, arc_end = route()
    for make in ("cascadia", "white-car-hauler"):
        e = SLIDE[make]
        w, h = e["art_size"]
        pin_frac = e["kingpin"][1] / h
        L = (AXLE_FRAC - pin_frac) * RIG_M
        slide_frac = e["slidePx"] / h
        slide_m = slide_frac * RIG_M

        ref = run(pts, arc_start, arc_end, lambda i, ch: pts[i], L)
        nat = run(pts, arc_start, arc_end,
                  lambda i, ch: offset(pts[i], ch, (pin_frac - ANCHOR_FRAC) * RIG_M), L)
        sld = run(pts, arc_start, arc_end,
                  lambda i, ch: offset(pts[i], ch, (pin_frac + slide_frac - ANCHOR_FRAC) * RIG_M), L)
        print(f"== {make}: pinFrac={pin_frac:.4f} L={L:.2f} m "
              f"slide={e['slidePx']} px = {slide_m:.2f} m "
              f"(zeroed={e['zeroedDrivingRange']})")
        for name, r in (("REF pin-driven", ref), ("NATURAL", nat), ("SLIDE", sld)):
            print(f"   {name:>15}: peak artic {r['peakArticDeg']} deg, "
                  f"axle min radius {r['axleMinRadiusM']} m, "
                  f"off-tracking vs 25 m route {r['offTrackingVsRouteM']} m, "
                  f"pin mean radius {r['pinMeanRadiusM']} m, "
                  f"exit artic {r['exitArticDeg']} deg")
        print(f"   DELTA slide-natural: off-tracking "
              f"{sld['offTrackingVsRouteM'] - nat['offTrackingVsRouteM']:+.2f} m, "
              f"peak artic {sld['peakArticDeg'] - nat['peakArticDeg']:+.2f} deg")


if __name__ == "__main__":
    main()
