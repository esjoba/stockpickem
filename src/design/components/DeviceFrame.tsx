import type { ReactNode } from 'react';
import { View } from 'react-native';

import { colors } from '../theme';
import { elevation, layout, radius, space } from '../tokens';

export interface DeviceFrameProps {
  children: ReactNode;
  /** A shorter frame, for small screens where the showcase sits above a form. */
  compact?: boolean;
}

/** A phone outline around a live piece of the app, for showcases. */
export function DeviceFrame({ children, compact }: DeviceFrameProps) {
  const f = layout.deviceFrame;
  return (
    <View
      style={{
        width: f.width,
        maxWidth: '100%',
        height: compact ? f.compactHeight : f.height,
        borderRadius: radius.xl + space.md,
        borderWidth: space.sm,
        borderColor: colors.inverse,
        backgroundColor: colors.background,
        overflow: 'hidden',
        ...elevation.menu,
      }}
    >
      <View style={{ alignItems: 'center', paddingTop: space.sm, paddingBottom: space.xs }}>
        <View style={{ width: f.width / 4, height: space.sm + space.xs, borderRadius: radius.full, backgroundColor: colors.inverse }} />
      </View>
      <View style={{ flex: 1, paddingHorizontal: space.md, paddingTop: space.sm, gap: space.md }}>{children}</View>
    </View>
  );
}
