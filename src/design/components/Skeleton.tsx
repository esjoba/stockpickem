import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, View } from 'react-native';

import { colors } from '../theme';
import { layout, motion, radius, space, typeScale, type TypeVariant } from '../tokens';
import { useReducedMotion } from '../reducedMotion';
import { Card } from './Card';
import { Row, Stack } from './Stack';

const LoadingContext = createContext(false);

/** Tells numbers under it that the data behind them is still on its way, so they show placeholders. */
export function DataLoading({ loading, children }: { loading: boolean; children: ReactNode }) {
  return <LoadingContext.Provider value={loading}>{children}</LoadingContext.Provider>;
}

/** True while the data behind numbers is still loading. */
export function useDataLoading(): boolean {
  return useContext(LoadingContext);
}

export interface SkeletonProps {
  /** A width from a layout token, or a share of the row such as '60%'. */
  width?: number | `${number}%`;
  /** As tall as a line of this text. */
  variant?: TypeVariant;
  height?: number;
  round?: boolean;
}

/** A soft grey block where content is about to be, breathing slowly. */
export function Skeleton({ width = '100%', variant = 'body', height, round }: SkeletonProps) {
  const reduced = useReducedMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: motion.slowMs * 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: motion.slowMs * 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduced]);
  const h = height ?? typeScale[variant].fontSize;
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width,
        height: h,
        marginVertical: height ? 0 : (typeScale[variant].lineHeight - h) / 2,
        borderRadius: round ? radius.full : radius.sm,
        backgroundColor: colors.sunken,
        opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, layout.quietOpacity] }),
      }}
    />
  );
}

/** A card of placeholder rows, for a screen whose data hasn't arrived. */
export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  return (
    <Card>
      <Row gap="md">
        <Skeleton width={layout.avatar.lg} height={layout.avatar.lg} round />
        <Stack flex gap="xs">
          <Skeleton width="45%" variant="title" />
          <Skeleton width="30%" variant="small" />
        </Stack>
      </Row>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ gap: space.xs }}>
          <Skeleton width={i % 2 ? '70%' : '85%'} variant="body" />
        </View>
      ))}
    </Card>
  );
}
