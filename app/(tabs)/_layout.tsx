import { Ionicons } from '@expo/vector-icons';
import { Tabs, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import type { ColorValue } from 'react-native';
import {
  Alert,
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
  getStopCardUp,
  subscribeStopCardUp,
} from '@/constants/stopCard';
import { exitAppCleanly } from '@/constants/appExit';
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
  // Build #65 (item 4): while the Map screen's truck-stop alert
  // card is up, the tab bar stays hidden too — build #64 hid
  // the in-screen right-side cluster for the card, but the tab
  // bar still slid up with it. The Map screen flips this flag
  // via constants/stopCard for exactly the card's life.
  const [stopCardUp, setStopCardUpState] = useState(getStopCardUp());
  useEffect(() => subscribeStopCardUp(setStopCardUpState), []);
  // Build #33 (Austin, Nov 21, ~5:41 PM CT): DOUBLE-BACK-TO-EXIT
  // — "When I hit the back arrow two times I want the whole map
  // everything to shut down and close." A single back press
  // kept its normal behavior; a second press within ~2 seconds
  // closed the app entirely.
  // Build #65 (item 8, Austin, Dec 14, 2026): SUPERSEDED by a
  // plain single-press rule — "When I hit the back arrow on my
  // phone itself it doesn't shut down the map. I have to hit
  // the three dots [recents] and swipe it away for it to close
  // out." The build #36 single-press exit only ever covered the
  // FOCUSED Map screen; on any other tab the press still fell
  // through to this double-back / the tab history and the app
  // stayed alive. Now: a back press that reaches this handler
  // exits the app, from every tab, one press. Screen-level
  // handlers are registered after this one and run FIRST
  // (BackHandler invokes newest-first), so a press that closes
  // a panel or pop-up is still consumed there and never reaches
  // the exit; anything unconsumed lands here. The exit goes
  // through constants/appExit so a live trip is torn down
  // cleanly first (a NORMAL end in the trip record / heartbeat,
  // not a crash-style abnormal end).
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      // Build #112 (item 4, Austin, Dec 23, 2026): while a
      // trip is live (its banner is up — the same shared
      // state this layout already reads), a back press that
      // reaches this handler ASKS "Exit navigation?" first,
      // matching the Map screen's own handler, so a stray
      // back tap from another tab can't drop the run
      // silently either. No trip: the #65 one-press clean
      // exit below, unchanged.
      if (getNavBannerUp()) {
        Alert.alert('Exit navigation?', undefined, [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'OK',
            onPress: () => {
              exitAppCleanly();
            },
          },
        ]);
        return true;
      }
      exitAppCleanly();
      return true;
    });
    return () => sub.remove();
  }, []);
  const headerHidden = pipChromeHidden || navBannerUp;
  // Build #66 (item 2, Austin, Dec 14, 2026): the clean-map and
  // truck-stop-card tab-bar hides are MAP-SCREEN states — they
  // may only hide the bar while the Map tab itself is on screen.
  // On #65 the bar vanished seconds after he landed on MORE
  // (paired shots 6:46 PM present / 6:48 PM gone): the Map screen
  // stays mounted under the other tabs, its clean-map auto-hide
  // checker kept running against the shared cleanMap flag, and
  // ~10 s after his last map interaction the flag flipped and
  // the layout hid the bar globally — stranding him with no Map
  // button back to his route. The stopCard flag has the same
  // leak shape (a card raised on the Map screen outlives a tab
  // switch). Austin's rule: the bar stays ON everywhere except
  // the one approved case — truck-stop card up WHILE NAVIGATING,
  // which is a Map-tab state by definition. PiP stays global:
  // the PiP window only ever shows the map.
  const pathname = usePathname();
  const onMapTab = pathname === '/' || pathname.endsWith('/map');
  const chromeHideOnMap = onMapTab && (cleanHidden || stopCardUp);
  return (
    <Tabs
      initialRouteName="map"
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 13, fontWeight: '700' },
        headerShown: !headerHidden,
        tabBarStyle: pipChromeHidden || chromeHideOnMap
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
