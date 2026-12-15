import type { ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';

import { colors, type ColorRole } from '../theme';
import { radius as radii, space, type Space } from '../tokens';

export interface StackProps extends Omit<ViewProps, 'style'> {
  children?: ReactNode;
  direction?: 'row' | 'column';
  gap?: Space;
  padding?: Space;
  paddingX?: Space;
  paddingY?: Space;
  align?: 'start' | 'center' | 'end' | 'stretch' | 'baseline';
  justify?: 'start' | 'center' | 'end' | 'between';
  wrap?: boolean;
  /** Grow to fill the parent along its main axis. */
  flex?: boolean;
  /** Shrink below content size, so long text can wrap. */
  shrink?: boolean;
  background?: ColorRole;
  rounded?: keyof typeof radii;
  /** Fixed width from a layout token. */
  width?: number;
}

const ALIGN = { start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch', baseline: 'baseline' } as const;
const JUSTIFY = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between' } as const;

export function Stack({
  children,
  direction = 'column',
  gap = 'none',
  padding,
  paddingX,
  paddingY,
  align,
  justify,
  wrap,
  flex,
  shrink,
  background,
  rounded,
  width,
  ...rest
}: StackProps) {
  return (
    <View
      {...rest}
      style={{
        flexDirection: direction,
        gap: space[gap],
        padding: padding ? space[padding] : undefined,
        paddingHorizontal: paddingX ? space[paddingX] : undefined,
        paddingVertical: paddingY ? space[paddingY] : undefined,
        alignItems: align ? ALIGN[align] : undefined,
        justifyContent: justify ? JUSTIFY[justify] : undefined,
        flexWrap: wrap ? 'wrap' : undefined,
        flex: flex ? 1 : undefined,
        flexShrink: shrink ? 1 : undefined,
        minWidth: shrink ? 0 : undefined,
        backgroundColor: background ? colors[background] : undefined,
        borderRadius: rounded ? radii[rounded] : undefined,
        width,
        // A fixed width never pushes past a narrow screen.
        maxWidth: width ? '100%' : undefined,
      }}
    >
      {children}
    </View>
  );
}

/** Shorthand for a horizontal stack, centred on the cross axis. */
export function Row(props: Omit<StackProps, 'direction'>) {
  return <Stack align="center" {...props} direction="row" />;
}
