import { memo } from 'react';
import Svg, { Path, Rect, Text as SvgText } from 'react-native-svg';

// Build #88 (item 3, Austin, Dec 19, 2026): the US ROUTE
// shield for the turn banner's cab-GPS-style signs. His
// reference photo (a real cab GPS on US-65) shows the exit
// box beside a proper US shield — white shield, black
// outline, black number — not a letter badge. Drawn as ONE
// react-native-svg element for the same reason as
// components/InterstateShield (#61): a single vector element
// draws in one pass, with no child views or border boxes for
// a snapshot or a layout race to catch half-drawn. Our own
// drawing of the standard US shield face (white body, black
// edge, the black rule under the crown band, black numerals)
// — no logo file, no copied artwork.

const US_SHIELD_PATH =
  'M24 42 C18 36.8 6.2 33.6 4 24.8 C2.9 20.2 2.6 13 2.6 7 ' +
  'C2.6 4.4 4 3 6.6 2.7 C15 1.8 33 1.8 41.4 2.7 C44 3 45.4 4.4 45.4 7 ' +
  'C45.4 13 45.1 20.2 44 24.8 C41.8 33.6 30 36.8 24 42 Z';

export const USShield = memo(function USShield({
  label,
  scale = 1,
}: {
  label: string;
  scale?: number;
}) {
  const fontSize = label.length >= 3 ? 14.5 : label.length === 2 ? 18 : 20;
  return (
    <Svg width={46 * scale} height={42 * scale} viewBox="0 0 48 44">
      <Path d={US_SHIELD_PATH} fill="#FFFFFF" stroke="#111111" strokeWidth={2.4} />
      {/* The crown rule: the black band line under the US
          shield's top panel — the detail that makes it read
          as a US shield and not a plain white badge. */}
      <Rect x={3.4} y={10.6} width={41.2} height={2.2} fill="#111111" />
      <SvgText
        x={24}
        y={31.5}
        textAnchor="middle"
        fill="#111111"
        fontSize={fontSize}
        fontWeight="bold">
        {label}
      </SvgText>
    </Svg>
  );
});
