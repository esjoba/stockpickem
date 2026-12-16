import { View } from 'react-native';

import { colors, type ColorRole } from '../theme';
import { radius, space } from '../tokens';
import { Text } from './Text';

export interface BadgeProps {
  label: string;
  tone?: 'neutral' | 'accent' | 'live' | 'gain' | 'loss' | 'highlight';
  size?: 'sm' | 'md';
}

/** Colour is either the text on a grey badge or a solid fill with white text, never a tint of its own hue. */
const TONES: Record<NonNullable<BadgeProps['tone']>, { fg: ColorRole; bg: ColorRole }> = {
  neutral: { fg: 'textMuted', bg: 'sunken' },
  accent: { fg: 'onAccent', bg: 'accent' },
  live: { fg: 'onAccent', bg: 'accent' },
  gain: { fg: 'gain', bg: 'sunken' },
  loss: { fg: 'loss', bg: 'sunken' },
  highlight: { fg: 'onInverse', bg: 'inverse' },
};

/** A small label, such as a sector code or a status. */
export function Badge({ label, tone = 'neutral', size = 'sm' }: BadgeProps) {
  const fg = colors[TONES[tone].fg];
  const bg = colors[TONES[tone].bg];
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
