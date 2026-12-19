import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';

import { StopCard } from '@/components/StopCard';
import { distMi } from '@/constants/activeRoute';
import {
  fuelPriceLine,
  refreshFuelPrices,
  subscribeFuelPrices,
} from '@/constants/fuelPrices';
import { colors, shared, spacing } from '@/constants/theme';
import truckStopsJson from '@/data/truckStops.json';
import type { TruckStop } from '@/data/types';

const truckStops = truckStopsJson as TruckStop[];

// Build #75 (item 4, Austin, Dec 16, 2026): the major
// full-service truck-stop chains. The bundled dataset
// carries 2,137 of them (Love's 796, Pilot 567, Petro 453,
// Flying J 250, TA 71, plus the smaller plaza networks) —
// but the tab sorted strictly nearest-first, so around
// Adairsville GA a QuikTrip 2 mi away and nameless
// "Truck stop" entries filled his screen while the Love's
// 6 mi up I-75 sat pages down. These chains pin to the top
// of the browse list (see the rows builder below).
const MAJOR_CHAINS: ReadonlySet<string> = new Set([
  "Love's",
  'Pilot',
  'Flying J',
  'Petro',
  'TA',
  'Sapp Bros',
  'AMBEST',
  'Town Pump',
]);
// How far out the pinned majors group reaches, and how many
// it shows — a digest of the nearest majors, not a second
// full list. Majors beyond the cap stay in the main list at
// their distance position; nothing is ever hidden.
const MAJOR_PIN_RADIUS_MI = 60;
const MAJOR_PIN_CAP = 10;

type ListRow =
  | { kind: 'header'; key: string; title: string }
  | {
      kind: 'stop';
      key: string;
      stop: TruckStop;
      distanceLabel?: string;
    };

function formatMi(mi: number): string {
  if (mi < 0.1) return 'Right here';
  if (mi < 10) return `${mi.toFixed(1)} mi away`;
  return `${Math.round(mi)} mi away`;
}

export default function StopsScreen() {
  const [query, setQuery] = useState('');
  // Build #67 (item 2): re-render when driver-reported diesel
  // prices land, and pull them fresh when the tab opens.
  const [, setPriceTick] = useState(0);
  useEffect(
    () => subscribeFuelPrices(() => setPriceTick((t) => t + 1)),
    [],
  );
  useFocusEffect(
    useCallback(() => {
      void refreshFuelPrices();
    }, []),
  );
  const [myPos, setMyPos] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [locDenied, setLocDenied] = useState(false);

  // Tabs stay mounted, so grab a fresh position every time the Stops
  // tab gains focus — Larry asked for nearest-first (current location)
  // instead of alphabetical when he taps into this tab.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        try {
          const { status } =
            await Location.requestForegroundPermissionsAsync();
          if (status !== 'granted') {
            if (!cancelled) setLocDenied(true);
            return;
          }
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          if (!cancelled) {
            setMyPos({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            });
            setLocDenied(false);
          }
        } catch {
          // Location only sharpens the ordering; the list works without it.
        }
      })();
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const rows = useMemo<ListRow[]>(() => {
    const q = query.trim().toLowerCase();
    const base = !q
      ? truckStops
      : truckStops.filter((s) =>
          [s.name, s.city, s.state, s.chain, s.interstate, s.exit].some((v) =>
            v.toLowerCase().includes(q),
          ),
        );
    if (!myPos)
      return base.map((stop) => ({
        kind: 'stop' as const,
        key: stop.id,
        stop,
      }));
    // Decorate with distance and sort nearest-first (7,592 haversines
    // is a few ms — no need to over-engineer).
    const byDist = base
      .map((stop) => {
        const mi = distMi(
          myPos.latitude,
          myPos.longitude,
          stop.latitude,
          stop.longitude,
        );
        return { stop, mi };
      })
      .sort((a, b) => a.mi - b.mi);
    const toRow = ({ stop, mi }: { stop: TruckStop; mi: number }) => ({
      kind: 'stop' as const,
      key: stop.id,
      stop,
      distanceLabel: formatMi(mi),
    });
    // Build #75 (item 4): while BROWSING (no search text),
    // the nearest majors pin above the nearest-first list —
    // Austin still sees the close QuikTrip, in the main list
    // at its true distance, but the chains he actually plans
    // around are the first thing on the screen. A search
    // keeps the plain distance order: he asked for something
    // specific, so nothing is re-ranked under him.
    if (q) return byDist.map(toRow);
    const pinned = byDist
      .filter(
        ({ stop, mi }) => MAJOR_CHAINS.has(stop.chain) && mi <= MAJOR_PIN_RADIUS_MI,
      )
      .slice(0, MAJOR_PIN_CAP);
    const pinnedIds = new Set(pinned.map(({ stop }) => stop.id));
    const rest = byDist.filter(({ stop }) => !pinnedIds.has(stop.id));
    // Build #76 (item 4): the unnamed tier. After the #76
    // dataset cleanup, 1,822 records still carry no identity
    // at all — the name is the bare generic "Truck stop" and
    // the record has no city, chain, interstate or exit to
    // tell Austin WHICH stop it is (the 27 generics that do
    // carry a city count as identified: StopCard surfaces
    // "Truck stop — City, ST" for them). Unnamed records are
    // KEPT — they are real stops — but in browse order they
    // can no longer outrank an identified stop: identified
    // stops list nearest-first, then the unnamed ones under
    // their own header, also nearest-first, each still
    // showing its true distance. Nothing is hidden and no
    // name is invented; the demotion is browse-only, exactly
    // like the majors pinning above.
    const isIdentified = (s: TruckStop) =>
      s.name !== 'Truck stop' || !!s.city;
    const identified = rest.filter(({ stop }) => isIdentified(stop));
    const unnamed = rest.filter(({ stop }) => !isIdentified(stop));
    if (pinned.length === 0 && unnamed.length === 0)
      return byDist.map(toRow);
    const rowsOut: ListRow[] = [];
    if (pinned.length > 0) {
      rowsOut.push(
        {
          kind: 'header' as const,
          key: 'hdr-majors',
          title: 'Major truck stops — nearest first',
        },
        ...pinned.map(toRow),
      );
    }
    rowsOut.push(
      {
        kind: 'header' as const,
        key: 'hdr-all',
        title: 'All stops — nearest first',
      },
      ...identified.map(toRow),
    );
    if (unnamed.length > 0) {
      rowsOut.push(
        {
          kind: 'header' as const,
          key: 'hdr-unnamed',
          title: 'Unnamed truck stops — nearest first',
        },
        ...unnamed.map(toRow),
      );
    }
    return rowsOut;
  }, [query, myPos]);

  // Build #75 (item 4): whether the grouped (majors-first)
  // presentation is what the rows currently show — drives
  // the count line's wording.
  const grouped = rows.some((r) => r.kind === 'header');

  return (
    <View style={shared.screen}>
      <FlatList
        data={rows}
        keyExtractor={(item) => item.key}
        renderItem={({ item }) =>
          item.kind === 'header' ? (
            <Text style={styles.sectionHeader}>{item.title}</Text>
          ) : (
            <StopCard
              stop={item.stop}
              distanceLabel={item.distanceLabel}
              priceNote={fuelPriceLine(item.stop.id) ?? undefined}
            />
          )
        }
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search name, city, interstate, chain…"
              placeholderTextColor={colors.muted}
              style={shared.searchInput}
              returnKeyType="search"
              accessibilityLabel="Search truck stops"
            />
            <Text style={styles.count}>
              {truckStops.length} stops
              {myPos
                ? grouped
                  ? ' · majors first, then nearest'
                  : ' · nearest first'
                : locDenied
                  ? ' · location off, A–Z'
                  : ''}
            </Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No stops found</Text>
            <Text style={styles.emptyText}>
              Try a different city, interstate, or chain name.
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
    marginBottom: spacing.md,
    marginTop: spacing.sm,
  },
  // Build #75 (item 4): the group headers in the browse
  // list ("Major truck stops — nearest first" / "All stops
  // — nearest first").
  sectionHeader: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    marginBottom: spacing.sm,
    marginTop: spacing.md,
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
