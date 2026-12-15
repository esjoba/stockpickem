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
}

const rowCache = new Map<string, ResearchRow[]>();
const gradeCache = new Map<string, Map<string, Grades>>();

export function researchRows(market: MarketData): ResearchRow[] {
  const hit = rowCache.get(market.asOf);
  if (hit) return hit;
  const week = trailingWeeks(market, 1)[0];
  const jan1 = `${market.asOf.slice(0, 4)}-01-01`;
  const rows = STOCKS.map((s) => {
    const series = market.series(s.symbol);
    const bars = series.bars;
    const last = bars[bars.length - 1];
    const prev = bars[bars.length - 2];
    return {
      symbol: s.symbol,
      price: last?.c ?? 0,
      dayChange: last && prev ? last.c / prev.c - 1 : 0,
      ytd: returnSince(series, jan1) ?? 0,
      lastWeek: week ? (periodReturn(series, week.days)?.ret ?? 0) : 0,
    };
  });
  rowCache.set(market.asOf, rows);
  return rows;
}

export function universeGrades(market: MarketData): Map<string, Grades> {
  const hit = gradeCache.get(market.asOf);
  if (hit) return hit;
  const grades = gradeUniverse(computeMetrics(market, STOCKS.map((s) => s.symbol)));
  gradeCache.set(market.asOf, grades);
  return grades;
}
