import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { colors, type ColorRole } from '../theme';
import { font, type FontWeight, type TypeVariant } from '../tokens';

export interface TextProps extends Omit<RNTextProps, 'style'> {
  variant?: TypeVariant;
  color?: ColorRole;
  /** A raw colour from a token palette, such as a sector colour. */
  tint?: string;
  weight?: 'regular' | 'medium' | 'bold' | 'heavy';
  align?: 'left' | 'center' | 'right';
  /** Digits line up in columns. Use for every number. */
  tabular?: boolean;
  /** Takes the remaining width in a row and shrinks first. */
  shrink?: boolean;
}

const WEIGHTS: Record<NonNullable<TextProps['weight']>, FontWeight> = { regular: '400', medium: '500', bold: '700', heavy: '800' };

export function Text({
  variant = 'body',
  color = 'text',
  tint,
  weight,
  align,
  tabular,
  shrink,
  ...rest
}: TextProps) {
  return (
    <RNText
      {...rest}
      style={[
        font(variant, weight ? WEIGHTS[weight] : undefined),
        { color: tint ?? colors[color] },
        align ? { textAlign: align } : null,
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        shrink ? { flexShrink: 1, flexGrow: 1 } : null,
      ]}
    />
  );
}
