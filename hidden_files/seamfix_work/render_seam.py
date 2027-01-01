# Before/after seam proof on the Car Hauler at 35 deg
# articulation, composited the way TruckMarker does it:
# trailer unit rotated about the pin first, cab unit on
# top, pins coincident. OLD = Fifth Wheel build (clip at
# the pin 0.16, symmetric overlap). NEW = seam fix (clip
# at the trailer front 0.12, cab ends AT the split, pin
# set back to 0.185).
import numpy as np
from PIL import Image

ART = Image.open('assets/trucks/top-car-hauler.png').convert('RGBA')
W, H = ART.size
ANG = 35.0

def unit(rows_from, rows_to):
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    clip = ART.crop((0, int(rows_from * H), W, int(rows_to * H)))
    layer.paste(clip, (0, int(rows_from * H)))
    return layer

def frame(kp, cab_to, tra_from):
    canvas = Image.new('RGBA', (1500, 1500), (38, 44, 49, 255))
    pin = (W / 2.0, kp * H)
    P = (750, 420)  # canvas pin point
    off = (P[0] - pin[0], P[1] - pin[1])
    tra = unit(tra_from, 1.0).rotate(-ANG, center=pin, resample=Image.BICUBIC)
    canvas.alpha_composite(tra, (int(off[0]), int(off[1])))
    canvas.alpha_composite(unit(0.0, cab_to), (int(off[0]), int(off[1])))
    return canvas

old = frame(0.16, 0.16 + 0.035, 0.16 - 0.035)
new = frame(0.185, 0.12, 0.12 - 0.035)
old.save('hidden_files/seamfix_work/seam-before-hauler.png')
new.save('hidden_files/seamfix_work/seam-after-hauler.png')
both = Image.new('RGBA', (3000, 1500), (38, 44, 49, 255))
both.alpha_composite(old, (0, 0)); both.alpha_composite(new, (1500, 0))
both.convert('RGB').save('hidden_files/seamfix_work/seam-before-after-hauler.png')
print('rendered')
