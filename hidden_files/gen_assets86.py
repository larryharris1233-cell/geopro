#!/usr/bin/env python3
"""Build #86 assets: turn-signal click wav, headlight-glow sprite,
ground-shadow sprite. Generated programmatically (soft gradients /
synthesized click) — no AI art involved.

- assets/turn-cues/cue-signal-click.wav: 22050 Hz mono 16-bit like
  the other turn cues; a ~55 ms relay click (short noise tick +
  decaying 1.9 kHz ping), moderate amplitude — the app also sets
  the player volume low.
- assets/markers/headlight-glow.png: 276x120 (drawn 92x40 dp).
  Warm-white beam pool: brightest at bottom-center (at the truck's
  nose), widening and fading upward like headlights on pavement.
- assets/markers/ground-shadow.png: 300x480 (drawn ~100x160 dp).
  Soft black ellipse, gaussian falloff — a grounding shadow, NOT
  a silhouette (the #27 pad stays banned; this is Austin's
  Dec 19, 2026 approved soft ground shadow).
"""
import math
import os
import struct
import wave

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def gen_click() -> None:
    sr = 22050
    dur = 0.055
    n = int(sr * dur)
    frames = bytearray()
    for i in range(n):
        t = i / sr
        env = math.exp(-t * 160.0)
        ping = math.sin(2 * math.pi * 1900 * t) * math.exp(-t * 220.0)
        noise = ((i * 2654435761) % 2000 - 1000) / 1000.0
        v = 0.55 * env * noise + 0.35 * ping
        v = max(-1.0, min(1.0, v)) * 0.8
        frames += struct.pack("<h", int(v * 32767))
    path = os.path.join(ROOT, "assets/turn-cues/cue-signal-click.wav")
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(bytes(frames))
    print("wrote", path, os.path.getsize(path), "bytes")


def gen_glow() -> None:
    W, H = 276, 120
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = img.load()
    cx = W / 2.0
    for y in range(H):
        # v: 0 at top (far end of beam) -> 1 at bottom (at the nose)
        v = y / (H - 1)
        # beam half-width grows with distance from the truck (upward)
        half = (0.16 + 0.84 * (1.0 - v)) * (W / 2.0)
        for x in range(W):
            dx = abs(x - cx) / max(half, 1.0)
            if dx >= 1.0:
                continue
            lat = (1.0 - dx * dx) ** 1.5
            # intensity pools near the nose, fades far out
            inten = (0.25 + 0.75 * v * v) * lat
            a = int(150 * inten)
            if a > 0:
                px[x, y] = (255, 244, 205, a)
    path = os.path.join(ROOT, "assets/markers/headlight-glow.png")
    img.save(path)
    print("wrote", path, os.path.getsize(path), "bytes")


def gen_shadow() -> None:
    W, H = 300, 480
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = img.load()
    cx, cy = W / 2.0, H / 2.0
    rx, ry = W * 0.46, H * 0.47
    for y in range(H):
        for x in range(W):
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if d >= 1.0:
                continue
            a = int(120 * math.exp(-d * 2.6))
            if a > 0:
                px[x, y] = (0, 0, 0, a)
    path = os.path.join(ROOT, "assets/markers/ground-shadow.png")
    img.save(path)
    print("wrote", path, os.path.getsize(path), "bytes")


if __name__ == "__main__":
    gen_click()
    gen_glow()
    gen_shadow()
