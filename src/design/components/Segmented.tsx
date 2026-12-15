import { Pressable, View } from 'react-native';

import { colors } from '../theme';
import { layout, radius, space } from '../tokens';
import { Text } from './Text';

export interface SegmentedProps<T extends string> {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  /** Fill the width, segments sharing it equally. */
  block?: boolean;
  accessibilityLabel?: string;
}

/** Shows every option at once and marks the current one. Use for any choice of modes. */
export function Segmented<T extends string>({ options, value, onChange, block, accessibilityLabel }: SegmentedProps<T>) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{
        flexDirection: 'row',
        alignSelf: block ? 'stretch' : 'flex-start',
        backgroundColor: colors.sunken,
        borderRadius: radius.full,
        padding: space.xxs,
      }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            style={{
              flex: block ? 1 : undefined,
              minHeight: layout.hitTarget - space.md,
              paddingHorizontal: space.md,
              borderRadius: radius.full,
              backgroundColor: active ? colors.surface : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: active ? layout.border : 0,
              borderColor: colors.line,
            }}
          >
            <Text variant="label" color={active ? 'text' : 'textMuted'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
