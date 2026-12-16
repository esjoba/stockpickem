import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, View, type PressableStateCallbackType } from 'react-native';

import { haptic } from '../haptics';
import { colors } from '../theme';
import { layout, motion, radius, space } from '../tokens';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  /**
   * primary: the one main action on a screen, filled royal.
   * secondary: outlined, for actions inside rows and cards.
   * quiet: text only.
   */
  variant?: 'primary' | 'secondary' | 'quiet';
  size?: 'md' | 'sm';
  icon?: IconName;
  disabled?: boolean;
  /** Shows a spinner and ignores presses, while the action it started runs. */
  loading?: boolean;
  /** For an action that loses data, such as signing out or a reset: filled red. */
  danger?: boolean;
  /**
   * The fill of a primary button: royal by default, or the muted green and red
   * for buying and selling a stock. `danger` is the same as `loss`.
   */
  tone?: 'accent' | 'gain' | 'loss';
  /** Stretch to the parent's width. */
  block?: boolean;
  accessibilityLabel?: string;
  trailing?: ReactNode;
}

/** react-native-web adds hover and focus to Pressable's state; native only has pressed. */
type WebPressState = PressableStateCallbackType & { hovered?: boolean; focused?: boolean };

export function Button({ label, onPress, variant = 'primary', size = 'md', icon, disabled, loading, danger, tone = danger ? 'loss' : 'accent', block, accessibilityLabel, trailing }: ButtonProps) {
  const filled = variant === 'primary';
  const fg = filled ? colors.onAccent : variant === 'secondary' ? colors.text : colors.accentText;
  const inert = disabled || loading;
  return (
    <Pressable
      onPress={
        inert || !onPress
          ? undefined
          : () => {
              if (filled) haptic('tap');
              onPress();
            }
      }
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={(state) => {
        const { pressed, hovered, focused } = state as WebPressState;
        const base = filled ? (tone === 'accent' ? colors.accent : colors[tone === 'gain' ? 'gainFill' : 'lossFill']) : variant === 'secondary' ? colors.surface : 'transparent';
        const hover = filled ? (tone === 'accent' ? colors.accentHover : colors[tone === 'gain' ? 'gainFill' : 'lossFill']) : variant === 'secondary' ? colors.sunken : colors.accentWash;
        return {
          alignSelf: block ? 'stretch' : 'flex-start',
          minHeight: size === 'md' ? layout.hitTarget + space.xs : layout.hitTarget - space.md,
          paddingHorizontal: variant === 'quiet' ? space.xs : size === 'md' ? space.xl : space.md,
          borderRadius: radius.full,
          backgroundColor: hovered && !inert ? hover : base,
          borderWidth: variant === 'secondary' ? layout.border : 0,
          borderColor: colors.line,
          opacity: disabled ? layout.disabledOpacity : pressed ? motion.pressedOpacity : 1,
          justifyContent: 'center',
          // A visible ring for keyboard focus on the web.
          outlineColor: colors.focus,
          outlineWidth: focused ? layout.borderStrong : 0,
          outlineStyle: focused ? 'solid' : 'none',
          outlineOffset: layout.borderStrong,
        } as object;
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs }}>
        {loading ? (
          <ActivityIndicator size="small" color={fg} />
        ) : icon ? (
          <Icon name={icon} size={size === 'md' ? 'md' : 'sm'} tint={fg} />
        ) : null}
        <Text variant={size === 'md' ? 'heading' : 'label'} tint={fg}>
          {label}
        </Text>
        {trailing}
      </View>
    </Pressable>
  );
}
