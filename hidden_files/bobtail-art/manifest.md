# Bobtail Marker Art — Build #82, Item 3

Generated 2026-12-18. **All 13 images are AI re-draws** (generated/edited from the picker source art with an image model), not photographs and not pixel-exact cutouts of the source art. Each was generated on a solid bright green (#00FF00) chroma background (purple-bulk excepted — see below), chroma-keyed with Python PIL/numpy (distance-based alpha + green despill), tight-cropped to alpha, and saved as a transparent PNG. Every output was visually verified after keying: no trailer on any truck, correct truck type/color, correct light color, mud flaps kept, clean edges on a dark background.

Style matched to the approved concept: realistic 3D render (not cartoonish), rear / rear-3/4 view looking down and out at the tractor driving away, back of cab visible, fifth wheel and mud flaps visible, air lines hanging at the back of the cab, running lights lit around the back of the cab in the truck's own color.

| Key | Source used | Light color | Final size (px) | Verdict |
|---|---|---|---|---|
| cascadia | picker-cascadia.png (AI re-draw on green) | amber | 1741×1031 | OK — white Freightliner Cascadia, rear 3/4, amber cab lights, CASCADIA flaps |
| volvo-red | picker-volvo-red.png (AI re-draw on green) | red | 1977×971 | OK — red Volvo, rear 3/4, red lights, VOLVO flaps |
| teal-flatbed | picker-teal-flatbed.png (AI re-draw on green) | teal | 2070×988 | OK with note — teal Peterbilt, teal lights, no trailer; view leans side-profile more than rear (see notes) |
| log-truck | picker-log-truck.png (AI re-draw on green) | red | 1635×1203 | OK — black/red Peterbilt, rear 3/4, red lights, no logs/trailer |
| green-tanker | picker-green-tanker.png (AI re-draw on green) | green | 1766×1003 | OK — dark green Kenworth, rear 3/4, no tanker trailer; cab light row reads lime/yellow-green |
| car-hauler | picker-car-hauler.png (AI re-draw on green) | red | 1383×854 | OK — red Peterbilt, rear 3/4, red lights, no cars/trailer |
| purple-bulk | Approved concept image itself (media-generation-a-purple-peterbilt…webp), white-background keyed to transparency | purple | 1317×1215 | OK — the approved concept art, purple light bar across sleeper back |
| blue-doubles | picker-blue-doubles.png (AI re-draw on green) | blue | 1345×881 | OK — blue Kenworth, rear 3/4, blue lights, no trailers |
| volvo-bw | picker-volvo-bw.png (AI re-draw on green) | white | 1449×1482 | OK — black & white Volvo, straight rear view, white light row |
| ram-hotshot | picker-ram-hotshot.png (AI re-draw on green) | red | 2014×928 | OK with note — black Ram 3500 pickup alone, no gooseneck trailer, red tail/cab lights; view is side/rear-3/4 profile and mud flaps are not prominent (see notes) |
| pete-livestock | picker-pete-livestock.png (AI re-draw on green) | red | 1544×1371 | OK — black Peterbilt, straight rear view, red lights, Peterbilt flaps, fifth wheel clear |
| pete-grain | picker-pete-grain.png (AI re-draw on green) | red | 1366×1083 | OK — maroon Peterbilt, rear 3/4, red lights, no grain trailer |
| volvo-van | picker-volvo-van.png (AI re-draw on green) | white | 1595×1008 | OK with note — black Volvo VNL, white lights, no van trailer; render carries white swoosh graphics, so at small size it can read similar to volvo-bw |

## Quality notes / flags

- **No failures:** no output has a trailer attached, no wrong truck type, none came back cartoonish. No redos were needed under the redo rule.
- **teal-flatbed:** correct truck, color, and teal lights, but the camera angle is more side-on than the rear view of the rest of the set.
- **ram-hotshot:** correct truck alone with no trailer, but the angle is a side/rear-3/4 profile rather than a straight rear view, and mud flaps are not clearly visible.
- **green-tanker:** cab-back light row renders lime/yellow-green rather than a deep green.
- **volvo-van vs volvo-bw:** both are Volvos with white lights; volvo-van's render includes white side swoosh graphics, so the two are less distinct from each other than the picker art is.
- Raw green-screen generations are kept in `../bobtail-raw/` for any redo.
