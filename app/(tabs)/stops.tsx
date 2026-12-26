// Stops tab — one tap from anywhere (design §5). While
// navigating it lists the stops ahead on YOUR route with
// miles-to-go; parked, it lists what's near you. Tapping a
// stop while navigating adds it to the trip and the voice
// confirms. No filters page, no hunt — the list is the tool.
//
// CLEAN-TOP step (Austin, Dec 24, 3:35 PM CT): the
// next-parking line moved OFF the map screen and lives
// HERE now, at the top of this screen's content — same
// data the map line used (nav.nextParking, falling back
// to the first stop ahead). "We'll just keep everything
// in the bottom middle where it says stops."

import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AMENITY_LABELS, type TruckStop } from '../../data/types';
import { formatMiles } from '../../constants/geo';
import { addViaAndReplan, useNav } from '../../constants/navStore';
import { nearestStops } from '../../constants/poiData';
import { useSettings } from '../../constants/settings';
import { DAY_THEME, NIGHT_THEME } from '../../constants/theme';

function StopRow({
  stop,
  miles,
  theme,
  onPress,
}: {
  stop: TruckStop;
  miles: number;
  theme: typeof DAY_THEME;
  onPress?: () => void;
}) {
  return (
    <Pressable
      style={[styles.row, { backgroundColor: theme.panel }]}
      onPress={onPress}>
      <View style={styles.rowMain}>
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
          {stop.name}
        </Text>
        <Text style={[styles.detail, { color: theme.textDim }]} numberOfLines={1}>
          {[stop.city, stop.state].filter(Boolean).join(', ')}
          {stop.interstate ? ` · ${stop.interstate}` : ''}
          {stop.exit ? ` · Exit ${stop.exit}` : ''}
        </Text>
        {stop.amenities.length ? (
          <Text style={[styles.amen, { color: theme.textDim }]} numberOfLines={1}>
            {stop.amenities.map((a) => AMENITY_LABELS[a]).join(' · ')}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.miles, { color: theme.accent }]}>
        {formatMiles(miles)}
      </Text>
    </Pressable>
  );
}

export default function StopsScreen() {
  const nav = useNav();
  const settings = useSettings();
  const insets = useSafeAreaInsets();
  const night =
    settings.nightMode === 'night' ||
    (settings.nightMode === 'auto' && nav.night);
  const theme = night ? NIGHT_THEME : DAY_THEME;
  const navigating = nav.status === 'navigating';
  const nearby = !navigating && nav.pos ? nearestStops(nav.pos) : [];
  // The next-parking line, exactly the data the map screen
  // used to show: the nav store's next parking ahead,
  // falling back to the first stop ahead on the route.
  const parking =
    nav.nextParking ??
    (nav.stopsAhead.length
      ? {
          name: nav.stopsAhead[0].stop.name,
          milesAhead: nav.stopsAhead[0].milesAhead,
        }
      : null);

  return (
    <View style={[styles.root, { backgroundColor: theme.chrome, paddingTop: insets.top }]}>
      <Text style={[styles.title, { color: theme.text }]}>
        {navigating ? 'Stops ahead on your route' : 'Stops near you'}
      </Text>
      <ScrollView contentContainerStyle={styles.list}>
        {parking ? (
          <View style={[styles.parkingBand, { backgroundColor: theme.panel }]}>
            <Text style={[styles.parkingText, { color: theme.text }]}>
              Next parking {formatMiles(parking.milesAhead)} — {parking.name}
            </Text>
          </View>
        ) : null}
        {navigating ? (
          nav.stopsAhead.length ? (
            nav.stopsAhead.map((a) => (
              <StopRow
                key={a.stop.id}
                stop={a.stop}
                miles={a.milesAhead}
                theme={theme}
                onPress={() => {
                  void addViaAndReplan({
                    latitude: a.stop.latitude,
                    longitude: a.stop.longitude,
                  });
                  router.navigate('/(tabs)/map');
                }}
              />
            ))
          ) : (
            <Text style={[styles.empty, { color: theme.textDim }]}>
              No stops on this stretch of route yet — the list fills in as you roll.
            </Text>
          )
        ) : nearby.length ? (
          nearby.map((n) => (
            <StopRow key={n.stop.id} stop={n.stop} miles={n.miles} theme={theme} />
          ))
        ) : (
          <Text style={[styles.empty, { color: theme.textDim }]}>
            {nav.pos
              ? 'No truck stops within 60 miles of here.'
              : 'Waiting on GPS to find the stops near you.'}
          </Text>
        )}
        {navigating ? (
          <Text style={[styles.hint, { color: theme.textDim }]}>
            Tap a stop to add it to your trip.
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  title: { fontSize: 22, fontWeight: '900', paddingHorizontal: 16, paddingVertical: 14 },
  list: { paddingHorizontal: 12, paddingBottom: 24, gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  parkingBand: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  parkingText: { fontSize: 16, fontWeight: '700' },
  rowMain: { flex: 1 },
  name: { fontSize: 18, fontWeight: '800' },
  detail: { fontSize: 14, fontWeight: '600', marginTop: 2 },
  amen: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  miles: { fontSize: 18, fontWeight: '900' },
  empty: { fontSize: 16, fontWeight: '600', paddingHorizontal: 6, paddingTop: 12 },
  hint: { fontSize: 14, fontWeight: '600', paddingHorizontal: 6, paddingTop: 4 },
});
