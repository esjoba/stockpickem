import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Platform, Pressable, View, useWindowDimensions } from 'react-native';

import { useReducedMotion } from '../reducedMotion';
import { colors } from '../theme';
import { elevation, layout, motion } from '../tokens';

export interface SidePanelProps {
  children: ReactNode;
  /** Closes the panel: a press on the page beside it, or Escape on the web. */
  onClose: () => void;
  accessibilityLabel?: string;
}

/** Whether the window is wide enough for a side panel rather than a full screen. */
export function useSidePanel(): boolean {
  return useWindowDimensions().width >= layout.splitBreakpoint;
}

/**
 * A screen that slides in from the right over the page it was opened from, so
 * the page stays in view beside it. On a narrow window it fills the screen.
 * Its route needs a transparent presentation so the page underneath still draws.
 */
export function SidePanel({ children, onClose, accessibilityLabel }: SidePanelProps) {
  const side = useSidePanel();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const panelWidth = Math.min(width * layout.sidePanelShare, layout.sidePanelMaxWidth);
  const slide = useRef(new Animated.Value(side && !reduced ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(slide, { toValue: 0, duration: motion.fastMs, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [slide]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!side) return <View style={{ flex: 1, backgroundColor: colors.background }}>{children}</View>;
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close"
        style={{ flex: 1, backgroundColor: colors.scrimLight, cursor: 'auto' } as object}
      />
      <Animated.View
        accessibilityLabel={accessibilityLabel}
        style={{
          width: panelWidth,
          backgroundColor: colors.background,
          borderLeftWidth: layout.border,
          borderLeftColor: colors.line,
          ...elevation.float,
          transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [0, panelWidth] }) }],
        }}
      >
        {children}
      </Animated.View>
    </View>
  );
}
