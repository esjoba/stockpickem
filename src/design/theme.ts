import { palette } from './tokens';

/**
 * Semantic colour roles. Components ask for a role, never a palette colour.
 * The app is light only for now; a dark set would map the same roles.
 */
export const colors = {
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
  loss: palette.loss,
  lossWash: palette.cloud,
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
  /** No fill, for a screen that lets the one under it show through. */
  clear: 'transparent',
  focus: palette.focus,
} as const;

export type ColorRole = keyof typeof colors;

/** The colour for a return: green up, red down, muted when flat or unknown. */
export function returnColor(value: number | null | undefined): ColorRole {
  if (value === null || value === undefined) return 'textFaint';
  const bp = Math.round(value * 10_000);
  return bp > 0 ? 'gain' : bp < 0 ? 'loss' : 'textMuted';
}
