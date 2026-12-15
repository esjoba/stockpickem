/**
 * How a week is scored.
 *
 * A stock's week return runs from the open of the week's first trading day to
 * the close of its last. Starting from Monday's open, not Friday's close, means
 * weekend news that moves a stock before lock cannot be picked up for free.
 *
 * A lineup's return is the plain average of its starters: every starter
 * carries the same weight, as if each held the same amount of money.
 */
import type { MarketData, PriceSeries } from '@/data/market/types';

import type { DateStr } from './time';

export interface PeriodReturn {
  ret: number;
  startPrice: number;
  lastPrice: number;
  /** Trading days with a price so far. Fewer than the week's days while it is live. */
  daysCounted: number;
}

export function periodReturn(series: PriceSeries, days: readonly DateStr[]): PeriodReturn | null {
  let first: number | undefined;
  let last: number | undefined;
  let counted = 0;
  for (const d of days) {
    const i = series.index.get(d);
    if (i === undefined) continue;
    const bar = series.bars[i];
    if (first === undefined) first = bar.o;
    last = bar.c;
    counted++;
  }
  if (first === undefined || last === undefined) return null;
  return { ret: last / first - 1, startPrice: first, lastPrice: last, daysCounted: counted };
}

export interface LineupScore {
  /** Average of the starters with a price. Null before the week has a trading day. */
  total: number | null;
  parts: Array<{ symbol: string; ret: number | null }>;
}

export function lineupScore(
  market: MarketData,
  starters: readonly string[],
  days: readonly DateStr[],
): LineupScore {
  const parts = starters.map((symbol) => ({
    symbol,
    ret: periodReturn(market.series(symbol), days)?.ret ?? null,
  }));
  const priced = parts.filter((p) => p.ret !== null) as Array<{ symbol: string; ret: number }>;
  const total = priced.length === 0 ? null : priced.reduce((s, p) => s + p.ret, 0) / priced.length;
  return { total, parts };
}

export type Outcome = 'win' | 'loss' | 'tie';

/** Returns are compared to a hundredth of a percent; closer than that is a tie. */
export function outcome(mine: number, theirs: number): Outcome {
  const a = Math.round(mine * 10_000);
  const b = Math.round(theirs * 10_000);
  return a > b ? 'win' : a < b ? 'loss' : 'tie';
}
