import { Pressable } from 'react-native';

import { colors } from '../theme';
import { layout, motion, radius, space } from '../tokens';
import { Text } from './Text';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Colours for a sector chip. */
  tint?: { fg: string; bg: string };
}

/** A filter that can be on or off. Selected chips are filled. */
export function Chip({ label, selected, onPress, tint }: ChipProps) {
  const bg = selected ? (tint ? tint.fg : colors.inverse) : tint ? tint.bg : colors.surface;
  const fg = selected ? colors.onInverse : tint ? tint.fg : colors.textMuted;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!selected }}
      style={({ pressed }) => ({
        paddingHorizontal: space.md,
        minHeight: layout.hitTarget - space.md,
        justifyContent: 'center',
        borderRadius: radius.full,
        backgroundColor: bg,
        borderWidth: !selected && !tint ? layout.border : 0,
        borderColor: colors.line,
        opacity: pressed ? motion.pressedOpacity : 1,
      })}
    >
      <Text variant="label" tint={fg}>
        {label}
      </Text>
    </Pressable>
  );
}
