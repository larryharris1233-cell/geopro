import { memo } from 'react';
import Svg, {
  Circle,
  Polygon,
  Rect,
  Text as SvgText,
} from 'react-native-svg';

// Build #95 (item 10, Austin, Dec 20, 2026, 11:34 PM ET):
// the road-furniture marks — a traffic light and a stop
// sign, drawn as small recognisable map symbols for the
// OSM highway=traffic_signals / highway=stop nodes ON the
// route ahead (constants/roadFurniture.ts). LOCATION ONLY:
// the traffic light shows its three lamps as a symbol —
// OSM carries no live signal phase and none is claimed.
// Drawn as single react-native-svg elements (the
// InterstateShield / ConstructionBarrel discipline), shared
// by both displays' markers.

export const TrafficLightMark95 = memo(function TrafficLightMark95({
  size = 24,
}: {
  size?: number;
}) {
  const h = (size * 36) / 24;
  return (
    <Svg width={size} height={h} viewBox="0 0 24 36">
      {/* Housing. */}
      <Rect x={3} y={1} width={18} height={34} rx={5} fill="#1F2430" />
      <Rect
        x={3}
        y={1}
        width={18}
        height={34}
        rx={5}
        fill="none"
        stroke="#0B0E14"
        strokeWidth={1.4}
      />
      {/* The three lamps — a symbol, not a phase readout. */}
      <Circle cx={12} cy={8.5} r={4.1} fill="#EF4444" />
      <Circle cx={12} cy={18} r={4.1} fill="#F59E0B" />
      <Circle cx={12} cy={27.5} r={4.1} fill="#22C55E" />
    </Svg>
  );
});

export const StopSignMark95 = memo(function StopSignMark95({
  size = 26,
}: {
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30">
      {/* Octagon with its white rim. */}
      <Polygon
        points="9.8,1.6 20.2,1.6 28.4,9.8 28.4,20.2 20.2,28.4 9.8,28.4 1.6,20.2 1.6,9.8"
        fill="#C1272D"
        stroke="#FFFFFF"
        strokeWidth={2}
      />
      <SvgText
        x={15}
        y={18.6}
        fill="#FFFFFF"
        fontSize={8.2}
        fontWeight="900"
        textAnchor="middle">
        STOP
      </SvgText>
    </Svg>
  );
});
