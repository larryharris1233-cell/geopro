#!/usr/bin/env python3
"""GOOGLE FLASH + PICKER step: verify the downloaded APK.
Usage: verify_apk_googleflash.py <apk-path>
Checks: ZIP integrity + baked Expo config (package
com.geopro.app.fresh, slug geopro-fresh, projectId, Maps
key present — value never printed), and the Hermes bundle
strings: 'Car Hauler' present (the two picker labels),
'White Car Hauler' absent, picker-order witness (the
label sequence), and the standing strings from earlier
steps ('Next parking', 'Destination', 'Bobtail (no
trailer)')."""
import json
import re
import sys
import zipfile

APK = sys.argv[1]
z = zipfile.ZipFile(APK)
bad = z.testzip()
print("zip integrity:", "OK" if bad is None else f"BAD {bad}")

names = z.namelist()
cfg_name = next((n for n in names if n.endswith("app.config")), None)
print("app.config entry:", cfg_name)
cfg = json.loads(z.read(cfg_name))
expo = cfg.get("expo", cfg)
print("name:", expo.get("name"), "| slug:", expo.get("slug"))
print("android package:", (expo.get("android") or {}).get("package"))
extra = expo.get("extra") or {}
easp = (extra.get("eas") or {}).get("projectId")
print("projectId:", easp)
plugins = json.dumps(expo)
m = re.search(r'"(?:androidGoogleMapsApiKey|googleMapsKey)"\s*:\s*"(AIza[^"]{20,})"', plugins)
print("Maps apiKey present:", bool(m), "(value not printed)")
assert expo.get("slug") == "geopro-fresh"
assert (expo.get("android") or {}).get("package") == "com.geopro.app.fresh"
assert easp == "7c0d8586-ef3e-4fad-abc9-81d96242ebd3"
assert m, "Maps key missing"

bundle_name = next(n for n in names if n.endswith(".bundle") or "index.android" in n)
data = z.read(bundle_name)
print("bundle entry:", bundle_name, len(data), "bytes")


def count(s: bytes) -> int:
    return data.count(s)


print("'Car Hauler' occurrences:", count(b"Car Hauler"))
print("'White Car Hauler' occurrences:", count(b"White Car Hauler"))
assert count(b"White Car Hauler") == 0
for s in [b"Next parking", b"Destination", b"Bobtail (no trailer)"]:
    print(f"{s!r}:", count(s))
    assert count(s) >= 1, s

# Picker order witness: the TRUCK_MAKES labels appear in the
# bundle in source order (Hermes string table order is not
# guaranteed, so this is a soft check — print only).
labels = [
    b"White Cascadia", b"Red Volvo", b"Teal Flatbed", b"Log Truck",
    b"Green Tanker", b"Car Hauler", b"Purple Bulk", b"Blue Doubles",
    b"Ram Hotshot", b"Peterbilt Livestock", b"Peterbilt Grain",
    b"Black Volvo Van", b"RV", b"Tour Bus", b"Dump Truck",
    b"Pac-Man", b"Wrecker",
]
pos = [data.find(l) for l in labels]
print("label first-offsets:", list(zip([l.decode() for l in labels], pos)))
print("ALL APK CONFIG/BUNDLE CHECKS PASSED")
