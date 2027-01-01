// Stops tab — one tap from anywhere (design §5). Parked,
// it lists what's near you.
//
// SIMPLE step (Austin, Dec 28, 2026): while NAVIGATING
// this screen is three big cards only — the next FUEL
// stop, the next PARKING, the next FOOD, each with its
// miles-to-go and ONE fact — and one big "Back to map"
// button. The old navigating list (every stop ahead, tap
// to add it to the trip) is replaced by this, per the
// approved simple-nav picture. The parked list is
// unchanged.
//
// CLEAN-TOP step (Austin, Dec 24, 3:35 PM CT): the
// next-parking line moved OFF the map screen and lives
// HERE now — same data the map line used
// (nav.nextParking, falling back to the first stop
// ahead). In the SIMPLE step that data is the PARKING
// card while navigating.

import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AMENITY_LABELS, type TruckStop } from '../../data/types';
import { formatMiles } from '../../constants/geo';
import { useNav } from '../../constants/navStore';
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

// SIMPLE step: one of the three big navigating cards —
// a small label, the place's name big, and ONE fact line
// (miles-to-go plus at most one more fact). A category
// with nothing ahead on this stretch says so in the same
// card shape instead of vanishing.
function BigCard({
  label,
  name,
  miles,
  fact,
  theme,
}: {
  label: string;
  name: string | null;
  miles: number | null;
  fact: string | null;
  theme: typeof DAY_THEME;
}) {
  return (
    <View style={[styles.bigCard, { backgroundColor: theme.panel }]}>
      <Text style={[styles.cardLabel, { color: theme.accent }]}>{label}</Text>
      {name ? (
        <>
          <Text style={[styles.cardName, { color: theme.text }]} numberOfLines={2}>
            {name}
          </Text>
          <Text style={[styles.cardFact, { color: theme.textDim }]}>
            {miles != null ? `${formatMiles(miles)} away` : ''}
            {fact ? ` · ${fact}` : ''}
          </Text>
        </>
      ) : (
        <Text style={[styles.cardNone, { color: theme.textDim }]}>
          Nothing ahead on this stretch yet
        </Text>
      )}
    </View>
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
  // SIMPLE step: the three navigating cards, all read off
  // the ONE snapshot. FUEL = the first stop ahead with
  // diesel; its price line appears ONLY when the stop
  // record actually carries a price (the bundled records
  // carry none today — never an invented price). FOOD =
  // the first stop ahead with food; when it is the SAME
  // stop as the fuel card, its fact says so, like the
  // approved picture ("At the Love's").
  const fuel = nav.stopsAhead.find((a) => a.stop.amenities.includes('diesel'));
  const food = nav.stopsAhead.find((a) => a.stop.amenities.includes('food'));
  const fuelFact =
    fuel?.stop.dieselPrice != null
      ? `Diesel $${fuel.stop.dieselPrice.toFixed(2)}`
      : null;
  const foodFact =
    food && fuel && food.stop.id === fuel.stop.id
      ? `At the ${fuel.stop.name}`
      : food
        ? [food.stop.city, food.stop.state].filter(Boolean).join(', ') || null
        : null;
  const parkingFact = nav.nextParking
    ? nav.nextParking.kind === 'rest'
      ? 'Rest area'
      : 'Truck stop'
    : parking
      ? 'Truck stop'
      : null;

  return (
    <View style={[styles.root, { backgroundColor: theme.chrome, paddingTop: insets.top }]}>
      <Text style={[styles.title, { color: theme.text }]}>
        {navigating ? 'Stops ahead on your route' : 'Stops near you'}
      </Text>
      <ScrollView contentContainerStyle={styles.list}>
        {navigating ? (
          <>
            <BigCard
              label="FUEL"
              name={fuel ? fuel.stop.name : null}
              miles={fuel ? fuel.milesAhead : null}
              fact={fuelFact}
              theme={theme}
            />
            <BigCard
              label="PARKING"
              name={parking ? parking.name : null}
              miles={parking ? parking.milesAhead : null}
              fact={parkingFact}
              theme={theme}
            />
            <BigCard
              label="FOOD"
              name={food ? food.stop.name : null}
              miles={food ? food.milesAhead : null}
              fact={foodFact}
              theme={theme}
            />
            <Pressable
              style={[styles.backBtn, { backgroundColor: theme.accent }]}
              onPress={() => router.navigate('/(tabs)/map')}>
              <Text style={styles.backBtnText}>Back to map</Text>
            </Pressable>
          </>
        ) : (
          <>
            {parking ? (
              <View style={[styles.parkingBand, { backgroundColor: theme.panel }]}>
                <Text style={[styles.parkingText, { color: theme.text }]}>
                  Next parking {formatMiles(parking.milesAhead)} — {parking.name}
                </Text>
              </View>
            ) : null}
            {nearby.length ? (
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
          </>
        )}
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
  // SIMPLE step: the three big navigating cards + the way back.
  bigCard: {
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  cardLabel: { fontSize: 13, fontWeight: '900', letterSpacing: 1.5 },
  cardName: { fontSize: 24, fontWeight: '900', marginTop: 4 },
  cardFact: { fontSize: 17, fontWeight: '700', marginTop: 4 },
  cardNone: { fontSize: 18, fontWeight: '700', marginTop: 6 },
  backBtn: {
    borderRadius: 14,
    paddingVertical: 17,
    alignItems: 'center',
    marginTop: 4,
  },
  backBtnText: { color: '#FFF', fontSize: 19, fontWeight: '900' },
  parkingText: { fontSize: 16, fontWeight: '700' },
  rowMain: { flex: 1 },
  name: { fontSize: 18, fontWeight: '800' },
  detail: { fontSize: 14, fontWeight: '600', marginTop: 2 },
  amen: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  miles: { fontSize: 18, fontWeight: '900' },
  empty: { fontSize: 16, fontWeight: '600', paddingHorizontal: 6, paddingTop: 12 },
  hint: { fontSize: 14, fontWeight: '600', paddingHorizontal: 6, paddingTop: 4 },
});
