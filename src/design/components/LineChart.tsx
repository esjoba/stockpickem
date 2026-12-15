import { useState } from 'react';
import { View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { colors } from '../theme';
import { layout } from '../tokens';

export interface LineChartProps {
  values: readonly number[];
  /** A second line to compare against, drawn faint and dashed. Same length as values. */
  compare?: readonly number[];
  height?: number;
  /** Called with the index under the finger or pointer, or null when released. */
  onScrub?: (index: number | null) => void;
  /** Sparkline: no fill and no scrubbing. */
  compact?: boolean;
  width?: number;
}

function pathFor(values: readonly number[], w: number, h: number, min: number, max: number): string {
  const span = max - min || 1;
  const step = values.length > 1 ? w / (values.length - 1) : 0;
  return values
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(1)},${(h - ((v - min) / span) * h).toFixed(1)}`)
    .join('');
}

/** A price line. Green when the period ends higher than it started, red when lower. */
export function LineChart({ values, compare, height = layout.chartHeight, onScrub, compact, width: fixedWidth }: LineChartProps) {
  const [measured, setMeasured] = useState(0);
  const [scrub, setScrub] = useState<number | null>(null);
  const width = fixedWidth ?? measured;
  const up = values.length < 2 || values[values.length - 1] >= values[0];
  const stroke = up ? colors.gain : colors.loss;
  const all = compare ? [...values, ...compare] : values;
  const min = Math.min(...all);
  const max = Math.max(...all);
  const pad = compact ? 2 : 8;
  const h = height - pad * 2;

  const indexAt = (e: GestureResponderEvent) => {
    if (values.length < 2 || width === 0) return null;
    const x = Math.max(0, Math.min(width, e.nativeEvent.locationX));
    return Math.round((x / width) * (values.length - 1));
  };
  const move = (e: GestureResponderEvent) => {
    const i = indexAt(e);
    setScrub(i);
    onScrub?.(i);
  };
  const end = () => {
    setScrub(null);
    onScrub?.(null);
  };

  const line = width > 0 && values.length > 1 ? pathFor(values, width, h, min, max) : '';
  const cmp = width > 0 && compare && compare.length > 1 ? pathFor(compare, width, h, min, max) : '';
  const x = scrub !== null && values.length > 1 ? (scrub / (values.length - 1)) * width : null;

  return (
    <View
      onLayout={fixedWidth ? undefined : (e: LayoutChangeEvent) => setMeasured(e.nativeEvent.layout.width)}
      style={{ height, width: fixedWidth ?? '100%' }}
      onStartShouldSetResponder={() => !compact}
      onMoveShouldSetResponder={() => !compact}
      onResponderGrant={move}
      onResponderMove={move}
      onResponderRelease={end}
      onResponderTerminate={end}
    >
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={stroke} stopOpacity={0.18} />
              <Stop offset="1" stopColor={stroke} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {cmp ? (
            <Path d={cmp} transform={`translate(0,${pad})`} stroke={colors.textFaint} strokeWidth={1.5} strokeDasharray="4 4" fill="none" />
          ) : null}
          {!compact && line ? (
            <Path d={`${line}L${width},${h}L0,${h}Z`} transform={`translate(0,${pad})`} fill="url(#fill)" />
          ) : null}
          {line ? (
            <Path d={line} transform={`translate(0,${pad})`} stroke={stroke} strokeWidth={compact ? 1.5 : 2.25} fill="none" strokeLinejoin="round" />
          ) : null}
          {x !== null ? <Line x1={x} x2={x} y1={0} y2={height} stroke={colors.textMuted} strokeWidth={1} /> : null}
        </Svg>
      ) : null}
    </View>
  );
}
