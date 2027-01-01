// Truck Stops by Brand — announce at 10 miles
// (Austin, Dec 26, 2026, with his old app's screen as the
// reference: "And this. List of all truck stops").
//
// The brand list is derived from the stop data itself
// (constants/poiData.ts stopBrands) — every brand in the
// 6,565-stop bundle gets a switch, plus the Independent /
// other bucket. The switches write the ONE record the nav
// engine reads, settings.announceBrands; a brand with no
// entry is OFF, and OFF means OFF. ALL ON / ALL OFF set
// every brand at once, exactly like the old app.
// Dec 27, 2026 (Austin): the list is alphabetical and the
// per-brand stop counts are gone from the rows.

import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNav } from '../constants/navStore';
import { stopBrands } from '../constants/poiData';
import { updateSettings, useSettings } from '../constants/settings';
import { DAY_THEME, NIGHT_THEME, type ThemePalette } from '../constants/theme';

function Pill({
  label,
  on,
  onPress,
  theme,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  theme: ThemePalette;
}) {
  return (
    <Pressable
      style={[
        styles.pill,
        on
          ? { backgroundColor: theme.accent, borderColor: theme.accent }
          : { borderColor: theme.textDim },
      ]}
      onPress={onPress}>
      <Text style={[styles.pillText, { color: on ? '#FFF' : theme.textDim }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function TruckBrandsScreen() {
  const settings = useSettings();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const night =
    settings.nightMode === 'night' ||
    (settings.nightMode === 'auto' && nav.night);
  const theme = night ? NIGHT_THEME : DAY_THEME;

  const brands = stopBrands();
  const isOn = (chain: string) => settings.announceBrands[chain] === true;
  const allOn = brands.every((b) => isOn(b.chain));

  const setAll = (on: boolean) => {
    const next: Record<string, boolean> = { ...settings.announceBrands };
    for (const b of brands) next[b.chain] = on;
    updateSettings({ announceBrands: next });
  };
  const toggle = (chain: string) =>
    updateSettings({
      announceBrands: { ...settings.announceBrands, [chain]: !isOn(chain) },
    });

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.chrome }]}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 40 }}>
      <Pressable onPress={() => router.back()} hitSlop={10}>
        <Text style={[styles.back, { color: theme.accent }]}>‹ More</Text>
      </Pressable>
      <Text style={[styles.title, { color: theme.text }]}>
        Truck Stops by Brand
      </Text>
      <Text style={[styles.sub, { color: theme.textDim }]}>
        Announce at 10 miles
      </Text>

      <View style={[styles.row, { backgroundColor: theme.panel }]}>
        <Text style={[styles.rowLabel, { color: theme.text }]}>All brands</Text>
        <View style={styles.pillPair}>
          <Pill label="ALL ON" on={allOn} onPress={() => setAll(true)} theme={theme} />
          <Pill
            label="ALL OFF"
            on={!brands.some((b) => isOn(b.chain))}
            onPress={() => setAll(false)}
            theme={theme}
          />
        </View>
      </View>

      {brands.map((b) => (
        <View key={b.chain} style={[styles.row, { backgroundColor: theme.panel }]}>
          <Text style={[styles.rowLabel, { color: theme.text }]}>{b.label}</Text>
          <Pill
            label={isOn(b.chain) ? 'ON' : 'OFF'}
            on={isOn(b.chain)}
            onPress={() => toggle(b.chain)}
            theme={theme}
          />
        </View>
      ))}

      <Text style={[styles.fine, { color: theme.textDim }]}>
        Every brand in the stop list gets its own switch — same as your old
        app. A brand that is off is never announced.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  back: { fontSize: 17, fontWeight: '800', paddingHorizontal: 16, marginBottom: 2 },
  title: { fontSize: 24, fontWeight: '900', paddingHorizontal: 16 },
  sub: { fontSize: 15, fontWeight: '600', paddingHorizontal: 16, marginTop: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    marginHorizontal: 12,
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowLabel: { fontSize: 17, fontWeight: '700', flex: 1, paddingRight: 10 },
  pillPair: { flexDirection: 'row', gap: 8 },
  pill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minWidth: 74,
    alignItems: 'center',
  },
  pillText: { fontSize: 14, fontWeight: '900' },
  fine: {
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 16,
    marginTop: 16,
    lineHeight: 18,
  },
});
