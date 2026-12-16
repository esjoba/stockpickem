import { useEffect, useRef, useState } from 'react';

import { pts } from '../format';
import { useReducedMotion } from '../reducedMotion';
import { returnColor } from '../theme';
import { layout, motion, typeScale, type TypeVariant } from '../tokens';
import { Skeleton, useDataLoading } from './Skeleton';
import { Text } from './Text';

export interface PointsProps {
  value: number | null | undefined;
  variant?: TypeVariant;
  align?: 'left' | 'right' | 'center';
  /** Add "pts" after the number. */
  unit?: boolean;
  /** Roll up from zero when it first shows, as on a scoreboard. Changes always roll. */
  rollIn?: boolean;
  /** Off for a number that is already animated frame by frame, such as a replay. */
  roll?: boolean;
}

/**
 * A number that rolls to a new value instead of jumping, easing out over a
 * moment. Jumps straight there when the device asks for less motion.
 */
export function useRolling(value: number | null | undefined, rollIn = false, enabled = true): number | null | undefined {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState<number | null | undefined>(rollIn && typeof value === 'number' ? 0 : value);
  const from = useRef(shown);
  useEffect(() => {
    if (typeof value !== 'number' || typeof from.current !== 'number' || reduced || !enabled || value === from.current) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = from.current;
    const began = Date.now();
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - began) / motion.rollMs);
      const eased = 1 - (1 - t) ** 3;
      const v = start + (value - start) * eased;
      from.current = v;
      setShown(v);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced, enabled]);
  return shown;
}

/** Fantasy points, signed and coloured by direction. A placeholder while prices load; rolls when it changes. */
export function Points({ value, variant = 'label', align, unit, rollIn, roll = true }: PointsProps) {
  const loading = useDataLoading();
  const shown = useRolling(value, rollIn, roll);
  if (loading) {
    const big = typeScale[variant].fontSize > typeScale.label.fontSize;
    return <Skeleton width={big ? layout.wideNumberColumn : layout.pointsPlaceholder} variant={variant} />;
  }
  // The colour follows where it is going, so a roll through zero doesn't flicker.
  return (
    <Text variant={variant} color={returnColor(value === null || value === undefined ? value : value / 100)} align={align} tabular weight="heavy">
      {unit && shown !== null && shown !== undefined ? `${pts(shown)} pts` : pts(shown)}
    </Text>
  );
}
