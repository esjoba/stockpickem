import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { colors } from '../theme';
import { layout, space } from '../tokens';
import { Text } from './Text';

export interface RaceSeries {
  values: readonly number[];
  color: string;
}

export interface RaceChartProps {
  /** Two or more running totals, one value per label. */
  series: readonly RaceSeries[];
  labels: readonly string[];
  /** How far along to draw, from 0 to labels.length - 1; fractions draw part of a segment. */
  progress: number;
  height?: number;
}

/** The value of a line at a fractional position. */
export function valueAt(values: readonly number[], at: number): number {
  if (values.length === 0) return 0;
  const i = Math.max(0, Math.min(values.length - 1, Math.floor(at)));
  const next = Math.min(values.length - 1, i + 1);
  return values[i] + (values[next] - values[i]) * Math.max(0, Math.min(1, at - i));
}

/** Running totals racing each other across a week, drawn up to `progress`. */
export function RaceChart({ series, labels, progress, height = layout.raceHeight }: RaceChartProps) {
  const [width, setWidth] = useState(0);
  const n = labels.length;
  const all = series.flatMap((s) => s.values);
  const min = Math.min(0, ...all);
  const max = Math.max(0, ...all);
  const span = max - min || 1;
  const pad = space.sm;
  const h = height - pad * 2;
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * width : 0);
  const y = (v: number) => pad + h - ((v - min) / span) * h;

  const path = (values: readonly number[]) => {
    const whole = Math.floor(progress);
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= Math.min(whole, n - 1); i++) pts.push([x(i), y(values[i])]);
    if (progress > whole && whole < n - 1) pts.push([x(progress), y(valueAt(values, progress))]);
    return pts.map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
  };

  return (
    <View>
      <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} style={{ height, width: '100%' }}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            <Line x1={0} x2={width} y1={y(0)} y2={y(0)} stroke={colors.line} strokeWidth={layout.border} strokeDasharray="4 4" />
            {series.map((s, i) => (
              <Path key={`line-${i}`} d={path(s.values)} stroke={s.color} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" fill="none" />
            ))}
            {series.map((s, i) => (
              <Circle key={`dot-${i}`} cx={x(Math.min(progress, n - 1))} cy={y(valueAt(s.values, progress))} r={5} fill={s.color} stroke={colors.surface} strokeWidth={2} />
            ))}
          </Svg>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.xs }}>
        {labels.map((l, i) => (
          <Text key={`${l}-${i}`} variant="caption" color={i <= progress ? 'textMuted' : 'textFaint'}>
            {l}
          </Text>
        ))}
      </View>
    </View>
  );
}
