import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  fetchStreetViewMeta,
  streetViewConfigured,
  streetViewDateLabel,
  streetViewImageUrl,
  type StreetViewMeta,
} from '@/constants/streetView';
import { colors, spacing } from '@/constants/theme';

// Build #67 (item 1): Google Street View on the destination
// card — the mockup Austin approved Dec 14, 2026: the Street
// View photo sits on the card with an orange OPEN STREET
// VIEW button; the photo itself sits still (it does not play
// or take over), and the look-around is full-screen only
// while he's viewing. Renders NOTHING unless the metadata
// check says Google has a panorama at the spot AND the
// Street View API answers for the project's key — until
// Austin enables that API in the console this stays dark and
// the Mapillary ground view above/below it is the fallback.
// See constants/streetView.ts for the probed API status.

export function StreetViewLink({
  latitude,
  longitude,
}: {
  latitude: number;
  longitude: number;
}) {
  const [found, setFound] = useState<{
    latitude: number;
    longitude: number;
    meta: Extract<StreetViewMeta, { status: 'ok' }>;
  } | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);

  useEffect(() => {
    if (!streetViewConfigured()) return;
    let cancelled = false;
    void fetchStreetViewMeta(latitude, longitude).then((meta) => {
      if (cancelled) return;
      setFound(
        meta.status === 'ok' ? { latitude, longitude, meta } : null,
      );
    });
    return () => {
      cancelled = true;
    };
  }, [latitude, longitude]);

  const meta =
    found && found.latitude === latitude && found.longitude === longitude
      ? found.meta
      : null;

  if (!meta) return null;

  const thumbUrl = streetViewImageUrl(meta.panoLatitude, meta.panoLongitude, {
    width: 336,
    height: 224,
    heading: 0,
  });
  const dateLabel = streetViewDateLabel(meta.date);

  return (
    <>
      <View style={styles.row}>
        <Pressable
          onPress={() => setViewerOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Open the Street View of this destination"
          style={({ pressed }) => [styles.thumbWrap, pressed && styles.pressed]}>
          <Image source={{ uri: thumbUrl }} style={styles.thumb} />
          <View style={styles.thumbTag}>
            <Text style={styles.thumbTagText}>STREET VIEW</Text>
          </View>
        </Pressable>
        <View style={styles.textWrap}>
          <Text style={styles.title}>Street View</Text>
          <Text style={styles.sub} numberOfLines={2}>
            Tap the photo to look around at street level
            {dateLabel ? ` · photo ${dateLabel}` : ''}
          </Text>
          <Pressable
            onPress={() => setViewerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Open Street View full screen"
            style={({ pressed }) => [
              styles.openButton,
              pressed && styles.pressed,
            ]}>
            <Text style={styles.openButtonText}>OPEN STREET VIEW</Text>
          </Pressable>
        </View>
      </View>
      {viewerOpen ? (
        <StreetViewViewer
          latitude={meta.panoLatitude}
          longitude={meta.panoLongitude}
          dateLabel={dateLabel}
          onClose={() => setViewerOpen(false)}
        />
      ) : null}
    </>
  );
}

function StreetViewViewer({
  latitude,
  longitude,
  dateLabel,
  onClose,
}: {
  latitude: number;
  longitude: number;
  dateLabel: string | null;
  onClose: () => void;
}) {
  // The Static API serves still frames, so the look-around
  // steps the camera heading in 45° increments — left/right
  // arrows turn the view, the same stepping shape as the
  // Mapillary viewer next door. Honest framing in the UI:
  // these are Google's Street View photos of the spot.
  const [heading, setHeading] = useState(0);
  const [imageLoading, setImageLoading] = useState(true);

  const url = streetViewImageUrl(latitude, longitude, {
    width: 1080,
    height: 1080,
    heading,
    fov: 100,
  });

  useEffect(() => {
    // Warm the neighbouring headings so turning feels quick.
    for (const h of [heading - 45, heading + 45]) {
      void Image.prefetch(
        streetViewImageUrl(latitude, longitude, {
          width: 1080,
          height: 1080,
          heading: h,
          fov: 100,
        }),
      );
    }
  }, [heading, latitude, longitude]);

  function turn(delta: number) {
    setImageLoading(true);
    setHeading((h) => (((h + delta) % 360) + 360) % 360);
  }

  return (
    <Modal
      visible
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent>
      <View style={styles.viewerRoot}>
        <Image
          key={heading}
          source={{ uri: url }}
          style={styles.viewerImage}
          resizeMode="contain"
          onLoadEnd={() => setImageLoading(false)}
        />
        {imageLoading ? (
          <View style={styles.viewerSpinner} pointerEvents="none">
            <ActivityIndicator color={colors.primary} size="large" />
          </View>
        ) : null}

        <View style={styles.viewerTopBar}>
          <View style={styles.viewerChip}>
            <Ionicons name="camera-outline" size={16} color={colors.text} />
            <Text style={styles.viewerChipText}>
              {dateLabel ? `Street View · ${dateLabel}` : 'Street View'}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close Street View"
            hitSlop={10}
            style={styles.viewerClose}>
            <Ionicons name="close" size={26} color={colors.text} />
          </Pressable>
        </View>

        <Pressable
          onPress={() => turn(-45)}
          accessibilityRole="button"
          accessibilityLabel="Look left"
          style={[styles.stepButton, styles.stepLeft]}>
          <Ionicons name="chevron-back" size={34} color={colors.text} />
        </Pressable>
        <Pressable
          onPress={() => turn(45)}
          accessibilityRole="button"
          accessibilityLabel="Look right"
          style={[styles.stepButton, styles.stepRight]}>
          <Ionicons name="chevron-forward" size={34} color={colors.text} />
        </Pressable>

        <View style={styles.viewerBottomBar}>
          <Text style={styles.viewerPosition}>
            Looking {compassLabel(heading)} — arrows turn the view
          </Text>
          <Text style={styles.viewerAttribution}>
            Street-level imagery © Google
          </Text>
        </View>
      </View>
    </Modal>
  );
}

function compassLabel(heading: number): string {
  const dirs = [
    'north', 'northeast', 'east', 'southeast',
    'south', 'southwest', 'west', 'northwest',
  ];
  return dirs[Math.round(heading / 45) % 8];
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  pressed: { opacity: 0.75 },
  thumbWrap: { borderRadius: 6, overflow: 'hidden' },
  thumb: {
    width: 112,
    height: 76,
    backgroundColor: colors.surface,
  },
  thumbTag: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(11,14,20,0.75)',
    paddingVertical: 2,
  },
  thumbTagText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  textWrap: { flex: 1 },
  title: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  openButton: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    marginTop: spacing.sm,
  },
  openButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  viewerRoot: { flex: 1, backgroundColor: '#000' },
  viewerImage: { flex: 1, width: '100%' },
  viewerSpinner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 44,
    paddingHorizontal: spacing.md,
  },
  viewerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(11,14,20,0.8)',
    borderRadius: 999,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
  },
  viewerChipText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  viewerClose: {
    backgroundColor: 'rgba(11,14,20,0.8)',
    borderRadius: 999,
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepButton: {
    position: 'absolute',
    top: '50%',
    marginTop: -28,
    width: 56,
    height: 56,
    borderRadius: 999,
    backgroundColor: 'rgba(11,14,20,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLeft: { left: spacing.sm },
  stepRight: { right: spacing.sm },
  viewerBottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: 30,
    backgroundColor: 'rgba(11,14,20,0.8)',
  },
  viewerPosition: { color: colors.text, fontSize: 13, fontWeight: '600' },
  viewerAttribution: { color: colors.muted, fontSize: 11, marginTop: 3 },
});
