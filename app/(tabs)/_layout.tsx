// The tabs, with ONE merged slim bottom bar
// (SlimBarZoomLand, Jan 1, 2027 — Austin's ruling the
// same morning, off his Hughesville home-trip shot:
// the screen carried TWO bottom rows, the app tab bar
// (Map | Stops | More) and the driving face's own
// Stops | End trip buttons, with Stops on both. He
// picked: merge to one slim row first — Map | Stops |
// More | End trip — then it hides after 5 seconds;
// tap the map brings it back).
//
// So the tab bar is custom now. It renders the three
// tab segments with their ordinary tab behavior, plus
// End trip while a trip runs — the EXACT confirm-then-
// end the driving face's pill ran (arm at speed, tap
// again to end), on the ONE endConfirm state in the
// nav store, shared with the nine-dots menu so the two
// can never disagree. The driving face's own button
// row is gone; its stats strip stayed behind and never
// hides.
//
// AUTO-HIDE: on the MAP tab only (the other tabs have
// no map to tap), 5 s after the last touch the bar
// slides away and its height collapses to the safe-
// area strip, so the map gains the room. Any touch on
// the map screen pokes it back (constants/navStore
// pokeChrome — the screen pokes on touch start, this
// bar runs the timer off the stamp) for another 5 s.
// On the Stops and More tabs the bar simply stays.
//
// The strip that remains when hidden is deliberate:
// the bar has always carried the bottom safe-area
// inset in its own height (Phase 2, Dec 24 catch —
// "I can't see very bottom": edge-to-edge Android
// draws the system nav over anything that reaches the
// true bottom edge). Collapsing to zero would drop the
// driving face's bottom stack onto that edge; the
// chrome strip keeps every screen's clearance exactly
// as it was, hidden or not.

import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/build/react-navigation/bottom-tabs/types';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  endTrip,
  pokeChrome,
  setEndConfirm,
  useChromePokeAt,
  useNav,
} from '../../constants/navStore';
import { useSettings } from '../../constants/settings';
import { DAY_THEME, NIGHT_THEME } from '../../constants/theme';

const HIDE_AFTER_MS = 5000;

function MergedTabBar({ state, descriptors, navigation, insets }: BottomTabBarProps) {
  const settings = useSettings();
  const nav = useNav();
  const pokeAt = useChromePokeAt();
  const win = useWindowDimensions();
  const landscape = win.width > win.height;
  const night =
    settings.nightMode === 'night' ||
    (settings.nightMode === 'auto' && nav.night);
  const theme = night ? NIGHT_THEME : DAY_THEME;
  const onMap = state.routes[state.index]?.name === 'map';
  const navigating = nav.status === 'navigating' || nav.status === 'arrived';
  // The inset the bar has always carried (floored at
  // 10, the Phase 2 rule) — also the height that
  // remains when the bar hides.
  const bottomPad = Math.max(insets.bottom, 10);
  const rowH = landscape ? 40 : 46;
  const fullH = rowH + bottomPad;

  const [hidden, setHidden] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;

  // Show the bar and (re)start the hide timer on every
  // poke, on a tab change, and on a trip-state change.
  // Off the map tab there is no timer at all.
  useEffect(() => {
    setHidden(false);
    if (!onMap) return;
    const t = setTimeout(() => setHidden(true), HIDE_AFTER_MS);
    return () => clearTimeout(t);
  }, [pokeAt, onMap, nav.status]);

  useEffect(() => {
    Animated.timing(anim, {
      toValue: hidden ? 1 : 0,
      duration: 240,
      useNativeDriver: false,
    }).start();
  }, [hidden, anim]);

  const height = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [fullH, bottomPad],
  });
  const rowShift = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, rowH + 6],
  });

  // The driving face pill's exact handler, moved: at
  // speed the first tap only ARMS (and disarms itself
  // after 4 s); a second tap — or any tap at a crawl —
  // ends the trip.
  const onEndTrip = () => {
    pokeChrome();
    if (nav.speedMph > 3 && !nav.endConfirm) {
      setEndConfirm(true);
      setTimeout(() => setEndConfirm(false), 4000);
      return;
    }
    setEndConfirm(false);
    endTrip();
  };

  return (
    <Animated.View
      style={{
        height,
        backgroundColor: theme.chrome,
        borderTopColor: theme.panelBorder,
        borderTopWidth: 1,
        overflow: 'hidden',
      }}>
      <Animated.View
        style={{
          height: rowH,
          flexDirection: 'row',
          transform: [{ translateY: rowShift }],
        }}>
        {state.routes.map((route, i) => {
          const focused = state.index === i;
          const label =
            descriptors[route.key]?.options.title ?? route.name;
          const onPress = () => {
            pokeChrome();
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text
                numberOfLines={1}
                allowFontScaling={false}
                style={{
                  color: focused ? theme.accent : theme.textDim,
                  fontSize: 15,
                  fontWeight: '700',
                }}>
                {label}
              </Text>
            </Pressable>
          );
        })}
        {navigating ? (
          <Pressable
            onPress={onEndTrip}
            accessibilityRole="button"
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: nav.endConfirm ? theme.danger : 'transparent',
            }}>
            <Text
              numberOfLines={1}
              allowFontScaling={false}
              style={{
                color: nav.endConfirm ? '#FFF' : theme.text,
                fontSize: 15,
                fontWeight: '700',
              }}>
              {nav.endConfirm ? 'Tap again to end' : 'End trip'}
            </Text>
          </Pressable>
        ) : null}
      </Animated.View>
      {/* The safe-area strip: stays chrome, stays put —
          see the header note. */}
      <View style={{ height: bottomPad }} />
    </Animated.View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <MergedTabBar {...props} />}>
      <Tabs.Screen name="map" options={{ title: 'Map' }} />
      <Tabs.Screen name="stops" options={{ title: 'Stops' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
    </Tabs>
  );
}
