# Bobtail Marker Art — Build #83 (straight-rear redo of the #82 set)

Generated 2026-12-18. **All images in this set are AI re-draws** (generated with an image model from the picker source art in `assets/trucks/picker-<key>.png`), **not photographs and not pixel-exact cutouts** of the source art. Each completed image was generated on a solid bright green (#00FF00) chroma background, chroma-keyed with Python PIL/numpy (distance-based alpha + green despill, script: `../key_bobtails83.py`), tight-cropped to alpha, and saved as a transparent PNG. Every keyed output was visually verified on a dark background: straight rear view (camera dead-center behind the tractor, symmetric — NOT rear-3/4, NOT side), no trailer, correct truck/color, correct cab-back light color, fifth wheel and mud flaps present, clean edges.

This set replaces the flawed #82 set (`../bobtail-art/`), whose views were mostly rear-3/4 or side profile. All 12 completed #83 masters are true straight-rear views.

| Key | Truck | Light color | Final size (px) | Verdict |
|---|---|---|---|---|
| cascadia | white Freightliner Cascadia | amber | 1031×1571 | OK — straight rear, amber cab-back rows, CASCADIA flaps, fifth wheel + air lines clear. (Keying note: a green ground-shadow pool under the rear was removed in a cleanup pass.) |
| volvo-red | red Volvo VNL | red | 1128×1718 | OK — straight rear, red top light bar, VOLVO cab back, flaps present |
| teal-flatbed | teal Peterbilt | teal | 1090×1942 | OK — straight rear (fixes #82's side-leaning view), teal light rows top and bottom of cab back, Peterbilt flaps |
| log-truck | black Peterbilt, red flame accents | red | 1091×1787 | OK — straight rear, red flames on cab back, red light bar, no logs/trailer |
| green-tanker | dark green Kenworth | DEEP green | 1091×1840 | OK with note — straight rear, truck renders LARGE in frame (fixes #82's too-small read), no tanker trailer; cab-back light row is a row of small deep-green lamps — correct deep green, NOT lime/yellow-green, but subtle rather than glowing |
| car-hauler | red Peterbilt | red | 1053×1703 | OK — straight rear, red light rows, no cars/trailer |
| purple-bulk | purple Peterbilt | purple | 1141×1787 | OK — straight rear, WIDE BOLD purple light bar across the cab back plus purple accent rows — reads clearly at small size |
| blue-doubles | blue Kenworth | blue | — | **MISSING — not generated.** The image-generation tool declined this one request; per instructions it was not retried or worked around in this run. No file produced. Needs a fresh generation attempt in a later run. |
| volvo-bw | black & white Volvo | white | 1100×1475 | OK — straight rear (the #82 version was rear-3/4), white light bar, black-over-white cab back matches the approved look model, VOLVO flaps |
| ram-hotshot | black Ram 3500 pickup | red (tail lights) | 1073×1209 | OK — straight rear (fixes #82's side profile), red tail lights lit, mud flaps present behind the duals, NO trailer, NO stacks |
| pete-livestock | black Peterbilt | red | 1158×1385 | OK — straight rear, red center light bar on cab back (amber marker accents at the corners), flaps + fifth wheel clear |
| pete-grain | maroon Peterbilt | red | 1084×1611 | OK — straight rear, red light rows, Peterbilt flaps, no grain trailer |
| volvo-van | black Volvo VNL | white | 831×1012 | OK with note — straight rear, white light bar, black cab back with white swoosh graphics, no van trailer; the raw render came in landscape and smaller in frame than the rest, so the keyed master is lower-resolution (831×1012) — still the largest of the set's Volvos at marker size, but a re-render at portrait/large would match the set better |

## Quality notes / flags

- **blue-doubles is the one open item:** 12 of 13 delivered. Its generation was declined by the image tool and not retried in this run (no workaround attempted). The #82 blue-doubles bobtail remains in `../bobtail-art/` as a stopgap, but it is a rear-3/4 view, not straight rear.
- **green-tanker:** light color is correct deep green (the #82 lime/yellow-green problem is fixed), but the lamps are small and dim compared with the other trucks' glowing bars.
- **volvo-van:** lowest-resolution master of the set (landscape raw); also carries white swoosh graphics like #82, so at very small sizes it can read similar to volvo-bw — though volvo-van is all-black on the cab back while volvo-bw has the white lower cab panel and VOLVO-branded flaps.
- **No trailers on any completed truck; no cartoonish renders; no wrong truck types or colors.** No redos were needed — every completed raw passed verification on the first generation.
- Raw green-screen generations are kept in `../bobtail-raw83/` for any redo.

## Addendum (coordinator, Dec 18)
- bobtail-blue-doubles.png — 1152×2048 raw keyed to tight crop; blue Kenworth, bright blue cab-roof light bar, fifth wheel + mud flaps + air lines, dual stacks. The first generation attempt (art subagent) was declined by the image tool; a fresh attempt by the coordinator succeeded. AI re-draw, same disclosure as the rest of this manifest.
