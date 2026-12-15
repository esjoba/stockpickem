import { View } from 'react-native';

import { colors } from '../theme';
import { layout, radius } from '../tokens';

export interface MeterProps {
  /** 0 to 1. */
  value: number;
  tint?: string;
}

/** A thin bar, such as how full a sector is on a roster. */
export function Meter({ value, tint }: MeterProps) {
  return (
    <View style={{ height: layout.meterHeight, borderRadius: radius.full, backgroundColor: colors.sunken, overflow: 'hidden', alignSelf: 'stretch' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: '100%', backgroundColor: tint ?? colors.accent, borderRadius: radius.full }} />
    </View>
  );
}
