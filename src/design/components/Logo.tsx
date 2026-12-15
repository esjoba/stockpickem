import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { palette } from '../tokens';
import { Text } from './Text';

/** The mark's drawing, on a 32-unit square: a crown whose peaks rise like a chart. */
export const LOGO_PATHS = {
  crown: 'M7 22V14.5l4.6 3.4L16 11.5l4.4 3.6L25 7.5V22z',
  base: 'M7 24h18v2.2H7z',
  pick: { cx: 25, cy: 7.5, r: 2.6 },
} as const;

export interface LogoProps {
  /** Height of the mark in points. */
  size?: number;
  /** Show "Stock Pick'em" beside the mark. */
  wordmark?: boolean;
}

/** The Stock Pick'em mark, with the name beside it when there is room. */
export function Logo({ size = 32, wordmark }: LogoProps) {
  const mark = (
    <Svg width={size} height={size} viewBox="0 0 32 32" accessibilityElementsHidden importantForAccessibility="no">
      <Rect width={32} height={32} rx={9} fill={palette.royal} />
      <Path d={LOGO_PATHS.crown} fill={palette.white} />
      <Path d={LOGO_PATHS.base} fill={palette.white} />
      <Circle {...LOGO_PATHS.pick} fill={palette.gold} />
    </Svg>
  );
  if (!wordmark) {
    return (
      <View accessible accessibilityRole="image" accessibilityLabel="Stock Pick'em">
        {mark}
      </View>
    );
  }
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="Stock Pick'em" style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.3 }}>
      {mark}
      <Text variant={size >= 40 ? 'display' : 'title'}>
        Stock <Text variant={size >= 40 ? 'display' : 'title'} color="accent">Pick'em</Text>
      </Text>
    </View>
  );
}
