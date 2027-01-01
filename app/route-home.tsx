// hammerlaneco://route-home — the home-screen shortcut
// target (carried from the original app's shortcut plugin):
// land here, geocode Home, start the route, show the map.

import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { searchPlaces } from '../constants/geocode';
import { getNav, planTrip } from '../constants/navStore';
import { getSettings } from '../constants/settings';

export default function RouteHome() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    void (async () => {
      try {
        const settings = getSettings();
        // Wait briefly for the first GPS fix if the engine
        // is still warming up.
        for (let i = 0; i < 20 && !getNav().pos; i++) {
          await new Promise((r) => setTimeout(r, 500));
        }
        const found = await searchPlaces(settings.homeAddress, getNav().pos ?? undefined);
        if (found[0]) {
          await planTrip({ ...found[0], name: settings.homeLabel });
        }
      } catch {
        // The map screen shows the plan error; never trap here.
      } finally {
        setDone(true);
      }
    })();
  }, []);
  if (done) return <Redirect href="/(tabs)/map" />;
  return (
    <View style={styles.root}>
      <ActivityIndicator size="large" color="#FF7A1A" />
      <Text style={styles.text}>Routing home…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0A1E3C',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  text: { color: '#FFF', fontSize: 18, fontWeight: '800' },
});
