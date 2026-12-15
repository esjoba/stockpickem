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
  accentText: palette.royalDeep,
  accentWash: palette.royalWash,
  onAccent: palette.white,
  inverse: palette.ink,
  onInverse: palette.white,
  gain: palette.gain,
  gainWash: palette.gainWash,
  loss: palette.loss,
  lossWash: palette.lossWash,
  live: palette.ember,
  liveWash: palette.emberWash,
  /** Winning: gold. `highlight` is for text and icons, `crown` for fills. */
  highlight: palette.goldDeep,
  highlightWash: palette.goldWash,
  crown: palette.gold,
  scrim: palette.scrim,
  focus: palette.focus,
} as const;

export type ColorRole = keyof typeof colors;

/** The colour for a return: green up, red down, muted when flat or unknown. */
export function returnColor(value: number | null | undefined): ColorRole {
  if (value === null || value === undefined) return 'textFaint';
  const bp = Math.round(value * 10_000);
  return bp > 0 ? 'gain' : bp < 0 ? 'loss' : 'textMuted';
}
