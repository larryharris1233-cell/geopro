import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import {
  fetchPlaceDetails,
  placeDetailsLine,
  type PlaceDetails,
} from '@/constants/placeDetails';
import { colors } from '@/constants/theme';

// Build #67 (item 6): the rating / hours line for a place
// card — "★ 4.3 (212) · Open now · Open 24 hours" — fetched
// from Google Places when the card opens (cached a week in
// constants/placeDetails). Renders NOTHING when Places has
// nothing verified for the place: no placeholder, no guess.

export function PlaceDetailsLine({
  name,
  latitude,
  longitude,
}: {
  name: string;
  latitude: number;
  longitude: number;
}) {
  const [found, setFound] = useState<{
    key: string;
    details: PlaceDetails | null;
  } | null>(null);

  const key = `${name}@${latitude.toFixed(3)},${longitude.toFixed(3)}`;

  useEffect(() => {
    let cancelled = false;
    void fetchPlaceDetails(name, latitude, longitude).then((details) => {
      if (cancelled) return;
      setFound({ key, details });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const line =
    found && found.key === key ? placeDetailsLine(found.details) : null;
  if (!line) return null;
  return (
    <Text style={styles.line} numberOfLines={1}>
      {line}
    </Text>
  );
}

const styles = StyleSheet.create({
  line: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
    marginBottom: 4,
  },
});
