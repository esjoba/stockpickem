import { View } from 'react-native';

import { gradePalette, layout, radius } from '../tokens';
import { Text } from './Text';

/** A letter grade from A+ to F, coloured by its letter. */
export function GradeBadge({ grade }: { grade: string }) {
  const tone = gradePalette[(grade[0] as keyof typeof gradePalette) ?? 'C'] ?? gradePalette.C;
  return (
    <View
      style={{
        minWidth: layout.gradeBadge,
        height: layout.gradeBadge - 8,
        borderRadius: radius.sm,
        backgroundColor: tone.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="label" tint={tone.fg}>
        {grade}
      </Text>
    </View>
  );
}
