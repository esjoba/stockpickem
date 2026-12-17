import { useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { FlatList, View, useWindowDimensions } from 'react-native';

import { Divider, Segmented, Stack, Text, layout, space } from '@/design';
import { STOCKS, getStock } from '@/data/universe';

import { ColumnHeads, type SortDir } from './ColumnHeads';
import { EMPTY_FILTER, StockFilters, matchesFilter, type StockFilter } from './StockFilters';
import { StockRow } from './StockRow';

export interface StockColumn<K extends string> {
  key: K;
  label: string;
  /** The number to sort by, largest first unless the head is pressed again. */
  value: (symbol: string) => number;
  render: (symbol: string) => ReactNode;
  wide?: boolean;
  /** Sort by this text, A to Z first, instead of `value`. */
  text?: (symbol: string) => string;
  /** A width other than the number columns', such as for names. */
  width?: number;
}

export interface StockListProps<K extends string> {
  columns: ReadonlyArray<StockColumn<K>>;
  /**
   * The number columns a phone can choose between, as a toggle, since it has
   * room for one. The first is the default sort. Wider screens show every column.
   */
  sorts: ReadonlyArray<{ value: K; label: string }>;
  onPress: (symbol: string) => void;
  /** Leave stocks out, such as ones already drafted. */
  include?: (symbol: string) => boolean;
  /** Line under the name, such as who owns the stock. */
  detail?: (symbol: string) => string | undefined;
  muted?: (symbol: string) => boolean;
  /** Content after the numbers, such as a draft button. */
  trailing?: (symbol: string) => ReactNode;
  /** Width kept for `trailing`; row action buttons by default. */
  trailingWidth?: number;
  /** Shown above the filters. */
  header?: ReactElement;
  /** Extra filter toggle under the search, such as available only. */
  extraFilter?: ReactElement;
}

function colWidth(c: { wide?: boolean; width?: number }): number {
  return c.width ?? (c.wide ? layout.wideNumberColumn : layout.numberColumn);
}

/** A searchable, filterable, sortable list of S&P 500 stocks. */
export function StockList<K extends string>({
  columns,
  sorts,
  onPress,
  include,
  detail,
  muted,
  trailing,
  trailingWidth = layout.rowActions,
  header,
  extraFilter,
}: StockListProps<K>) {
  const [filter, setFilter] = useState<StockFilter>(EMPTY_FILTER);
  // Sorting by a number starts high to low; by name, A to Z. Pressing the
  // sorted column's head again turns it around.
  const [sort, setSort] = useState<{ key: K | 'name'; dir: SortDir }>({ key: sorts[0].value, dir: 'desc' });
  const sortColumn = sort.key === 'name' ? undefined : columns.find((c) => c.key === sort.key);
  const pressHead = (key: K | 'name') =>
    setSort((cur) =>
      cur.key === key
        ? { key, dir: cur.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'name' || columns.find((c) => c.key === key)?.text ? 'asc' : 'desc' },
    );
  // On a phone there is room for one number: the one picked in the toggle.
  const [phoneColumn, setPhoneColumn] = useState<K>(sorts[0].value);
  const { width } = useWindowDimensions();
  const narrow = width < layout.wideBreakpoint;
  const shown = narrow ? columns.filter((c) => c.key === phoneColumn) : columns;

  const data = useMemo(() => {
    const sign = sort.dir === 'asc' ? 1 : -1;
    const text = sortColumn ? sortColumn.text : (s: string) => getStock(s).name;
    const by = text
      ? (a: string, b: string) => sign * text(a).localeCompare(text(b))
      : (a: string, b: string) => sign * (sortColumn!.value(a) - sortColumn!.value(b));
    return STOCKS.map((s) => s.symbol)
      .filter((s) => (include ? include(s) : true) && matchesFilter(s, filter))
      .sort(by);
  }, [filter, include, sortColumn, sort.dir]);

  return (
    // The list spans the whole width so the wheel scrolls it anywhere on a wide
    // screen; its content keeps to the centred column.
    <View style={{ flex: 1 }}>
      <FlatList
        data={data}
        keyExtractor={(s) => s}
        initialNumToRender={20}
        windowSize={7}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{
          width: '100%',
          maxWidth: layout.maxContentWidth,
          alignSelf: 'center',
          paddingHorizontal: layout.gutter,
          paddingBottom: space.xxxl,
        }}
        ItemSeparatorComponent={Divider}
        ListHeaderComponent={
          <Stack gap="md" paddingY="lg">
            {header}
            <StockFilters value={filter} onChange={setFilter} />
            {narrow || extraFilter ? (
              <Stack direction="row" gap="sm" wrap align="center">
                {narrow ? (
                  <Segmented
                    options={sorts}
                    value={phoneColumn}
                    onChange={(k) => {
                      setPhoneColumn(k);
                      setSort({ key: k, dir: 'desc' });
                    }}
                    accessibilityLabel="Number to show"
                  />
                ) : null}
                {extraFilter}
              </Stack>
            ) : null}
            <ColumnHeads
              label={{
                label: `Company (${data.length})`,
                onPress: () => pressHead('name'),
                sorted: sort.key === 'name' ? sort.dir : undefined,
              }}
              trailingWidth={trailing ? trailingWidth : 0}
              columns={shown.map((c) => ({
                label: c.label,
                width: colWidth(c),
                onPress: () => pressHead(c.key),
                sorted: sort.key === c.key ? sort.dir : undefined,
              }))}
            />
          </Stack>
        }
        ListEmptyComponent={
          <Text color="textMuted" align="center">
            No stocks match.
          </Text>
        }
        renderItem={({ item }) => (
          <StockRow
            symbol={item}
            onPress={() => onPress(item)}
            detail={detail?.(item)}
            muted={muted?.(item)}
            right={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                {shown.map((c) => (
                  <Stack key={c.key} width={colWidth(c)} align="end">
                    {c.render(item)}
                  </Stack>
                ))}
                {trailing ? <View style={{ width: trailingWidth, alignItems: 'flex-end' }}>{trailing(item)}</View> : null}
              </View>
            }
          />
        )}
      />
    </View>
  );
}
