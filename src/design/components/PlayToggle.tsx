import { Pressable, View } from 'react-native';

import { colors } from '../theme';
import { layout, radius, space } from '../tokens';
import { Icon, type IconName } from './Icon';

export interface PlayToggleProps {
  playing: boolean;
  onChange: (playing: boolean) => void;
  /** On the brand colour, as in the sign-in showcase. */
  onBrand?: boolean;
  accessibilityLabel?: string;
}

/**
 * Play and pause for anything that moves on its own, both shown with the
 * current one filled. Moving content that runs for more than a few seconds
 * needs one (WCAG 2.2.2).
 */
export function PlayToggle({ playing, onChange, onBrand, accessibilityLabel = 'Playback' }: PlayToggleProps) {
  const line = onBrand ? colors.onAccent : colors.line;
  const option = (value: boolean, icon: IconName, label: string) => {
    const on = playing === value;
    const fill = onBrand ? colors.onAccent : colors.accent;
    const fg = on ? (onBrand ? colors.accentText : colors.onAccent) : onBrand ? colors.onAccent : colors.textMuted;
    return (
      <Pressable
        onPress={() => onChange(value)}
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        accessibilityLabel={label}
        style={{
          width: layout.hitTarget - space.sm,
          height: layout.hitTarget - space.sm,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: on ? fill : 'transparent',
        }}
      >
        <Icon name={icon} size="sm" tint={fg} filled={value} />
      </Pressable>
    );
  };
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{ flexDirection: 'row', padding: space.xxs, borderRadius: radius.full, borderWidth: layout.border, borderColor: line }}
    >
      {option(true, 'play', 'Play')}
      {option(false, 'pause', 'Pause')}
    </View>
  );
}
