import { Pressable, type PressableStateCallbackType } from 'react-native';

import { colors, type ColorRole } from '../theme';
import { layout, motion, radius } from '../tokens';
import { Icon, type IconName } from './Icon';

export interface IconButtonProps {
  icon: IconName;
  /** Read out in place of a visible label. */
  accessibilityLabel: string;
  onPress?: () => void;
  /** quiet: just the icon. secondary: outlined, for the one that is active. */
  variant?: 'quiet' | 'secondary';
  color?: ColorRole;
  /** A filled icon, such as a chosen star. */
  filled?: boolean;
  /** Faded, still pressable so it can explain why. */
  dimmed?: boolean;
  selected?: boolean;
}

type WebPressState = PressableStateCallbackType & { hovered?: boolean; focused?: boolean };

/** A round button with only an icon, for compact actions in a row. */
export function IconButton({ icon, accessibilityLabel, onPress, variant = 'quiet', color = 'textMuted', filled, dimmed, selected }: IconButtonProps) {
  const size = layout.iconButton;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: !!selected }}
      hitSlop={(layout.hitTarget - size) / 2}
      style={(state) => {
        const { pressed, hovered, focused } = state as WebPressState;
        return {
          width: size,
          height: size,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: hovered ? colors.sunken : variant === 'secondary' ? colors.surface : 'transparent',
          borderWidth: variant === 'secondary' ? layout.border : 0,
          borderColor: colors.line,
          opacity: dimmed ? layout.disabledOpacity : pressed ? motion.pressedOpacity : 1,
          outlineColor: colors.focus,
          outlineWidth: focused ? layout.borderStrong : 0,
          outlineStyle: focused ? 'solid' : 'none',
        } as object;
      }}
    >
      <Icon name={icon} color={color} filled={filled} />
    </Pressable>
  );
}
