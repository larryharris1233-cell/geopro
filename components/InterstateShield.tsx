import { memo } from 'react';
import Svg, { ClipPath, Defs, Path, Rect, Text as SvgText } from 'react-native-svg';

// Build #61 (Austin, Dec 12, 2026): THE SHIELD MATCH FIX.
//
// Field history: builds #59 and #60 both shipped two
// current-interstate markers that rendered DIFFERENTLY on
// Austin's phone — one slot a rectangular blue badge, the
// other a smaller shield-shaped sign — even though both slots
// rendered the same JSX face. Root cause, two layers:
//
//  1. The face was a styled View + Text (rounded-rectangle
//     border box). On the Google display the markers are
//     static snapshots (tracksViewChanges={false}), and this
//     phone's native capture races layout/paint per marker
//     (the same race that produced the empty-navy-box
//     destination flags in #49/#50 and the lost red crown in
//     #59). Each slot's one-and-only capture froze a different
//     moment, so the two badges never matched — and a
//     border-box badge can never read as a shield silhouette
//     next to the basemap's own shield-shaped signs.
//  2. The two slots were snapshotted independently with no
//     re-capture discipline, unlike the destination family,
//     which got permanent tracking + scheduled redraw() calls
//     in #50 and has rendered reliably since.
//
// The fix: the interstate face is now ONE react-native-svg
// element — a true shield silhouette (white outline, blue
// body, red crown band clipped into the same path, the route
// number as SVG text) at a FIXED size. One vector element
// draws in a single pass; there are no child views, borders,
// or text layouts for a snapshot to catch half-drawn, and
// both slots render this exact component at this exact size.
// GoogleMapDisplay additionally gives the shield markers the
// #50 treatment (tracksViewChanges + scheduled redraws), so
// any capture is retaken long after the face has painted.
//
// The crown carries no "INTERSTATE" wordmark: at marker size
// it would render as mush in a snapshot. The red band over
// the blue shield silhouette is the readable signal.

const SHIELD_PATH =
  'M24 42 C18 36.8 6.2 33.6 4 24.8 C2.9 20.2 2.6 13 2.6 7 ' +
  'C2.6 4.4 4 3 6.6 2.7 C15 1.8 33 1.8 41.4 2.7 C44 3 45.4 4.4 45.4 7 ' +
  'C45.4 13 45.1 20.2 44 24.8 C41.8 33.6 30 36.8 24 42 Z';

export const InterstateShield = memo(function InterstateShield({
  label,
  // Build #79 (item 4): the turn banner's BIG shield renders
  // this same single-SVG face at 1.5x — same viewBox, scaled
  // width/height, so the snapshot discipline above is
  // untouched (one vector element at any size).
  scale = 1,
}: {
  label: string;
  scale?: number;
}) {
  const fontSize = label.length >= 3 ? 14.5 : label.length === 2 ? 18 : 20;
  return (
    <Svg width={46 * scale} height={42 * scale} viewBox="0 0 48 44">
      <Defs>
        <ClipPath id="hlc-shield-clip">
          <Path d={SHIELD_PATH} />
        </ClipPath>
      </Defs>
      <Path d={SHIELD_PATH} fill="#003F87" stroke="#FFFFFF" strokeWidth={2.4} />
      <Rect
        x={0}
        y={0}
        width={48}
        height={11.5}
        fill="#C8102E"
        clipPath="url(#hlc-shield-clip)"
      />
      <SvgText
        x={24}
        y={30.5}
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize={fontSize}
        fontWeight="bold">
        {label}
      </SvgText>
    </Svg>
  );
});
