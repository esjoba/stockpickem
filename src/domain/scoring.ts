/**
 * How a week is scored.
 *
 * A stock's week return runs from the open of the week's first trading day to
 * the close of its last. Starting from Monday's open, not Friday's close, means
 * weekend news that moves a stock before lock cannot be picked up for free.
 *
 * How returns become points is in points.ts.
 */
import type { PriceSeries } from '@/data/market/types';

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
