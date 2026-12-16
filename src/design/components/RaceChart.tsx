import { useState } from 'react';
import { Platform, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { pts } from '../format';
import { colors } from '../theme';
import { layout, space } from '../tokens';
import { Text } from './Text';

export interface RaceSeries {
  values: readonly number[];
  color: string;
}

export interface RaceChartProps {
  /** Two or more running totals, one value per point, starting at the left edge. */
  series: readonly RaceSeries[];
  /**
   * A label under each point of the full x axis, which may run past the data
   * (a live week shows Friday before Friday closes). An empty label shows nothing.
   */
  labels: readonly string[];
  /** How far along to draw, from 0 to the last value's index; fractions draw part of a segment. */
  progress: number;
  height?: number;
  /** The point picked by hover or touch, drawn with a guide line. */
  focus?: number | null;
  /** Called with the nearest drawn point while the pointer or finger is on the chart, and null when it leaves. */
  onFocus?: (index: number | null) => void;
}

/** The value of a line at a fractional position. */
export function valueAt(values: readonly number[], at: number): number {
  if (values.length === 0) return 0;
  const i = Math.max(0, Math.min(values.length - 1, Math.floor(at)));
  const next = Math.min(values.length - 1, i + 1);
  return values[i] + (values[next] - values[i]) * Math.max(0, Math.min(1, at - i));
}

/** Round axis steps (1, 2, 2.5, 5 times a power of ten) giving about `count` intervals. */
export function axisTicks(min: number, max: number, count = 4): number[] {
  const span = max - min || 1;
  const raw = span / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * pow >= raw) ?? 10) * pow;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toFixed(6)));
  return ticks.length > 1 ? ticks : [lo, lo + step];
}

/** Running totals racing each other across a week, drawn up to `progress`, with axes and a hover readout. */
export function RaceChart({ series, labels, progress, height = layout.raceHeight, focus, onFocus }: RaceChartProps) {
  const [width, setWidth] = useState(0);
  const n = Math.max(2, labels.length);
  const all = series.flatMap((s) => s.values);
  const ticks = axisTicks(Math.min(0, ...all), Math.max(0, ...all));
  const min = ticks[0];
  const max = ticks[ticks.length - 1];
  const pad = space.sm;
  const h = height - pad * 2;
  // Room on the right for the last day's dot and label.
  const plot = Math.max(0, width - layout.axisLabelWidth / 2);
  const x = (i: number) => (i / (n - 1)) * plot;
  const y = (v: number) => pad + h - ((v - min) / (max - min)) * h;
  const drawn = Math.max(0, Math.min(...series.map((s) => s.values.length - 1)));

  const path = (values: readonly number[]) => {
    const whole = Math.floor(progress);
    const points: Array<[number, number]> = [];
    for (let i = 0; i <= Math.min(whole, values.length - 1); i++) points.push([x(i), y(values[i])]);
    if (progress > whole && whole < values.length - 1) points.push([x(progress), y(valueAt(values, progress))]);
    return points.map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
  };

  const pick = (px: number) => {
    if (!onFocus || width === 0) return;
    const i = Math.round((px / (plot || 1)) * (n - 1));
    onFocus(Math.max(0, Math.min(Math.floor(progress), drawn, i)));
  };
  const onTouch = (e: GestureResponderEvent) => pick(e.nativeEvent.locationX);
  // On the web, hovering shows the readout without a click.
  const hover =
    Platform.OS === 'web' && onFocus
      ? {
          onPointerMove: (e: { nativeEvent: { clientX: number }; currentTarget: unknown }) => {
            const rect = (e.currentTarget as { getBoundingClientRect?: () => { left: number } }).getBoundingClientRect?.();
            if (rect) pick(e.nativeEvent.clientX - rect.left);
          },
          onPointerLeave: () => onFocus(null),
        }
      : {};

  const at = focus ?? null;
  const dotAt = at ?? Math.min(progress, drawn);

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
        <View
          onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
          style={{ height, width: '100%' }}
          onStartShouldSetResponder={() => !!onFocus}
          onResponderGrant={onTouch}
          onResponderMove={onTouch}
          onResponderRelease={() => onFocus?.(null)}
          onResponderTerminate={() => onFocus?.(null)}
          onResponderTerminationRequest={() => true}
          {...hover}
        >
          {width > 0 ? (
            <Svg width={width} height={height} pointerEvents="none">
              {ticks.map((t) => (
                <Line
                  key={`tick-${t}`}
                  x1={0}
                  x2={width}
                  y1={y(t)}
                  y2={y(t)}
                  stroke={colors.line}
                  strokeWidth={layout.border}
                  strokeDasharray={t === 0 ? undefined : '4 4'}
                />
              ))}
              {at !== null ? <Line x1={x(at)} x2={x(at)} y1={pad} y2={pad + h} stroke={colors.textFaint} strokeWidth={layout.border} /> : null}
              {series.map((s, i) => (
                <Path key={`line-${i}`} d={path(s.values)} stroke={s.color} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" fill="none" />
              ))}
              {series.map((s, i) => (
                <Circle key={`dot-${i}`} cx={x(dotAt)} cy={y(valueAt(s.values, dotAt))} r={5} fill={s.color} stroke={colors.surface} strokeWidth={2} />
              ))}
            </Svg>
          ) : null}
        </View>
        <View style={{ height: layout.axisLabelHeight, marginTop: space.xs }}>
          {width > 0
            ? labels.map((l, i) =>
                l ? (
                  <View
                    key={`${l}-${i}`}
                    style={{
                      position: 'absolute',
                      width: layout.axisLabelWidth,
                      left: x(i) - layout.axisLabelWidth / 2,
                      alignItems: 'center',
                    }}
                  >
                    <Text variant="caption" color={at === i ? 'text' : i <= progress ? 'textMuted' : 'textFaint'} weight={at === i ? 'bold' : undefined}>
                      {l}
                    </Text>
                  </View>
                ) : null,
              )
            : null}
        </View>
      </View>
    </View>
  );
}
