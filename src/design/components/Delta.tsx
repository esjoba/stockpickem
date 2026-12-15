import { pct } from '../format';
import { returnColor } from '../theme';
import type { TypeVariant } from '../tokens';
import { Text } from './Text';

export interface DeltaProps {
  value: number | null | undefined;
  variant?: TypeVariant;
  digits?: number;
  align?: 'left' | 'right' | 'center';
  /** Show in plain text colour instead of green or red. */
  neutral?: boolean;
}

/** A percentage return, signed and coloured by direction. */
export function Delta({ value, variant = 'label', digits = 2, align, neutral }: DeltaProps) {
  return (
    <Text variant={variant} color={neutral ? 'text' : returnColor(value)} align={align} tabular weight="bold">
      {pct(value, digits)}
    </Text>
  );
}
