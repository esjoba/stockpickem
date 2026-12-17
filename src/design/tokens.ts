import { Platform } from 'react-native';

/**
 * Design tokens: every colour, size and space the app uses.
 *
 * Brand: Ticker League, kept deliberately small. A light base, greys,
 * one strong colour (royal indigo) with one muted version of it, and a muted
 * green and red that only ever mean a stock went up or down. Nothing else.
 * Colour sits in text, lines or a solid fill, never as dark text on a tint of
 * its own hue. Bricolage Grotesque sets the big headlines, Inter
 * the rest, with tabular figures for every number. Screens never use literal
 * values; they use these.
 */

export const palette = {
  snow: '#F7F8FA',
  white: '#FFFFFF',
  cloud: '#EFF1F5',
  haze: '#E2E5EB',
  fog: '#5F6577',
  slate: '#4B5164',
  ink: '#10131C',

  /** The one strong colour. */
  royal: '#283477',
  /** Royal under the pointer or finger. */
  royalDeep: '#1D2659',
  /** The muted royal: a light background for ink text, or quiet text on royal. */
  royalMuted: '#E9EBF5',

  /** Only in the logo mark and on the week's hero stock. */
  gold: '#D9A441',

  /** Muted, so returns read clearly without shouting. */
  gain: '#2B7350',
  loss: '#B23E4C',

  scrim: 'rgba(16, 19, 28, 0.4)',
  /** Behind a side panel, light enough to read the page under it. */
  scrimLight: 'rgba(16, 19, 28, 0.12)',
  /** The focus ring for keyboard users. */
  focus: '#283477',

  // Dark mode: the same roles at night. Greys with a cool cast, royal lifted so it reads on them.
  night: '#0D0F15',
  nightSurface: '#161921',
  nightSunken: '#1D212C',
  nightLine: '#2A2F3C',
  nightInk: '#EEF0F5',
  nightSlate: '#B4B9C7',
  nightFog: '#959BAC',
  royalLight: '#A3AEEB',
  /** The royal fill at night, lifted so a button stands off the dark page. */
  royalBright: '#3D4AA3',
  royalNight: '#1F2547',
  gainNight: '#62BE90',
  lossNight: '#EE8590',
  nightScrim: 'rgba(0, 0, 0, 0.6)',
  nightScrimLight: 'rgba(0, 0, 0, 0.3)',
  /** The see-through nav bar: the surface, a little clear, with a blur behind it on the web. */
  glass: 'rgba(255, 255, 255, 0.78)',
  nightGlass: 'rgba(22, 25, 33, 0.78)',
} as const;

/**
 * Team avatar fills: one neutral ramp, so a table of ten teams stays calm.
 * The keys are stable ids saved with teams, not descriptions of the colour.
 * The signed-in team stands out with an accent ring, not a hue.
 */
export const avatarPalette: Record<AvatarColor, string> = {
  mint: '#10131C',
  violet: '#2A2E3B',
  coral: '#4B5164',
  sky: '#10131C',
  amber: '#5F6577',
  pink: '#2A2E3B',
  teal: '#4B5164',
  indigo: '#5F6577',
  lime: '#10131C',
  brown: '#2A2E3B',
};

export type AvatarColor = 'mint' | 'violet' | 'coral' | 'sky' | 'amber' | 'pink' | 'teal' | 'indigo' | 'lime' | 'brown';

/** The light ramp, and a lifted one so avatars stand off a dark page. */
export const avatarRamps: Record<'light' | 'dark', Record<AvatarColor, string>> = {
  light: { ...avatarPalette },
  dark: {
    mint: '#3B4152',
    violet: '#4B5164',
    coral: '#5F6577',
    sky: '#3B4152',
    amber: '#6E7488',
    pink: '#4B5164',
    teal: '#5F6577',
    indigo: '#6E7488',
    lime: '#3B4152',
    brown: '#4B5164',
  },
};

/** Grade colours: green for A and B, grey for C, red for D and F. */
export const gradePalette = {
  A: { fg: '#FFFFFF', bg: palette.gain },
  B: { fg: '#FFFFFF', bg: palette.gain },
  C: { fg: '#FFFFFF', bg: palette.fog },
  D: { fg: '#FFFFFF', bg: palette.loss },
  F: { fg: '#FFFFFF', bg: palette.loss },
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
  /** A tick box. */
  checkbox: 22,
  disabledOpacity: 0.4,
  /** Unselected text on the accent, still readable (AA) on royal. */
  quietOpacity: 0.75,
  /** The empty track of a progress bar on the accent, behind its fill. */
  trackOpacity: 0.35,
  /** Sizes of team avatars. */
  avatar: { sm: 28, md: 40, lg: 56 },
  /** A sector's icon and short name, at the start of a sector meter. */
  sectorLabel: 120,
  /** Width of the ticker badge in a stock row. */
  tickerBadge: 56,
  /** A company's logo at the start of a stock row. */
  companyLogo: 40,
  /** The gold bar along the edge of the hero stock's row. */
  heroBar: 4,
  /** Fixed numeric columns in tables. */
  numberColumn: 72,
  wideNumberColumn: 88,
  /** A column of team names, such as who owns each stock. */
  nameColumn: 132,
  /** A round icon-only button in a row; its touch area is still the hit target. */
  iconButton: 36,
  /** The grip at the start of a row that can be dragged. */
  dragHandle: 24,
  /** Dragging a row this close to the top or bottom of the window scrolls the screen. */
  dragEdge: 96,
  /** A dragged row is a touch see-through, and the place it left fainter still. */
  dragGhostOpacity: 0.96,
  dragSourceOpacity: 0.35,
  /** A week's points at the end of a lineup row. */
  pointsColumn: 52,
  /** The placeholder for a week's points while prices load. */
  pointsPlaceholder: 40,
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
  tabBarHeight: 60,
  /** The blur behind the see-through nav bar, on the web. */
  glassBlur: 20,
  /** The thin Mon to Fri line on the scoreboard. */
  scoreboardLine: 56,
  /** The bar that shows who is ahead. */
  leadBar: 8,
  /** The dropdown the team picker opens. */
  menuWidth: 320,
  /** The number between a stepper's minus and plus. */
  stepperValue: 56,
  /** A stepper value as wide as a time of day, "19:30". */
  stepperValueWide: 72,
  /** The chart a matchup replay draws. */
  raceHeight: 180,
  /** Chart axes: the y labels' column, and the size of one axis label. */
  axisWidth: 40,
  axisLabelHeight: 16,
  axisLabelWidth: 32,
  searchHeight: 42,
  /** Toasts sit this far above the bottom edge, clear of the tab bar. */
  toastOffset: 84,
  /** A side panel's share of the window, and its widest. Below splitBreakpoint it fills the screen. */
  sidePanelShare: 0.6,
  sidePanelMaxWidth: 760,
  /** The confirm dialog. */
  dialogWidth: 380,
  /** A dialog that holds a list to pick from, such as the stock to trade. */
  wideDialogWidth: 520,
  /** How much of the window's height a dialog may take before its body scrolls. */
  dialogMaxHeight: 0.85,
  /** A week chip in the week picker. */
  weekChip: 52,
  /** The middle column of a head-to-head: the VS disc and each row's sector. */
  matchMiddle: 44,
  /** A head-to-head row, so empty and full cells line up. */
  matchRow: 76,
  /** A column chart's bars: never wider than this, with a rounded data end. */
  barMaxWidth: 24,
  barRadius: 4,
  /** Room between columns and around the hover card of a column chart. */
  barGap: 2,
  chartTooltipWidth: 200,
  /** An award's medal disc. */
  awardBadge: 44,
  /** The app window in the sign-in showcase. */
  showcaseWindow: { width: 380, height: 500 },
  /** One team's row in the sign-in showcase's moving league table. */
  showcaseTableRow: 52,
  /** A team's spot in the sign-in showcase's playoff bracket. */
  showcasePill: 28,
  /** A roster spot in the sign-in showcase, two to a row. */
  showcaseSlot: 52,
} as const;

/** A raised surface, such as an open menu. */
/**
 * One shadow for everything that floats over the page: menus, dialogs, panels,
 * toasts, a dragged row. Cards sit flat on a hairline instead.
 */
const FLOAT = {
  shadowColor: '#000000',
  shadowOpacity: 0.14,
  shadowRadius: 24,
  shadowOffset: { width: 0, height: 8 },
  elevation: 8,
} as const;

export const elevation = {
  float: FLOAT,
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
  /** One week of the demo team's season played through. */
  demoWeekMs: 1400,
  /** How far a screen scrolls each frame while a row is dragged at its edge. */
  dragScrollStep: 10,
  /** A number rolling to its new value. */
  rollMs: 650,
  /** How long a toast stays. */
  toastMs: 3200,
  /** How long each slide of the sign-in showcase stays. */
  showcaseSlideMs: 4200,
  /** The pause after a showcase slide's animation ends, before the next slide. */
  showcaseRestMs: 200,
  /** A playoff match of the sign-in showcase played out, its scores counting up. */
  showcaseGameMs: 1600,
  /** One step inside a showcase slide, such as a week of the league table. */
  showcaseStepMs: 900,
} as const;
