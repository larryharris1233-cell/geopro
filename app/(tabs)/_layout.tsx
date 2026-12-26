// Three tabs, nothing deeper: Map (driving), Stops, More
// (every setting + the truck picker, ≤2 taps from anywhere).
// Big labels, no icon hunt — a driver reads this at a glance.

import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNav } from '../../constants/navStore';
import { useSettings } from '../../constants/settings';
import { DAY_THEME, NIGHT_THEME } from '../../constants/theme';

export default function TabsLayout() {
  const settings = useSettings();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const night =
    settings.nightMode === 'night' ||
    (settings.nightMode === 'auto' && nav.night);
  const theme = night ? NIGHT_THEME : DAY_THEME;
  // Phase 2 (his Dec 24 catch: "I can't see very bottom"):
  // the tab bar MUST carry the bottom safe-area inset in its
  // own height + padding. Phase 1 set a fixed 58 height with
  // 6 padding, so on edge-to-edge Android (Samsung button or
  // gesture nav) the system navigation bar drew OVER the
  // Map/Stops/More labels and washed them out. The inset is
  // floored at 10 so the bar keeps real clearance even on a
  // device that reports a 0 bottom inset. The heading tape
  // sits at the scene's bottom edge — directly on top of
  // this bar — so fixing the bar fixes the tape's footing
  // too: both now sit fully ABOVE the system nav bar.
  const bottomPad = Math.max(insets.bottom, 10);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.chrome,
          borderTopColor: theme.panelBorder,
          borderTopWidth: 1,
          height: 58 + bottomPad,
          paddingBottom: 6 + bottomPad,
          paddingTop: 4,
        },
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textDim,
        tabBarLabelStyle: { fontSize: 15, fontWeight: '700' },
        tabBarIconStyle: { display: 'none' },
      }}>
      <Tabs.Screen name="map" options={{ title: 'Map' }} />
      <Tabs.Screen name="stops" options={{ title: 'Stops' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
    </Tabs>
  );
}
