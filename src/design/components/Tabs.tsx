import { Pressable, ScrollView, View } from 'react-native';

import { colors } from '../theme';
import { layout, space } from '../tokens';
import { Text } from './Text';

export interface TabsProps<T extends string> {
  tabs: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}

/** Top tabs inside a page, like a league's Matchup, Team and League. */
export function Tabs<T extends string>({ tabs, value, onChange }: TabsProps<T>) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xl }}>
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <Pressable
            key={t.value}
            onPress={() => onChange(t.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{ minHeight: layout.hitTarget, justifyContent: 'center' }}
          >
            <Text variant="heading" color={active ? 'text' : 'textFaint'}>
              {t.label}
            </Text>
            <View
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: layout.borderStrong + 1,
                borderRadius: layout.borderStrong,
                backgroundColor: active ? colors.accent : 'transparent',
              }}
            />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
