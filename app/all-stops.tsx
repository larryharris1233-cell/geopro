// All Truck Stops A–Z (MORE A–Z step, Dec 29, 2026).
//
// Austin's ask, from the Dec 29 build list: "on the
// MORE button, add ALL TRUCK STOPS in ALPHABETICAL
// ORDER, like the A-Z list from the Dec 26 build" —
// the Dec 26 build shipped the brand A–Z list
// (app/truck-brands); this is its companion: every one
// of the 6,565 bundled stops (constants/poiData
// TRUCK_STOPS), sorted by name, grouped under letter
// headers, each row the stop's name, town and state,
// and its road/exit line where the data carries one.
// Distances ride along when the nav store has a
// position (straight-line miles, recomputed only when
// the position bucket changes — the full-set scan runs
// in a memo, never on the per-fix loop). The driving
// face's three Stops cards are untouched; this list
// lives off the More tab, one tap in.

import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haversineM, METERS_PER_MILE } from '../constants/geo';
import { useNav } from '../constants/navStore';
import { TRUCK_STOPS } from '../constants/poiData';
import { useSettings } from '../constants/settings';
import { DAY_THEME, NIGHT_THEME, type ThemePalette } from '../constants/theme';
import type { TruckStop } from '../data/types';

interface StopSection {
  title: string;
  data: TruckStop[];
}

function letterOf(name: string): string {
  const c = (name ?? '').trim().charAt(0).toUpperCase();
  return c >= 'A' && c <= 'Z' ? c : '#';
}

export default function AllStopsScreen() {
  const settings = useSettings();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const night =
    settings.nightMode === 'night' ||
    (settings.nightMode === 'auto' && nav.night);
  const theme: ThemePalette = night ? NIGHT_THEME : DAY_THEME;

  const sections = useMemo<StopSection[]>(() => {
    const sorted = [...TRUCK_STOPS].sort((a, b) =>
      a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
    );
    const out: StopSection[] = [];
    for (const stop of sorted) {
      const letter = letterOf(stop.name);
      const last = out[out.length - 1];
      if (last && last.title === letter) last.data.push(stop);
      else out.push({ title: letter, data: [stop] });
    }
    return out;
  }, []);

  // Distance snapshot: straight-line miles from the
  // current position, bucketed to ~1 km so the list does
  // not re-derive on every GPS fix.
  const posBucket = nav.pos
    ? `${Math.round(nav.pos.latitude * 100)}:${Math.round(nav.pos.longitude * 100)}`
    : '';
  const milesById = useMemo(() => {
    if (!nav.pos) return null;
    const map = new Map<string, number>();
    for (const stop of TRUCK_STOPS) {
      map.set(
        stop.id,
        haversineM(nav.pos, {
          latitude: stop.latitude,
          longitude: stop.longitude,
        }) / METERS_PER_MILE,
      );
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posBucket]);

  return (
    <View style={[styles.root, { backgroundColor: theme.chrome }]}>
      <View style={{ paddingTop: insets.top + 12 }}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={[styles.back, { color: theme.accent }]}>‹ More</Text>
        </Pressable>
        <Text style={[styles.title, { color: theme.text }]}>
          All Truck Stops (A–Z)
        </Text>
        <Text style={[styles.sub, { color: theme.textDim }]}>
          Every truck stop in the app, in alphabetical order.
        </Text>
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        initialNumToRender={24}
        windowSize={11}
        stickySectionHeadersEnabled
        renderSectionHeader={({ section }) => (
          <View
            style={[
              styles.letterBar,
              { backgroundColor: theme.chrome, borderColor: theme.panelBorder },
            ]}>
            <Text style={[styles.letter, { color: theme.accent }]}>
              {section.title}
            </Text>
          </View>
        )}
        renderItem={({ item }) => {
          const miles = milesById?.get(item.id);
          return (
            <View style={[styles.row, { backgroundColor: theme.panel }]}>
              <View style={styles.rowMain}>
                <Text
                  style={[styles.name, { color: theme.text }]}
                  numberOfLines={1}>
                  {item.name}
                </Text>
                <Text
                  style={[styles.detail, { color: theme.textDim }]}
                  numberOfLines={1}>
                  {[item.city, item.state].filter(Boolean).join(', ')}
                  {item.interstate ? ` · ${item.interstate}` : ''}
                  {item.exit ? ` · Exit ${item.exit}` : ''}
                </Text>
              </View>
              {miles != null ? (
                <Text style={[styles.miles, { color: theme.textDim }]}>
                  {miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi
                </Text>
              ) : null}
            </View>
          );
        }}
        contentContainerStyle={{ paddingBottom: 40 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  back: { fontSize: 17, fontWeight: '700', paddingHorizontal: 16 },
  title: { fontSize: 28, fontWeight: '900', paddingHorizontal: 16, marginTop: 6 },
  sub: {
    fontSize: 15,
    fontWeight: '600',
    paddingHorizontal: 16,
    marginTop: 4,
    marginBottom: 8,
  },
  letterBar: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  letter: { fontSize: 15, fontWeight: '900' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginTop: 8,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 10,
  },
  rowMain: { flex: 1 },
  name: { fontSize: 16, fontWeight: '800' },
  detail: { fontSize: 12, fontWeight: '600', marginTop: 1 },
  miles: { fontSize: 13, fontWeight: '700' },
});
