import { Pressable } from 'react-native';

import { colors } from '../theme';
import { layout, motion, radius, space } from '../tokens';
import { Text } from './Text';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}

/** A filter that can be on or off. Selected chips are filled. */
export function Chip({ label, selected, onPress }: ChipProps) {
  const bg = selected ? colors.inverse : colors.surface;
  const fg = selected ? colors.onInverse : colors.textMuted;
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
        borderWidth: selected ? 0 : layout.border,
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
