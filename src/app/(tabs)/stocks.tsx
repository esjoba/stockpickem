import { useCallback, useMemo, useState } from 'react';
import { useWindowDimensions } from 'react-native';

import { Badge, Delta, Row, Screen, Segmented, Stack, Text, layout, marketValue, price } from '@/design';
import { useGameClock } from '@/game/clock';
import { teamById, userTeam } from '@/game/league';
import { useMyTeams } from '@/game/myTeams';
import { researchRows } from '@/game/research';
import { ownersAt, rosterWeek } from '@/game/season';
import { useLeague } from '@/game/useLeague';
import { StockList, type StockColumn } from '@/features/StockList';
import { openStock } from '@/features/stock/openStock';

type Key = 'price' | 'week' | 'ytd' | 'cap' | 'owner';
type Show = 'all' | 'free' | 'taken';

/** Who owns each stock in the league of the team picked in the team picker, if it plays in one. */
function useOwners(): { league: string; owners: Map<string, { name: string; mine: boolean }> } | undefined {
  const { active } = useMyTeams();
  const view = useLeague(active?.leagueId ?? '');
  return useMemo(() => {
    if (!view || (view.openDraft && view.openDraft.status !== 'complete')) return undefined;
    // While a December week is played, with the orders waiting for it to end.
    const { ctx, phase } = view.orders ?? view;
    const me = userTeam(view.league).id;
    const owners = new Map<string, { name: string; mine: boolean }>();
    for (const [s, id] of ownersAt(ctx, rosterWeek(ctx, phase))) owners.set(s, { name: teamById(view.league, id).name, mine: id === me });
    return { league: view.league.name, owners };
  }, [view]);
}

export default function StocksScreen() {
  const { market } = useGameClock();
  const rows = useMemo(() => new Map(researchRows(market).map((r) => [r.symbol, r])), [market]);
  const own = useOwners();
  const [show, setShow] = useState<Show>('all');
  const { width } = useWindowDimensions();
  const narrow = width < layout.wideBreakpoint;
  const include = useCallback(
    (s: string) => !own || show === 'all' || (show === 'free') !== own.owners.has(s),
    [own, show],
  );
  const columns = useMemo<Array<StockColumn<Key>>>(
    () => [
      ...(own && !narrow
        ? [
            {
              key: 'owner' as const,
              label: 'Owner',
              width: layout.nameColumn,
              value: () => 0,
              // Stocks on no team sort last.
              text: (s: string) => own.owners.get(s)?.name ?? '\uffff',
              render: (s: string) => {
                const o = own.owners.get(s);
                return (
                  <Text variant="small" color={o ? (o.mine ? 'accentText' : 'text') : 'textFaint'} weight={o?.mine ? 'bold' : undefined} numberOfLines={1}>
                    {o?.name ?? 'Available'}
                  </Text>
                );
              },
            },
          ]
        : []),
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
    [rows, own, narrow],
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
        include={include}
        detail={own && narrow ? (s) => (own.owners.has(s) ? `On ${own.owners.get(s)!.name}` : 'Available') : undefined}
        extraFilter={
          own ? (
            <Segmented<Show>
              options={[
                { value: 'all', label: 'All' },
                { value: 'free', label: 'Available' },
                { value: 'taken', label: 'On a team' },
              ]}
              value={show}
              onChange={setShow}
              accessibilityLabel={`Stocks in ${own.league}`}
            />
          ) : undefined
        }
        header={
          <Stack gap="xs">
            <Row justify="between">
              <Text variant="display">Stocks</Text>
              {market.source === 'simulated' ? <Badge label="SIMULATED PRICES" tone="neutral" /> : null}
            </Row>
            <Text color="textMuted">
              {own
                ? `Every stock in the S&P 500, with who owns it in ${own.league}. Tap one to buy, sell or trade it.`
                : 'Every stock in the S&P 500. Tap one for its history, grades and seasons.'}
            </Text>
          </Stack>
        }
      />
    </Screen>
  );
}
