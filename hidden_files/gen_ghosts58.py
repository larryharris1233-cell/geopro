#!/usr/bin/env python3
"""Build #58: generate the Pac-Man theme's four ghost sprites.

Drawn in code (PIL), like the smoke puff — classic arcade ghost
silhouette: domed head, straight sides, wavy skirt, two eyes
with pupils looking up (up-route). Emitted at two families:

- assets/markers/ghost-<name>.png        (MapLibre live view,
  rendered at 40x48 dp; PNG is 120x144 px for crispness)
- assets/markers-nav/ghost-<name>.png    (Google display icon,
  40x48 dp) plus @2x / @3x density twins, mirroring the
  existing markers-nav sets.

Colors are the arcade originals Austin named on the Dec 11
call: Clyde orange, Inky cyan-blue, Pinky pink, Blinky red.
"""
import os

from PIL import Image, ImageDraw

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SS = 4  # supersample factor

GHOSTS = {
    "clyde": (255, 184, 71),    # orange
    "inky": (0, 222, 255),      # cyan-blue
    "pinky": (255, 184, 255),   # pink
    "blinky": (255, 40, 40),    # red
}


def draw_ghost(body_rgb, w_dp=40, h_dp=48):
    """One ghost on a w_dp x h_dp canvas, supersampled."""
    w, h = w_dp * SS, h_dp * SS
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Body geometry (in supersampled px): margin 2dp each side.
    m = 2 * SS
    x0, x1 = m, w - m
    top = 2 * SS
    skirt_top = h - 10 * SS          # wavy skirt band height 8dp
    # Dome: full ellipse clipped to the top half.
    d.pieslice([x0, top, x1, top + (x1 - x0)], 180, 360,
               fill=body_rgb + (255,))
    # Straight sides down to the skirt.
    d.rectangle([x0, top + (x1 - x0) // 2, x1, skirt_top],
                fill=body_rgb + (255,))
    # Skirt: 4 triangular waves.
    feet = 4
    fw = (x1 - x0) / feet
    base = h - 2 * SS
    for i in range(feet):
        fx0 = x0 + i * fw
        fx1 = fx0 + fw
        d.polygon([(fx0, skirt_top), (fx1, skirt_top),
                   (fx1, base), (fx0 + fw / 2, base - 6 * SS),
                   (fx0, base)], fill=body_rgb + (255,))
    # Eyes: two white ovals with blue pupils, looking up.
    eye_w, eye_h = 7 * SS, 9 * SS
    cy = top + int((x1 - x0) * 0.30)
    for cx_frac in (0.34, 0.66):
        cx = x0 + (x1 - x0) * cx_frac
        d.ellipse([cx - eye_w / 2, cy - eye_h / 2,
                   cx + eye_w / 2, cy + eye_h / 2],
                  fill=(255, 255, 255, 255))
        pw, ph = 4 * SS, 5 * SS
        py = cy - eye_h * 0.22
        d.ellipse([cx - pw / 2, py - ph / 2, cx + pw / 2, py + ph / 2],
                  fill=(36, 36, 222, 255))
    return img.resize((w_dp * 3, h_dp * 3), Image.LANCZOS)


def main():
    markers = os.path.join(REPO, "assets", "markers")
    markers_nav = os.path.join(REPO, "assets", "markers-nav")
    for name, rgb in GHOSTS.items():
        hi = draw_ghost(rgb)  # 120x144 px
        hi.save(os.path.join(markers, f"ghost-{name}.png"))
        # Google density set: 40x48 dp at 1x/2x/3x.
        hi.resize((40, 48), Image.LANCZOS).save(
            os.path.join(markers_nav, f"ghost-{name}.png"))
        hi.resize((80, 96), Image.LANCZOS).save(
            os.path.join(markers_nav, f"ghost-{name}@2x.png"))
        hi.save(os.path.join(markers_nav, f"ghost-{name}@3x.png"))
        print("ghost", name, "ok")


if __name__ == "__main__":
    main()
