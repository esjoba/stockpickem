import { Platform } from 'react-native';

/**
 * Design tokens: every colour, size and space the app uses.
 *
 * Brand: "Crown and Ticker". Royal indigo is the brand and every action; green
 * and red only ever mean a stock went up or down; gold is for winning, the
 * crown, first place. Bricolage Grotesque sets the big headlines, Inter the
 * rest, with tabular figures for every number. Screens never use literal
 * values; they use these.
 */

export const palette = {
  snow: '#F6F7FB',
  white: '#FFFFFF',
  cloud: '#EDEFF6',
  haze: '#E2E5EF',
  fog: '#5D6680',
  slate: '#525B76',
  ink: '#0E1330',

  royal: '#4B3CF0',
  royalDeep: '#3A2BD8',
  royalWash: '#ECEAFF',

  gain: '#06783F',
  gainWash: '#E3F6EC',
  loss: '#C41E3A',
  lossWash: '#FDE8EC',

  gold: '#FFB800',
  goldDeep: '#8A5A00',
  goldWash: '#FFF3D1',

  ember: '#B23B0A',
  emberWash: '#FFEADF',

  scrim: 'rgba(14, 19, 48, 0.4)',
  /** The focus ring for keyboard users. */
  focus: '#4B3CF0',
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

/**
 * Font files by weight, loaded in the root layout. Native platforms need one
 * family per weight, so text picks the file rather than setting fontWeight.
 */
export const fontFiles = {
  sans: {
    '400': 'Inter_400Regular',
    '500': 'Inter_500Medium',
    '600': 'Inter_600SemiBold',
    '700': 'Inter_700Bold',
    '800': 'Inter_800ExtraBold',
  },
  display: {
    '700': 'BricolageGrotesque_700Bold',
    '800': 'BricolageGrotesque_800ExtraBold',
  },
} as const;

const FALLBACK = Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui, sans-serif' });

export const fontFamily = {
  /** For text outside the type scale. Prefer `font()`. */
  sans: fontFiles.sans['400'],
  fallback: FALLBACK,
} as const;

export const typeScale = {
  hero: { fontSize: 44, lineHeight: 48, fontWeight: '800', letterSpacing: -1.2 },
  display: { fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.8 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.3 },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '700', letterSpacing: -0.1 },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400', letterSpacing: 0 },
  label: { fontSize: 14, lineHeight: 18, fontWeight: '700', letterSpacing: 0 },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '500', letterSpacing: 0 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0.1 },
  micro: { fontSize: 10, lineHeight: 12, fontWeight: '800', letterSpacing: 0.4 },
} as const;

export type TypeVariant = keyof typeof typeScale;
export type FontWeight = '400' | '500' | '600' | '700' | '800';

/** The big type is set in the display face. */
const DISPLAY: ReadonlySet<TypeVariant> = new Set(['hero', 'display', 'title']);

/**
 * Everything a text style needs for a variant: size, line height, spacing and
 * the font file for its weight. Use this anywhere text is styled.
 */
export function font(variant: TypeVariant, weight?: FontWeight) {
  const { fontWeight, ...rest } = typeScale[variant];
  const w = weight ?? (fontWeight as FontWeight);
  const family = DISPLAY.has(variant)
    ? (fontFiles.display[w as '700' | '800'] ?? fontFiles.display['800'])
    : fontFiles.sans[w];
  return { ...rest, fontFamily: family, fontWeight: 'normal' as const };
}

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
  /** Toasts sit this far above the bottom edge, clear of the tab bar. */
  toastOffset: 84,
  /** The confirm dialog. */
  dialogWidth: 380,
  /** The phone frames of the sign-in showcase. */
  deviceFrame: { width: 340, height: 540, compactHeight: 360 },
} as const;

/** A raised surface, such as an open menu. */
export const elevation = {
  card: {
    shadowColor: palette.ink,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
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
  /** Quick changes of state, such as a fade. */
  fastMs: 160,
  /** Larger moves, such as a screen in a showcase sliding in. */
  slowMs: 420,
  /** How long a computer manager takes to make a pick. */
  botPickMs: 900,
  /** One trading day of a matchup replay. */
  replayDayMs: 1100,
  /** How long a toast stays. */
  toastMs: 3200,
  /** How long each slide of the sign-in showcase stays. */
  showcaseSlideMs: 4200,
} as const;
