/**
 * Letter grades, in the spirit of a quant rating: each stock is ranked against
 * the whole S&P 500 on a few measures that matter for a weekly game, and its
 * percentile becomes a grade from A+ to F.
 */
import type { MarketData } from '@/data/market/types';

import { seasonWeeks, type SeasonWeek } from './calendar';
import { periodReturn } from './scoring';
import { stdev } from './stats';

export const GRADES = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F'] as const;
export type Grade = (typeof GRADES)[number];

export type Factor = 'edge' | 'sectorEdge' | 'volatility' | 'drawdown';

export const FACTORS: Array<{ key: Factor; label: string; explain: string }> = [
  { key: 'edge', label: 'Weekly edge', explain: 'Average weekly return above the S&P 500, last 52 weeks' },
  { key: 'sectorEdge', label: 'Sector edge', explain: 'Weekly edge ranked only against the other stocks in its sector' },
  { key: 'volatility', label: 'Volatility', explain: 'How much its weekly return swings, last 52 weeks. Low volatility grades high' },
  { key: 'drawdown', label: 'Weekly drawdown', explain: 'Its worst week in the last 52. The smaller the loss, the higher the grade' },
];

export interface StockMetrics {
  symbol: string;
  sector: string;
  /** Average weekly return minus the S&P 500's. */
  edge: number;
  /** Standard deviation of weekly returns. */
  volatility: number;
  /** The worst weekly return, zero or below. */
  drawdown: number;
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

export function computeMetrics(
  market: MarketData,
  stocks: ReadonlyArray<{ symbol: string; sector: string }>,
): StockMetrics[] {
  const weeks = trailingWeeks(market, 52);
  const bench = market.benchmark();
  const benchWeeks = weeks.map((w) => periodReturn(bench, w.days)?.ret ?? 0);
  return stocks.map(({ symbol, sector }) => {
    const series = market.series(symbol);
    const rets = weeks.map((w) => periodReturn(series, w.days)?.ret ?? 0);
    const excess = rets.map((r, i) => r - benchWeeks[i]);
    return {
      symbol,
      sector,
      edge: excess.reduce((a, b) => a + b, 0) / Math.max(1, excess.length),
      volatility: stdev(rets),
      drawdown: Math.min(0, ...rets),
    };
  });
}

export type Grades = Record<Factor, Grade>;

/** Grades from rank: the best of `group` gets A+, the worst F. `better` is larger-is-better. */
function gradeBy(group: readonly StockMetrics[], better: (m: StockMetrics) => number, set: (m: StockMetrics, g: Grade) => void) {
  const sorted = [...group].sort((a, b) => better(a) - better(b));
  sorted.forEach((m, i) => set(m, gradeFor(sorted.length > 1 ? i / (sorted.length - 1) : 1)));
}

export function gradeUniverse(metrics: readonly StockMetrics[]): Map<string, Grades> {
  const out = new Map<string, Grades>();
  for (const m of metrics) out.set(m.symbol, {} as Grades);
  const put = (key: Factor) => (m: StockMetrics, g: Grade) => {
    out.get(m.symbol)![key] = g;
  };
  gradeBy(metrics, (m) => m.edge, put('edge'));
  // Calm and shallow are graded high: these two measure risk.
  gradeBy(metrics, (m) => -m.volatility, put('volatility'));
  gradeBy(metrics, (m) => m.drawdown, put('drawdown'));
  const bySector = new Map<string, StockMetrics[]>();
  for (const m of metrics) bySector.set(m.sector, [...(bySector.get(m.sector) ?? []), m]);
  for (const group of bySector.values()) gradeBy(group, (m) => m.edge, put('sectorEdge'));
  return out;
}
