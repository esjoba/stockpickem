import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { MONTH_NAMES } from '../format';
import { colors } from '../theme';
import { layout, motion, radius, space } from '../tokens';
import { Icon } from './Icon';
import { Text } from './Text';

export interface CalendarWeek {
  week: number;
  /** The week's Monday, YYYY-MM-DD. */
  monday: string;
}

export interface WeekCalendarProps {
  /** The weeks that can be picked, in order. */
  weeks: readonly CalendarWeek[];
  from: number;
  to: number;
  onChange: (from: number, to: number) => void;
}

const DAY = 86_400_000;
const HEADS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function utc(d: string): number {
  return Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
}

function iso(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

/** The Monday on or before a date. */
function mondayOf(t: number): number {
  const wd = (new Date(t).getUTCDay() + 6) % 7;
  return t - wd * DAY;
}

/**
 * A month calendar where tapping any day picks its whole week. The first tap
 * starts a range and the second ends it; weeks that can't be picked are faint.
 */
export function WeekCalendar({ weeks, from, to, onChange }: WeekCalendarProps) {
  const byMonday = new Map(weeks.map((w) => [w.monday, w.week]));
  const mondayOfWeek = new Map(weeks.map((w) => [w.week, w.monday]));
  const shownAt = mondayOfWeek.get(to) ?? weeks[weeks.length - 1]?.monday ?? iso(Date.now());
  const [month, setMonth] = useState(() => ({ y: Number(shownAt.slice(0, 4)), m: Number(shownAt.slice(5, 7)) - 1 }));
  // Set after a first tap, until the second tap ends the range.
  const [anchor, setAnchor] = useState<number | null>(null);

  const first = weeks[0]?.monday;
  const last = weeks[weeks.length - 1]?.monday;
  const start = Date.UTC(month.y, month.m, 1);
  const end = Date.UTC(month.y, month.m + 1, 0);
  const canBack = !!first && start > utc(first);
  const canForward = !!last && end < utc(last);
  const step = (n: number) => setMonth(({ y, m }) => ({ y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12 }));

  const rows: number[] = [];
  for (let t = mondayOf(start); t <= end; t += 7 * DAY) rows.push(t);

  const tap = (week: number) => {
    if (anchor === null) {
      setAnchor(week);
      onChange(week, week);
    } else {
      onChange(Math.min(anchor, week), Math.max(anchor, week));
      setAnchor(null);
    }
  };

  const arrow = (name: 'chevronLeft' | 'chevronRight', enabled: boolean, onPress: () => void, label: string) => (
    <Pressable
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: layout.hitTarget,
        height: layout.hitTarget,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: !enabled ? layout.disabledOpacity : pressed ? motion.pressedOpacity : 1,
      })}
    >
      <Icon name={name} />
    </Pressable>
  );

  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {arrow('chevronLeft', canBack, () => step(-1), 'Previous month')}
        <Text variant="heading">{`${MONTH_NAMES[month.m]} ${month.y}`}</Text>
        {arrow('chevronRight', canForward, () => step(1), 'Next month')}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {HEADS.map((h, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center' }}>
            <Text variant="caption" color="textFaint">
              {h}
            </Text>
          </View>
        ))}
      </View>
      {rows.map((monday) => {
        const week = byMonday.get(iso(monday));
        const inRange = week !== undefined && week >= from && week <= to;
        const edge = week !== undefined && (week === from || week === to);
        return (
          <Pressable
            key={monday}
            onPress={week !== undefined ? () => tap(week) : undefined}
            disabled={week === undefined}
            accessibilityRole="button"
            accessibilityLabel={week !== undefined ? `Week ${week}` : undefined}
            accessibilityState={{ selected: inRange, disabled: week === undefined }}
            style={({ pressed }) => ({
              flexDirection: 'row',
              minHeight: layout.hitTarget - space.sm,
              alignItems: 'center',
              borderRadius: radius.full,
              backgroundColor: edge ? colors.accent : inRange ? colors.accentWash : 'transparent',
              opacity: pressed ? motion.pressedOpacity : 1,
            })}
          >
            {HEADS.map((_, i) => {
              const t = monday + i * DAY;
              const inMonth = t >= start && t <= end;
              return (
                <View key={i} style={{ flex: 1, alignItems: 'center' }}>
                  <Text
                    variant="label"
                    tabular
                    color={edge ? 'onAccent' : week === undefined ? 'textFaint' : inMonth ? 'text' : 'textMuted'}
                  >
                    {inMonth ? String(new Date(t).getUTCDate()) : ''}
                  </Text>
                </View>
              );
            })}
          </Pressable>
        );
      })}
      <Text variant="caption" color="textMuted">
        {anchor === null ? 'Tap a day to pick its week. Tap another to make it a range.' : 'Now tap the last week of the range.'}
      </Text>
    </View>
  );
}
