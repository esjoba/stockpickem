import { useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { FlatList, View, useWindowDimensions } from 'react-native';

import { Divider, PageColumn, Segmented, Stack, Text, layout, space } from '@/design';
import { STOCKS } from '@/data/universe';

import { ColumnHeads } from './ColumnHeads';
import { EMPTY_FILTER, StockFilters, matchesFilter, type StockFilter } from './StockFilters';
import { StockRow } from './StockRow';

export interface StockColumn<K extends string> {
  key: K;
  label: string;
  /** The number to sort by, largest first. */
  value: (symbol: string) => number;
  render: (symbol: string) => ReactNode;
  wide?: boolean;
}

export interface StockListProps<K extends string> {
  columns: ReadonlyArray<StockColumn<K>>;
  /** Sort options shown as a toggle; the first is the default. */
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
  const [sort, setSort] = useState<K>(sorts[0].value);
  const sortColumn = columns.find((c) => c.key === sort) ?? columns[0];
  // On a phone there is room for one number: show the one the list is sorted by.
  const { width } = useWindowDimensions();
  const shown = width < layout.wideBreakpoint ? [sortColumn] : columns;

  const data = useMemo(
    () =>
      STOCKS.map((s) => s.symbol)
        .filter((s) => (include ? include(s) : true) && matchesFilter(s, filter))
        .sort((a, b) => sortColumn.value(b) - sortColumn.value(a)),
    [filter, include, sortColumn],
  );

  return (
    <PageColumn fill flush>
      <FlatList
        data={data}
        keyExtractor={(s) => s}
        initialNumToRender={20}
        windowSize={7}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: layout.gutter, paddingBottom: space.xxxl }}
        ItemSeparatorComponent={Divider}
        ListHeaderComponent={
          <Stack gap="md" paddingY="lg">
            {header}
            <StockFilters value={filter} onChange={setFilter} />
            <Stack direction="row" gap="sm" wrap align="center">
              <Segmented options={sorts} value={sort} onChange={setSort} accessibilityLabel="Sort by" />
              {extraFilter}
            </Stack>
            <ColumnHeads
              label={`${data.length} stocks`}
              trailingWidth={trailing ? trailingWidth : 0}
              columns={shown.map((c) => ({ label: c.label, width: c.wide ? layout.wideNumberColumn : layout.numberColumn }))}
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
                  <Stack key={c.key} width={c.wide ? layout.wideNumberColumn : layout.numberColumn} align="end">
                    {c.render(item)}
                  </Stack>
                ))}
                {trailing ? <View style={{ width: trailingWidth, alignItems: 'flex-end' }}>{trailing(item)}</View> : null}
              </View>
            }
          />
        )}
      />
    </PageColumn>
  );
}
