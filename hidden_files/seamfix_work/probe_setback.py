# How much kingpin setback (pin behind the trailer's front
# edge) makes the +/-90 deg strike vanish, per rig? And how
# big is the strike at driving angles (45/60 deg) with the
# CURRENT pin?
import numpy as np
from PIL import Image
from scipy import ndimage

KP = {'cascadia':0.19,'volvo-red':0.17,'teal-flatbed':0.19,'log-truck':0.17,
      'green-tanker':0.24,'car-hauler':0.16,'purple-bulk':0.18,'blue-doubles':0.17,
      'volvo-bw':0.20,'ram-hotshot':0.27,'pete-livestock':0.15,'pete-grain':0.17,
      'volvo-van':0.15,'white-car-hauler':0.14}
SPLIT = {'cascadia':0.19,'volvo-red':0.165,'teal-flatbed':0.145,'log-truck':0.13,
         'green-tanker':0.235,'car-hauler':0.12,'purple-bulk':0.18,'blue-doubles':0.135,
         'volvo-bw':0.21,'ram-hotshot':0.20,'pete-livestock':0.145,'pete-grain':0.145,
         'volvo-van':0.135,'white-car-hauler':0.13}
OVERLAP = 0.035

def strikes(a, kp, split, ang):
    H, W = a.shape
    ys, xs = np.nonzero(a)
    cx = (xs.min() + xs.max()) / 2.0
    pin = np.array([cx, kp * H])
    split_row = split * H
    cab = a.copy(); cab[int(np.ceil(split_row)):, :] = False
    tra = a.copy(); tra[:int(np.floor(split_row)), :] = False
    band_row = (kp + OVERLAP) * H
    th = np.deg2rad(ang)
    yy, xx = np.mgrid[0:H, 0:W]
    dx = xx - pin[0]; dy = yy - pin[1]
    sx = pin[0] + np.cos(th) * dx + np.sin(th) * dy
    sy = pin[1] - np.sin(th) * dx + np.cos(th) * dy
    rot = ndimage.map_coordinates(cab.astype(np.float32), [sy, sx], order=0, mode='constant') > 0.5
    both = rot & tra
    rows = np.nonzero(both)[0]
    return int((rows > band_row).sum())

for name in KP:
    a = np.array(Image.open(f'assets/trucks/top-{name}.png').convert('RGBA'))[..., 3] > 40
    s60 = max(strikes(a, KP[name], SPLIT[name], 60), strikes(a, KP[name], SPLIT[name], -60))
    line = [f"{name:18s} 60deg(cur pin)={s60:6d}"]
    for s in (0.04, 0.06, 0.08, 0.10, 0.12):
        kp2 = SPLIT[name] + s
        st = max(strikes(a, kp2, SPLIT[name], 90), strikes(a, kp2, SPLIT[name], -90))
        line.append(f"s={s:.2f}:{st:6d}")
    print("  ".join(line))
