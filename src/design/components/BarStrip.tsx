import { View } from 'react-native';

import { colors } from '../theme';
import { layout, radius, space } from '../tokens';

export interface BarStripProps {
  /** Weekly returns, oldest first. */
  values: readonly number[];
  height?: number;
  /** A week to mark, by index. */
  highlight?: number;
}

/** A game log: one bar per week, up in green and down in red, from a middle line. */
export function BarStrip({ values, height = layout.chartHeight / 2, highlight }: BarStripProps) {
  const max = Math.max(0.0001, ...values.map((v) => Math.abs(v)));
  const half = height / 2;
  return (
    <View style={{ height, flexDirection: 'row', alignItems: 'center', gap: space.xxs }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: half, height: layout.border, backgroundColor: colors.line }} />
      {values.map((v, i) => {
        const h = Math.max(layout.border * 2, (Math.abs(v) / max) * (half - space.xxs));
        return (
          <View key={i} style={{ flex: 1, height, justifyContent: 'center' }}>
            <View
              style={{
                height: h,
                marginTop: v >= 0 ? -h : h,
                borderRadius: radius.sm / 3,
                backgroundColor: v >= 0 ? colors.gain : colors.loss,
                opacity: highlight === undefined || highlight === i ? 1 : 0.55,
              }}
            />
          </View>
        );
      })}
    </View>
  );
}
