import { Pressable } from 'react-native';

import { Text, space } from '@/design';

/** An inline link in the accent colour, for moving between the account screens. */
export function TextLink({ label, onPress, align }: { label: string; onPress: () => void; align?: 'left' | 'center' | 'right' }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="link" hitSlop={space.sm}>
      <Text variant="label" color="accentText" align={align}>
        {label}
      </Text>
    </Pressable>
  );
}
