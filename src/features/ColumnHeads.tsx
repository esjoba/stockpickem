import { Pressable } from 'react-native';

import { Icon, Row, Stack, Text, motion, space } from '@/design';

export type SortDir = 'asc' | 'desc';

export interface ColumnHead {
  label: string;
  width?: number;
  /** Makes the head a sort button. */
  onPress?: () => void;
  /** The direction the list is sorted by this column, if it is. */
  sorted?: SortDir;
}

function Head({ head, align }: { head: ColumnHead; align: 'start' | 'end' }) {
  const text = (
    <Row gap="xxs">
      {/* One line: a sorted head's arrow may reach into the gap before it rather than wrap. */}
      <Text variant="caption" color={head.sorted ? 'text' : 'textFaint'} weight={head.sorted ? 'bold' : undefined} numberOfLines={1}>
        {head.label}
      </Text>
      {head.sorted ? <Icon name={head.sorted === 'asc' ? 'arrowUp' : 'arrowDown'} size="sm" color="text" /> : null}
    </Row>
  );
  const body = head.onPress ? (
    <Pressable
      onPress={head.onPress}
      hitSlop={space.xs}
      accessibilityRole="button"
      accessibilityLabel={`Sort by ${head.label}`}
      accessibilityState={{ selected: !!head.sorted }}
      style={({ pressed }) => ({ opacity: pressed ? motion.pressedOpacity : 1 })}
    >
      {text}
    </Pressable>
  ) : (
    text
  );
  return head.width === undefined ? (
    <Stack flex align={align}>
      {body}
    </Stack>
  ) : (
    <Stack width={head.width} align={align}>
      {body}
    </Stack>
  );
}

/** Small labels over the number columns of a list. Pressable ones sort it. */
export function ColumnHeads({
  label,
  columns,
  trailingWidth = 0,
}: {
  label: string | ColumnHead;
  columns: ColumnHead[];
  trailingWidth?: number;
}) {
  return (
    <Row gap="md">
      <Head head={typeof label === 'string' ? { label } : { ...label, width: undefined }} align="start" />
      {columns.map((c) => (
        <Head key={c.label} head={c} align="end" />
      ))}
      {trailingWidth > 0 ? <Stack width={trailingWidth} /> : null}
    </Row>
  );
}
