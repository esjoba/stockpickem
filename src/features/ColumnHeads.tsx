import { Row, Stack, Text } from '@/design';

/** Small labels over the number columns of a list. */
export function ColumnHeads({ label, columns, trailingWidth = 0 }: { label: string; columns: Array<{ label: string; width: number }>; trailingWidth?: number }) {
  return (
    <Row gap="md">
      <Stack flex>
        <Text variant="caption" color="textFaint">
          {label}
        </Text>
      </Stack>
      {columns.map((c) => (
        <Stack key={c.label} width={c.width} align="end">
          <Text variant="caption" color="textFaint">
            {c.label}
          </Text>
        </Stack>
      ))}
      {trailingWidth > 0 ? <Stack width={trailingWidth} /> : null}
    </Row>
  );
}
