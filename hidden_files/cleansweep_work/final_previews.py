#!/usr/bin/env python3
"""Clean Sweep: final per-rig overlay previews (post-edit) into
the goal hidden_files — art + edited hazard layer, plus a
lamp-only strip so the flash points read clearly."""
import os

from PIL import Image

ROOT = "/home/hatch/workspace/trucker-app/geopro-fresh"
TRUCKS = os.path.join(ROOT, "assets/trucks")
LAMPS = os.path.join(TRUCKS, "lamps")
OUT = ("/home/hatch/workspace/goals/geopro-trucker-app/"
       "hidden_files/cleansweep-previews")
os.makedirs(OUT, exist_ok=True)

TOPS = ['cascadia', 'volvo-red', 'teal-flatbed', 'log-truck',
        'green-tanker', 'car-hauler', 'purple-bulk', 'blue-doubles',
        'volvo-bw', 'ram-hotshot', 'pete-livestock', 'pete-grain',
        'volvo-van', 'rv', 'tour-bus', 'dump-truck', 'wrecker',
        'white-car-hauler']
BOBS = ['cascadia', 'volvo-red', 'teal-flatbed', 'log-truck',
        'green-tanker', 'car-hauler', 'purple-bulk', 'blue-doubles',
        'volvo-bw', 'ram-hotshot', 'pete-livestock', 'pete-grain',
        'volvo-van', 'white-car-hauler']

for kind, keys in (('top', TOPS), ('bobtail', BOBS)):
    for key in keys:
        name = f"{kind}-{key}"
        art = Image.open(
            os.path.join(TRUCKS, f"{name}.png")).convert('RGBA')
        lamp = Image.open(
            os.path.join(LAMPS, f"lamp-{name}.png")).convert('RGBA')
        w, h = art.size
        scale = 470.0 / w
        bg = Image.new('RGBA', (w, h), (16, 22, 34, 255))
        bg.alpha_composite(art)
        bg.alpha_composite(lamp)
        bg.convert('RGB').resize(
            (470, int(h * scale)), Image.LANCZOS).save(
            os.path.join(OUT, f"{name}.jpg"), quality=88)
        lk = Image.new('RGBA', (w, h), (0, 0, 0, 255))
        lk.alpha_composite(lamp)
        lk.convert('RGB').resize(
            (470, int(h * scale)), Image.LANCZOS).save(
            os.path.join(OUT, f"{name}-lamps.jpg"), quality=88)
        print(name, flush=True)
print("DONE")
