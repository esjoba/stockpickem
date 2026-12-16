import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { colors } from '../theme';
import { layout, motion, radius, space } from '../tokens';
import { Icon } from './Icon';
import { Text } from './Text';

export interface InfoButtonProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What the button explains, for screen readers: "About Beat S&P". */
  accessibilityLabel: string;
}

/**
 * A small (i) that opens an explanation: hover on the web, tap anywhere.
 * The explanation itself is an `InfoNote`, placed where it has room.
 */
export function InfoButton({ open, onOpenChange, accessibilityLabel }: InfoButtonProps) {
  return (
    <Pressable
      onPress={() => onOpenChange(!open)}
      onHoverIn={() => onOpenChange(true)}
      onHoverOut={() => onOpenChange(false)}
      hitSlop={space.sm}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ expanded: open }}
      style={({ pressed }) => ({ opacity: pressed ? motion.pressedOpacity : 1 })}
    >
      <Icon name="info" size="sm" color={open ? 'accentText' : 'textFaint'} />
    </Pressable>
  );
}

/** The explanation an `InfoButton` opens. */
export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <View style={{ backgroundColor: colors.sunken, borderRadius: radius.md, padding: space.md, gap: space.xxs, borderWidth: layout.border, borderColor: colors.line }}>
      {typeof children === 'string' ? (
        <Text variant="small" color="textMuted">
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}
