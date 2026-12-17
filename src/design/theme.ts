import { avatarPalette, avatarRamps, palette } from './tokens';

/**
 * Semantic colour roles. Components ask for a role, never a palette colour.
 * There is a light set and a dark set of the same roles; `applyScheme` swaps
 * them before the app draws, and components read `colors` as they render.
 */
const light = {
  background: palette.snow,
  surface: palette.white,
  sunken: palette.cloud,
  line: palette.haze,
  text: palette.ink,
  textMuted: palette.slate,
  textFaint: palette.fog,
  accent: palette.royal,
  accentText: palette.royal,
  /** A filled accent under the pointer or finger. */
  accentHover: palette.royalDeep,
  /** The muted accent behind ink text, such as a selected row. Never behind accent text. */
  accentWash: palette.royalMuted,
  onAccent: palette.white,
  /** Quieter text on the accent, such as an unselected step. */
  onAccentMuted: palette.royalMuted,
  inverse: palette.ink,
  onInverse: palette.white,
  gain: palette.gain,
  gainWash: palette.cloud,
  /** A filled button for a gain, such as Buy, under white text. */
  gainFill: palette.gain,
  loss: palette.loss,
  lossWash: palette.cloud,
  lossFill: palette.loss,
  /** Live games use the accent: there is no separate live colour. */
  live: palette.royal,
  liveWash: palette.cloud,
  /** Winning is told in ink and words, not gold. */
  highlight: palette.ink,
  highlightWash: palette.cloud,
  crown: palette.royal,
  /** The week's hero stock: its bar and filled star. Never text. */
  hero: palette.gold,
  scrim: palette.scrim,
  scrimLight: palette.scrimLight,
  /** The see-through nav bar. */
  glass: palette.glass,
  /** No fill, for a screen that lets the one under it show through. */
  clear: 'transparent',
  focus: palette.focus,
};

export type ColorRole = keyof typeof light;

const dark: Record<ColorRole, string> = {
  background: palette.night,
  surface: palette.nightSurface,
  sunken: palette.nightSunken,
  line: palette.nightLine,
  text: palette.nightInk,
  textMuted: palette.nightSlate,
  textFaint: palette.nightFog,
  accent: palette.royalBright,
  accentText: palette.royalLight,
  accentHover: palette.royal,
  accentWash: palette.royalNight,
  onAccent: palette.white,
  onAccentMuted: palette.royalMuted,
  inverse: palette.nightInk,
  onInverse: palette.ink,
  gain: palette.gainNight,
  gainWash: palette.nightSunken,
  gainFill: palette.gain,
  loss: palette.lossNight,
  lossWash: palette.nightSunken,
  lossFill: palette.loss,
  live: palette.royalLight,
  liveWash: palette.nightSunken,
  highlight: palette.nightInk,
  highlightWash: palette.nightSunken,
  crown: palette.royalLight,
  hero: palette.gold,
  scrim: palette.nightScrim,
  scrimLight: palette.nightScrimLight,
  glass: palette.nightGlass,
  clear: 'transparent',
  focus: palette.royalLight,
};

export type Scheme = 'light' | 'dark';

/** The roles for the scheme in use. Read them while rendering, never at import. */
export const colors: Record<ColorRole, string> = { ...light };

let current: Scheme = 'light';

/** Switches every role to the light or dark set. Redraw the app after. */
export function applyScheme(scheme: Scheme) {
  current = scheme;
  Object.assign(colors, scheme === 'dark' ? dark : light);
  Object.assign(avatarPalette, avatarRamps[scheme]);
}

export function currentScheme(): Scheme {
  return current;
}

/** The colour for a return: green up, red down, muted when flat or unknown. */
export function returnColor(value: number | null | undefined): ColorRole {
  if (value === null || value === undefined) return 'textFaint';
  const bp = Math.round(value * 10_000);
  return bp > 0 ? 'gain' : bp < 0 ? 'loss' : 'textMuted';
}
