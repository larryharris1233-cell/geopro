import { memo, useEffect, useReducer } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

// Build #93 (Austin, Dec 20, 2026): the traffic-camera
// marker. Through #92 a DOT camera drew as a pink badge
// with a cctv glyph — his road-test ruling replaced it with
// the camera itself, drawn to his approved mockup: a
// realistic white CCTV BULLET camera in side profile, LENS
// POINTING LEFT, mount arm on the right, NO badge / box /
// outline around it, sized about a road's width, with a
// small red light on top that BLINKS FAST. Drawn here as
// ONE react-native-svg element (the InterstateShield
// discipline) in flat shaded shapes — white body, gray
// underside, dark lens glass with a glint. No image files.
//
// The blink: one module-level 450 ms clock shared by every
// camera face (a single timer however many cameras are on
// screen); the red dot is fully lit on one phase and a dim
// dark red on the other. On the MapLibre display the faces
// are live views and blink in place; on the Google display
// camera markers track view changes so the blink carries
// there too (see GoogleMapDisplay's osm marker branch).
//
// Geometry: viewBox 0 0 52 34. Body tube x=7..40, y=11..23;
// sunshield lip x=4..42 over the top; lens glass at the
// LEFT face (x=3..9); mount arm rises at the RIGHT (post
// x=42..45 up to y=2, wall plate x=45..49); red light on
// the sunshield at (30, 7).

let blinkOn = true;
const blinkSubs = new Set<() => void>();
let blinkTimer: ReturnType<typeof setInterval> | null = null;

function useBlinkPhase(): boolean {
  const [, force] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    if (blinkTimer === null) {
      blinkTimer = setInterval(() => {
        blinkOn = !blinkOn;
        blinkSubs.forEach((f) => f());
      }, 450);
    }
    blinkSubs.add(force);
    return () => {
      blinkSubs.delete(force);
    };
  }, []);
  return blinkOn;
}

export const TrafficCamera = memo(function TrafficCamera({
  width = 46,
  height = 30,
}: {
  width?: number;
  height?: number;
}) {
  const on = useBlinkPhase();
  return (
    <Svg width={width} height={height} viewBox="0 0 52 34">
      {/* Mount arm — the RIGHT side: vertical post + the
          wall plate it bolts to. */}
      <Rect x={42.5} y={2} width={3.4} height={15} rx={1.4} fill="#9AA3AB" />
      <Rect x={45.6} y={0.5} width={4.6} height={19} rx={1.6} fill="#7C868F" />
      {/* Bracket from the body's rear down to the arm. */}
      <Path d="M36 21 L44 17.5 L44 21.5 L37.5 24.5 Z" fill="#848E96" />
      {/* Sunshield — the visor lip over the top, longest at
          the lens end. */}
      <Path
        d="M3.5 12.5 L42 9.8 L42.6 13.4 L4.4 15.6 Z"
        fill="#EDF0F2"
      />
      {/* Body tube. */}
      <Rect x={7} y={12.5} width={34} height={10.5} rx={4.6} fill="#F7F9FA" />
      {/* Underside shading — the tube's shadowed belly. */}
      <Path
        d="M8 19.5 L40 19.5 L39.4 21.6 Q38.8 23 37 23 L10.5 23 Q8.6 23 8.2 21.4 Z"
        fill="#C3CCD2"
      />
      {/* Rear cap (right end). */}
      <Rect x={37.5} y={12.9} width={3.6} height={9.7} rx={1.8} fill="#D8DEE2" />
      {/* Lens housing + glass — the LEFT face. Dark glass
          with a pale glint, the way a real bullet cam reads
          from the side. */}
      <Rect x={4.6} y={13.4} width={4.6} height={8.7} rx={2} fill="#39424A" />
      <Circle cx={6.6} cy={17} r={2.15} fill="#10151A" />
      <Circle cx={5.9} cy={16.2} r={0.75} fill="#BFD9E8" />
      {/* The red light on top — blinks fast (see header). */}
      <Circle
        cx={30}
        cy={7.6}
        r={2.3}
        fill={on ? '#FF2D2D' : '#5F1616'}
      />
      {on ? <Circle cx={30} cy={7.6} r={4.1} fill="#FF2D2D" opacity={0.22} /> : null}
    </Svg>
  );
});
