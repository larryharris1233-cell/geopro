#!/usr/bin/env python3
"""Clean Sweep: native-width decision crops with numbered markers."""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
TRUCKS = os.path.join(ROOT, "assets/trucks")
LAMPS = os.path.join(TRUCKS, "lamps")
WORK = os.path.join(ROOT, "hidden_files/cleansweep_work")
QA = os.path.join(WORK, "qa")

with open(os.path.join(WORK, "blobs.json")) as f:
    BLOBS = json.load(f)

try:
    FONTS = ImageFont.truetype(
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 17)
except Exception:
    FONTS = ImageFont.load_default()


def crop(name, y0f, y1f, tag):
    art = Image.open(os.path.join(TRUCKS, f"{name}.png")).convert('RGBA')
    lamp = Image.open(
        os.path.join(LAMPS, f"lamp-{name}.png")).convert('RGBA')
    w, h = art.size
    bg = Image.new('RGBA', (w, h), (16, 22, 34, 255))
    bg.alpha_composite(art)
    bg.alpha_composite(lamp)
    y0, y1 = int(y0f * h), int(y1f * h)
    c = bg.crop((0, y0, w, y1)).convert('RGB')
    d = ImageDraw.Draw(c)
    for b in BLOBS[name]['blobs']:
        if y0 - 20 <= b['cy'] <= y1 + 20:
            x, y = b['cx'], b['cy'] - y0
            rr = max(8.0, b['r'])
            d.ellipse([x - rr, y - rr, x + rr, y + rr],
                      outline=(0, 255, 255), width=2)
            d.text((x + rr + 2, y - 8), str(b['id']),
                   fill=(0, 255, 255), font=FONTS)
    out = os.path.join(QA, f"crop-{tag}.jpg")
    c.save(out, quality=90)
    print(out, c.size)


if __name__ == '__main__':
    jobs = [
        ('top-cascadia', 0.76, 1.0, 'cascadia-rear'),
        ('top-volvo-red', 0.80, 1.0, 'volvo-red-rear'),
        ('top-teal-flatbed', 0.78, 1.0, 'flatbed-rear'),
        ('top-blue-doubles', 0.80, 1.0, 'doubles-rear'),
        ('top-log-truck', 0.55, 1.0, 'log-rear'),
        ('top-car-hauler', 0.0, 0.36, 'hauler-front'),
        ('top-car-hauler', 0.34, 0.68, 'hauler-mid'),
        ('top-car-hauler', 0.66, 1.0, 'hauler-rear'),
        ('top-white-car-hauler', 0.78, 1.0, 'whitehauler-rear'),
    ]
    for j in jobs:
        crop(*j)
