# Seam fix build checks (Dec 26, 2026).
#
# Source mode (default): proves the build's claims that
# can be proven off the phone —
#   1. NO asset changed: every truck asset byte-identical
#      to the Fifth Wheel build's pre-change manifest
#      (this build is a split/grouping/model fix; the
#      Clean Sweep lamp set and the defringed art are
#      hands-off).
#   2. Wiring: the articulation clamp + split clip + voice
#      persona resolver + Mile Keeper auto-start are in
#      the sources the way the report says, and the HELD
#      items (follow-zoom levels, pinch-hold) are
#      untouched.
#   3. The kingpin table audit: for every trailer rig,
#      pin = trailer front + the setback, and the
#      full-lock clearance (pin - split) x length -
#      width/2 is POSITIVE at the default 72 ft / 8.5 ft
#      profile — the cab's geometry clears the trailer
#      at a full 90 deg lock, both ways.
#   4. Raster report (printed, not gated per rig): the
#      drawn cab unit rotated +/-90 deg about the pin
#      over the trailer unit, counting drawn-on-drawn
#      pixels past the joint band — old geometry vs new.
#      The art is drawn ~5 m wide against a 2.6 m real
#      truck, so plan-view paint overlap at a full 90
#      deg lock cannot reach zero without redrawing the
#      art (forbidden — sizes/art held); what the fix
#      must do is cut it hard. Gated: the fleet total.
#      The hauler seam itself IS gated: the black car's
#      rows lie entirely below the split, so zero of its
#      pixels ride in the cab unit.
#
# APK mode (--apk <path>): the shipped bundle carries the
# fresh identity (applicationId / slug / name read out of
# the APK itself), every source truck asset is inside the
# APK, and every pixel-bearing asset in the APK is
# pixel-identical to its source file.
#
# Usage:
#   python3 hidden_files/check_seamfix.py
#   python3 hidden_files/check_seamfix.py --apk <path-to.apk>
# Exits 1 on the first failed gate.

import hashlib
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FAIL = []


def check(name, cond):
    print(('PASS' if cond else 'FAIL'), '-', name)
    if not cond:
        FAIL.append(name)


def md5(b):
    return hashlib.md5(b).hexdigest()


def read(p):
    return (ROOT / p).read_text()


# ---------------- source mode ----------------

def source_checks():
    manifest = {}
    for line in (ROOT / 'hidden_files/fifthwheel_work/trucks-md5-before.txt').read_text().splitlines():
        if line.strip():
            h, p = line.split(None, 1)
            manifest[p.strip()] = h

    # 1. no asset changed. Two baselines: the manifest is
    # the PRE-Fifth-Wheel census — the lamp tree, picker
    # and Pac-Man files (the hands-off set) must still
    # match it exactly, and the 32 driving arts the Fifth
    # Wheel build defringed must match the SHIPPED Fifth
    # Wheel state (git HEAD) — this build touches no
    # asset at all.
    import subprocess as sp
    driving = {p for p in manifest
               if '/top-' in p or '/bobtail-' in p}
    handsoff = [p for p, h in manifest.items()
                if p not in driving
                and (not (ROOT / p).exists() or md5((ROOT / p).read_bytes()) != h)]
    check(f'hands-off set byte-identical to the Clean Sweep census '
          f'({len(manifest) - len(driving)} files: lamps + picker + Pac-Man)',
          not handsoff)
    if handsoff:
        print('   changed:', handsoff[:8])
    dirty = sp.run(['git', 'status', '--porcelain', '--', 'assets/'],
                   cwd=ROOT, capture_output=True, text=True).stdout.strip()
    check('no asset differs from the shipped Fifth Wheel state (git HEAD)',
          dirty == '')
    if dirty:
        print('   git:', dirty[:400])

    geo = read('constants/geo.ts')
    veh = read('constants/vehicles.ts')
    mp = read('app/(tabs)/map.tsx')
    voice = read('constants/voice.ts')
    pick = read('constants/voicePick.ts')
    mm = read('constants/mileMath.ts')
    mk = read('constants/mileKeeper.ts')
    screen = read('app/mile-keeper.tsx')

    # 2. wiring
    check('geo carries the articulation hard stop (clamp + 90 deg)',
          'clampTrailerArticulation' in geo and 'MAX_ARTICULATION_DEG = 90' in geo)
    check('geo carries the full-lock clearance theorem', 'fullLockClearanceM' in geo)
    check('vehicles carries the split table + setback + helpers',
          'TRUCK_TRAILER_FRONT_FRAC' in veh and 'truckTrailerSplitFrac' in veh
          and 'KINGPIN_SETBACK_FRAC = 0.065' in veh)
    check('map applies the clamp in the parent fix step',
          'clampTrailerArticulation(t, bearing, trailerLenM)' in mp)
    check('map clips the cab unit AT the split (asymmetric overlap)',
          'unit === \'cab\' ? splitFrac : 1' in mp
          and 'splitFrac - KP_OVERLAP' in mp)
    check('HELD: follow-zoom levels untouched (lookahead steps + pull-back as shipped)',
          'speed < 3 ? 0.16 : speed < 35 ? 0.45 : speed < 55 ? 0.85 : 1.25' in mp
          and 'zoom -= Math.min(1.0, (artic - 6) / 50)' in mp)
    check('voice resolves through the persona module',
          'resolvePersonaSpeech' in voice and 'pitch: speech.pitch' in voice)
    check('voice: the old name-search (the bug) is gone',
          "includes(pick)" not in voice and "includes('patty')" not in voice)
    check('persona module carries four distinct pitch/rate profiles',
          pick.count('pitch:') >= 4 and 'patty' in pick and 'henry' in pick)
    check('mileMath: no running gate left in feedFix',
          'if (!t.running) continue' not in mm and 'setTrackerRunning' not in mm)
    check('mileKeeper: no Start/Stop action left', 'setTrackerRunningAction' not in mk)
    check('mile-keeper screen: no Start/Stop button left',
          'setTrackerRunningAction' not in screen and "'Stop' : 'Start'" not in screen)
    check('mile-keeper screen: auto-start note present',
          'Counting is automatic' in screen)

    # 3. kingpin table audit
    def table(name):
        body = re.search(name + r': Partial<Record<TruckMake, number>> = \{(.*?)\};',
                         veh, re.S).group(1)
        return {k: float(v) for k, v in
                re.findall(r"'?([\w-]+)'?:\s*([0-9.]+)", body)}

    front = table('TRUCK_TRAILER_FRONT_FRAC')
    pin = table('TRUCK_KINGPIN_FRAC')
    check('split and pin tables cover the same rigs',
          set(front) == set(pin) and len(front) == 14)
    rig_m = 72 * 0.3048
    width_m = 8.5 * 0.3048
    worst = None
    for rig in sorted(front):
        margin = (pin[rig] - front[rig]) * rig_m - width_m / 2
        ok = (abs((pin[rig] - front[rig]) - 0.065) < 0.001
              and front[rig] < pin[rig] < 0.84 and margin > 0)
        check(f'{rig}: pin = front + setback, full-lock clearance '
              f'{margin:+.2f} m > 0', ok)
        worst = margin if worst is None else min(worst, margin)
    print(f'   tightest full-lock clearance margin: {worst:+.2f} m')

    # 4. raster report
    raster_report(front, pin)


def raster_report(front, pin):
    import numpy as np
    from PIL import Image
    from scipy import ndimage

    OLD_PIN = {'cascadia': 0.19, 'volvo-red': 0.17, 'teal-flatbed': 0.19,
               'log-truck': 0.17, 'green-tanker': 0.24, 'car-hauler': 0.16,
               'purple-bulk': 0.18, 'blue-doubles': 0.17, 'volvo-bw': 0.20,
               'ram-hotshot': 0.27, 'pete-livestock': 0.15, 'pete-grain': 0.17,
               'volvo-van': 0.15, 'white-car-hauler': 0.14}
    OVERLAP = 0.035

    def strikes(a, kp, split, ang):
        H, W = a.shape
        ys, xs = np.nonzero(a)
        cx = (xs.min() + xs.max()) / 2.0
        pin_pt = np.array([cx, kp * H])
        cab = a.copy(); cab[int(np.ceil(split * H)):, :] = False
        tra = a.copy(); tra[:int(np.floor(split * H)), :] = False
        band_row = (kp + OVERLAP) * H
        th = np.deg2rad(ang)
        yy, xx = np.mgrid[0:H, 0:W]
        dx = xx - pin_pt[0]; dy = yy - pin_pt[1]
        sx = pin_pt[0] + np.cos(th) * dx + np.sin(th) * dy
        sy = pin_pt[1] - np.sin(th) * dx + np.cos(th) * dy
        rot = ndimage.map_coordinates(cab.astype(np.float32), [sy, sx],
                                      order=0, mode='constant') > 0.5
        rows = np.nonzero(rot & tra)[0]
        return int((rows > band_row).sum())

    print('   raster: drawn-on-drawn pixels past the joint band at +/-90 deg lock')
    tot_old = tot_new = 0
    for rig in sorted(front):
        a = np.array(Image.open(ROOT / f'assets/trucks/top-{rig}.png')
                     .convert('RGBA'))[..., 3] > 40
        old = max(strikes(a, OLD_PIN[rig], OLD_PIN[rig], 90),
                  strikes(a, OLD_PIN[rig], OLD_PIN[rig], -90))
        new = max(strikes(a, pin[rig], front[rig], 90),
                  strikes(a, pin[rig], front[rig], -90))
        tot_old += old; tot_new += new
        print(f'   {rig:18s} old {old:6d} -> new {new:6d}')
    print(f'   fleet total: {tot_old} -> {tot_new}')
    check('raster: fleet fold-over at full lock cut by the seam fix',
          tot_new < tot_old * 0.6)
    # The hauler seam gate: the black car (rows ~0.13-0.28
    # of the art) starts BELOW the split (0.12), so none of
    # it is in the cab unit by construction.
    check('car-hauler: split (0.12) sits ahead of the black car (~0.13)',
          front['car-hauler'] < 0.13)


# ---------------- APK mode ----------------

def _sig(data):
    import io
    from PIL import Image
    im = Image.open(io.BytesIO(data)).convert('RGBA')
    px = bytearray(im.tobytes())
    for i in range(0, len(px), 4):
        if px[i + 3] == 0:
            px[i] = px[i + 1] = px[i + 2] = 0
    return (im.size, hashlib.sha256(bytes(px)).hexdigest())


def apk_checks(apk_path):
    import os
    z = zipfile.ZipFile(apk_path)
    names = z.namelist()

    # Baked config, read from inside the APK.
    cfg_name = next((n for n in names if n.endswith('app.config')), None)
    check('baked app.config present', cfg_name is not None)
    if cfg_name:
        cfg = z.read(cfg_name).decode('utf-8', 'replace')
        for needle in ('com.geopro.app.fresh', 'geopro-fresh', 'Hammer Lane Fresh'):
            check(f'baked config carries {needle}', needle in cfg)

    # Pixel census: every source truck PNG matched inside
    # the APK by pixel hash (the standing 7 unreferenced
    # files are the only allowed absences — same census as
    # the Fifth Wheel build's APK check).
    apk_sigs = {}
    for n in names:
        if n.lower().endswith('.png'):
            try:
                apk_sigs.setdefault(_sig(z.read(n)), []).append(n)
            except Exception:
                pass
    UNREFERENCED = {
        'assets/trucks/nav-black.png', 'assets/trucks/nav-blue.png',
        'assets/trucks/nav-gold.png', 'assets/trucks/nav-red.png',
        'assets/trucks/nav-silver.png', 'assets/trucks/nav-white.png',
        'assets/trucks/picker-volvo-bw.png',
    }
    total = matched = 0
    misses = []
    base = ROOT / 'assets/trucks'
    for dirpath, _, files in os.walk(base):
        for f in sorted(files):
            if not f.endswith('.png'):
                continue
            total += 1
            s = _sig((Path(dirpath) / f).read_bytes())
            if s in apk_sigs:
                matched += 1
            else:
                misses.append(str((Path(dirpath) / f).relative_to(ROOT)))
    check(f'truck assets matched in APK {matched}/{total}',
          set(misses) == UNREFERENCED)
    if set(misses) != UNREFERENCED:
        print('   misses:', misses)

    # Bundle strings: the auto-start screen text is in,
    # the old Start-gated text is out. Hermes stores any
    # string containing a non-ASCII char (the note's em
    # dash) as UTF-16LE, so both encodings are searched.
    bundle_name = next((n for n in names
                        if n.endswith('.bundle') or n.endswith('.hbc')), None)
    check('JS bundle present', bundle_name is not None)
    if bundle_name:
        bundle = z.read(bundle_name)

        def carries(s):
            return s.encode() in bundle or s.encode('utf-16-le') in bundle

        check('bundle carries the auto-start note',
              carries('Counting is automatic'))
        check('bundle no longer carries the stopped-tracker note',
              not carries('tap Start and it counts'))


def main():
    if '--apk' in sys.argv:
        apk_checks(sys.argv[sys.argv.index('--apk') + 1])
    else:
        source_checks()
    if FAIL:
        print(f'\n{len(FAIL)} GATE(S) FAILED')
        sys.exit(1)
    print('\nALL GATES PASSED')


if __name__ == '__main__':
    main()
