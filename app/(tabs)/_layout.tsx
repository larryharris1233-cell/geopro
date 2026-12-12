import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
import type { ColorValue } from 'react-native';
import {
  BackHandler,
  Dimensions,
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getInPip, subscribeInPip } from '@/constants/pipState';
import {
  getCleanHidden,
  subscribeCleanHidden,
} from '@/constants/cleanMap';
import {
  getNavBannerUp,
  subscribeNavBannerUp,
} from '@/constants/navBanner';
import { colors } from '@/constants/theme';

type IconName = keyof typeof Ionicons.glyphMap;

// Build #38: Map-header brand lockup (patch logo + name).
const styles = StyleSheet.create({
  brandHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  brandLogo: {
    borderRadius: 12,
    height: 25,
    width: 25,
  },
  brandTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
  },
});

function tabIcon(name: IconName) {
  return function TabIcon({ color }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} size={34} color={color as string} />;
  };
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  // Build #21: while the app is shrunk into the picture-in-picture
  // window, the tab bar and header hide so the window is ALL map +
  // turn banner (Larry's Nov 8-9 screenshots showed the tab bar
  // squeezed into the mini window). The Map screen flips this flag
  // via constants/pipState when the native PiP state changes.
  const [inPip, setInPipState] = useState(getInPip());
  useEffect(() => subscribeInPip(setInPipState), []);
  // Build #56: belt-and-braces PiP chrome detection. The shared
  // pipState flag depends on the Map screen's native poll; if
  // that poll misses a Samsung freeform/pop-up shrink, the tab
  // layout can still see the window itself is much smaller than
  // the physical screen. The height threshold stays at 50% so a
  // keyboard (adjustResize) does not read as minimized.
  const [windowMinimized, setWindowMinimized] = useState(false);
  useEffect(() => {
    const update = () => {
      const win = Dimensions.get('window');
      const scr = Dimensions.get('screen');
      setWindowMinimized(
        win.width < scr.width * 0.85 || win.height < scr.height * 0.5,
      );
    };
    update();
    const sub = Dimensions.addEventListener('change', update);
    return () => sub.remove();
  }, []);
  const pipChromeHidden = inPip || windowMinimized;
  // Build #22 (item 3): while turn-by-turn navigation is up, the
  // header hides too — Larry asked for the turn banner at the very
  // top with the "Hammerlaneco" header gone. The Map screen flips
  // this flag via constants/navBanner exactly while its banner is
  // showing; ending navigation (or opening the steps panel) brings
  // the header back.
  const [navBannerUp, setNavBannerUpState] = useState(getNavBannerUp());
  useEffect(() => subscribeNavBannerUp(setNavBannerUpState), []);
  // Build #33 (clean map): while the Map screen's auto-hide is
  // engaged, the tab bar — the very bottom row — hides too, so
  // the map fills the whole screen. The Map screen flips this
  // flag via constants/cleanMap; its speed-limit bar and turn
  // banner are in-screen and stay up.
  const [cleanHidden, setCleanHiddenState] = useState(getCleanHidden());
  useEffect(() => subscribeCleanHidden(setCleanHiddenState), []);
  // Build #33 (Austin, Nov 21, ~5:41 PM CT): DOUBLE-BACK-TO-EXIT
  // — "When I hit the back arrow two times I want the whole map
  // everything to shut down and close." A single back press
  // keeps its normal behavior (this handler returns false and
  // lets screen handlers / tab history / the default do their
  // thing); a second press within ~2 seconds closes the app
  // entirely. Registered in the tab layout so it works from
  // every tab; screen-level handlers run first, so a press that
  // closes a panel or pop-up is consumed there and never arms
  // the exit by accident.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let lastBackAt = 0;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const now = Date.now();
      if (now - lastBackAt <= 2000) {
        BackHandler.exitApp();
        return true;
      }
      lastBackAt = now;
      return false;
    });
    return () => sub.remove();
  }, []);
  const headerHidden = pipChromeHidden || navBannerUp;
  return (
    <Tabs
      initialRouteName="map"
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 13, fontWeight: '700' },
        headerShown: !headerHidden,
        tabBarStyle: pipChromeHidden || cleanHidden
          ? { display: 'none' }
          : {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              borderTopWidth: 1,
              height: 86 + insets.bottom,
              paddingTop: 10,
              paddingBottom: insets.bottom + 6,
            },
        headerStyle: { backgroundColor: colors.surface },
        headerTitleStyle: { color: colors.text, fontWeight: '800', fontSize: 20 },
        headerTintColor: colors.text,
      }}>
      <Tabs.Screen
        name="map"
        options={{
          title: 'Map',
          // Build #38: the Map header carries the patch logo
          // Austin picked (Nov 23, 2026) next to the brand
          // name — Build #52: the logo is Austin's gold
          // light-streak HLC mark, the ONE logo for the whole
          // app (his Dec 9, 2026 ruling — icon, splash, header,
          // dash, about). It replaced the Nov 23 patch logo.
          // The header still hides while the turn banner is up
          // (headerShown logic above).
          headerTitle: () => (
            <View style={styles.brandHeader}>
              <Image
                source={require('../../assets/brand/hlc-logo.png')}
                style={styles.brandLogo}
              />
              <Text style={styles.brandTitle}>Hammer Lane Co</Text>
            </View>
          ),
          tabBarIcon: tabIcon('map-outline'),
        }}
      />
      <Tabs.Screen
        name="stops"
        options={{ title: 'Truck Stops', tabBarIcon: tabIcon('storefront-outline') }}
      />
      <Tabs.Screen
        name="fuel"
        options={{ title: 'Fuel', tabBarIcon: tabIcon('flame-outline') }}
      />
      <Tabs.Screen
        name="weigh"
        options={{ title: 'Weigh Stations', tabBarIcon: tabIcon('speedometer-outline') }}
      />
      <Tabs.Screen
        name="more"
        options={{ title: 'More', tabBarIcon: tabIcon('menu-outline') }}
      />
    </Tabs>
  );
}
