import { memo, useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

// Build #107 (item 9, Austin, Dec 23, 2026, 10:18 AM
// ET): ANIMATED WEATHER ON THE MAP — Austin's idea,
// asked from the road in the drizzle on I-80: when
// it's raining or drizzling, show rain animated on
// the map; when it's snowing, show small snowflakes.
// Two mockups (rain / snow over his own I-80 shot)
// were made and sent the same morning; this is that
// look, built light.
//
// The overlay is a doubled particle field (two
// screens tall) translated upward in a linear loop on
// the NATIVE driver — the fall runs on the UI thread,
// no per-frame JS, no timers — and it mounts only
// while the weather condition at the truck (the same
// weatherNow the readout shows, from the same
// refresh) is precipitation. When the condition
// clears, the component unmounts and costs nothing.
// Lag discipline is the point: Austin confirmed the
// lag FIXED on #106 the same morning, and this
// decoration is not allowed to bring it back — a few
// dozen plain Views, one animated transform, and a
// re-render only when the kind changes (memo).
//
// pointerEvents none and a light hand throughout:
// the weather veils the map, it never hides it —
// route, markers and chrome all stay fully readable
// (the chrome renders above this layer at the call
// site).

function seeded107(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const RAIN_DROPS107 = (() => {
  const rnd = seeded107(1071);
  return Array.from({ length: 46 }, () => ({
    left: rnd(),
    top: rnd(),
    len: 9 + rnd() * 7,
    op: 0.16 + rnd() * 0.22,
  }));
})();

const SNOW_FLAKES107 = (() => {
  const rnd = seeded107(1072);
  return Array.from({ length: 34 }, () => ({
    left: rnd(),
    top: rnd(),
    size: 3 + rnd() * 4,
    op: 0.3 + rnd() * 0.4,
  }));
})();

export const WeatherOverlay107 = memo(function WeatherOverlay107({
  kind,
}: {
  kind: 'rain' | 'snow';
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
    <View pointerEvents="none" style={styles107.wrap}>
      <Animated.View
        // Build #108 (item 1, comb-through): the field is
        // a two-screens-tall layer of ~46 child Views; on
        // Android, animating its transform without a
        // hardware texture can repaint the children as
        // the layer moves. Rasterize the layer once and
        // let the compositor slide the texture — the look
        // is identical, the per-frame cost is not. (The
        // overlay was NOT the #107 freeze cause — his
        // freeze shots read "Overcast," when this mounts
        // nothing — this is hardening, not a verdict.)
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
          ? RAIN_DROPS107.map((d, i) => (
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
          : SNOW_FLAKES107.map((f, i) => (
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

const styles107 = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    overflow: 'hidden',
  },
});
