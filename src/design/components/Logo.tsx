import { Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { colors } from '../theme';
import { fontFiles, palette } from '../tokens';

/**
 * The Ticker League mark, on a 240-unit square: a trophy crest built from
 * three market candlesticks, with the gold Hero star on top.
 */
export const LOGO_PATHS = {
  star: 'M120 15 L129 37 L153 39 L135 55 L140 79 L120 66 L100 79 L105 55 L87 39 L111 37 Z',
  crest:
    'M48 91 L48 78 L83 78 L83 91 L69 91 L69 121 Q69 155 120 184 Q171 155 171 121 L171 91 L157 91 L157 78 L192 78 L192 91 L184 91 L184 123 Q184 164 132 195 L132 204 L158 216 L158 222 L82 222 L82 216 L108 204 L108 195 Q56 164 56 123 L56 91 Z',
  cup: 'M83 96 L157 96 L157 121 Q157 151 120 174 Q83 151 83 121 Z',
  wicks: 'M99 101 V161 M120 89 V167 M141 107 V161',
  candles: [
    { x: 93, y: 113, width: 12, height: 36 },
    { x: 114, y: 101, width: 12, height: 54 },
    { x: 135, y: 119, width: 12, height: 30 },
  ],
} as const;

export interface LogoProps {
  /** Height of the mark in points. */
  size?: number;
  /** Show "Ticker League" beside the mark. */
  wordmark?: boolean;
}

/** The mark alone: white crest on royal, always, in light and dark mode. */
function Mark({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 240 240" aria-hidden>
      <Rect width={240} height={240} rx={42} fill={palette.royal} />
      <Path d={LOGO_PATHS.star} fill={palette.gold} />
      <Path d={LOGO_PATHS.crest} fill={palette.white} />
      <Path d={LOGO_PATHS.cup} fill={palette.royal} />
      <Path d={LOGO_PATHS.wicks} stroke={palette.white} strokeWidth={4} strokeLinecap="round" />
      {LOGO_PATHS.candles.map((c) => (
        <Rect key={c.x} {...c} rx={3} fill={palette.white} />
      ))}
    </Svg>
  );
}

/** The Ticker League mark, with the stacked name beside it when there is room. */
export function Logo({ size = 40, wordmark }: LogoProps) {
  if (!wordmark) {
    return (
      <View accessible accessibilityRole="image" accessibilityLabel="Ticker League">
        <Mark size={size} />
      </View>
    );
  }
  // The lockup: TICKER over LEAGUE, both sized from the mark, as in the brand files.
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="Ticker League" style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.28 }}>
      <Mark size={size} />
      <View>
        <Text
          style={{ fontFamily: fontFiles.sans['800'], fontWeight: 'normal', fontSize: size * 0.4, lineHeight: size * 0.46, letterSpacing: size * 0.01, color: colors.accentText }}
        >
          TICKER
        </Text>
        <Text
          style={{ fontFamily: fontFiles.sans['800'], fontWeight: 'normal', fontSize: size * 0.31, lineHeight: size * 0.38, letterSpacing: size * 0.06, color: colors.textMuted }}
        >
          LEAGUE
        </Text>
      </View>
    </View>
  );
}
