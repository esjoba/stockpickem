/** Numbers for research screens, computed once per trading day for the whole universe. */
import type { MarketData } from '@/data/market/types';
import { STOCKS } from '@/data/universe';
import { computeMetrics, gradeUniverse, trailingWeeks, type Grades } from '@/domain/grades';
import { periodReturn } from '@/domain/scoring';
import { returnSince } from '@/domain/stats';

export interface ResearchRow {
  symbol: string;
  price: number;
  dayChange: number;
  ytd: number;
  /** The latest complete scored week. */
  lastWeek: number;
  /** Shares outstanding times the last close; null when the share count is unknown. */
  marketCap: number | null;
}

const rowCache = new Map<string, ResearchRow[]>();
const gradeCache = new Map<string, Map<string, Grades>>();

export function researchRows(market: MarketData): ResearchRow[] {
  const hit = rowCache.get(market.id);
  if (hit) return hit;
  const week = trailingWeeks(market, 1)[0];
  const jan1 = `${market.asOf.slice(0, 4)}-01-01`;
  const rows = STOCKS.map((s) => {
    const series = market.series(s.symbol);
    const bars = series.bars;
    const last = bars[bars.length - 1];
    const prev = bars[bars.length - 2];
    const shares = market.shares(s.symbol);
    return {
      symbol: s.symbol,
      price: last?.c ?? 0,
      dayChange: last && prev ? last.c / prev.c - 1 : 0,
      ytd: returnSince(series, jan1) ?? 0,
      lastWeek: week ? (periodReturn(series, week.days)?.ret ?? 0) : 0,
      marketCap: shares && last ? shares * last.c : null,
    };
  });
  rowCache.set(market.id, rows);
  return rows;
}

export function universeGrades(market: MarketData): Map<string, Grades> {
  const hit = gradeCache.get(market.id);
  if (hit) return hit;
  const grades = gradeUniverse(computeMetrics(market, STOCKS));
  gradeCache.set(market.id, grades);
  return grades;
}
