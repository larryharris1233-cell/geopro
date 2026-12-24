import { memo } from 'react';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';

// Build #93 (Austin, Dec 20, 2026): the construction
// BARREL. Through #92 road construction wore the
// traffic-cone glyph; from his own dashcam video of an
// I-270 work zone he ruled the symbol is the orange DRUM
// the road actually uses — "these are the cones we should
// use, in all road construction." Drawn here as ONE
// react-native-svg element (the InterstateShield /
// CheckeredFlag discipline: a single vector element draws
// in one pass, so neither display's marker snapshot can
// catch the face half-painted): an orange drum, slightly
// tapered, with the two white reflective bands every real
// barrel wears and the black rubber base ring at its foot.
// No image files, nothing hotlinked — drawn in-app like
// every other sign face.
//
// Geometry: viewBox 0 0 36 46. Drum body from y=7 (rim) to
// y=40, widest 26 across centered on x=18; white bands at
// y=14–20 and y=26–32; base ring y=39–44.

export const ConstructionBarrel = memo(function ConstructionBarrel({
  width = 26,
  height = 33,
}: {
  width?: number;
  height?: number;
}) {
  return (
    <Svg width={width} height={height} viewBox="0 0 36 46">
      {/* Drum body — tapered: narrower at the rim, full at
          the foot. */}
      <Path
        d="M6.5 8 L29.5 8 L31 39 Q31 41 29 41 L7 41 Q5 41 5 39 Z"
        fill="#F26A21"
      />
      {/* The two white reflective bands. */}
      <Path d="M5.9 14.5 L30.1 14.5 L30.5 20.5 L5.5 20.5 Z" fill="#F7F5EF" />
      <Path d="M5.6 26.5 L30.4 26.5 L30.8 32.5 L5.2 32.5 Z" fill="#F7F5EF" />
      {/* Soft right-side shading so the drum reads round,
          not flat. */}
      <Path
        d="M24 8 L29.5 8 L31 39 Q31 41 29 41 L24.5 41 Z"
        fill="#000000"
        opacity={0.1}
      />
      {/* Rim: the drum's open top, darker inside. */}
      <Ellipse cx={18} cy={7.5} rx={11.5} ry={3.1} fill="#D9541A" />
      <Ellipse cx={18} cy={7.5} rx={7.6} ry={1.9} fill="#A83E0E" />
      {/* Black rubber base ring. */}
      <Rect x={3.6} y={40.5} width={28.8} height={4.2} rx={2.1} fill="#232327" />
    </Svg>
  );
});
