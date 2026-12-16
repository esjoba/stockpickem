import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { layout, motion, space } from '../tokens';
import { Icon } from './Icon';
import { Text } from './Text';

export interface TopBarProps {
  title: string;
  onBack?: () => void;
  right?: ReactNode;
  /** Show a close cross at the end in place of the back arrow, as a side panel does. */
  close?: boolean;
  /** A small avatar or badge before the title. */
  leading?: ReactNode;
}

/** The bar at the top of a pushed screen: back, title, and an optional action. */
export function TopBar({ title, onBack, right, leading, close }: TopBarProps) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: layout.hitTarget + space.sm, gap: space.sm }}>
      {onBack && !close ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={space.sm}
          style={({ pressed }) => ({ opacity: pressed ? motion.pressedOpacity : 1, marginLeft: -space.xs })}
        >
          <Icon name="chevronLeft" />
        </Pressable>
      ) : null}
      {leading}
      <View style={{ flex: 1 }}>
        <Text variant="heading" numberOfLines={1}>
          {title}
        </Text>
      </View>
      {right ? <View style={{ justifyContent: 'center' }}>{right}</View> : null}
      {onBack && close ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={space.sm}
          style={({ pressed }) => ({ opacity: pressed ? motion.pressedOpacity : 1, marginRight: -space.xs })}
        >
          <Icon name="x" />
        </Pressable>
      ) : null}
    </View>
  );
}
