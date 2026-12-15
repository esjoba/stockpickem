import type { ReactNode } from 'react';
import { View } from 'react-native';

import { space } from '../tokens';
import { Text } from './Text';

export interface KeyValueProps {
  label: string;
  value: ReactNode;
}

/** A label on the left and its value on the right. */
export function KeyValue({ label, value }: KeyValueProps) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.lg, paddingVertical: space.xs }}>
      <Text variant="small" color="textMuted">
        {label}
      </Text>
      {typeof value === 'string' ? (
        <Text variant="small" weight="bold" align="right" shrink>
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  );
}
