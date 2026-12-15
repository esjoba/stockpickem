import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { colors, type ColorRole } from '../theme';
import { layout, motion, radius, space, type Space } from '../tokens';

export interface CardProps {
  children: ReactNode;
  onPress?: () => void;
  padding?: Space;
  gap?: Space;
  /** A tinted card, for something that needs attention. */
  tone?: 'plain' | 'accent' | 'live' | 'highlight' | 'sunken';
  /** Outline in the accent colour, for a selected card. */
  selected?: boolean;
  accessibilityLabel?: string;
}

const TONES: Record<NonNullable<CardProps['tone']>, ColorRole> = {
  plain: 'surface',
  accent: 'accentWash',
  live: 'liveWash',
  highlight: 'highlightWash',
  sunken: 'sunken',
};

export function Card({ children, onPress, padding = 'lg', gap = 'md', tone = 'plain', selected, accessibilityLabel }: CardProps) {
  const style = {
    backgroundColor: colors[TONES[tone]],
    borderRadius: radius.lg,
    padding: space[padding],
    gap: space[gap],
    borderWidth: selected ? layout.borderStrong : tone === 'plain' ? layout.border : 0,
    borderColor: selected ? colors.accent : colors.line,
    overflow: 'hidden' as const,
  };
  if (!onPress) return <View style={style}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [style, pressed ? { opacity: motion.pressedOpacity } : null]}
    >
      {children}
    </Pressable>
  );
}
