import { Platform } from 'react-native';

/**
 * Design tokens: every colour, size and space the app uses.
 *
 * The look is Sleeper in daylight: cool white surfaces, bold numbers, rounded
 * cards, mint for action, and one colour per sector the way fantasy apps
 * colour positions. Screens never use literal values; they use these.
 */

export const palette = {
  snow: '#F4F6FA',
  white: '#FFFFFF',
  cloud: '#EBEEF4',
  haze: '#E1E5EE',
  fog: '#97A1B6',
  slate: '#5A6580',
  ink: '#101828',

  mint: '#2BD9B9',
  mintDeep: '#078A74',
  mintWash: '#DCF8F1',

  gain: '#0B9466',
  gainWash: '#E0F5EC',
  loss: '#DF3B57',
  lossWash: '#FCE6EA',

  amber: '#E89B12',
  amberWash: '#FDF1D9',
  violet: '#6D5DF3',
  violetWash: '#ECEAFE',

  scrim: 'rgba(16, 24, 40, 0.35)',
} as const;

/** Sector colours: a strong tone for text and a wash behind it. */
export const sectorPalette = {
  'Information Technology': { fg: '#2563EB', bg: '#E3ECFE' },
  'Health Care': { fg: '#DB2E6E', bg: '#FCE4EE' },
  Financials: { fg: '#0D8F63', bg: '#DFF4EB' },
  'Consumer Discretionary': { fg: '#D9680F', bg: '#FDEBDC' },
  'Communication Services': { fg: '#7C4DEB', bg: '#EEE7FE' },
  Industrials: { fg: '#43607F', bg: '#E5EBF2' },
  'Consumer Staples': { fg: '#0A8C98', bg: '#DCF2F4' },
  Energy: { fg: '#C53A20', bg: '#FBE4DE' },
  Utilities: { fg: '#A97F00', bg: '#FAF0D2' },
  'Real Estate': { fg: '#8C5E33', bg: '#F2E8DC' },
  Materials: { fg: '#5F7C12', bg: '#ECF2D9' },
} as const;

/** Team avatar colours. */
export const avatarPalette = {
  mint: '#1FBF9F',
  violet: '#6D5DF3',
  coral: '#F2645A',
  sky: '#3B8BF5',
  amber: '#F0A020',
  pink: '#E2508E',
  teal: '#119AA8',
  indigo: '#4255D4',
  lime: '#7DAE1C',
  brown: '#A8703F',
} as const;

export type AvatarColor = keyof typeof avatarPalette;

/** Grade colours, from deep green for A to red for F. */
export const gradePalette = {
  A: { fg: '#FFFFFF', bg: '#0B8A4C' },
  B: { fg: '#FFFFFF', bg: '#4FAF5A' },
  C: { fg: '#4A3A00', bg: '#F2C230' },
  D: { fg: '#FFFFFF', bg: '#EA7A1E' },
  F: { fg: '#FFFFFF', bg: '#D63B3B' },
} as const;

/** 4-point spacing scale. Use the names, never the numbers. */
export const space = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export type Space = keyof typeof space;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 22,
  full: 999,
} as const;

export const fontFamily = {
  sans: Platform.select({
    ios: 'System',
    android: 'sans-serif',
    default: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
  }),
} as const;

export const typeScale = {
  hero: { fontSize: 40, lineHeight: 44, fontWeight: '800', letterSpacing: -1 },
  display: { fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.6 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '800', letterSpacing: -0.3 },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '700', letterSpacing: -0.1 },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400', letterSpacing: 0 },
  label: { fontSize: 14, lineHeight: 18, fontWeight: '700', letterSpacing: 0 },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '500', letterSpacing: 0 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0.1 },
  micro: { fontSize: 10, lineHeight: 12, fontWeight: '800', letterSpacing: 0.4 },
} as const;

export type TypeVariant = keyof typeof typeScale;

export const layout = {
  /** Horizontal page margin. */
  gutter: space.lg,
  /** Content never gets wider than this on large screens. */
  maxContentWidth: 760,
  maxWideWidth: 1120,
  /** Side by side from this width, such as the sign-up form and its showcase. */
  splitBreakpoint: 900,
  /** The sign-up and sign-in forms. */
  authFormWidth: 400,
  hitTarget: 44,
  border: 1,
  borderStrong: 2,
  disabledOpacity: 0.4,
  /** Sizes of team avatars. */
  avatar: { sm: 28, md: 40, lg: 56 },
  /** Width of the ticker badge in a stock row. */
  tickerBadge: 56,
  /** Fixed numeric columns in tables. */
  numberColumn: 72,
  wideNumberColumn: 88,
  rankColumn: 32,
  recordColumn: 68,
  /** Width of the star and Draft button at the end of a draft row. */
  rowActions: 104,
  /** From this window width, lists show every number column. */
  wideBreakpoint: 600,
  /** Draft board cells. */
  boardCell: { width: 112, height: 58 },
  chartHeight: 200,
  sparklineHeight: 28,
  sparklineWidth: 72,
  /** Thin bars such as sector use. */
  meterHeight: 6,
  gradeBadge: 34,
  /** Width of one sector's use meter on a team card. */
  sectorMeter: 64,
  tabBarHeight: 60,
  /** The dropdown the team picker opens. */
  menuWidth: 320,
  /** The number between a stepper's minus and plus. */
  stepperValue: 56,
  /** The chart a matchup replay draws. */
  raceHeight: 180,
  searchHeight: 42,
} as const;

/** A raised surface, such as an open menu. */
export const elevation = {
  menu: {
    shadowColor: palette.ink,
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
} as const;

export const icon = {
  size: 20,
  small: 16,
  large: 48,
  stroke: 2,
} as const;

export const motion = {
  pressedOpacity: 0.65,
  /** How long a computer manager takes to make a pick. */
  botPickMs: 900,
  /** One trading day of a matchup replay. */
  replayDayMs: 1100,
} as const;
