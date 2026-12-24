import { memo } from 'react';
import Svg, { Path, Text as SvgText } from 'react-native-svg';

import { US_STATES } from '@/constants/usStates';

// Build #92 (item 2, Austin, Dec 20, 2026): the STATE ROUTE
// marker for the turn banner — the white sign in the shape
// of the state itself with the route number inside, like
// the markers out on the road (his words: "most highways
// have the shape of the state"). Drawn as ONE
// react-native-svg element for the same reason as
// InterstateShield (#61) and USShield (#88): a single
// vector element draws in one pass, with no child views or
// border boxes for a snapshot or layout race to catch
// half-drawn. The outline is our own drawing from the
// app's bundled Census boundary data (constants/usStates,
// public domain): the state's largest land ring fit into
// the shared 48x44 shield box. No logo file, no copied
// artwork — the shape comes from the same public-domain
// boundary set the state-line welcome reads.

const pathCache = new Map<string, string>();

function stateOutlinePath(abbr: string): string {
  const hit = pathCache.get(abbr);
  if (hit) return hit;
  let d = '';
  const s = US_STATES.find((x) => x.abbr === abbr);
  if (s) {
    // The largest outer ring by bounding-box area is the
    // mainland (Alaska's mainland over its islands, the
    // Upper Peninsula over Michigan's lower one is the one
    // judgment call — area decides, and Michigan's UP is
    // not its largest ring, so the mitten draws).
    let best: number[][] | null = null;
    let bestArea = -1;
    let bMinLng = 0;
    let bMaxLng = 0;
    let bMinLat = 0;
    let bMaxLat = 0;
    for (const poly of s.polygons) {
      const ring = poly[0];
      if (!ring || ring.length < 3) continue;
      let rMinLng = Infinity;
      let rMaxLng = -Infinity;
      let rMinLat = Infinity;
      let rMaxLat = -Infinity;
      for (const pt of ring) {
        if (pt[0] < rMinLng) rMinLng = pt[0];
        if (pt[0] > rMaxLng) rMaxLng = pt[0];
        if (pt[1] < rMinLat) rMinLat = pt[1];
        if (pt[1] > rMaxLat) rMaxLat = pt[1];
      }
      const area = (rMaxLng - rMinLng) * (rMaxLat - rMinLat);
      if (area > bestArea) {
        bestArea = area;
        best = ring;
        bMinLng = rMinLng;
        bMaxLng = rMaxLng;
        bMinLat = rMinLat;
        bMaxLat = rMaxLat;
      }
    }
    if (best) {
      const W = 48;
      const H = 44;
      const PAD = 3.5;
      const spanLng = Math.max(0.01, bMaxLng - bMinLng);
      const spanLat = Math.max(0.01, bMaxLat - bMinLat);
      const k = Math.min((W - 2 * PAD) / spanLng, (H - 2 * PAD) / spanLat);
      const ox = (W - spanLng * k) / 2;
      const oy = (H - spanLat * k) / 2;
      d =
        best
          .map(
            (pt, i) =>
              `${i === 0 ? 'M' : 'L'}${(ox + (pt[0] - bMinLng) * k).toFixed(1)} ${(
                oy +
                (bMaxLat - pt[1]) * k
              ).toFixed(1)}`,
          )
          .join(' ') + ' Z';
    }
  }
  if (!d) {
    // No outline on file for the abbr (or no abbr known): a
    // plain white rounded-square marker rather than no sign
    // at all — the number still rides a sign face.
    d =
      'M9 4.5 H39 A4.5 4.5 0 0 1 43.5 9 V35 A4.5 4.5 0 0 1 39 39.5 H9 ' +
      'A4.5 4.5 0 0 1 4.5 35 V9 A4.5 4.5 0 0 1 9 4.5 Z';
  }
  pathCache.set(abbr, d);
  return d;
}

export const StateShield = memo(function StateShield({
  abbr,
  label,
  scale = 1,
}: {
  abbr: string;
  label: string;
  scale?: number;
}) {
  const fontSize = label.length >= 3 ? 13.5 : label.length === 2 ? 17 : 19;
  return (
    <Svg width={46 * scale} height={42 * scale} viewBox="0 0 48 44">
      <Path
        d={stateOutlinePath(abbr)}
        fill="#FFFFFF"
        stroke="#111111"
        strokeWidth={2.2}
      />
      <SvgText
        x={24}
        y={22 + fontSize * 0.36}
        textAnchor="middle"
        fill="#111111"
        fontSize={fontSize}
        fontWeight="bold">
        {label}
      </SvgText>
    </Svg>
  );
});
