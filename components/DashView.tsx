// The DASH — menu-dash step, ported from the parked phase 4
// (item 3) onto the current tree. The nine-dots menu's Dash
// row opens this full-screen cockpit view, at parity with
// the OLD app's CockpitDash essentials (its own header notes,
// builds #87–#110):
//   - SPEED: the live GPS speed, big.
//   - LIMIT: the same posted-limit value the nav column
//     shows ("—" when the data doesn't know — never faked).
//   - NEXT TURN: the banner's own figures (arrow, road,
//     distance) — the same maneuver object, so the dash can
//     never argue with the banner.
//   - TURN SIGNALS: the correct corner blinks once the turn
//     is within ~0.5 mi, like the truck's real signal
//     (Austin's spec on the old app).
//   - The trip readouts: miles left, time left, arrival
//     clock — plus the weather, in the solid-white words
//     step 2 shipped (the parked draft's clear-glass text
//     was superseded by that ruling, so the dash reads the
//     weather the same way the map does).
// Anything the trip doesn't have yet, the dash says so in
// plain words instead of drawing blanks.

import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TurnArrow } from './TurnArrow';
import { formatDuration, formatMiles, formatTurnDistance } from '../constants/geo';
import type { NavSnapshot } from '../constants/navStore';
import type { ThemePalette } from '../constants/theme';

const SIGNAL_GREEN = '#22C55E';

export function DashView({
  nav,
  theme,
  onClose,
}: {
  nav: NavSnapshot;
  theme: ThemePalette;
  onClose: () => void;
}) {
  const m = nav.maneuver;
  const navigating = nav.status === 'navigating' || nav.status === 'arrived';
  const overspeed =
    nav.speedLimitMph != null && nav.speedMph > nav.speedLimitMph + 2;
  // Turn signals: correct side only, inside ~0.5 mi, ~530 ms
  // phase (the old dash's cadence).
  const signalSide =
    m && (m.kind === 'left' || m.kind === 'right') && m.distanceMi <= 0.5
      ? m.kind
      : null;
  const [phase, setPhase] = useState(true);
  useEffect(() => {
    if (!signalSide) return;
    const t = setInterval(() => setPhase((p) => !p), 530);
    return () => clearInterval(t);
  }, [signalSide]);

  const signal = (side: 'left' | 'right') => {
    const live = signalSide === side && phase;
    return (
      <Ionicons
        name={side === 'left' ? 'caret-back' : 'caret-forward'}
        size={72}
        color={SIGNAL_GREEN}
        style={{ opacity: live ? 1 : 0.14 }}
      />
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.chrome }]}>
      <View style={styles.topRow}>
        <Text style={[styles.title, { color: theme.text }]}>DASH</Text>
        <Pressable
          style={[styles.closeBtn, { backgroundColor: theme.accent }]}
          onPress={onClose}
          accessibilityLabel="Close dash">
          <Ionicons name="close" size={26} color="#FFFFFF" />
        </Pressable>
      </View>

      {/* Signals + next turn */}
      <View style={styles.turnRow}>
        {signal('left')}
        <View style={styles.turnCenter}>
          {navigating && m ? (
            <>
              <TurnArrow kind={m.kind} size={64} tone="white" />
              <Text style={[styles.turnDist, { color: theme.accent }]}>
                {m.isArrival ? 'Arriving' : `Turn in ${formatTurnDistance(m.distanceMi)}`}
              </Text>
              <Text style={[styles.turnRoad, { color: theme.text }]} numberOfLines={2}>
                {m.roadName}
              </Text>
            </>
          ) : (
            <Text style={[styles.notOnRoute, { color: theme.textDim }]}>
              Not on a route — the dash fills in once you&apos;re rolling.
            </Text>
          )}
        </View>
        {signal('right')}
      </View>

      {/* Speed + LIMIT sign */}
      <View style={styles.speedRow}>
        <View style={styles.speedBlock}>
          <Text
            style={[
              styles.speedNum,
              { color: overspeed ? theme.danger : theme.text },
            ]}>
            {Math.round(nav.speedMph)}
          </Text>
          <Text style={[styles.speedLabel, { color: theme.textDim }]}>MPH</Text>
        </View>
        <View style={styles.limitSign}>
          <Text style={styles.limitWord}>LIMIT</Text>
          <Text style={styles.limitNum}>
            {nav.speedLimitMph != null ? nav.speedLimitMph : '—'}
          </Text>
        </View>
      </View>

      {/* Trip readouts */}
      {navigating ? (
        <View style={styles.readoutRow}>
          <View style={styles.readout}>
            <Text style={[styles.readoutBig, { color: theme.text }]}>
              {formatMiles(nav.milesLeft)}
            </Text>
            <Text style={[styles.readoutLabel, { color: theme.textDim }]}>left</Text>
          </View>
          <View style={styles.readout}>
            <Text style={[styles.readoutBig, { color: theme.text }]}>
              {formatDuration(nav.minutesLeft)}
            </Text>
            <Text style={[styles.readoutLabel, { color: theme.textDim }]}>to go</Text>
          </View>
          <View style={styles.readout}>
            <Text style={[styles.readoutBig, { color: theme.text }]}>
              {nav.arrivalClock || '—'}
            </Text>
            <Text style={[styles.readoutLabel, { color: theme.textDim }]}>arrive</Text>
          </View>
        </View>
      ) : null}

      {nav.weather ? (
        <View style={styles.weatherRow}>
          <Text style={styles.weatherText}>
            {`${nav.weather.tempF}° ${nav.weather.label}`}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 45,
    paddingHorizontal: 18,
    paddingTop: 54,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 20, fontWeight: '900', letterSpacing: 2 },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  turnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 26,
    minHeight: 170,
  },
  turnCenter: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  turnDist: { fontSize: 21, fontWeight: '800', marginTop: 8, textAlign: 'center' },
  turnRoad: { fontSize: 27, fontWeight: '900', textAlign: 'center', marginTop: 2 },
  notOnRoute: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  speedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 34,
    marginTop: 18,
  },
  speedBlock: { alignItems: 'center' },
  speedNum: { fontSize: 96, fontWeight: '900', lineHeight: 100 },
  speedLabel: { fontSize: 15, fontWeight: '800', letterSpacing: 2 },
  limitSign: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 3,
    borderColor: '#111111',
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  limitWord: { color: '#111111', fontSize: 13, fontWeight: '900', letterSpacing: 1 },
  limitNum: { color: '#111111', fontSize: 40, fontWeight: '900', lineHeight: 44 },
  readoutRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 30,
  },
  readout: { alignItems: 'center' },
  readoutBig: { fontSize: 21, fontWeight: '900' },
  readoutLabel: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  weatherRow: { alignItems: 'center', marginTop: 26 },
  // The map's shipped weather words (step 2): solid white,
  // soft dark shadow — the same read on the dash.
  weatherText: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
});
