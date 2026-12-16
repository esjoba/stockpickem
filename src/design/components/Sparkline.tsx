import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { colors } from '../theme';
import { icon, layout, space } from '../tokens';
import { Text } from './Text';

export interface SparkSeries {
  values: readonly number[];
  color: string;
  /** Drawn thicker and on top, with a dot at its end. */
  strong?: boolean;
}

export interface SparklineProps {
  series: readonly SparkSeries[];
  /**
   * A label for each step after the start, which can run past the data, such
   * as Mon to Fri: values[0] is the start (Monday's open), values[i] the close of labels[i - 1].
   */
  labels: readonly string[];
  height?: number;
}

/**
 * A few thin lines over a short span, with a faint zero line and the day names
 * under it. No axes: for a glance, not for reading values.
 */
export function Sparkline({ series, labels, height = layout.scoreboardLine }: SparklineProps) {
  const [width, setWidth] = useState(0);
  const slots = Math.max(2, labels.length + 1);
  const all = series.flatMap((s) => s.values);
  const lo = Math.min(0, ...all);
  const hi = Math.max(0, ...all);
  const span = hi - lo || 1;
  const pad = icon.stroke * 2;
  const x = (i: number) => pad + (i / (slots - 1)) * (width - pad * 2);
  const y = (v: number) => pad + (1 - (v - lo) / span) * (height - pad * 2);
  const path = (values: readonly number[]) => values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const ordered = [...series].sort((a, b) => Number(!!a.strong) - Number(!!b.strong));

  return (
    <View style={{ gap: space.xxs }} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Line x1={pad} x2={width - pad} y1={y(0)} y2={y(0)} stroke={colors.line} strokeWidth={layout.border} strokeDasharray="3 4" />
          {ordered.map((s, i) =>
            s.values.length > 1 ? (
              <Path
                key={i}
                d={path(s.values)}
                stroke={s.color}
                strokeWidth={s.strong ? icon.stroke + layout.border / 2 : icon.stroke - layout.border / 2}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null,
          )}
          {ordered.map((s, i) =>
            s.strong && s.values.length > 0 ? (
              <Circle key={`dot${i}`} cx={x(s.values.length - 1)} cy={y(s.values[s.values.length - 1])} r={icon.stroke + 1} fill={s.color} />
            ) : null,
          )}
        </Svg>
      ) : (
        <View style={{ height }} />
      )}
      <View style={{ height: layout.axisLabelHeight }}>
        {width > 0
          ? labels.map((l, i) => (
              <View key={i} style={{ position: 'absolute', width: layout.axisLabelWidth, left: Math.min(width - layout.axisLabelWidth, x(i + 1) - layout.axisLabelWidth / 2) }}>
                <Text variant="caption" color="textFaint" align="center">
                  {l}
                </Text>
              </View>
            ))
          : null}
      </View>
    </View>
  );
}
