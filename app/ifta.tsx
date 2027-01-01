// IFTA — miles and fuel by state, by quarter
// (Austin, Dec 26, 2026).
//
// Miles record themselves: while the app runs, every GPS
// segment is filed under the state at its midpoint
// (constants/stateGeo.ts — bundled US Census boundaries,
// fully offline). A segment in no state is filed as
// Unknown and shown as Unknown — never reassigned. Fuel
// is added by hand (gallons, state, date). Fleet MPG is
// total miles ÷ total gallons and shows "—" until the
// first fuel entry exists. Export writes a real CSV file
// and hands it to the system share sheet.

import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useMemo, useState } from 'react';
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
  addFuelAction,
  clearQuarterAction,
  removeFuelAction,
  useMileKeeper,
} from '../constants/mileKeeper';
import {
  dayKeyOf,
  iftaCsv,
  iftaRows,
  knownQuarters,
  quarterKeyOf,
  quarterLabel,
  quarterRec,
  quarterTotals,
} from '../constants/mileMath';
import { useNav } from '../constants/navStore';
import { useSettings } from '../constants/settings';
import { ALL_STATES, stateAbbrAt, stateName } from '../constants/stateGeo';
import { DAY_THEME, NIGHT_THEME } from '../constants/theme';

function fmtDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function IftaScreen() {
  const data = useMileKeeper();
  const settings = useSettings();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const night =
    settings.nightMode === 'night' ||
    (settings.nightMode === 'auto' && nav.night);
  const theme = night ? NIGHT_THEME : DAY_THEME;

  const quarters = useMemo(() => knownQuarters(data, new Date()), [data]);
  const [qKey, setQKey] = useState<string>(() => quarterKeyOf(new Date()));
  const activeQ = quarters.includes(qKey) ? qKey : quarterKeyOf(new Date());
  const qIdx = quarters.indexOf(activeQ);
  const rows = iftaRows(data, activeQ);
  const totals = quarterTotals(data, activeQ);
  const entries = [...quarterRec(data, activeQ).fuel].sort((a, b) =>
    b.date.localeCompare(a.date),
  );

  // Add-fuel form. State pre-fills from the truck's actual
  // position (same offline lookup the ledger uses) and
  // stays editable; date defaults to today.
  const gpsState = nav.pos ? stateAbbrAt(nav.pos.latitude, nav.pos.longitude) : null;
  const [gallons, setGallons] = useState('');
  const [fuelState, setFuelState] = useState<string | null>(null);
  const [fuelDate, setFuelDate] = useState<Date>(() => new Date());
  const pickedState = fuelState ?? gpsState ?? 'MO';

  const submitFuel = () => {
    const g = parseFloat(gallons.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(g) || g <= 0) {
      Alert.alert('Fuel', 'Type the gallons first — a number bigger than zero.');
      return;
    }
    addFuelAction({ gallons: g, state: pickedState, date: dayKeyOf(fuelDate) });
    setGallons('');
  };

  const shiftDate = (days: number) => {
    const d = new Date(fuelDate);
    d.setDate(d.getDate() + days);
    if (d.getTime() <= Date.now()) setFuelDate(d);
  };

  // IFTA's own delete + restart (Austin, Dec 27, 2026):
  // erase this quarter's IFTA miles and fuel and start
  // the quarter fresh. Always behind a confirm, and it
  // touches nothing else — the mile trackers keep their
  // miles, other quarters keep theirs.
  const deleteQuarter = () => {
    Alert.alert(
      `Delete ${quarterLabel(activeQ)}?`,
      'Every IFTA mile and fuel entry for this quarter is erased, and the ' +
        'quarter starts fresh. Your mile trackers are not touched.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => clearQuarterAction(activeQ),
        },
      ],
    );
  };
  const quarterHasData = totals.miles > 0 || entries.length > 0;

  const exportReport = async () => {
    try {
      const csv = iftaCsv(data, activeQ);
      const file = new File(Paths.cache, `ifta-${activeQ}.csv`);
      if (file.exists) file.delete();
      file.create();
      file.write(csv);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: 'text/csv',
          dialogTitle: `IFTA report — ${quarterLabel(activeQ)}`,
        });
      } else {
        Alert.alert('IFTA report', 'Sharing is not available on this phone.');
      }
    } catch {
      Alert.alert('IFTA report', 'The report could not be made — try again.');
    }
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.chrome }]}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 40 }}>
      <Pressable onPress={() => router.back()} hitSlop={10}>
        <Text style={[styles.back, { color: theme.accent }]}>‹ More</Text>
      </Pressable>
      <Text style={[styles.title, { color: theme.text }]}>IFTA</Text>

      <View style={styles.qRow}>
        <Pressable
          style={[styles.qBtn, { borderColor: theme.panelBorder }]}
          disabled={qIdx <= 0}
          onPress={() => qIdx > 0 && setQKey(quarters[qIdx - 1])}>
          <Text
            style={[
              styles.qBtnText,
              { color: qIdx <= 0 ? theme.textDim : theme.text },
            ]}>
            ‹
          </Text>
        </Pressable>
        <Text style={[styles.qLabel, { color: theme.text }]}>
          {quarterLabel(activeQ)}
        </Text>
        <Pressable
          style={[styles.qBtn, { borderColor: theme.panelBorder }]}
          disabled={qIdx >= quarters.length - 1}
          onPress={() =>
            qIdx < quarters.length - 1 && setQKey(quarters[qIdx + 1])
          }>
          <Text
            style={[
              styles.qBtnText,
              {
                color:
                  qIdx >= quarters.length - 1 ? theme.textDim : theme.text,
              },
            ]}>
            ›
          </Text>
        </Pressable>
      </View>

      <Text style={[styles.sub, { color: theme.textDim }]}>
        Miles and fuel by state
      </Text>
      {rows.length === 0 ? (
        <Text style={[styles.empty, { color: theme.textDim }]}>
          No miles recorded this quarter yet. They land here on their own as
          you drive with the app running.
        </Text>
      ) : (
        <>
          <View style={styles.tableHead}>
            <Text style={[styles.thState, { color: theme.textDim }]}>State</Text>
            <Text style={[styles.thNum, { color: theme.textDim }]}>Miles</Text>
            <Text style={[styles.thNum, { color: theme.textDim }]}>Fuel</Text>
          </View>
          {rows.map((r) => (
            <View
              key={r.state}
              style={[styles.tr, { backgroundColor: theme.panel }]}>
              <Text style={[styles.tdState, { color: theme.text }]}>{r.name}</Text>
              <Text style={[styles.tdNum, { color: theme.text }]}>
                {r.miles.toFixed(1)} mi
              </Text>
              <Text style={[styles.tdNum, { color: theme.text }]}>
                {r.gallons > 0 ? `${r.gallons.toFixed(1)} gal` : '—'}
              </Text>
            </View>
          ))}
        </>
      )}

      <View style={[styles.totals, { backgroundColor: theme.panel }]}>
        <Text style={[styles.totalLine, { color: theme.text }]}>
          Total miles{'\u2003'}
          {totals.miles.toFixed(1)}
        </Text>
        <Text style={[styles.totalLine, { color: theme.text }]}>
          Total fuel{'\u2003'}
          {totals.gallons.toFixed(1)} gal
        </Text>
        <Text style={[styles.totalLine, { color: theme.text }]}>
          Fleet MPG{'\u2003'}
          {totals.mpg === null ? '—' : totals.mpg.toFixed(2)}
        </Text>
      </View>

      <Pressable
        style={[styles.exportBtn, { backgroundColor: theme.accent }]}
        onPress={() => void exportReport()}>
        <Text style={styles.exportText}>Export IFTA Report</Text>
      </Pressable>

      {quarterHasData && (
        <Pressable
          style={[styles.deleteBtn, { borderColor: theme.danger }]}
          onPress={deleteQuarter}>
          <Text style={[styles.deleteText, { color: theme.danger }]}>
            Delete This Quarter &amp; Restart
          </Text>
        </Pressable>
      )}

      <Text style={[styles.head, { color: theme.accent }]}>Add fuel</Text>
      <View style={[styles.card, { backgroundColor: theme.panel }]}>
        <Text style={[styles.fieldLabel, { color: theme.textDim }]}>Gallons</Text>
        <TextInput
          style={[styles.input, { color: theme.text, borderColor: theme.panelBorder }]}
          value={gallons}
          onChangeText={setGallons}
          keyboardType="decimal-pad"
          placeholder="e.g. 142.6"
          placeholderTextColor={theme.textDim}
        />
        <Text style={[styles.fieldLabel, { color: theme.textDim }]}>
          State bought
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipRow}>
            {ALL_STATES.map((s) => (
              <Pressable
                key={s.abbr}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      pickedState === s.abbr ? theme.accent : 'transparent',
                    borderColor: theme.panelBorder,
                  },
                ]}
                onPress={() => setFuelState(s.abbr)}>
                <Text
                  style={[
                    styles.chipText,
                    { color: pickedState === s.abbr ? '#FFF' : theme.text },
                  ]}>
                  {s.abbr}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
        <Text style={[styles.stateName, { color: theme.textDim }]}>
          {stateName(pickedState)}
          {fuelState === null && gpsState
            ? ' — from where the truck is now'
            : ''}
        </Text>
        <Text style={[styles.fieldLabel, { color: theme.textDim }]}>Date</Text>
        <View style={styles.dateRow}>
          <Pressable
            style={[styles.qBtn, { borderColor: theme.panelBorder }]}
            onPress={() => shiftDate(-1)}>
            <Text style={[styles.qBtnText, { color: theme.text }]}>‹</Text>
          </Pressable>
          <Text style={[styles.dateText, { color: theme.text }]}>
            {fmtDate(fuelDate)}
          </Text>
          <Pressable
            style={[styles.qBtn, { borderColor: theme.panelBorder }]}
            onPress={() => shiftDate(1)}>
            <Text style={[styles.qBtnText, { color: theme.text }]}>›</Text>
          </Pressable>
        </View>
        <Pressable
          style={[styles.addBtn, { backgroundColor: theme.accent }]}
          onPress={submitFuel}>
          <Text style={styles.addBtnText}>Add Fuel Entry</Text>
        </Pressable>
      </View>

      {entries.length > 0 && (
        <>
          <Text style={[styles.head, { color: theme.accent }]}>
            Fuel entries this quarter
          </Text>
          {entries.map((f) => (
            <View
              key={f.id}
              style={[styles.entryRow, { backgroundColor: theme.panel }]}>
              <Text style={[styles.entryText, { color: theme.text }]}>
                {f.date} · {stateName(f.state)} · {f.gallons.toFixed(2)} gal
              </Text>
              <Pressable
                hitSlop={8}
                onPress={() =>
                  Alert.alert('Remove fuel entry?', `${f.date} · ${f.gallons.toFixed(2)} gal in ${stateName(f.state)}`, [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Remove',
                      style: 'destructive',
                      onPress: () => removeFuelAction(activeQ, f.id),
                    },
                  ])
                }>
                <Text style={[styles.entryX, { color: theme.danger }]}>✕</Text>
              </Pressable>
            </View>
          ))}
        </>
      )}

      <Text style={[styles.fine, { color: theme.textDim }]}>
        Miles are GPS miles split by state at each segment midpoint (US
        Census boundaries, bundled in the app — no signal needed). Miles in
        no state show as Unknown and are never reassigned.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  back: { fontSize: 17, fontWeight: '800', paddingHorizontal: 16, marginBottom: 2 },
  title: { fontSize: 24, fontWeight: '900', paddingHorizontal: 16 },
  qRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    marginTop: 12,
  },
  qBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qBtnText: { fontSize: 24, fontWeight: '900' },
  qLabel: { fontSize: 21, fontWeight: '900' },
  sub: { fontSize: 15, fontWeight: '600', paddingHorizontal: 16, marginTop: 16 },
  empty: {
    fontSize: 15,
    fontWeight: '600',
    paddingHorizontal: 16,
    marginTop: 8,
    lineHeight: 21,
  },
  tableHead: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 10,
    marginBottom: 4,
  },
  thState: { flex: 1.2, fontSize: 14, fontWeight: '800' },
  thNum: { flex: 1, fontSize: 14, fontWeight: '800' },
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    marginHorizontal: 12,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  tdState: { flex: 1.2, fontSize: 16, fontWeight: '800' },
  tdNum: { flex: 1, fontSize: 16, fontWeight: '700' },
  totals: { borderRadius: 12, marginHorizontal: 12, marginTop: 12, padding: 14, gap: 4 },
  totalLine: { fontSize: 17, fontWeight: '800' },
  exportBtn: {
    borderRadius: 12,
    marginHorizontal: 12,
    marginTop: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  exportText: { color: '#FFF', fontSize: 17, fontWeight: '900' },
  deleteBtn: {
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 12,
    marginTop: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  deleteText: { fontSize: 15, fontWeight: '800' },
  head: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.6,
    paddingHorizontal: 16,
    marginTop: 24,
    marginBottom: 8,
  },
  card: { borderRadius: 12, marginHorizontal: 12, padding: 14 },
  fieldLabel: { fontSize: 14, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 17,
    fontWeight: '700',
  },
  chipRow: { flexDirection: 'row', gap: 6 },
  chip: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  chipText: { fontSize: 14, fontWeight: '800' },
  stateName: { fontSize: 13, fontWeight: '600', marginTop: 6 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  dateText: { fontSize: 17, fontWeight: '800' },
  addBtn: { borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 16 },
  addBtnText: { color: '#FFF', fontSize: 16, fontWeight: '900' },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
    marginHorizontal: 12,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  entryText: { fontSize: 15, fontWeight: '700' },
  entryX: { fontSize: 17, fontWeight: '900', paddingHorizontal: 6 },
  fine: {
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 16,
    marginTop: 18,
    lineHeight: 18,
  },
});
