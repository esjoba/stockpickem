import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { colors } from '../theme';
import { elevation, layout, motion, radius, space } from '../tokens';
import { Chip } from './Chip';
import { Icon } from './Icon';
import { Text } from './Text';

export interface WeekRef {
  season: number;
  week: number;
}

export interface WeekPickerProps {
  /** Every week that can be shown, by season, oldest season first. */
  options: ReadonlyArray<{ season: number; weeks: readonly number[]; /** The season's name, if not its number. */ label?: string }>;
  value: WeekRef;
  onChange: (value: WeekRef) => void;
  /** The week being played now, outlined in the grid. */
  current?: WeekRef;
  /** A short name for a week, such as "Semifinal"; shown under the trigger. */
  describe?: (value: WeekRef) => string | undefined;
}

const same = (a?: WeekRef, b?: WeekRef) => !!a && !!b && a.season === b.season && a.week === b.week;

/** Steps week by week with arrows, or opens a grid of every week in every season to jump to. */
export function WeekPicker({ options, value, onChange, current, describe }: WeekPickerProps) {
  const [open, setOpen] = useState(false);
  const [season, setSeason] = useState(value.season);
  const flat = options.flatMap((o) => o.weeks.map((week) => ({ season: o.season, week })));
  const i = flat.findIndex((w) => same(w, value));
  const prev = i > 0 ? flat[i - 1] : undefined;
  const next = i >= 0 && i < flat.length - 1 ? flat[i + 1] : undefined;
  const weeks = options.find((o) => o.season === season)?.weeks ?? [];
  const nameOf = (id: number) => options.find((o) => o.season === id)?.label ?? String(id);
  const note = describe?.(value);

  const show = () => {
    setSeason(value.season);
    setOpen(true);
  };
  const choose = (w: WeekRef) => {
    setOpen(false);
    onChange(w);
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Step icon="chevronLeft" label="Previous week" target={prev} onPress={onChange} />
      <Pressable
        onPress={show}
        accessibilityRole="button"
        accessibilityLabel={`Week ${value.week}, ${nameOf(value.season)} season. Pick another week`}
        hitSlop={space.sm}
        style={({ pressed }) => ({ alignItems: 'center', gap: space.xxs, opacity: pressed ? motion.pressedOpacity : 1 })}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          <Text variant="heading">{`Week ${value.week}`}</Text>
          <Icon name="chevronDown" size="sm" color="textMuted" />
        </View>
        <Text variant="caption" color="textMuted">
          {note ? `${note}, ${nameOf(value.season)} season` : `${nameOf(value.season)} season`}
        </Text>
      </Pressable>
      <Step icon="chevronRight" label="Next week" target={next} onPress={onChange} />

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          onPress={() => setOpen(false)}
          accessibilityLabel="Close"
          style={{ flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: layout.gutter }}
        >
          <Pressable
            onPress={() => undefined}
            accessibilityRole="none"
            aria-modal
            role="dialog"
            style={{
              width: '100%',
              maxWidth: layout.dialogWidth,
              backgroundColor: colors.surface,
              borderRadius: radius.lg,
              padding: space.xl,
              gap: space.lg,
              ...elevation.float,
            }}
          >
            <Text variant="title" role="heading">
              Pick a week
            </Text>
            {options.length > 1 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {options.map((o) => (
                  <Chip key={o.season} label={o.label ?? `${o.season}`} selected={o.season === season} onPress={() => setSeason(o.season)} />
                ))}
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {weeks.map((week) => {
                const w = { season, week };
                const selected = same(w, value);
                const now = same(w, current);
                return (
                  <Pressable
                    key={week}
                    onPress={() => choose(w)}
                    accessibilityRole="button"
                    accessibilityLabel={`Week ${week}${now ? ', this week' : ''}`}
                    accessibilityState={{ selected }}
                    style={({ pressed }) => ({
                      width: layout.weekChip,
                      height: layout.hitTarget,
                      borderRadius: radius.md,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: selected ? colors.inverse : colors.sunken,
                      borderWidth: now ? layout.borderStrong : 0,
                      borderColor: colors.accent,
                      opacity: pressed ? motion.pressedOpacity : 1,
                    })}
                  >
                    <Text variant="label" color={selected ? 'onInverse' : 'text'} tabular>
                      {`${week}`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {current ? (
              <Text variant="caption" color="textMuted">
                The outlined week is the one being played now.
              </Text>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function Step({ icon, label, target, onPress }: { icon: 'chevronLeft' | 'chevronRight'; label: string; target?: WeekRef; onPress: (w: WeekRef) => void }) {
  const disabled = !target;
  return (
    <Pressable
      onPress={target ? () => onPress(target) : undefined}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={space.sm}
      style={({ pressed }) => ({ opacity: disabled ? layout.disabledOpacity : pressed ? motion.pressedOpacity : 1, padding: space.sm })}
    >
      <Icon name={icon} />
    </Pressable>
  );
}
