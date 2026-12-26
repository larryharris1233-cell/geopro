// The lane strip — OUR OWN lane data only (Valhalla
// turn_lanes on the step, or real OSM turn:lanes via
// lanes.ts; the caller passes nothing when neither source
// knows, and the strip simply isn't drawn — a lane count is
// never modeled or faked). Correct lanes burn bright
// orange (day) / amber (night); wrong lanes sit solid grey.
// Rival-app look, our data (design §5).

import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import type { NavLane } from '../constants/routing';
import type { ThemePalette } from '../constants/theme';

// Valhalla LaneDirection bits (constants/lanes.ts BIT table).
const BIT = {
  through: 2,
  sharpLeft: 4,
  left: 8,
  slightLeft: 16,
  slightRight: 32,
  right: 64,
  sharpRight: 128,
  reverse: 256,
  mergeToLeft: 512,
  mergeToRight: 1024,
} as const;

const UP = 'M48,110 L48,54 L27,54 L60,13 L93,54 L72,54 L72,110 Z';
const UTURN =
  'M44,110 L44,40 A16,16 0 0 1 76,40 L76,74 L62,74 L82,100 L102,74 L88,74 L88,40 A28,28 0 0 0 32,40 L32,110 Z';

function LaneGlyph({ lane, color, size }: { lane: NavLane; color: string; size: number }) {
  const d = lane.directions;
  let rotate = 0;
  let path = UP;
  if (d & BIT.reverse) path = UTURN;
  else if (d & BIT.left) rotate = -90;
  else if (d & BIT.right) rotate = 90;
  else if (d & BIT.sharpLeft) rotate = -118;
  else if (d & BIT.sharpRight) rotate = 118;
  else if (d & BIT.slightLeft || d & BIT.mergeToLeft) rotate = -32;
  else if (d & BIT.slightRight || d & BIT.mergeToRight) rotate = 32;
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <G transform={rotate ? `rotate(${rotate} 60 60)` : undefined}>
        <Path d={path} fill={color} />
      </G>
    </Svg>
  );
}

export const LaneStrip = memo(function LaneStrip({
  lanes,
  theme,
  size = 26,
}: {
  lanes: NavLane[];
  theme: ThemePalette;
  size?: number;
}) {
  if (!lanes.length) return null;
  return (
    <View style={styles.row}>
      {lanes.map((lane, i) => {
        const correct = (lane.active ?? 0) !== 0 || (lane.valid ?? 0) !== 0;
        return (
          <View
            key={i}
            style={[
              styles.cell,
              {
                backgroundColor: correct ? 'rgba(255,255,255,0.10)' : 'transparent',
                borderColor: correct ? theme.accent : 'rgba(255,255,255,0.14)',
              },
            ]}>
            <LaneGlyph
              lane={lane}
              size={size}
              color={correct ? theme.accent : theme.laneWrong}
            />
          </View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  cell: {
    borderWidth: 1,
    borderRadius: 5,
    padding: 1,
  },
});
