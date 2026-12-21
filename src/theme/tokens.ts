/**
 * ScubaTalk design tokens — "Deep Water A1 · Brick red".
 * Source of truth: tokens.json (same values). React Native / Expo friendly:
 * numbers are dp, lineHeight is absolute, shadows are split for iOS and Android.
 *
 * Red (`action`) is used sparingly: primary buttons, unread counts and dots,
 * the "new since your last visit" divider, your own votes/reactions, alert badges.
 * Navy and harbour blue carry headers, links, usernames, the tab bar and feature cards.
 */

export const palette = {
  light: {
    bg: '#E9EEF4',
    surface: '#F8FAFC',
    surfaceRaised: '#FFFFFF',
    fill: '#E5EBF2',
    fillStrong: '#DDE4EE',
    line: '#E0E6EE',
    lineStrong: '#DCE3EC',
    controlStroke: '#7A889C',
    ink: '#17263D',
    ink2: '#506078',
    ink3: '#59677D',
    iconMuted: '#8A97AA',
    navy: '#17375C',
    onNavy: '#F4F7FB',
    onNavyMuted: '#BFCADA',
    harbour: '#24507F',
    onHarbour: '#F4F7FB',
    link: '#24507F',
    container: '#DCE4EF',
    onContainer: '#17375C',
    action: '#B4473E',
    onAction: '#FFFFFF',
    actionText: '#A9433A',
    actionTint: '#F6E1DE',
    onActionTint: '#8E2F28',
    badge: '#C2453C',
    onBadge: '#FFFFFF',
    // Unread rows are the brightest on the page; read rows' text is muted (feedback #102).
    unreadRow: '#FFFFFF',
    success: '#1FA463',
    successContainer: '#DDF5EC',
    onSuccessContainer: '#0B5E46',
    warningContainer: '#FFF3DF',
    onWarningContainer: '#7A4A00',
    scrim: 'rgba(11,26,46,0.45)',
    tabBar: 'rgba(23,55,92,0.96)',
    tabSelected: '#F4F7FB',
    onTabSelected: '#17375C',
    tabInactive: '#BFCADA',
  },
  dark: {
    bg: '#0B1A2E',
    surface: '#11243F',
    surfaceRaised: '#1A3558',
    fill: '#18304F',
    fillStrong: '#1E3A5E',
    line: '#1C3454',
    lineStrong: '#22405F',
    controlStroke: '#6B7E98',
    ink: '#E1E8F1',
    ink2: '#A3B2C6',
    ink3: '#93A3B8',
    iconMuted: '#7D8DA3',
    navy: '#12294A',
    onNavy: '#E4EAF2',
    onNavyMuted: '#AFBDD1',
    harbour: '#1E4470',
    onHarbour: '#E4EAF2',
    link: '#9DC0EA',
    container: '#1E3A5E',
    onContainer: '#D3DEEC',
    action: '#EE8A7F',
    onAction: '#33100C',
    actionText: '#F29A90',
    actionTint: '#3A2433',
    onActionTint: '#FFC9C2',
    badge: '#C2453C',
    onBadge: '#FFFFFF',
    unreadRow: '#142B4A',
    success: '#4CC38A',
    successContainer: '#123B33',
    onSuccessContainer: '#A8EBCB',
    warningContainer: '#2E2210',
    onWarningContainer: '#F0B44C',
    scrim: 'rgba(0,0,0,0.60)',
    tabBar: 'rgba(26,53,88,0.94)',
    tabSelected: '#EE8A7F',
    onTabSelected: '#33100C',
    tabInactive: '#AFBDD1',
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = { [K in keyof (typeof palette)['light']]: string };

export const brand = {
  logoRed: '#E8332A',
  logoNavyTop: '#12426F',
  logoNavyBottom: '#072344',
  wordmarkInk: '#0B2A4A',
} as const;

/** Letter-avatar colour pairs [background, text]; pick by hash of the username. */
export const avatarPairs: ReadonlyArray<readonly [string, string]> = [
  ['#FFD7A8', '#6B3A00'],
  ['#C7E2FF', '#17375C'],
  ['#CDEFE6', '#0B5E46'],
  ['#E3DAFF', '#4A2A9A'],
  ['#FFE0EC', '#9A1D4E'],
  ['#FFE2C2', '#7A3D00'],
];

/** ScubaBoard thread prefixes → [background, text]. Unknown prefixes use Closed:/neutral. */
export const prefixChips: Record<string, readonly [string, string]> = {
  'Question': ['#DCE4EF', '#17375C'],
  'Answered:': ['#DDF5EC', '#0B5E46'],
  'Closed:': ['#E5EBF2', '#3E4B5E'],
  'Info': ['#F1E8FF', '#5A2BA8'],
  'Review': ['#FFE9DA', '#9A3B05'],
  'In Process:': ['#FFF3DF', '#7A4A00'],
  'Sold!': ['#E5EBF2', '#3E4B5E'],
};

/** The 8 ScubaBoard reactions, in site order, with their badge colour. */
export const reactions = [
  { id: 'like', label: 'Like', color: '#24507F' },
  { id: 'brilliant', label: 'Brilliant!', color: '#FFC21A' },
  { id: 'bullseye', label: 'Bullseye!', color: '#C2453C' },
  { id: 'thanks', label: 'Thanks', color: '#E8457E' },
  { id: 'funny', label: 'Funny', color: '#FFB020' },
  { id: 'sadness', label: 'Sadness', color: '#6C8CB5' },
  { id: 'confusing', label: 'Confusing', color: '#8E5BE0' },
  { id: 'disagree', label: 'Disagree', color: '#5F6E83' },
] as const;

/** Type scale at the default text size. Always allow font scaling. */
export const type = {
  largeTitle: { fontSize: 34, lineHeight: 38, fontWeight: '800', letterSpacing: -1.0 },
  title1: { fontSize: 30, lineHeight: 34, fontWeight: '800', letterSpacing: -0.9 },
  title2: { fontSize: 25, lineHeight: 30, fontWeight: '800', letterSpacing: -0.6 },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '700', letterSpacing: -0.4 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '700' },
  body: { fontSize: 17, lineHeight: 26, fontWeight: '400' },
  bodyUI: { fontSize: 16, lineHeight: 21, fontWeight: '500' },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '700' },
  tabLabel: { fontSize: 10.5, lineHeight: 13, fontWeight: '600' },
} as const;

export const space = { xxs: 2, xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;

export const radius = {
  chip: 999, button: 999, tile: 14, input: 16, quote: 16, rowGroup: 22, card: 24, post: 26, sheet: 32,
} as const;

export const size = {
  touchMin: 44, buttonHeight: 54, buttonHeightSmall: 36, tabBarItem: 58,
  iconTile: 44, avatarSm: 28, avatarMd: 38, avatarLg: 44, icon: 22,
} as const;

/** Elevation. Light mode uses soft rings + lift; dark mode uses hairline rings only. */
export const elevation = {
  light: {
    card: { shadowColor: '#0F233C', shadowOpacity: 0.06, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
    control: { shadowColor: '#0F233C', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
    floating: { shadowColor: '#17375C', shadowOpacity: 0.3, shadowRadius: 32, shadowOffset: { width: 0, height: 12 }, elevation: 8 },
  },
  dark: {
    card: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
    control: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
    floating: { shadowColor: '#000000', shadowOpacity: 0.6, shadowRadius: 32, shadowOffset: { width: 0, height: 12 }, elevation: 8 },
  },
} as const;

export const theme = (scheme: ColorScheme) => ({
  colors: palette[scheme] as ThemeColors,
  elevation: elevation[scheme],
  type, space, radius, size, brand,
});
