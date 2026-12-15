import { pts } from '../format';
import { returnColor } from '../theme';
import type { TypeVariant } from '../tokens';
import { Text } from './Text';

export interface PointsProps {
  value: number | null | undefined;
  variant?: TypeVariant;
  align?: 'left' | 'right' | 'center';
  /** Add "pts" after the number. */
  unit?: boolean;
}

/** Fantasy points, signed and coloured by direction. */
export function Points({ value, variant = 'label', align, unit }: PointsProps) {
  return (
    <Text variant={variant} color={returnColor(value === null || value === undefined ? value : value / 100)} align={align} tabular weight="heavy">
      {unit && value !== null && value !== undefined ? `${pts(value)} pts` : pts(value)}
    </Text>
  );
}
