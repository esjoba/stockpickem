import { useMemo } from 'react';

import { Badge, Delta, Row, Screen, Stack, Text, marketValue, price } from '@/design';
import { useGameClock } from '@/game/clock';
import { researchRows } from '@/game/research';
import { StockList, type StockColumn } from '@/features/StockList';
import { openStock } from '@/features/stock/openStock';

type Key = 'price' | 'week' | 'ytd' | 'cap';

export default function StocksScreen() {
  const { market } = useGameClock();
  const rows = useMemo(() => new Map(researchRows(market).map((r) => [r.symbol, r])), [market]);
  const columns = useMemo<Array<StockColumn<Key>>>(
    () => [
      {
        key: 'price',
        label: 'Price',
        wide: true,
        value: (s) => rows.get(s)!.price,
        render: (s) => (
          <Stack align="end" gap="xxs">
            <Text variant="label" tabular>
              {price(rows.get(s)!.price)}
            </Text>
            <Delta value={rows.get(s)!.dayChange} variant="caption" />
          </Stack>
        ),
      },
      { key: 'week', label: 'Last week', value: (s) => rows.get(s)!.lastWeek, render: (s) => <Delta value={rows.get(s)!.lastWeek} /> },
      { key: 'ytd', label: 'This year', value: (s) => rows.get(s)!.ytd, render: (s) => <Delta value={rows.get(s)!.ytd} digits={1} /> },
      {
        key: 'cap',
        label: 'Market cap',
        wide: true,
        // Unknown values sort below every known one.
        value: (s) => rows.get(s)!.marketCap ?? -1,
        render: (s) => (
          <Text variant="label" tabular color={rows.get(s)!.marketCap === null ? 'textFaint' : 'text'}>
            {marketValue(rows.get(s)!.marketCap)}
          </Text>
        ),
      },
    ],
    [rows],
  );
  return (
    <Screen scroll={false}>
      <StockList
        columns={columns}
        sorts={[
          { value: 'week', label: 'Last week' },
          { value: 'ytd', label: 'This year' },
          { value: 'price', label: 'Price' },
          { value: 'cap', label: 'Market cap' },
        ]}
        onPress={(s) => openStock(s)}
        header={
          <Stack gap="xs">
            <Row justify="between">
              <Text variant="display">Stocks</Text>
              {market.source === 'simulated' ? <Badge label="SIMULATED PRICES" tone="neutral" /> : null}
            </Row>
            <Text color="textMuted">Every stock in the S&P 500. Tap one for its history, grades and seasons.</Text>
          </Stack>
        }
      />
    </Screen>
  );
}
