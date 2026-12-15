/**
 * Letter grades, in the spirit of a quant rating: each stock is ranked against
 * the whole S&P 500 on a few measures that matter for a weekly game, and its
 * percentile becomes a grade from A+ to F.
 */
import type { MarketData } from '@/data/market/types';

import { seasonWeeks, type SeasonWeek } from './calendar';
import { periodReturn } from './scoring';
import { maxDrawdown, returnSince, stdev } from './stats';
import { addDays } from './time';

export const GRADES = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F'] as const;
export type Grade = (typeof GRADES)[number];

export type Factor = 'edge' | 'momentum' | 'consistency' | 'steadiness' | 'resilience';

export const FACTORS: Array<{ key: Factor; label: string; explain: string }> = [
  { key: 'edge', label: 'Weekly edge', explain: 'Average weekly return above the S&P 500, last 52 weeks' },
  { key: 'momentum', label: 'Momentum', explain: 'Price return over the last six months' },
  { key: 'consistency', label: 'Consistency', explain: 'Share of the last 52 weeks it beat the S&P 500' },
  { key: 'steadiness', label: 'Steadiness', explain: 'How little its weekly return swings. Calm is graded high' },
  { key: 'resilience', label: 'Resilience', explain: 'Smallest fall from a high over the last year' },
];

export interface StockMetrics {
  symbol: string;
  edge: number;
  momentum: number;
  consistency: number;
  steadiness: number;
  resilience: number;
}

export function gradeFor(percentile: number): Grade {
  const i = Math.min(GRADES.length - 1, Math.floor((1 - percentile) * GRADES.length));
  return GRADES[Math.max(0, i)];
}

/** The last `n` scored weeks that are complete on the data's last day. */
export function trailingWeeks(market: MarketData, n: number): SeasonWeek[] {
  const year = Number(market.asOf.slice(0, 4));
  const weeks = [...seasonWeeks(year - 1), ...seasonWeeks(year)].filter(
    (w) => w.days[w.days.length - 1] <= market.asOf,
  );
  return weeks.slice(-n);
}

export function computeMetrics(market: MarketData, symbols: readonly string[]): StockMetrics[] {
  const weeks = trailingWeeks(market, 52);
  const bench = market.benchmark();
  const benchWeeks = weeks.map((w) => periodReturn(bench, w.days)?.ret ?? 0);
  const sixMonthsAgo = addDays(market.asOf, -182);
  const yearAgo = addDays(market.asOf, -365);
  return symbols.map((symbol) => {
    const series = market.series(symbol);
    const rets = weeks.map((w) => periodReturn(series, w.days)?.ret ?? 0);
    const excess = rets.map((r, i) => r - benchWeeks[i]);
    const closes = series.bars.filter((b) => b.d >= yearAgo).map((b) => b.c);
    return {
      symbol,
      edge: excess.reduce((a, b) => a + b, 0) / Math.max(1, excess.length),
      momentum: returnSince(series, sixMonthsAgo) ?? 0,
      consistency: excess.filter((x) => x > 0).length / Math.max(1, excess.length),
      steadiness: -stdev(rets),
      resilience: maxDrawdown(closes),
    };
  });
}

export type Grades = Record<Factor, Grade>;

export function gradeUniverse(metrics: readonly StockMetrics[]): Map<string, Grades> {
  const out = new Map<string, Grades>();
  for (const m of metrics) out.set(m.symbol, {} as Grades);
  for (const { key } of FACTORS) {
    const sorted = [...metrics].sort((a, b) => a[key] - b[key]);
    sorted.forEach((m, i) => {
      out.get(m.symbol)![key] = gradeFor(sorted.length > 1 ? i / (sorted.length - 1) : 1);
    });
  }
  return out;
}
