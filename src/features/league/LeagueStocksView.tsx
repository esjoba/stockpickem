import { useCallback, useMemo, useState } from 'react';

import { Delta, Points, Segmented } from '@/design';
import { seasonYear } from '@/domain/calendar';
import { teamById } from '@/game/league';
import { draftBoard } from '@/game/rankings';
import { researchRows } from '@/game/research';
import { ownersAt, rosterWeek } from '@/game/season';
import type { LeagueView } from '@/game/useLeague';
import { StockList, type StockColumn } from '@/features/StockList';
import { openStock } from '@/features/stock/openStock';

type Key = 'week' | 'ytd' | 'avg';
type Show = 'all' | 'free';

/** Every stock with who owns it in this league. */
export function LeagueStocksView({ view }: { view: LeagueView }) {
  const { league, ctx, market, phase } = view;
  const [show, setShow] = useState<Show>('all');
  const owner = useMemo(() => {
    const map = new Map<string, string>();
    for (const [s, teamId] of ownersAt(ctx, rosterWeek(ctx, phase))) map.set(s, teamById(league, teamId).name);
    return map;
  }, [ctx, league, phase]);
  const rows = useMemo(() => new Map(researchRows(market).map((r) => [r.symbol, r])), [market]);
  const board = useMemo(() => new Map(draftBoard(market, ctx.season).map((r) => [r.symbol, r])), [market, ctx.season]);

  const columns = useMemo<Array<StockColumn<Key>>>(
    () => [
      { key: 'week', label: 'Last week', value: (s) => rows.get(s)!.lastWeek, render: (s) => <Delta value={rows.get(s)!.lastWeek} /> },
      {
        key: 'avg',
        label: `Pts/wk ${seasonYear(ctx.season) - 1}`,
        wide: true,
        value: (s) => board.get(s)!.avgPoints,
        render: (s) => <Points value={board.get(s)!.avgPoints} />,
      },
      { key: 'ytd', label: 'This year', value: (s) => rows.get(s)!.ytd, render: (s) => <Delta value={rows.get(s)!.ytd} digits={1} /> },
    ],
    [rows, board, ctx.season],
  );
  const include = useCallback((s: string) => show === 'all' || !owner.has(s), [show, owner]);

  return (
    <StockList
      columns={columns}
      sorts={[
        { value: 'week', label: 'Last week' },
        { value: 'avg', label: 'Avg week' },
        { value: 'ytd', label: 'This year' },
      ]}
      include={include}
      detail={(s) => (owner.has(s) ? `On ${owner.get(s)}` : 'Not on a team')}
      onPress={(s) => openStock(s, `league=${league.id}`)}
      extraFilter={
        <Segmented<Show>
          options={[
            { value: 'all', label: 'All' },
            { value: 'free', label: 'Not on a team' },
          ]}
          value={show}
          onChange={setShow}
          accessibilityLabel="Show"
        />
      }
    />
  );
}
