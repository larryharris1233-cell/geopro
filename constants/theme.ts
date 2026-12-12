import { StyleSheet } from 'react-native';

export const colors = {
  // Build #38 (Austin, Nov 23, 2026): the Hammer Lane Co
  // branding pass — the whole palette now comes from his
  // patch logo (deep navy ring, cream lettering, burnt-orange
  // crossed hammers, gold stars). Before #38 the chrome was a
  // generic dark slate + azure; Austin road-tested the Google
  // display in #37 and said the app "looks too much like
  // Google," so everything AROUND the map now wears the brand:
  // navy surfaces, cream text, burnt-orange accents.
  background: '#0A1526', // deep navy
  surface: '#12233C', // navy panel
  surface2: '#1C3252', // lighter navy
  border: '#2E4A73', // navy border
  text: '#F5EDD8', // brand cream
  muted: '#A9B7C9',
  primary: '#E8762D', // brand burnt orange (hammers / sunset)
  primaryDim: '#9C4E15',
  success: '#34D399',
  danger: '#F87171',
  info: '#60A5FA',
  // Build #38 brand palette, straight off the patch logo —
  // for brand-specific spots (alert cards, badges) that need
  // the exact brand tones rather than the chrome roles above.
  brandNavy: '#0C1D33',
  brandCream: '#F5EDD8',
  brandOrange: '#E8762D',
  brandOrangeLight: '#FFB35C',
  brandGold: '#D9A441',
  // Chain brand colors for map pins
  chain: {
    Pilot: '#E5484D',
    "Love's": '#F5A623',
    'Flying J': '#34D399',
    TA: '#60A5FA',
    Petro: '#F97316',
  } as Record<string, string>,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const shared = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.muted,
    fontSize: 15,
    marginTop: spacing.xs,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  touchable: {
    minHeight: 56,
    justifyContent: 'center',
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  primaryButtonText: {
    color: '#FFF6E5', // warm cream on the brand-orange button
    fontSize: 17,
    fontWeight: '800',
  },
  searchInput: {
    backgroundColor: colors.surface2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: 17,
    minHeight: 56,
    paddingHorizontal: spacing.md,
  },
});
