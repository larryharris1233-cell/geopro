import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { colors, shared, spacing } from '@/constants/theme';
import {
  getWeighStatus,
  postWeighReport,
  refreshWeighStatuses,
  subscribeWeighStatus,
  weighLastReportText,
  weighStatusAgeText,
  type WeighLiveStatus,
} from '@/constants/weighStatus';
import weighStationsJson from '@/data/weighStations.json';
import type { WeighStation } from '@/data/types';

const stations = weighStationsJson as WeighStation[];

type Filter = 'all' | 'open' | 'closed';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'closed', label: 'Closed' },
];

// Build #55 (item 9): statuses come from Firestore driver
// reports (constants/weighStatus.ts) — the newest report wins
// and a report is trusted for 3 hours. A station nobody has
// reported recently is UNAVAILABLE, full stop: the old screen
// defaulted every station to OPEN (`status[id] ?? true`),
// which is exactly the guess Austin banned — a driver rolling
// toward a scale on a made-up "open" is worse than no status
// at all. Reporting here posts to the same shared reports the
// map's post-pass prompt writes.
export default function WeighScreen() {
  const [, setStatusTick] = useState(0);
  const [filter, setFilter] = useState<Filter>('all');

  // Pull fresh reports when the tab opens and re-render
  // whenever the shared cache changes (a pull landing, or a
  // report posted from the map's prompt).
  useFocusEffect(
    useCallback(() => {
      refreshWeighStatuses();
    }, []),
  );
  useEffect(() => subscribeWeighStatus(() => setStatusTick((t) => t + 1)), []);

  const statusOf = (id: string): WeighLiveStatus => getWeighStatus(id);

  const visible =
    filter === 'all'
      ? stations
      : stations.filter((s) => statusOf(s.id).kind === filter);

  const openCount = stations.filter(
    (s) => statusOf(s.id).kind === 'open',
  ).length;
  const closedCount = stations.filter(
    (s) => statusOf(s.id).kind === 'closed',
  ).length;

  const renderStation = ({ item }: { item: WeighStation }) => {
    const st = statusOf(item.id);
    const age = weighStatusAgeText(st);
    return (
      <View style={[shared.card, styles.card]}>
        <View style={styles.row}>
          <View style={styles.info}>
            <Text style={styles.name}>{item.name}</Text>
            <Text style={styles.detail}>
              {item.interstate} · {item.mileMarker} · {item.state}
            </Text>
            <Text style={styles.age}>
              {st.kind === 'unavailable'
                ? // Build #67 (item 4): an unavailable station
                  // still shows when it was last reported, when
                  // any report exists in the ledger — history,
                  // never a live status.
                  (weighLastReportText(item.id) ??
                  'No recent driver report')
                : age
                  ? `Reported ${age}`
                  : 'Reported just now'}
            </Text>
          </View>
          <View
            style={[
              styles.pill,
              st.kind === 'open'
                ? styles.pillOpen
                : st.kind === 'closed'
                  ? styles.pillClosed
                  : styles.pillUnknown,
            ]}>
            <Text
              style={[
                styles.pillText,
                st.kind === 'open'
                  ? styles.pillTextOpen
                  : st.kind === 'closed'
                    ? styles.pillTextClosed
                    : styles.pillTextUnknown,
              ]}>
              {st.kind === 'open'
                ? 'OPEN'
                : st.kind === 'closed'
                  ? 'CLOSED'
                  : 'UNAVAILABLE'}
            </Text>
          </View>
        </View>
        <View style={styles.reportRow}>
          <Pressable
            onPress={() => postWeighReport(item.id, 'open')}
            accessibilityRole="button"
            accessibilityLabel={`Report ${item.name} open`}
            style={({ pressed }) => [
              styles.reportBtn,
              styles.reportOpen,
              pressed && styles.pressed,
            ]}>
            <Text style={styles.reportBtnText}>Report open</Text>
          </Pressable>
          <Pressable
            onPress={() => postWeighReport(item.id, 'closed')}
            accessibilityRole="button"
            accessibilityLabel={`Report ${item.name} closed`}
            style={({ pressed }) => [
              styles.reportBtn,
              styles.reportClosed,
              pressed && styles.pressed,
            ]}>
            <Text style={styles.reportBtnText}>Report closed</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <View style={shared.screen}>
      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        renderItem={renderStation}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View>
            <Text style={styles.count}>
              {openCount} open · {closedCount} closed ·{' '}
              {stations.length - openCount - closedCount} unavailable — of{' '}
              {stations.length} stations
            </Text>
            <View style={styles.filterRow}>
              {FILTERS.map((f) => (
                <Pressable
                  key={f.key}
                  onPress={() => setFilter(f.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filter === f.key }}
                  style={[
                    styles.filterChip,
                    filter === f.key && styles.filterChipActive,
                  ]}>
                  <Text
                    style={[
                      styles.filterText,
                      filter === f.key && styles.filterTextActive,
                    ]}>
                    {f.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No stations in this view</Text>
            <Text style={styles.emptyText}>
              {filter === 'all'
                ? 'No stations loaded.'
                : `No station has a fresh "${filter}" report right now.`}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: spacing.md,
  },
  count: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  filterChip: {
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.lg,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    color: colors.muted,
    fontSize: 15,
    fontWeight: '700',
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  card: {
    marginBottom: spacing.md,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  info: {
    flex: 1,
  },
  name: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  detail: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 2,
  },
  age: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 3,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pillOpen: {
    backgroundColor: '#0E2E22',
  },
  pillClosed: {
    backgroundColor: '#331414',
  },
  pillUnknown: {
    backgroundColor: colors.surface2,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '800',
  },
  pillTextOpen: {
    color: colors.success,
  },
  pillTextClosed: {
    color: colors.danger,
  },
  pillTextUnknown: {
    color: colors.muted,
  },
  reportRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  reportBtn: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 52,
  },
  reportOpen: {
    backgroundColor: colors.surface2,
    borderColor: colors.success,
  },
  reportClosed: {
    backgroundColor: colors.surface2,
    borderColor: colors.danger,
  },
  reportBtnText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.75,
  },
  empty: {
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '800',
  },
  emptyText: {
    color: colors.muted,
    fontSize: 15,
    marginTop: spacing.xs,
  },
});
