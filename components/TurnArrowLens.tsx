import { memo } from 'react';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Path,
  Polygon,
  RadialGradient,
  Stop,
} from 'react-native-svg';

// Carried into the FRESH app from the original app's
// components/TurnArrow95.tsx (Austin approved reuse,
// Dec 24, 2026).
//
// Build #95 (item 2, Austin, Dec 20, 2026, late evening):
// the TURN ARROW — one realistic green arrow styled like a
// real illuminated LED turn-signal lens (his approved
// mockup): glossy green lens with a bright core, an LED dot
// grid under the glass, a dark bezel rim, and a soft green
// bloom halo. It floats beside the rig up near the truck on
// the turning side and blinks on the screen's 450 ms signal
// phase from 1.0 mi before the turn until the turn
// completes; it REPLACES the #94 lamp-blink signals (the
// lamps themselves burn steady now). Drawn as ONE
// react-native-svg element (the InterstateShield /
// ConstructionBarrel discipline) — no image file, and the
// Google display gets the same drawing baked into its
// -arrowl/-arrowr twins by gen_arrow95.py.
//
// Geometry: viewBox 0 0 120 120, arrow drawn pointing
// RIGHT; the left arrow is the same drawing mirrored.

const ARROW_POINTS = '18,44 62,44 62,24 104,60 62,96 62,76 18,76';

// LED dot grid under the lens (clipped to the arrow).
const LED_DOTS: { cx: number; cy: number }[] = [];
for (let row = 0; row < 5; row += 1) {
  const cy = 36 + row * 12;
  for (let col = 0; col < 7; col += 1) {
    LED_DOTS.push({ cx: 28 + col * 11 + (row % 2 ? 5 : 0), cy });
  }
}

export const TurnArrowLens = memo(function TurnArrowLens({
  side,
  size = 36,
  tone = 'green',
}: {
  side: 'left' | 'right';
  size?: number;
  // Build #112 (item 6/8 amendment, Austin, Dec 24, 2026,
  // 3:45 AM CT): the BANNER's steady next-turn arrow must
  // NOT be green — "just have it say turn or a white arrow
  // but I don't want the green arrow." The 'white' tone is
  // the same drawing in a white lens (own gradient ids, so
  // it can never blend with the green one's); the green
  // original stays the default everywhere else (the
  // beside-rig signal arrow and the banner's near-turn
  // blink are untouched).
  tone?: 'green' | 'white';
}) {
  const flip = side === 'left';
  const white = tone === 'white';
  const bloomId = white ? 'turnArrowBloomW112' : 'turnArrowBloom95';
  const lensId = white ? 'turnArrowLensW112' : 'turnArrowLens95';
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Defs>
        <RadialGradient id={bloomId} cx="50%" cy="50%" r="50%">
          <Stop
            offset="0%"
            stopColor={white ? '#FFFFFF' : '#22C55E'}
            stopOpacity={0.55}
          />
          <Stop
            offset="55%"
            stopColor={white ? '#FFFFFF' : '#22C55E'}
            stopOpacity={0.28}
          />
          <Stop
            offset="100%"
            stopColor={white ? '#FFFFFF' : '#22C55E'}
            stopOpacity={0}
          />
        </RadialGradient>
        <RadialGradient id={lensId} cx="42%" cy="38%" r="75%">
          <Stop offset="0%" stopColor={white ? '#FFFFFF' : '#A6F4C5'} />
          <Stop offset="38%" stopColor={white ? '#F2F4F7' : '#32D583'} />
          <Stop offset="74%" stopColor={white ? '#D0D5DD' : '#12B76A'} />
          <Stop offset="100%" stopColor={white ? '#98A2B3' : '#039855'} />
        </RadialGradient>
        <ClipPath id="turnArrowClip95">
          <Polygon points={ARROW_POINTS} />
        </ClipPath>
      </Defs>
      <G transform={flip ? 'translate(120,0) scale(-1,1)' : undefined}>
        {/* Bloom halo. */}
        <Ellipse cx={61} cy={60} rx={58} ry={50} fill={`url(#${bloomId})`} />
        {/* Bezel: the dark housing rim behind the lens. */}
        <Polygon
          points={ARROW_POINTS}
          fill="none"
          stroke={white ? '#1D2939' : '#064E3B'}
          strokeWidth={7}
          strokeLinejoin="round"
        />
        {/* The lens. */}
        <Polygon points={ARROW_POINTS} fill={`url(#${lensId})`} />
        {/* LED dots under the glass. */}
        <G clipPath="url(#turnArrowClip95)">
          {LED_DOTS.map((d, i) => (
            <Circle
              key={i}
              cx={d.cx}
              cy={d.cy}
              r={3.1}
              fill="#ECFDF3"
              opacity={0.45}
            />
          ))}
          {/* Gloss sweep across the top of the lens. */}
          <Ellipse cx={52} cy={30} rx={44} ry={17} fill="#FFFFFF" opacity={0.28} />
          <Path
            d="M18 76 L104 60 L62 96 Z"
            fill="#000000"
            opacity={0.08}
          />
        </G>
      </G>
    </Svg>
  );
});
