import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { colors } from '../theme';
import { layout, motion, radius, space } from '../tokens';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  /**
   * primary: the one main action on a screen, filled mint.
   * secondary: outlined, for actions inside rows and cards.
   * quiet: text only.
   */
  variant?: 'primary' | 'secondary' | 'quiet';
  size?: 'md' | 'sm';
  icon?: IconName;
  disabled?: boolean;
  /** Stretch to the parent's width. */
  block?: boolean;
  accessibilityLabel?: string;
  trailing?: ReactNode;
}

export function Button({ label, onPress, variant = 'primary', size = 'md', icon, disabled, block, accessibilityLabel, trailing }: ButtonProps) {
  const filled = variant === 'primary';
  const fg = filled ? colors.onAccent : variant === 'secondary' ? colors.text : colors.accentText;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => ({
        alignSelf: block ? 'stretch' : 'flex-start',
        minHeight: size === 'md' ? layout.hitTarget + space.xs : layout.hitTarget - space.md,
        paddingHorizontal: variant === 'quiet' ? space.xs : size === 'md' ? space.xl : space.md,
        borderRadius: radius.full,
        backgroundColor: filled ? colors.accent : variant === 'secondary' ? colors.surface : 'transparent',
        borderWidth: variant === 'secondary' ? layout.border : 0,
        borderColor: colors.line,
        opacity: disabled ? layout.disabledOpacity : pressed ? motion.pressedOpacity : 1,
        justifyContent: 'center',
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs }}>
        {icon ? <Icon name={icon} size={size === 'md' ? 'md' : 'sm'} tint={fg} /> : null}
        <Text variant={size === 'md' ? 'heading' : 'label'} tint={fg}>
          {label}
        </Text>
        {trailing}
      </View>
    </Pressable>
  );
}
