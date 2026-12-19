import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/constants/theme';

// Build #67 (item 3): a DOT traffic camera's current image,
// shown on the camera's place card. These feeds are STILL
// images the state refreshes on its own cadence (typically
// every 30 s – few minutes), so the view re-requests the
// image every 30 s with a cache-busting parameter while the
// card is open — what he sees is the camera's latest frame,
// labeled as exactly that. A failed load says so plainly
// instead of leaving a black box.

export function TrafficCamView({
  imageUrl,
  name,
}: {
  imageUrl: string;
  name: string;
}) {
  const [tick, setTick] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setTick((v) => v + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const uri =
    tick === 0
      ? imageUrl
      : `${imageUrl}${imageUrl.includes('?') ? '&' : '?'}t=${tick}`;

  return (
    <View style={styles.wrap}>
      {failed ? (
        <View style={styles.failedBox}>
          <Text style={styles.failedText}>
            Camera image didn’t load — the feed may be down.
          </Text>
        </View>
      ) : (
        <Image
          key={uri}
          source={{ uri }}
          style={styles.image}
          resizeMode="cover"
          onError={() => setFailed(true)}
          accessibilityLabel={`Traffic camera: ${name}`}
        />
      )}
      <View style={styles.tag}>
        <Text style={styles.tagText}>DOT CAMERA · STILL IMAGE, REFRESHES</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 10,
    overflow: 'hidden',
    marginBottom: spacing.sm,
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderWidth: 1,
  },
  image: {
    width: '100%',
    height: 190,
    backgroundColor: colors.surface,
  },
  failedBox: {
    height: 90,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  failedText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  tag: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(11,14,20,0.75)',
    paddingVertical: 3,
  },
  tagText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
});
