import { memo } from 'react';
import Svg, { Line, Rect } from 'react-native-svg';

// Build #63 (item 6, Austin, Dec 14, 2026): the destination
// finish flag — "make the flag bigger and darker... a black
// checkered flag." The old face was the flag-checkered icon-font
// glyph in cream (#F5EDD8) at 34px; this is ONE react-native-svg
// element (the InterstateShield lesson: a single vector element
// snapshots reliably on the Google display and can't be caught
// half-drawn): a dark pole plus a true black-and-white checker
// board, 4 columns × 3 rows, at 52px. Flag only — the label chip
// that rode above it is retired (item 5: address labels are off
// the map; the address reads at the bottom of the screen).
//
// Geometry: viewBox 0 0 52 52. Pole x=4, from y=3 to y=49.
// Checker field: x from 6 to 50 (44 wide, 4 cols of 11), y from
// 4 to 31 (27 tall, 3 rows of 9). Black squares where
// (col + row) is even.

const COLS = 4;
const ROWS = 3;
const X0 = 6;
const Y0 = 4;
const CW = 11;
const CH = 9;

export const CheckeredFlag = memo(function CheckeredFlag() {
  const blacks: React.ReactNode[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if ((r + c) % 2 === 0) {
        blacks.push(
          <Rect
            key={`${r}-${c}`}
            x={X0 + c * CW}
            y={Y0 + r * CH}
            width={CW}
            height={CH}
            fill="#000000"
          />,
        );
      }
    }
  }
  return (
    <Svg width={52} height={52} viewBox="0 0 52 52">
      <Rect
        x={X0}
        y={Y0}
        width={COLS * CW}
        height={ROWS * CH}
        fill="#FFFFFF"
        stroke="#000000"
        strokeWidth={1.6}
      />
      {blacks}
      <Line x1={4} y1={3} x2={4} y2={49} stroke="#111111" strokeWidth={3.4} />
    </Svg>
  );
});
