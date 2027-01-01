# Exploratory: with candidate SPLIT fractions, rotate the
# cab unit +/-90 deg about the kingpin point over the
# trailer unit (real art alpha) and count opaque-on-opaque
# strike pixels deeper into the trailer than pin + joint
# margin (KP_OVERLAP) — i.e. cab body hitting trailer body,
# not the designed overhang at the pin.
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

for name in KP:
    im = Image.open(f'assets/trucks/top-{name}.png').convert('RGBA')
    a = np.array(im)[..., 3] > 40
    H, W = a.shape
    ys, xs = np.nonzero(a)
    cx = (xs.min() + xs.max()) / 2.0
    pin = np.array([cx, KP[name] * H])
    split_row = SPLIT[name] * H
    cab = a.copy(); cab[int(np.ceil(split_row)):, :] = False
    tra = a.copy(); tra[:int(np.floor(split_row)), :] = False
    band_row = (KP[name] + OVERLAP) * H  # trailer-frame rows deeper than this = body
    out = []
    for ang in (90, -90):
        # rotate cab mask about pin: build via affine on full canvas coords
        th = np.deg2rad(ang)
        # rotation about pin: p' = R (p - pin) + pin ; sample inverse
        yy, xx = np.mgrid[0:H, 0:W]
        dx = xx - pin[0]; dy = yy - pin[1]
        sx = pin[0] + np.cos(th) * dx + np.sin(th) * dy
        sy = pin[1] - np.sin(th) * dx + np.cos(th) * dy
        rot = ndimage.map_coordinates(cab.astype(np.float32), [sy, sx], order=0, mode='constant') > 0.5
        both = rot & tra
        rows = np.nonzero(both)[0]
        strike = int((rows > band_row).sum())
        out.append(f"{ang:+d}deg strike={strike} (band overlap={int(both.sum())-strike})")
    print(f"{name:18s} kp={KP[name]} split={SPLIT[name]}  " + "  ".join(out))
