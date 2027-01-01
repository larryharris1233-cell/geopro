// Mile Keeper — two mile trackers, run separate
// (Austin, Dec 26, 2026). Each tracker counts real GPS
// miles from the nav engine's own fix stream, and counts
// AUTOMATICALLY — no Start button (Austin, Dec 26, 2026,
// 2:49 PM CT: "I want the miles to automatically start
// with options to delete"). Manual miles go in by hand,
// and each tracker deletes only its own book: Delete
// Tracker 1, Delete Tracker 2, or Delete Both, each
// behind an "are you sure". Deleting never touches the
// IFTA ledger — separate books, by design.

import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  addMilesAction,
  deleteBothTrackersAction,
  deleteTrackerAction,
  useMileKeeper,
} from '../constants/mileKeeper';
import { todayMi, type TrackerId, type TrackerRec } from '../constants/mileMath';
import { useNav } from '../constants/navStore';
import { useSettings } from '../constants/settings';
import { DAY_THEME, NIGHT_THEME, type ThemePalette } from '../constants/theme';

function fmtTotal(mi: number): string {
  return mi >= 100
    ? Math.round(mi).toLocaleString('en-US')
    : mi.toFixed(1);
}

function TrackerCard({
  id,
  title,
  rec,
  theme,
}: {
  id: TrackerId;
  title: string;
  rec: TrackerRec;
  theme: ThemePalette;
}) {
  const [adding, setAdding] = useState(false);
  const [entry, setEntry] = useState('');
  const submitAdd = () => {
    const miles = parseFloat(entry.replace(/[^0-9.]/g, ''));
    if (Number.isFinite(miles) && miles > 0) addMilesAction(id, miles);
    setEntry('');
    setAdding(false);
  };
  return (
    <View style={[styles.card, { backgroundColor: theme.panel }]}>
      <View style={styles.cardHead}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>{title}</Text>
        <View style={[styles.dot, { backgroundColor: '#2EE66B' }]} />
      </View>
      <View style={styles.numRow}>
        <View style={styles.numBlock}>
          <Text style={[styles.numLabel, { color: theme.textDim }]}>Total miles</Text>
          <Text style={[styles.numBig, { color: theme.text }]}>
            {fmtTotal(rec.totalMi)} mi
          </Text>
        </View>
        <View style={styles.numBlock}>
          <Text style={[styles.numLabel, { color: theme.textDim }]}>Today</Text>
          <Text style={[styles.numBig, { color: theme.text }]}>
            {todayMi(rec, new Date()).toFixed(1)} mi
          </Text>
        </View>
      </View>
      {adding ? (
        <View style={styles.addRow}>
          <TextInput
            style={[
              styles.input,
              { color: theme.text, borderColor: theme.panelBorder },
            ]}
            value={entry}
            onChangeText={setEntry}
            keyboardType="decimal-pad"
            placeholder="Miles"
            placeholderTextColor={theme.textDim}
            autoFocus
          />
          <Pressable
            style={[styles.addGo, { backgroundColor: theme.accent }]}
            onPress={submitAdd}>
            <Text style={styles.addGoText}>Add</Text>
          </Pressable>
          <Pressable
            style={[styles.addCancel, { borderColor: theme.panelBorder }]}
            onPress={() => {
              setEntry('');
              setAdding(false);
            }}>
            <Text style={[styles.addCancelText, { color: theme.text }]}>Cancel</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.btnRow}>
          <Pressable
            style={[styles.btnPrimary, { backgroundColor: theme.accent }]}
            onPress={() => setAdding(true)}>
            <Text style={styles.btnPrimaryText}>Add Miles</Text>
          </Pressable>
        </View>
      )}
      <Text style={[styles.cardNote, { color: theme.textDim }]}>
        Counting is automatic — it counts as you drive.
      </Text>
    </View>
  );
}

export default function MileKeeperScreen() {
  const data = useMileKeeper();
  const settings = useSettings();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const night =
    settings.nightMode === 'night' ||
    (settings.nightMode === 'auto' && nav.night);
  const theme = night ? NIGHT_THEME : DAY_THEME;

  const confirmDelete = (title: string, body: string, run: () => void) =>
    Alert.alert(title, body, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: run },
    ]);

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.chrome }]}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 40 }}>
      <Pressable onPress={() => router.back()} hitSlop={10}>
        <Text style={[styles.back, { color: theme.accent }]}>‹ More</Text>
      </Pressable>
      <Text style={[styles.title, { color: theme.text }]}>Mile Keeper</Text>
      <Text style={[styles.sub, { color: theme.textDim }]}>
        Two trackers — run them separate.
      </Text>

      <TrackerCard id="t1" title="Tracker 1" rec={data.t1} theme={theme} />
      <TrackerCard id="t2" title="Tracker 2" rec={data.t2} theme={theme} />

      <Text style={[styles.head, { color: theme.text }]}>Delete miles</Text>
      <Pressable
        style={[styles.deleteBtn, { borderColor: theme.danger }]}
        onPress={() =>
          confirmDelete(
            'Delete Tracker 1 miles?',
            'Tracker 1 goes back to zero — total and every day. Tracker 2 and your IFTA book are not touched.',
            () => deleteTrackerAction('t1'),
          )
        }>
        <Text style={[styles.deleteText, { color: theme.danger }]}>
          Delete Tracker 1 Miles
        </Text>
      </Pressable>
      <Pressable
        style={[styles.deleteBtn, { borderColor: theme.danger }]}
        onPress={() =>
          confirmDelete(
            'Delete Tracker 2 miles?',
            'Tracker 2 goes back to zero — total and every day. Tracker 1 and your IFTA book are not touched.',
            () => deleteTrackerAction('t2'),
          )
        }>
        <Text style={[styles.deleteText, { color: theme.danger }]}>
          Delete Tracker 2 Miles
        </Text>
      </Pressable>
      <Pressable
        style={[styles.deleteBtn, { borderColor: theme.danger }]}
        onPress={() =>
          confirmDelete(
            'Delete both trackers?',
            'Both trackers go back to zero. Your IFTA book is not touched.',
            () => deleteBothTrackersAction(),
          )
        }>
        <Text style={[styles.deleteText, { color: theme.danger }]}>
          Delete Both Trackers
        </Text>
      </Pressable>
      <Text style={[styles.fine, { color: theme.textDim }]}>
        Deleting asks {'\u201C'}are you sure{'\u201D'} first — nothing wipes by accident. Miles
        added by hand land on the tracker only; the IFTA book keeps its own
        GPS record.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  back: { fontSize: 17, fontWeight: '800', paddingHorizontal: 16, marginBottom: 2 },
  title: { fontSize: 24, fontWeight: '900', paddingHorizontal: 16 },
  sub: { fontSize: 15, fontWeight: '600', paddingHorizontal: 16, marginTop: 2 },
  card: { borderRadius: 14, marginHorizontal: 12, marginTop: 14, padding: 14 },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: { fontSize: 20, fontWeight: '900' },
  dot: { width: 14, height: 14, borderRadius: 7 },
  numRow: { flexDirection: 'row', gap: 24, marginTop: 10 },
  numBlock: { flex: 1 },
  numLabel: { fontSize: 14, fontWeight: '700' },
  numBig: { fontSize: 30, fontWeight: '900', marginTop: 2 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  btnPrimary: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnPrimaryText: { color: '#FFF', fontSize: 16, fontWeight: '900' },
  btnGhost: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnGhostText: { fontSize: 16, fontWeight: '900' },
  addRow: { flexDirection: 'row', gap: 8, marginTop: 14, alignItems: 'center' },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 17,
    fontWeight: '700',
  },
  addGo: { borderRadius: 10, paddingHorizontal: 18, paddingVertical: 11 },
  addGoText: { color: '#FFF', fontSize: 16, fontWeight: '900' },
  addCancel: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  addCancelText: { fontSize: 16, fontWeight: '800' },
  cardNote: { fontSize: 13, fontWeight: '600', marginTop: 10 },
  head: { fontSize: 18, fontWeight: '900', paddingHorizontal: 16, marginTop: 24, marginBottom: 4 },
  deleteBtn: {
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 12,
    marginTop: 8,
    paddingVertical: 13,
    alignItems: 'center',
  },
  deleteText: { fontSize: 16, fontWeight: '900' },
  fine: {
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 16,
    marginTop: 14,
    lineHeight: 18,
  },
});
