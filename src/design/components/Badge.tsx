import { View } from 'react-native';

import { colors, type ColorRole } from '../theme';
import { radius, space } from '../tokens';
import { Text } from './Text';

export interface BadgeProps {
  label: string;
  /** A semantic tone, or raw colours from a token palette such as a sector. */
  tone?: 'neutral' | 'accent' | 'live' | 'gain' | 'loss' | 'highlight';
  tint?: { fg: string; bg: string };
  size?: 'sm' | 'md';
}

const TONES: Record<NonNullable<BadgeProps['tone']>, { fg: ColorRole; bg: ColorRole }> = {
  neutral: { fg: 'textMuted', bg: 'sunken' },
  accent: { fg: 'accentText', bg: 'accentWash' },
  live: { fg: 'live', bg: 'liveWash' },
  gain: { fg: 'gain', bg: 'gainWash' },
  loss: { fg: 'loss', bg: 'lossWash' },
  highlight: { fg: 'highlight', bg: 'highlightWash' },
};

/** A small label, such as a sector code or a status. */
export function Badge({ label, tone = 'neutral', tint, size = 'sm' }: BadgeProps) {
  const fg = tint ? tint.fg : colors[TONES[tone].fg];
  const bg = tint ? tint.bg : colors[TONES[tone].bg];
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor: bg,
        borderRadius: radius.sm,
        paddingHorizontal: size === 'sm' ? space.xs : space.sm,
        paddingVertical: size === 'sm' ? space.xxs : space.xs,
      }}
    >
      <Text variant={size === 'sm' ? 'micro' : 'caption'} weight={size === 'md' ? 'bold' : undefined} tint={fg}>
        {label}
      </Text>
    </View>
  );
}
