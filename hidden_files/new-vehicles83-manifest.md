# Build #83 — New Vehicles Art Manifest

**All six files below are AI re-draws** (AI-generated realistic 3D renders produced with the media image tool from the supplied reference photos/illustrations, then chroma-keyed from a solid #00FF00 green background). They are NOT pixel-exact cutouts of the reference photos.

Pipeline: generate on solid bright green (#00FF00) → save raw under `hidden_files/new-vehicles83-raw/` → Python PIL/numpy distance-based chroma-key with green despill → tight-crop to alpha → transparent PNG. Every output was visually read back and verified (right vehicle, right colors, right view, clean edges), and alpha was confirmed programmatically (RGBA, corner alpha 0).

## Per-file verdicts

| File | Size | Verdict | Notes |
|---|---|---|---|
| `assets/trucks/top-tour-bus.png` | 608×1151 | PASS | Chase view behind+above, portrait, symmetric, forward = top. Silver/charcoal roof and rear, thin red stripe on rear, red tail lights lit, amber markers lit. Clean edges. |
| `assets/trucks/top-dump-truck.png` | 921×2041 | PASS | Orange cab roof at top with lit amber markers and chrome stacks at both cab sides; long silver dump bed behind/below (shown open/empty from above), red/amber rear lights lit at bottom. Portrait, symmetric. |
| `assets/trucks/top-wrecker.png` | 565×1029 | PASS | Red cab at top with a prominent lit AMBER LIGHT BAR across the cab roof, chrome stacks at both cab sides, white toolbox body, red boom lying along the center of the body, red rear lights lit. Portrait, symmetric. |
| `assets/trucks/picker-tour-bus.png` | 1668×1053 | PASS | Front three-quarter view matching the reference: charcoal/silver coach, thin red stripe, dark panoramic windshield and tinted side windows, headlights and amber markers lit, chrome mirrors/wheels. |
| `assets/trucks/picker-dump-truck.png` | 1541×1184 | PASS | Front three-quarter view matching the reference: orange cab, chrome grille/bumper, tall chrome stacks, silver dump bed, tandem rears, lights lit. Note: bed is rendered lowered/flat (normal driving position), whereas the reference illustration shows it raised — better suited to a picker icon. |
| `assets/trucks/picker-wrecker.png` | 1496×931 | PASS | Front three-quarter view of the red/white Peterbilt rotator: red cab, tall chrome grille, white toolbox body, red boom, chrome stacks/tanks, triple rear axles, glowing amber light bars (cab roof and rear), headlights lit. Small Peterbilt badge on the grille carried over from the reference illustration style. |

## Flags

- No failures; no redos were needed — all six passed on the first generation.
- Minor note only: `picker-dump-truck.png` bed position differs from its reference (lowered vs. raised) — intentional-looking and appropriate for a picker, flagged here for Austin's awareness.
- Raws retained in `hidden_files/new-vehicles83-raw/` for any redo.
- No code/TS files were edited and no git commands were run.
