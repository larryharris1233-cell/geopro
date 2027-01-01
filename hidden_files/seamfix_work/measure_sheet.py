# Ruled close-ups of each articulating rig's top 45% so the
# trailer-front (split) fraction can be read off the art by
# eye — same measure-by-eye discipline as the kingpin sheet.
from PIL import Image, ImageDraw
import os

RIGS = ['cascadia','volvo-red','teal-flatbed','log-truck','green-tanker',
        'car-hauler','purple-bulk','blue-doubles','volvo-bw','ram-hotshot',
        'pete-livestock','pete-grain','volvo-van','white-car-hauler']
KP = {'cascadia':0.19,'volvo-red':0.17,'teal-flatbed':0.19,'log-truck':0.17,
      'green-tanker':0.24,'car-hauler':0.16,'purple-bulk':0.18,'blue-doubles':0.17,
      'volvo-bw':0.20,'ram-hotshot':0.27,'pete-livestock':0.15,'pete-grain':0.17,
      'volvo-van':0.15,'white-car-hauler':0.14}

for batch in range(0, len(RIGS), 2):
    pair = RIGS[batch:batch+2]
    panels = []
    for name in pair:
        im = Image.open(f'assets/trucks/top-{name}.png').convert('RGBA')
        bg = Image.new('RGBA', im.size, (70,70,70,255))
        bg.alpha_composite(im)
        im = bg.convert('RGB')
        w, h = im.size
        crop_h = int(h * 0.45)
        im = im.crop((0, 0, w, crop_h))
        scale = 620 / w
        im = im.resize((620, int(crop_h * scale)))
        d = ImageDraw.Draw(im)
        H = im.height
        for i in range(0, 46):
            f = i / 100
            y = f / 0.45 * H
            if y >= H: break
            major = (i % 5 == 0)
            d.line([(0, y), (620, y)], fill=(255, 60, 60) if major else (255, 210, 60), width=2 if major else 1)
            if major:
                d.text((4, y + 1), f'{f:.2f}', fill=(255, 255, 0))
        # current kingpin line in cyan
        ky = KP[name] / 0.45 * H
        if ky < H:
            d.line([(0, ky), (620, ky)], fill=(0, 255, 255), width=3)
            d.text((520, ky + 2), f'KP {KP[name]}', fill=(0, 255, 255))
        d.text((8, 4), name, fill=(255, 255, 255))
        panels.append(im)
    W = sum(p.width for p in panels) + 10 * (len(panels) - 1)
    H = max(p.height for p in panels)
    sheet = Image.new('RGB', (W, H), (40, 40, 40))
    x = 0
    for p in panels:
        sheet.paste(p, (x, 0)); x += p.width + 10
    out = f'hidden_files/seamfix_work/sheet-{batch//2}.png'
    sheet.save(out)
    print(out, sheet.size)
