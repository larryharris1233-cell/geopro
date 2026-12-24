import { memo } from 'react';
import Svg, {
  Circle,
  Ellipse,
  Path,
  Rect,
  Text as SvgText,
} from 'react-native-svg';

// Build #88 (item 4, Austin, Dec 19, 2026): DRAWN BRAND
// BADGES for truck-stop POIs. Through #87 a chain stop wore
// a letter box ("FJ", "QT", "P") in brand colors; his cab
// GPS draws the brand's own sign face. These are OUR OWN
// drawings evoking each brand's road sign — brand colors, a
// wordmark-style name treatment, a signature detail where
// the brand has one (Love's heart, Petro's green stripe,
// QuikTrip's ringed QT) — rendered as ONE react-native-svg
// element per badge, the InterstateShield discipline (#61):
// a single vector element draws in one pass, so neither
// display's marker snapshot can catch the face half-painted.
// No logo image files are used or copied; the artwork is
// drawn here from the brand's colors and name.
//
// Chains not in this table (and every independent stop)
// keep the letter badge face they already had — a brand is
// still never guessed: map.tsx only asks for a face when
// the bundled data's chain field or the stop's own name
// names the chain (stopBrandBadge / chainBadgeForName).

interface BrandFace {
  bg: string;
  fg: string;
  text: string;
  fontSize: number;
  italic?: boolean;
  // Love's: the red heart above the name.
  heart?: boolean;
  // Build #107 (item 8): the heart's own fill when it
  // differs from the wordmark color (Love's: red heart
  // over a BLACK wordmark, per the approved picture).
  heartColor?: string;
  // Build #107 (item 8): heart scale about its center
  // (Love's: the approved picture's heart is BIG).
  heartScale?: number;
  // Petro: the green stripe along the bottom edge.
  stripe?: string;
  // QuikTrip: the white ring inset around the letters.
  ring?: boolean;
  // Build #108 (item 5): Flying J — a curved swoosh
  // band along the bottom edge (the real sign's yellow
  // swoosh), drawn as a filled path in this color, and
  // an explicit text baseline when the wordmark must
  // sit higher to clear it.
  swoosh?: string;
  textY?: number;
  // Build #109 (item 4, Austin, Dec 23, 2026): the
  // all-logos-proper pass. Border color override for the
  // WHITE faces (TA, Kwik Trip) whose real signs are
  // lettering on white — the default white border would
  // vanish, so the border takes the brand color.
  stroke?: string;
  // TA: the real mark is two INTERLOCKING letters in two
  // colors (blue T, red A) — a second text element with
  // its own color and center x.
  text2?: string;
  fg2?: string;
  textX?: number;
  text2X?: number;
  // Signature glyphs drawn above the wordmark, the way
  // Love's heart is: Road Ranger's red horse head, and
  // Buc-ee's beaver (drawn from primitives below).
  glyph?: 'horse' | 'beaver';
  glyphColor?: string;
}

const BRAND_FACES: Record<string, BrandFace> = {
  pilot: { bg: '#D22630', fg: '#FFFFFF', text: 'Pilot', fontSize: 25, italic: true },
  // Build #108 (item 5, Austin, Dec 23, 2026, 2:04 PM
  // CT): the Flying J face is redrawn to the REAL logo
  // Austin pulled up himself (his Logopedia screenshot,
  // trimmed at ~/workspace/user/files/flying-j-logo-
  // trimmed.jpg): a RED badge, "FLYING" in bold white
  // italic, and the yellow swoosh sweeping along the
  // bottom. Through #107 the face was the old yellow
  // box with red "Flying J" lettering — a whole
  // different idea, his words. The wordmark rides high
  // (textY) to clear the swoosh, same one-element
  // discipline as every other face.
  flyingj: {
    bg: '#E01A22',
    fg: '#FFFFFF',
    text: 'FLYING',
    fontSize: 22,
    italic: true,
    swoosh: '#FFC72C',
    textY: 40,
  },
  // Build #107 (item 8, Austin, Dec 23, 2026): the
  // Love's face is redrawn to the badge picture he
  // approved (❤️, Dec 23 9:38 AM ET): yellow badge, a
  // BIG red heart, and "Love's" in BOLD BLACK — the
  // wordmark was red through #106 and the heart small.
  loves: {
    bg: '#FFD200',
    fg: '#111111',
    text: "Love's",
    fontSize: 23,
    heart: true,
    heartColor: '#E01A22',
    heartScale: 1.25,
  },
  // Build #109 (item 4): TA redrawn to the real mark —
  // the trademark is the interlocking letters on a WHITE
  // field: "T" in blue, "A" in red, both outlined in the
  // brand blue (USPTO description). Through #108 the face
  // was plain white "TA" on blue — wrong field, wrong
  // letter colors. The two letters overlap (textX/text2X)
  // for the interlock.
  ta: {
    bg: '#FFFFFF',
    fg: '#0057B8',
    text: 'T',
    text2: 'A',
    fg2: '#E31837',
    textX: 38,
    text2X: 57,
    fontSize: 36,
    italic: true,
    textY: 47,
    stroke: '#0057B8',
  },
  petro: { bg: '#D22630', fg: '#FFFFFF', text: 'Petro', fontSize: 25, italic: true, stripe: '#0E7A3D' },
  quiktrip: { bg: '#D22630', fg: '#FFFFFF', text: 'QT', fontSize: 32, ring: true },
  // Build #109 (item 4): Kwik Trip's real wordmark is a
  // bold RED italic on WHITE — the old face was white on
  // blue (#0072CE), the wrong colors entirely.
  kwiktrip: {
    bg: '#FFFFFF',
    fg: '#E31837',
    text: 'Kwik Trip',
    fontSize: 19,
    italic: true,
    stroke: '#E31837',
  },
  caseys: { bg: '#D22630', fg: '#FFFFFF', text: "Casey's", fontSize: 21, italic: true },
  // Build #109 (item 4): Buc-ee's real mark is the
  // BEAVER mascot head on the yellow field with the red
  // wordmark under it — the old face was brown text only.
  // The beaver is drawn from primitives in the renderer.
  bucees: {
    bg: '#FFD21F',
    fg: '#D22630',
    text: "Buc-ee's",
    fontSize: 16,
    glyph: 'beaver',
    textY: 60,
  },
  // Build #109 (item 4): Maverik's current sign is WHITE
  // italic lettering on black with the red swoosh — the
  // old face was red text, no swoosh.
  maverik: {
    bg: '#111111',
    fg: '#FFFFFF',
    text: 'Maverik',
    fontSize: 20,
    italic: true,
    swoosh: '#E31837',
  },
  sappbros: { bg: '#1F3A93', fg: '#FFFFFF', text: 'Sapp Bros', fontSize: 19 },
  // Build #109 (item 4): AMBEST's wordmark runs italic.
  ambest: { bg: '#0057B8', fg: '#FFD200', text: 'AMBEST', fontSize: 20, italic: true },
  // Build #109 (item 4): Bosselman's wordmark carries
  // the red swoosh underline.
  bosselman: {
    bg: '#0057B8',
    fg: '#FFFFFF',
    text: 'Bosselman',
    fontSize: 17,
    swoosh: '#E31837',
  },
  townpump: { bg: '#0E7A3D', fg: '#FFFFFF', text: 'Town Pump', fontSize: 18 },
  speedway: { bg: '#E31837', fg: '#FFFFFF', text: 'Speedway', fontSize: 20, italic: true },
  // Build #109 (item 4, named by Austin): Road Ranger
  // redrawn to the real sign — a BLUE field, white
  // lettering, and the brand's RED HORSE-HEAD mark above
  // the words. The old face was GREEN with plain text —
  // wrong color, no horse.
  roadranger: {
    bg: '#0B4EA2',
    fg: '#FFFFFF',
    text: 'Road Ranger',
    fontSize: 14,
    glyph: 'horse',
    glyphColor: '#E31837',
    textY: 57,
  },
};

// A small heart, centered at (46, 17) in the 92×68 viewBox.
const HEART_PATH =
  'M46 26 C40 19 31 15.5 31 9.5 C31 5.6 34 3.4 37.2 3.4 ' +
  'C40.4 3.4 43.8 5.6 46 9 C48.2 5.6 51.6 3.4 54.8 3.4 ' +
  'C58 3.4 61 5.6 61 9.5 C61 15.5 52 19 46 26 Z';

// Build #109 (item 4): Road Ranger's horse head — our own
// stylized profile (ear, forehead, muzzle, jaw, mane line)
// authored in a ~28×30 box, placed top-center above the
// wordmark like Love's heart. Evokes the brand's red
// horse-head mark; it is not a traced copy.
const HORSE_PATH109 =
  'M18 0 L21 5 L25 9 L23 16 L21 29 L14 29 L15 22 L7 21 L3 16 L8 9 L14 4 Z';

export const BrandBadge = memo(function BrandBadge({
  brand,
}: {
  brand: string;
}) {
  const face = BRAND_FACES[brand];
  if (!face) return null;
  const textY = face.textY ?? (face.heart ? 55 : 44);
  return (
    <Svg width={46} height={34} viewBox="0 0 92 68">
      <Rect
        x={2}
        y={2}
        width={88}
        height={64}
        rx={10}
        fill={face.bg}
        stroke={face.stroke ?? 'rgba(255,255,255,0.92)'}
        strokeWidth={3}
      />
      {face.ring ? (
        <Rect
          x={9}
          y={9}
          width={74}
          height={50}
          rx={7}
          fill="none"
          stroke={face.fg}
          strokeWidth={3}
        />
      ) : null}
      {face.stripe ? (
        <Rect x={5} y={56} width={82} height={7} rx={3} fill={face.stripe} />
      ) : null}
      {face.swoosh ? (
        <Path
          d="M6 51 Q46 63 86 49 L86 57 Q46 68 6 59 Z"
          fill={face.swoosh}
        />
      ) : null}
      {face.heart ? (
        <Path
          d={HEART_PATH}
          fill={face.heartColor ?? face.fg}
          transform={
            face.heartScale
              ? `translate(46 17) scale(${face.heartScale}) translate(-46 -17)`
              : undefined
          }
        />
      ) : null}
      {face.glyph === 'horse' ? (
        <Path
          d={HORSE_PATH109}
          fill={face.glyphColor ?? '#E31837'}
          transform="translate(32 2)"
        />
      ) : null}
      {face.glyph === 'beaver' ? (
        <>
          <Circle cx={33.5} cy={20} r={4.5} fill="#7A4A21" />
          <Circle cx={58.5} cy={20} r={4.5} fill="#7A4A21" />
          <Circle cx={46} cy={28} r={13} fill="#7A4A21" />
          <Path d="M33 22 A13 13 0 0 1 59 22 Z" fill="#D22630" />
          <Rect x={31} y={21} width={30} height={3.5} rx={1.75} fill="#D22630" />
          <Ellipse cx={46} cy={33} rx={7} ry={5} fill="#D9B380" />
          <Ellipse cx={46} cy={30.5} rx={2.6} ry={1.8} fill="#26221F" />
          <Rect
            x={43.5}
            y={34.5}
            width={5}
            height={5}
            rx={1}
            fill="#FFFFFF"
            stroke="#8A8A8A"
            strokeWidth={0.6}
          />
          <Circle cx={41} cy={25} r={1.7} fill="#1A1A1A" />
          <Circle cx={51} cy={25} r={1.7} fill="#1A1A1A" />
        </>
      ) : null}
      {face.text2 ? (
        <>
          <SvgText
            x={face.textX ?? 46}
            y={textY}
            textAnchor="middle"
            fill={face.fg}
            fontSize={face.fontSize}
            fontWeight="bold"
            fontStyle={face.italic ? 'italic' : 'normal'}>
            {face.text}
          </SvgText>
          <SvgText
            x={face.text2X ?? 46}
            y={textY}
            textAnchor="middle"
            fill={face.fg2 ?? face.fg}
            fontSize={face.fontSize}
            fontWeight="bold"
            fontStyle={face.italic ? 'italic' : 'normal'}>
            {face.text2}
          </SvgText>
        </>
      ) : (
        <SvgText
          x={46}
          y={textY}
          textAnchor="middle"
          fill={face.fg}
          fontSize={face.fontSize}
          fontWeight="bold"
          fontStyle={face.italic ? 'italic' : 'normal'}>
          {face.text}
        </SvgText>
      )}
    </Svg>
  );
});
