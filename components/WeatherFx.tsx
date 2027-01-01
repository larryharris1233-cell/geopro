// WeatherFx — phase 3: THE WEATHER SHOWS THE WEATHER.
// When it's raining at the truck, rain falls on the map;
// when it's snowing, snow falls; clear sky, nothing. The
// kind comes from the same Open-Meteo conditions the
// readout shows (constants/weather precipKind), refreshed
// by the nav store at most every 15 minutes — never on
// the driving loop.
//
// Built light, the way the old app's beloved overlay was
// (WeatherOverlay107, build #107 — Austin's idea from the
// road, and the flakes that kept animating through the old
// app's freezes): a doubled particle field translated in a
// linear loop on the NATIVE driver, rasterized to a
// hardware texture so the compositor slides a texture
// instead of repainting children. No per-frame JS, no
// timers; re-renders only when the kind changes (memo);
// unmounts entirely when the sky is clear or the switch
// is off. pointerEvents none and a light hand throughout —
// the weather veils the map, it never hides it: route,
// truck and readouts all stay fully readable (the chrome
// renders above this layer at the call site).

import { memo, useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import type { PrecipKind } from '../constants/weather';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const RAIN_DROPS = (() => {
  const rnd = seeded(3011);
  return Array.from({ length: 46 }, () => ({
    left: rnd(),
    top: rnd(),
    len: 9 + rnd() * 7,
    op: 0.16 + rnd() * 0.22,
  }));
})();

const SNOW_FLAKES = (() => {
  const rnd = seeded(3012);
  return Array.from({ length: 34 }, () => ({
    left: rnd(),
    top: rnd(),
    size: 3 + rnd() * 4,
    op: 0.3 + rnd() * 0.4,
  }));
})();

export const WeatherFx = memo(function WeatherFx({
  kind,
}: {
  kind: PrecipKind;
}) {
  const { width, height } = useWindowDimensions();
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    anim.setValue(0);
    const loop = Animated.loop(
      Animated.timing(anim, {
        toValue: 1,
        duration: kind === 'rain' ? 1100 : 6500,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [anim, kind]);
  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [-height, 0],
  });
  const fieldH = height * 2;
  return (
    <View pointerEvents="none" style={styles.wrap}>
      <Animated.View
        renderToHardwareTextureAndroid
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width,
          height: fieldH,
          transform: [{ translateY }],
        }}>
        {kind === 'rain'
          ? RAIN_DROPS.map((d, i) => (
              <View
                key={i}
                style={{
                  position: 'absolute',
                  left: d.left * width,
                  top: d.top * fieldH,
                  width: 1.5,
                  height: d.len,
                  borderRadius: 1,
                  backgroundColor: `rgba(198,220,248,${d.op})`,
                  transform: [{ rotate: '12deg' }],
                }}
              />
            ))
          : SNOW_FLAKES.map((f, i) => (
              <View
                key={i}
                style={{
                  position: 'absolute',
                  left: f.left * width,
                  top: f.top * fieldH,
                  width: f.size,
                  height: f.size,
                  borderRadius: f.size / 2,
                  backgroundColor: `rgba(255,255,255,${f.op})`,
                }}
              />
            ))}
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    overflow: 'hidden',
  },
});
