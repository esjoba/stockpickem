import { useState } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';

import { pts } from '../format';
import { colors, type ColorRole } from '../theme';
import { elevation, layout, radius, space } from '../tokens';
import { axisTicks } from './RaceChart';
import { Text } from './Text';

export interface ColumnBar {
  key: string;
  /** A short label under the column, such as a team's initials. */
  label: string;
  value: number;
  /** The hover card's lines: a title, then details. */
  detail: readonly string[];
  /** Set the label in heavy type, such as the user's own team. */
  emphasis?: boolean;
}

export interface ColumnChartProps {
  /** Columns, left to right, in the order given. */
  bars: readonly ColumnBar[];
  /** The columns' fill: the accent, or the loss colour for a chart of losses. */
  tone?: 'accent' | 'loss';
  height?: number;
  /** How a value reads on the hover card and the leader's cap. */
  format?: (value: number) => string;
}

const FILL: Record<NonNullable<ColumnChartProps['tone']>, ColorRole> = { accent: 'accent', loss: 'loss' };

/**
 * One series of columns from a zero baseline, positive up and negative down,
 * with a hover card (tap on touch screens) and the first column's value on its cap.
 */
export function ColumnChart({ bars, tone = 'accent', height = layout.chartHeight, format = (v) => pts(v) }: ColumnChartProps) {
  const [width, setWidth] = useState(0);
  const [focus, setFocus] = useState<number | null>(null);
  const values = bars.map((b) => b.value);
  const ticks = axisTicks(Math.min(0, ...values), Math.max(0, ...values));
  const min = ticks[0];
  const max = ticks[ticks.length - 1];
  // Room above the top tick for the leader's value.
  const pad = layout.axisLabelHeight;
  const plot = height - pad * 2;
  const y = (v: number) => pad + plot - ((v - min) / (max - min || 1)) * plot;
  const zero = y(0);
  const slot = bars.length > 0 ? width / bars.length : 0;
  const barWidth = Math.max(layout.barGap, Math.min(layout.barMaxWidth, slot - space.sm));
  const fill = colors[FILL[tone]];
  const focused = focus !== null ? bars[focus] : undefined;
  // The hover card sits beside its column, on the side with more room, so it never hides it.
  const center = focus !== null ? slot * focus + slot / 2 : 0;
  const beside = center > width / 2 ? center - barWidth / 2 - space.sm - layout.chartTooltipWidth : center + barWidth / 2 + space.sm;
  const cardLeft = Math.max(0, Math.min(width - layout.chartTooltipWidth, beside));

  return (
    <View style={{ flexDirection: 'row', gap: space.xs }}>
      <View style={{ width: layout.axisWidth, height }}>
        {ticks.map((t) => (
          <View key={t} style={{ position: 'absolute', right: 0, top: y(t) - layout.axisLabelHeight / 2, height: layout.axisLabelHeight, justifyContent: 'center' }}>
            <Text variant="caption" color="textFaint" tabular align="right">
              {t === 0 ? '0' : pts(t, Number.isInteger(t) ? 0 : 1)}
            </Text>
          </View>
        ))}
      </View>
      <View style={{ flex: 1 }}>
        <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} style={{ height, width: '100%' }}>
          {ticks.map((t) => (
            <View
              key={t}
              pointerEvents="none"
              style={{ position: 'absolute', left: 0, right: 0, top: y(t), height: layout.border, backgroundColor: t === 0 ? colors.textFaint : colors.line }}
            />
          ))}
          {width > 0
            ? bars.map((b, i) => {
                const top = Math.min(y(b.value), zero);
                const h = Math.max(layout.border, Math.abs(y(b.value) - zero));
                const up = b.value >= 0;
                const dim = focus !== null && focus !== i;
                return (
                  <Pressable
                    key={b.key}
                    onPress={() => setFocus(focus === i ? null : i)}
                    onHoverIn={() => setFocus(i)}
                    onHoverOut={() => setFocus((f) => (f === i ? null : f))}
                    accessibilityRole="button"
                    accessibilityLabel={b.detail.join(', ')}
                    style={{ position: 'absolute', left: slot * i, width: slot, top: 0, bottom: 0 }}
                  >
                    <View
                      style={{
                        position: 'absolute',
                        top,
                        height: h,
                        left: (slot - barWidth) / 2,
                        width: barWidth,
                        backgroundColor: fill,
                        opacity: dim ? layout.quietOpacity : 1,
                        borderTopLeftRadius: up ? layout.barRadius : 0,
                        borderTopRightRadius: up ? layout.barRadius : 0,
                        borderBottomLeftRadius: up ? 0 : layout.barRadius,
                        borderBottomRightRadius: up ? 0 : layout.barRadius,
                      }}
                    />
                    {i === 0 ? (
                      <View
                        pointerEvents="none"
                        style={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          top: up ? top - layout.axisLabelHeight : top + h,
                          height: layout.axisLabelHeight,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text variant="caption" weight="bold" tabular>
                          {format(b.value)}
                        </Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })
            : null}
          {focused ? (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 0,
                left: cardLeft,
                width: layout.chartTooltipWidth,
                backgroundColor: colors.surface,
                borderRadius: radius.md,
                borderWidth: layout.border,
                borderColor: colors.line,
                padding: space.sm,
                gap: space.xxs,
                ...elevation.float,
              }}
            >
              <Text variant="label" numberOfLines={1}>
                {focused.detail[0]}
              </Text>
              <Text variant="heading" tabular>
                {format(focused.value)}
              </Text>
              {focused.detail.slice(1).map((d) => (
                <Text key={d} variant="caption" color="textMuted">
                  {d}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
        <View style={{ height: layout.axisLabelHeight, marginTop: space.xs, flexDirection: 'row' }}>
          {bars.map((b, i) => (
            <View key={b.key} style={{ flex: 1, alignItems: 'center' }}>
              <Text variant="caption" color={focus === i || b.emphasis ? 'text' : 'textMuted'} weight={b.emphasis || focus === i ? 'heavy' : undefined} numberOfLines={1}>
                {b.label}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
