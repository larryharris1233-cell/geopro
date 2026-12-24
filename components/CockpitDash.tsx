// Build #51 (Dec 9, 2026): the COCKPIT DASH — Austin's idea
// ("use the steering wheel and the dash to our advantage"):
// while navigating, one tap swaps the map for a full-screen
// truck dash. Every readout is REAL data the map screen
// already computes — nothing here is decorative except the
// wheel and the frame:
//   - SPEED: the live GPS speed (speedMph state).
//   - LIMIT: the posted-limit layer's speedLimitMph — the same
//     value the nav strip's LIMIT badge shows, BLANK ("—")
//     when the layer doesn't know, never a guess. (Google's
//     Roads API speed limits are not available to this app —
//     the baked key is Routes-restricted and googleRouting.ts
//     documents that Google provides no speed limits in this
//     setup — so the dash reads the app's own posted-limit
//     layer, exactly like the strip does.)
//   - TEMP: the Open-Meteo current conditions (weatherNow),
//     the same feed as the temp chip.
//   - NEXT TURN: the turn banner's own figures (bannerMainText
//     + distance to the next REAL maneuver).
//   - TURN SIGNALS: the correct side BLINKS once the turn is
//     within ~0.5 mi — like the truck's real signal (Austin's
//     ask; his distance figures came through garbled, ~0.5 mi
//     start is the working threshold).
//   - Bottom bar: miles to destination, time remaining, ETA,
//     and the clock / heading ride the wheel hub + top bar.
// The component is a pure overlay: map.tsx keeps navigating,
// announcing and rerouting underneath; MAP (or ✕) exits back.
//
// Build #52 (Austin, Dec 9, 2026, evening): the dash is
// rebuilt to his blue cockpit art, with his addendum — "show
// road outside the windshield." The windshield is NOT a
// drawing: this overlay leaves a real window open at the top
// of the screen and the LIVE MAP shows through it — the same
// map instance, still heading-up with the route line on it.
// While the dash is up, map.tsx frames that map for the
// window (the follow camera anchors the truck just inside
// the window's lower edge and eases the zoom in — see
// aheadCenter's dash branch in map.tsx) and hides its own
// top chrome (turn banner, destination chip, readouts,
// right-column buttons) so nothing double-prints through the
// glass. The cockpit — header band, pillars, dash band,
// wheel — is drawn around the window in the art's blue
// colorway. The dash band carries the needle-style speed
// gauge (left), the next-turn panel (center), the LIMIT sign
// + temperature (right), and the turn signals at its corners.
// One honest deviation from the art: the windshield view is
// NOT pitched. Both map displays force camera pitch to 0 by
// design (the #44–#51 marker work — a pitched camera is what
// slid the truck marker off its GPS point), so the road
// ahead shows flat heading-up rather than tilted; the zoom
// bump is what buys the look-ahead.
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { memo, useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';

const SIGNAL_RANGE_MI = 0.5;

// Build #52: the windshield window's height as a fraction of
// the screen height. SHARED with map.tsx: the follow camera
// anchors the truck just inside the window's lower edge, so
// this number and the camera math must never drift apart.
// Build #54 (Austin, Dec 10, 2026): 0.36 → 0.58 — his dash
// screenshot verdict was that the windshield showed too
// little of the road and the interior (dash band + wheel)
// took too much of the screen. The wheel and band shrink to
// fit the compressed interior below (see wheelSize/gaugeSize).
export const DASH_WINDSHIELD_FRAC = 0.58;

export interface CockpitDashProps {
  speedMph: number | null;
  speedLimitMph: number | null;
  tempF: number | null;
  weatherLabel: string | null;
  turnText: string | null;
  turnDistText: string | null;
  turnDir: 'left' | 'right' | 'straight' | null;
  distToTurnMi: number | null;
  remainMiles: number | null;
  remainMinutes: number | null;
  etaText: string | null;
  headingText: string | null;
  roadText: string | null;
  onExit: () => void;
  // Build #60 (Austin, Dec 12, 2026): the weigh-station switch
  // state rides the dash too — he found his switch OFF without
  // knowing it, so the state shows on every driving surface.
  // null = prefs not loaded yet (renders '—', never a guess).
  weighOn: boolean | null;
  onToggleWeigh: () => void;
  // Build #110 (item 2, Austin, Dec 23, 2026): the HEADLIGHTS
  // push button — the beams' master switch state (the beams
  // draw only at night regardless; this is his manual
  // off/on on top of the automatic night switch-on).
  headlightsOn110: boolean;
  onToggleHeadlights110: () => void;
}

function formatRemain(minutes: number | null): string {
  if (minutes === null) return '—';
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}

// Build #105 (lag round 2 — audit finding 8): memoized.
// Through #104 this 700-line dash re-rendered on every
// MapScreen render whenever dash mode was up (its call site
// passed fresh inline handlers each time). map.tsx now
// passes stable handlers (dashCbRef105), so the memo holds
// and the dash re-renders only when a readout prop changes.
export const CockpitDash = memo(function CockpitDash(
  props: CockpitDashProps,
) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const clock = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(now);

  // Turn-signal blink: a ~530 ms phase, running only while a
  // left/right maneuver is inside the signal range — a parked
  // interval costs nothing the rest of the drive.
  const signalSide =
    (props.turnDir === 'left' || props.turnDir === 'right') &&
    props.distToTurnMi !== null &&
    props.distToTurnMi <= SIGNAL_RANGE_MI
      ? props.turnDir
      : null;
  const [blinkOn, setBlinkOn] = useState(true);
  useEffect(() => {
    if (!signalSide) return;
    const id = setInterval(() => setBlinkOn((b) => !b), 530);
    return () => clearInterval(id);
  }, [signalSide]);
  const signalOpacity = (side: 'left' | 'right') =>
    signalSide === side ? (blinkOn ? 1 : 0.1) : 0.14;

  const speed = props.speedMph === null ? null : Math.round(props.speedMph);
  // Needle sweep: −120° (0 mph) to +120° (85 mph) across the
  // gauge face, the classic dash arc.
  const speedFrac = Math.min(1, Math.max(0, (props.speedMph ?? 0) / 85));
  const needleDeg = -120 + speedFrac * 240;
  // Gauge tick marks every 24° of the sweep.
  const ticks = Array.from({ length: 11 }, (_, i) => -120 + i * 24);

  const turnIcon =
    props.turnDir === 'left'
      ? 'arrow-left-bold'
      : props.turnDir === 'right'
        ? 'arrow-right-bold'
        : 'arrow-up-bold';

  // The windshield window: full width minus the pillars, from
  // just under the header band to DASH_WINDSHIELD_FRAC of the
  // screen. map.tsx's dash camera branch anchors the truck
  // just inside this window's lower edge.
  const winTop = insets.top + 56;
  const winBottom = H * DASH_WINDSHIELD_FRAC;
  const winX0 = 16;
  const winX1 = W - 16;

  // Build #54: the interior pieces shrink with the taller
  // windshield — the wheel most of all (Austin: "make the
  // steering wheel and everything inside smaller"). Slightly
  // smaller still on short screens so the band + wheel +
  // bottom bar always fit under the glass.
  const wheelSize = H < 820 ? 128 : 148;
  // Build #98 (item 10): on a narrow screen the gauge also
  // steps down — at full size it squeezed the center turn
  // panel to ~60 dp and the instruction fragmented into
  // "Tur / n r… / on …" (Austin's Dec 21 dash shot).
  const gaugeSize = W < 380 ? 96 : H < 820 ? 102 : 112;

  // Build #98 (item 9, Austin, Dec 21, 2026, 2:28–2:30 PM
  // CT): the rear-view mirror readout. Default: MILES LEFT
  // big with TIME LEFT under it (once a destination is set —
  // remainMiles non-null). When a turn is CLOSE (inside
  // 1.0 mi — the same window the banner arrow rides), the
  // mirror swaps to the turn arrow + miles to the turn until
  // the turn completes, then swaps back. No destination =
  // the mirror stays an empty mirror.
  // Build #99 (item 3, Austin's ruling Dec 21, 2026): the
  // mirror swap rides the same speed-priced window as the
  // beside-rig arrow — 1.0 mi when the current road's limit
  // is over 45, 0.5 mi at 45 or under (no limit known: the
  // 1.0 mi window). Mirrors signalRangeMi99 in map.tsx.
  const mirrorRangeMi99 =
    props.speedLimitMph !== null && props.speedLimitMph <= 45
      ? 0.5
      : 1.0;
  const mirrorTurn98 =
    (props.turnDir === 'left' || props.turnDir === 'right') &&
    props.distToTurnMi !== null &&
    props.distToTurnMi <= mirrorRangeMi99;
  const mirrorMiles98 =
    props.remainMiles === null
      ? null
      : props.remainMiles < 10
        ? props.remainMiles.toFixed(1)
        : String(Math.round(props.remainMiles));

  return (
    <View style={styles.root}>
      {/* The cockpit body. Everything is opaque EXCEPT the
          windshield window — the live map shows through it. */}
      <Svg
        style={StyleSheet.absoluteFill}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="dashBody" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0A2242" />
            <Stop offset="0.35" stopColor="#071A33" />
            <Stop offset="1" stopColor="#040D1B" />
          </LinearGradient>
        </Defs>
        {/* Header band above the glass. */}
        <Rect x="0" y="0" width={W} height={winTop + 8} fill="#050F1E" />
        {/* Pillars beside the glass. */}
        <Rect x="0" y={winTop} width={winX0} height={winBottom - winTop} fill="#050F1E" />
        <Rect x={winX1} y={winTop} width={W - winX1} height={winBottom - winTop} fill="#050F1E" />
        {/* Dash body below the glass. */}
        <Rect x="0" y={winBottom} width={W} height={H - winBottom} fill="url(#dashBody)" />
        {/* Windshield frame: top beam, slanted A-pillars, cowl. */}
        <Rect x={winX0 - 3} y={winTop - 3} width={winX1 - winX0 + 6} height={6} fill="#2A6BA8" />
        <Line x1={winX0 + 10} y1={winBottom} x2={winX0 - 2} y2={winTop} stroke="#0A2242" strokeWidth={11} />
        <Line x1={winX0 + 10} y1={winBottom} x2={winX0 - 2} y2={winTop} stroke="#35A7FF" strokeWidth={2} opacity={0.5} />
        <Line x1={winX1 - 10} y1={winBottom} x2={winX1 + 2} y2={winTop} stroke="#0A2242" strokeWidth={11} />
        <Line x1={winX1 - 10} y1={winBottom} x2={winX1 + 2} y2={winTop} stroke="#35A7FF" strokeWidth={2} opacity={0.5} />
        {/* Rear-view mirror at the top center of the glass.
            Build #98 (item 9): enlarged (72×22 → 168×58) to
            carry the mirror readout — MILES LEFT big with
            TIME LEFT under it, swapping to the turn arrow +
            miles when a turn is close (see the overlay view
            below the SVG). */}
        <Rect x={W / 2 - 84} y={winTop + 5} width={168} height={58} rx={10} fill="#0A2242" stroke="#2A6BA8" strokeWidth={2} />
        {/* The cowl — the dash's top edge under the glass. */}
        <Rect x="0" y={winBottom - 4} width={W} height={10} fill="#0A2242" opacity={0.95} />
        {/* Gauge cluster panel behind the dash band. Build
            #54: shallower (176 → 146) for the compressed
            interior under the taller windshield. */}
        <Rect x={10} y={winBottom + 10} width={W - 20} height={146} rx={18} fill="#071A33" stroke="#35A7FF" strokeOpacity={0.35} strokeWidth={1} />
      </Svg>

      {/* Build #98 (item 9): the mirror readout, laid over
          the enlarged mirror rect drawn in the SVG above
          (same coordinates). Read-only — never takes
          touches. */}
      {mirrorTurn98 || mirrorMiles98 !== null ? (
        <View
          pointerEvents="none"
          style={[
            styles.mirrorOverlay98,
            { top: winTop + 5, left: W / 2 - 84 },
          ]}>
          {mirrorTurn98 ? (
            <View style={styles.mirrorTurnRow98}>
              <MaterialCommunityIcons
                name={turnIcon}
                size={26}
                color="#2EE66B"
              />
              <Text style={styles.mirrorTurnText98} numberOfLines={1}>
                {props.turnDistText ?? '—'}
              </Text>
            </View>
          ) : (
            <>
              <Text style={styles.mirrorMiles98} numberOfLines={1}>
                {mirrorMiles98} MI LEFT
              </Text>
              <Text style={styles.mirrorTime98} numberOfLines={1}>
                {formatRemain(props.remainMinutes)} left
              </Text>
            </>
          )}
        </View>
      ) : null}

      <View
        style={[
          styles.content,
          { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 10 },
        ]}>
        {/* Top bar: clock + heading left, the ONE HLC logo
            centered (Build #52 branding), MAP exits right. */}
        <View style={styles.topBar}>
          <Text style={styles.clock}>
            {clock}
            {props.headingText ? (
              <Text style={styles.heading}>  ·  {props.headingText}</Text>
            ) : null}
          </Text>
          <Image
            source={require('../assets/brand/hlc-logo.png')}
            style={styles.topLogo}
          />
          <Pressable
            onPress={props.onExit}
            accessibilityRole="button"
            accessibilityLabel="Exit dash, back to the map"
            style={({ pressed }) => [styles.exitBtn, pressed && styles.pressed]}>
            <MaterialCommunityIcons name="map" size={20} color="#BFE6FF" />
            <Text style={styles.exitText}>MAP</Text>
          </Pressable>
        </View>

        {/* The windshield window — empty space; the live map
            shows through it. */}
        <View style={{ height: Math.max(0, winBottom - winTop - 6) }} />

        {/* Dash band: signal · needle gauge · next turn ·
            LIMIT + temp · signal. */}
        <View style={styles.band}>
          <MaterialCommunityIcons
            name="arrow-left-bold"
            size={34}
            color="#2EE66B"
            style={{ opacity: signalOpacity('left'), marginTop: 6 }}
          />

          <View
            style={[styles.gauge, { width: gaugeSize, height: gaugeSize }]}>
            <Svg width={gaugeSize} height={gaugeSize} viewBox="0 0 120 120">
              <Circle cx="60" cy="60" r="54" stroke="#14365C" strokeWidth="7" fill="#050F1E" />
              <Circle cx="60" cy="60" r="54" stroke="#35A7FF" strokeWidth="2" fill="none" opacity={0.6} />
              {ticks.map((deg) => (
                <Line
                  key={deg}
                  x1="60"
                  y1="12"
                  x2="60"
                  y2={deg % 60 === 0 ? '22' : '19'}
                  stroke="#57C7FF"
                  strokeWidth={deg % 60 === 0 ? 3 : 2}
                  transform={`rotate(${deg} 60 60)`}
                />
              ))}
              <Line
                x1="60"
                y1="60"
                x2="60"
                y2="20"
                stroke="#FFB340"
                strokeWidth={4}
                strokeLinecap="round"
                transform={`rotate(${needleDeg} 60 60)`}
              />
              <Circle cx="60" cy="60" r="7" fill="#0A2242" stroke="#FFB340" strokeWidth={2} />
            </Svg>
            <View style={styles.gaugeCenter}>
              <Text style={styles.speedNum}>{speed ?? '—'}</Text>
              <Text style={styles.gaugeLabel}>MPH</Text>
            </View>
          </View>

          <View style={styles.turnPanel}>
            <MaterialCommunityIcons name={turnIcon} size={32} color="#EAF6FF" />
            <Text style={styles.turnDist} adjustsFontSizeToFit numberOfLines={1}>
              {props.turnDistText ?? '—'}
            </Text>
            <Text
              style={styles.turnText}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.6}>
              {props.turnText ?? 'Continue'}
            </Text>
            {props.roadText ? (
              <Text
                style={styles.roadText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}>
                on {props.roadText}
              </Text>
            ) : null}
          </View>

          <View style={styles.rightCluster}>
            <View style={styles.limitSign}>
              <Text style={styles.limitLabel}>LIMIT</Text>
              <Text style={styles.limitNum}>{props.speedLimitMph ?? '—'}</Text>
            </View>
            <View style={styles.tempBox}>
              <Text style={styles.tempNum}>
                {props.tempF !== null ? `${Math.round(props.tempF)}°` : '—'}
              </Text>
              <Text
                style={styles.tempLabel}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}>
                {props.weatherLabel ?? ''}
              </Text>
            </View>
          </View>

          <MaterialCommunityIcons
            name="arrow-right-bold"
            size={34}
            color="#2EE66B"
            style={{ opacity: signalOpacity('right'), marginTop: 6 }}
          />
        </View>

        {/* The wheel, hub = heading. Build #54: 216 → ~148
            (wheelSize) — the smaller wheel Austin asked for. */}
        <View style={styles.wheelWrap}>
          <Svg width={wheelSize} height={wheelSize} viewBox="0 0 240 240">
            <Circle cx="120" cy="120" r="112" stroke="#1D4E79" strokeWidth="15" fill="none" />
            <Circle cx="120" cy="120" r="97" stroke="#35A7FF" strokeWidth="3" fill="none" opacity="0.55" />
            <Circle cx="120" cy="120" r="88" stroke="#57C7FF" strokeWidth="1.5" fill="none" opacity="0.3" />
            <Line x1="120" y1="120" x2="42" y2="172" stroke="#2A6BA8" strokeWidth="13" strokeLinecap="round" />
            <Line x1="120" y1="120" x2="198" y2="172" stroke="#2A6BA8" strokeWidth="13" strokeLinecap="round" />
            <Line x1="120" y1="120" x2="120" y2="212" stroke="#2A6BA8" strokeWidth="13" strokeLinecap="round" />
            <Circle cx="120" cy="120" r="31" fill="#0A2242" stroke="#57C7FF" strokeWidth="3" />
          </Svg>
          <View style={styles.hubCenter}>
            <Text style={styles.hubText}>{props.headingText ?? '—'}</Text>
          </View>
        </View>

        {/* Bottom bar: the trip numbers. */}
        <View style={styles.bottomBar}>
          <View style={styles.tripCell}>
            <Text style={styles.tripNum}>
              {props.remainMiles !== null
                ? props.remainMiles < 10
                  ? props.remainMiles.toFixed(1)
                  : String(Math.round(props.remainMiles))
                : '—'}
            </Text>
            <Text style={styles.tripLabel}>MI LEFT</Text>
          </View>
          <View style={styles.tripCell}>
            <Text style={styles.tripNum}>{formatRemain(props.remainMinutes)}</Text>
            <Text style={styles.tripLabel}>DRIVE TIME</Text>
          </View>
          <View style={styles.tripCell}>
            <Text style={styles.tripNum}>{props.etaText ?? '—'}</Text>
            <Text style={styles.tripLabel}>ARRIVE</Text>
          </View>
          {/* Build #60: the weigh switch as a dash cell — same
              tap-to-flip switch as the map chip; OFF renders in
              alarm red so it can't be missed here either. */}
          <Pressable
            onPress={props.onToggleWeigh}
            accessibilityRole="button"
            accessibilityLabel={
              props.weighOn
                ? 'Weigh stations are ON. Tap to turn them off.'
                : 'Weigh stations are OFF. Tap to turn them on.'
            }
            style={({ pressed }) => [
              styles.tripCell,
              pressed && styles.pressed,
            ]}>
            <Text
              style={[
                styles.tripNum,
                props.weighOn === false && styles.weighOffNum,
              ]}>
              {props.weighOn === null ? '—' : props.weighOn ? 'ON' : 'OFF'}
            </Text>
            <Text style={styles.tripLabel}>⚖️ WEIGH</Text>
          </Pressable>
          {/* Build #110 (item 2, Austin, Dec 23, 2026): the
              HEADLIGHTS push button, built to his approved
              picture — a big amber push button with the
              headlight symbol, the HEADLIGHTS label under
              it, and a green ON dot lit while the beams'
              switch is on. The beams themselves still only
              draw at night. */}
          <Pressable
            onPress={props.onToggleHeadlights110}
            accessibilityRole="button"
            accessibilityLabel={
              props.headlightsOn110
                ? 'Headlight beams are ON. Tap to turn them off.'
                : 'Headlight beams are OFF. Tap to turn them on.'
            }
            style={({ pressed }) => [
              styles.tripCell,
              pressed && styles.pressed,
            ]}>
            <View
              style={[
                styles.headlightBtn110,
                props.headlightsOn110 && styles.headlightBtnOn110,
              ]}>
              <Svg width="30" height="22" viewBox="0 0 30 22">
                <Path
                  d="M15 2.5 A 8.5 8.5 0 0 1 15 19.5 Z"
                  fill="#23160A"
                />
                <Line x1="0.5" y1="4.5" x2="9" y2="4.5" stroke="#23160A" strokeWidth="2.4" strokeLinecap="round" />
                <Line x1="0.5" y1="11" x2="9" y2="11" stroke="#23160A" strokeWidth="2.4" strokeLinecap="round" />
                <Line x1="0.5" y1="17.5" x2="9" y2="17.5" stroke="#23160A" strokeWidth="2.4" strokeLinecap="round" />
              </Svg>
              <View
                style={[
                  styles.headlightDot110,
                  {
                    backgroundColor: props.headlightsOn110
                      ? '#39FF14'
                      : 'rgba(35,22,10,0.35)',
                  },
                ]}
              />
            </View>
            <Text style={styles.tripLabel}>HEADLIGHTS</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 60,
    elevation: 60,
  },
  content: {
    flex: 1,
    paddingHorizontal: 14,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  topLogo: {
    width: 34,
    height: 34,
    borderRadius: 9,
  },
  clock: {
    color: '#EAF6FF',
    fontSize: 21,
    fontWeight: '700',
  },
  heading: {
    color: '#8FB8D8',
    fontSize: 17,
    fontWeight: '600',
  },
  exitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(53,167,255,0.16)',
    borderColor: '#35A7FF',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  exitText: {
    color: '#BFE6FF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  band: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingHorizontal: 8,
  },
  gauge: {
    width: 112,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeCenter: {
    position: 'absolute',
    alignItems: 'center',
    // Build #98 (item 10): proportional to the gauge size
    // (was a fixed 62 tuned to the 112 gauge) so the speed
    // number stays centered when the gauge steps down.
    top: '55%',
  },
  speedNum: {
    color: '#EAF6FF',
    fontSize: 27,
    fontWeight: '800',
    lineHeight: 29,
  },
  gaugeLabel: {
    color: '#8FB8D8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
  },
  turnPanel: {
    flex: 1,
    // Build #98 (item 10): the panel may shrink (and its
    // texts shrink-to-fit) instead of wrapping into
    // fragments on narrow screens.
    flexShrink: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingTop: 2,
  },
  // Build #98 (item 9): the mirror readout overlay.
  mirrorOverlay98: {
    position: 'absolute',
    width: 168,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  mirrorTurnRow98: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mirrorMiles98: {
    color: '#EAF6FF',
    fontSize: 21,
    fontWeight: '800',
  },
  mirrorTime98: {
    color: '#8FB8D8',
    fontSize: 12,
    fontWeight: '700',
  },
  mirrorTurnText98: {
    color: '#EAF6FF',
    fontSize: 19,
    fontWeight: '800',
  },
  turnDist: {
    color: '#EAF6FF',
    fontSize: 24,
    fontWeight: '800',
    marginTop: 2,
  },
  turnText: {
    color: '#BFE6FF',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 2,
  },
  roadText: {
    color: '#8FB8D8',
    fontSize: 13,
    marginTop: 3,
  },
  rightCluster: {
    alignItems: 'center',
    gap: 8,
    width: 76,
  },
  limitSign: {
    backgroundColor: '#F4F7FA',
    borderColor: '#D33A2C',
    borderWidth: 3,
    borderRadius: 10,
    width: 68,
    alignItems: 'center',
    paddingVertical: 4,
  },
  limitLabel: {
    color: '#14202E',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  limitNum: {
    color: '#14202E',
    fontSize: 27,
    fontWeight: '800',
    lineHeight: 30,
  },
  tempBox: {
    alignItems: 'center',
  },
  tempNum: {
    color: '#EAF6FF',
    fontSize: 22,
    fontWeight: '800',
  },
  tempLabel: {
    color: '#8FB8D8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  wheelWrap: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 'auto',
  },
  hubCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  hubText: {
    color: '#EAF6FF',
    fontSize: 16,
    fontWeight: '800',
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    backgroundColor: 'rgba(10,34,66,0.85)',
    borderColor: 'rgba(53,167,255,0.35)',
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  tripCell: {
    alignItems: 'center',
    minWidth: 84,
  },
  // Build #110 (item 2): the HEADLIGHTS push button — a big
  // amber dome of a button (his approved picture), darker
  // rim, with the ON dot riding its upper right. While the
  // switch is off the amber dulls so the state reads at a
  // glance.
  headlightBtn110: {
    alignItems: 'center',
    backgroundColor: '#B97E1E',
    borderColor: '#6E4A08',
    borderRadius: 24,
    borderWidth: 2,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  headlightBtnOn110: {
    backgroundColor: '#FFB52E',
    borderColor: '#8A5A00',
  },
  headlightDot110: {
    borderRadius: 4,
    height: 8,
    position: 'absolute',
    right: 5,
    top: 5,
    width: 8,
  },
  tripNum: {
    color: '#EAF6FF',
    fontSize: 21,
    fontWeight: '800',
  },
  tripLabel: {
    color: '#8FB8D8',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginTop: 2,
  },
  // Build #60: weigh OFF on the dash — alarm red, same signal
  // as the map chip's red OFF state.
  weighOffNum: {
    color: '#FF5A5A',
  },
});
