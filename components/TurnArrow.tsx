// The banner turn arrow for the FRESH app. Left/right turns
// use Austin's approved LED-lens arrow (TurnArrowLens);
// every other maneuver gets the same bold block-arrow
// language drawn geometrically. Steady WHITE by default —
// green exists only as the near-turn blink (design rule:
// white steady arrow; the one green exception blinks).

import { memo } from 'react';
import Svg, { G, Path, Polygon, Circle } from 'react-native-svg';

import type { TurnKind } from '../constants/routing';
import { TurnArrowLens } from './TurnArrowLens';

const UP = 'M48,110 L48,54 L27,54 L60,13 L93,54 L72,54 L72,110 Z';
const UTURN =
  'M44,110 L44,40 A16,16 0 0 1 76,40 L76,74 L62,74 L82,100 L102,74 L88,74 L88,40 A28,28 0 0 0 32,40 L32,110 Z';

function Geometric({ kind, size, color }: { kind: TurnKind; size: number; color: string }) {
  let rotate = 0;
  if (kind === 'slight-right' || kind === 'merge-right') rotate = 32;
  if (kind === 'slight-left' || kind === 'merge-left') rotate = -32;
  if (kind === 'sharp-right') rotate = 62;
  if (kind === 'sharp-left') rotate = -62;
  if (kind === 'arrive') {
    return (
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Path
          d="M60,6 C41,6 29,21 29,39 C29,63 60,106 60,106 C60,106 91,63 91,39 C91,21 79,6 60,6 Z"
          fill={color}
        />
        <Circle cx={60} cy={40} r={13} fill="#0A1E3C" />
      </Svg>
    );
  }
  if (kind === 'uturn') {
    return (
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Path d={UTURN} fill={color} />
      </Svg>
    );
  }
  if (kind === 'roundabout') {
    return (
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Path
          d="M96,78 A42,42 0 1 1 99,44"
          fill="none"
          stroke={color}
          strokeWidth={17}
          strokeLinecap="butt"
        />
        <Polygon points="99,16 116,48 84,50" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <G transform={rotate ? `rotate(${rotate} 60 60)` : undefined}>
        <Path d={UP} fill={color} />
      </G>
    </Svg>
  );
}

export const TurnArrow = memo(function TurnArrow({
  kind,
  size = 44,
  tone = 'white',
}: {
  kind: TurnKind;
  size?: number;
  tone?: 'white' | 'green';
}) {
  if (kind === 'left' || kind === 'slight-left' || kind === 'sharp-left' || kind === 'merge-left') {
    // The lens arrow only draws a full turn; slight/sharp/
    // merge variants use the geometric family so the angle
    // stays honest.
    if (kind === 'left') {
      return <TurnArrowLens side="left" size={size} tone={tone} />;
    }
  }
  if (kind === 'right') {
    return <TurnArrowLens side="right" size={size} tone={tone} />;
  }
  return (
    <Geometric kind={kind} size={size} color={tone === 'green' ? '#2EE66B' : '#FFFFFF'} />
  );
});
