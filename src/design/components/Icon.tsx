import Svg, { Path } from 'react-native-svg';

import { TICKER_ICONS, type IconPart } from '../iconSet';
import { colors, type ColorRole } from '../theme';
import { icon } from '../tokens';

/**
 * The rest of the app's line icons: small parts of controls and the sector
 * set, on the same 24-unit grid with 2-unit round strokes.
 */
const PATHS = {
  plus: 'M12 5v14M5 12h14',
  chevronLeft: 'M15 18l-6-6 6-6',
  chevronRight: 'M9 18l6-6-6-6',
  chevronDown: 'M6 9l6 6 6-6',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  /** A champion's crown. */
  crown: 'M3 7l4.5 4L12 4l4.5 7L21 7l-2 11H5zM5 21h14',
  check: 'M20 6L9 17l-5-5',
  x: 'M18 6L6 18M6 6l12 12',
  bolt: 'M13 2L3 14h9l-1 8 10-12h-9z',
  play: 'M7 4l13 8-13 8z',
  pause: 'M8 5v14M16 5v14',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff: 'M3 3l18 18M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a9.9 9.9 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  arrowUp: 'M12 19V5M6 11l6-6 6 6',
  arrowDown: 'M12 5v14M6 13l6 6 6-6',
  message: 'M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  // Sectors, one per GICS sector.
  chip: 'M6 6h12v12H6zM10 10h4v4h-4zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4',
  medical: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  bank: 'M12 3l9 5H3zM5 11v7M9.7 11v7M14.3 11v7M19 11v7M3 21h18',
  bag: 'M5 8h14l-1 13H6zM9 8V7a3 3 0 0 1 6 0v1',
  factory: 'M3 21V10l6 4v-4l6 4V5h5v16zM3 21h18',
  cart: 'M2 3h3l2.7 12.5h10.8L21 7H6.2M9 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM18 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  flame: 'M12 22a7 7 0 0 0 7-7c0-4.5-3.5-7-5-12-2.5 2.5-3 5-2.5 7.5C10 9.5 9 8 9 6c-2.5 2.5-4 5.5-4 9a7 7 0 0 0 7 7z',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z',
  building: 'M4 21V4l9-2v19M13 9h7v12M2 21h20M7.5 7h2M7.5 11h2M7.5 15h2M16 13h1.5M16 17h1.5',
  flask: 'M9 3h6M10 3v6.5L4.3 19a1.4 1.4 0 0 0 1.2 2h13a1.4 1.4 0 0 0 1.2-2L14 9.5V3M7 15h10',
} as const;

/**
 * Every icon as parts: the Ticker League set (navigation, lineup, stock
 * actions, league, awards and general) from assets/icons, then the rest.
 */
const ICONS: Record<keyof typeof PATHS | keyof typeof TICKER_ICONS, readonly IconPart[]> = {
  ...(Object.fromEntries(Object.entries(PATHS).map(([k, d]) => [k, [{ d }]])) as Record<keyof typeof PATHS, IconPart[]>),
  ...TICKER_ICONS,
};

export type IconName = keyof typeof ICONS;

export interface IconProps {
  name: IconName;
  size?: 'sm' | 'md' | 'lg';
  color?: ColorRole;
  /** A raw colour from a token palette. */
  tint?: string;
  /** Filled shape, for the hero star. */
  filled?: boolean;
}

export function Icon({ name, size = 'md', color = 'text', tint, filled }: IconProps) {
  const px = size === 'lg' ? icon.large : size === 'md' ? icon.size : icon.small;
  const c = tint ?? colors[color];
  return (
    <Svg width={px} height={px} viewBox="0 0 24 24" fill="none">
      {ICONS[name].map((part, i) => (
        <Path
          key={i}
          d={part.d}
          stroke={part.solid ? 'none' : c}
          strokeOpacity={part.opacity}
          fill={part.solid || filled ? c : 'none'}
          strokeWidth={icon.stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}
