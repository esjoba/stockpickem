import { View } from 'react-native';

import { colors } from '../theme';
import { layout, space } from '../tokens';
import { Text } from './Text';

export interface QuoteProps {
  text: string;
  by: string;
}

/** A quotation with its source, set off by a rule in the accent colour. */
export function Quote({ text, by }: QuoteProps) {
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={`${text}, ${by}`}
      style={{ borderLeftWidth: layout.borderStrong * 2, borderLeftColor: colors.accent, paddingLeft: space.lg, gap: space.xs }}
    >
      <Text variant="heading">{`“${text}”`}</Text>
      <Text variant="small" color="textMuted">
        {by}
      </Text>
    </View>
  );
}
