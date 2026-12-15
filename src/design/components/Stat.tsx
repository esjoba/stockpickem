import type { ReactNode } from 'react';

import { Stack } from './Stack';
import { Text } from './Text';

export interface StatProps {
  label: string;
  value: ReactNode;
  align?: 'start' | 'end' | 'center';
}

/** A number with a small label beneath it. */
export function Stat({ label, value, align = 'start' }: StatProps) {
  return (
    <Stack gap="xxs" align={align}>
      {typeof value === 'string' ? (
        <Text variant="heading" tabular>
          {value}
        </Text>
      ) : (
        value
      )}
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
    </Stack>
  );
}
