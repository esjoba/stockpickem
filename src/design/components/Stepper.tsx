import { Pressable, View } from 'react-native';

import { colors } from '../theme';
import { layout, motion, radius, space } from '../tokens';
import { Text } from './Text';

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  accessibilityLabel: string;
  /** How the value reads, such as a time of day. The number itself by default. */
  format?: (value: number) => string;
  /** Room for wider values such as "19:30". */
  wide?: boolean;
}

/** A number changed one step at a time with minus and plus. */
export function Stepper({ value, onChange, min = 0, max = 99, step = 1, accessibilityLabel, format = String, wide }: StepperProps) {
  const round = (n: number) => Math.round(n * 100) / 100;
  const button = (label: string, next: number, disabled: boolean, name: string) => (
    <Pressable
      onPress={() => onChange(round(next))}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${name} ${accessibilityLabel}`}
      style={({ pressed }) => ({
        width: layout.hitTarget,
        height: layout.hitTarget,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.full,
        backgroundColor: colors.sunken,
        opacity: disabled ? layout.disabledOpacity : pressed ? motion.pressedOpacity : 1,
      })}
    >
      <Text variant="heading">{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }} accessibilityLabel={accessibilityLabel} accessibilityValue={{ now: value, text: format(value) }}>
      {button('−', value - step, value - step < min, 'Lower')}
      <View style={{ width: wide ? layout.stepperValueWide : layout.stepperValue, alignItems: 'center' }}>
        <Text variant="heading" tabular>
          {format(value)}
        </Text>
      </View>
      {button('+', value + step, value + step > max, 'Raise')}
    </View>
  );
}
