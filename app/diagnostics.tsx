// Diagnostics — the readable log the #113 crash never had.
// Two lists: errors (message + stack, written by the global
// trap the moment anything throws) and stalls (JS-thread
// freezes over 1 second, with what the app was doing).
// Plain words, copyable by screenshot, clearable by hand.

import Constants from 'expo-constants';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { clearDiagnostics, useDiagnostics } from '../constants/diagnostics';
import { useNav } from '../constants/navStore';
import { useSettings } from '../constants/settings';
import { DAY_THEME, NIGHT_THEME } from '../constants/theme';

function when(t: number): string {
  const d = new Date(t);
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString()}`;
}

export default function DiagnosticsScreen() {
  const { errors, stalls } = useDiagnostics();
  const settings = useSettings();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const night =
    settings.nightMode === 'night' ||
    (settings.nightMode === 'auto' && nav.night);
  const theme = night ? NIGHT_THEME : DAY_THEME;
  const version = Constants.expoConfig?.version ?? '?';

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.chrome }]}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 32 }}>
      <Text style={[styles.title, { color: theme.text }]}>Diagnostics</Text>
      <Text style={[styles.fact, { color: theme.textDim }]}>
        Hammer Lane Fresh · version {version} · package com.geopro.app.fresh
      </Text>

      <Text style={[styles.head, { color: theme.accent }]}>
        Errors ({errors.length})
      </Text>
      {errors.length === 0 ? (
        <Text style={[styles.empty, { color: theme.textDim }]}>
          No errors logged. If the app ever crashes, the reason lands here.
        </Text>
      ) : (
        [...errors].reverse().map((e, i) => (
          <View key={i} style={[styles.card, { backgroundColor: theme.panel }]}>
            <Text style={[styles.cardTop, { color: theme.text }]}>
              {when(e.t)} · {e.source}
            </Text>
            <Text style={[styles.cardMsg, { color: theme.danger }]}>{e.message}</Text>
            {e.stack ? (
              <Text style={[styles.cardStack, { color: theme.textDim }]} numberOfLines={14}>
                {e.stack}
              </Text>
            ) : null}
          </View>
        ))
      )}

      <Text style={[styles.head, { color: theme.accent }]}>
        Freezes over 1 second ({stalls.length})
      </Text>
      {stalls.length === 0 ? (
        <Text style={[styles.empty, { color: theme.textDim }]}>
          No freezes measured yet.
        </Text>
      ) : (
        [...stalls].reverse().map((s, i) => (
          <View key={i} style={[styles.card, { backgroundColor: theme.panel }]}>
            <Text style={[styles.cardTop, { color: theme.text }]}>
              {when(s.t)} · {(s.durationMs / 1000).toFixed(1)} s
            </Text>
            <Text style={[styles.cardMsg, { color: theme.text }]}>{s.context}</Text>
          </View>
        ))
      )}

      <Pressable
        style={[styles.clearBtn, { backgroundColor: theme.panel, borderColor: theme.danger }]}
        onPress={clearDiagnostics}>
        <Text style={[styles.clearText, { color: theme.danger }]}>Clear both logs</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  title: { fontSize: 24, fontWeight: '900', paddingHorizontal: 16 },
  fact: { fontSize: 14, fontWeight: '600', paddingHorizontal: 16, marginTop: 4 },
  head: { fontSize: 16, fontWeight: '900', paddingHorizontal: 16, marginTop: 22, marginBottom: 8 },
  empty: { fontSize: 15, fontWeight: '600', paddingHorizontal: 16 },
  card: { borderRadius: 12, marginHorizontal: 12, marginBottom: 8, padding: 12 },
  cardTop: { fontSize: 14, fontWeight: '800' },
  cardMsg: { fontSize: 15, fontWeight: '700', marginTop: 3 },
  cardStack: { fontSize: 11, marginTop: 6 },
  clearBtn: {
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 12,
    marginTop: 22,
    paddingVertical: 13,
    alignItems: 'center',
  },
  clearText: { fontSize: 16, fontWeight: '900' },
});
