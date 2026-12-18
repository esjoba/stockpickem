/**
 * Draft rankings, the stock-market version of a fantasy cheat sheet.
 * Stocks are ranked by their average points per week in the season before the
 * draft, under the league's scoring, since that is what a starter is worth.
 */
import type { MarketData } from '@/data/market/types';
import { STOCKS } from '@/data/universe';
import { seasonHalf, seasonLabel, seasonWeeks, seasonYear, splitSeason } from '@/domain/calendar';
import { DEFAULT_SCORING, stockPoints, weekBoard, type ScoringSettings } from '@/domain/points';
import { periodReturn } from '@/domain/scoring';
import { seasonStats } from '@/domain/stats';

import { gaussian, seeded } from '@/data/market/random';
import type { Strategy } from './league';

export interface BoardRow {
  symbol: string;
  rank: number;
  /** Calendar-year return of the season before the draft. */
  lastRet: number;
  avgWeek: number;
  /** Average points per complete week, under the league's scoring. */
  avgPoints: number;
  /** Share of weeks it beat the S&P 500. */
  beatRate: number;
}

const boards = new Map<string, BoardRow[]>();

/**
 * The stretch a draft ranks on: the calendar year before, or for the July to
 * November season of a two-season league, January to May of the same year.
 */
export function boardSeasonOf(seasonId: number): number {
  return seasonHalf(seasonId) === 2 ? splitSeason(seasonYear(seasonId), 1) : seasonYear(seasonId) - 1;
}

/** The name of the stretch a draft ranks on, for column heads: 2026, or Jan–May 2027. */
export function boardSeasonLabel(seasonId: number): string {
  return seasonLabel(boardSeasonOf(seasonId));
}

/** Rankings for the draft before `season`, from the stretch before it (see boardSeasonOf). */
export function draftBoard(market: MarketData, seasonId: number, scoring: ScoringSettings = DEFAULT_SCORING): BoardRow[] {
  const prior = boardSeasonOf(seasonId);
  const half = seasonHalf(seasonId) === 2;
  // Once the prior stretch is over its numbers stop changing; until then they move with the data.
  const settled = market.asOf >= `${seasonYear(seasonId)}-${half ? '06' : '01'}-01`;
  const key = `${settled ? market.source : market.id}:${prior}:${JSON.stringify(scoring)}`;
  const hit = boards.get(key);
  if (hit) return hit;
  const weeks = seasonWeeks(prior).filter((w) => w.days[w.days.length - 1] <= market.asOf);
  const pointSums = new Map<string, { sum: number; n: number }>();
  for (const w of weeks) {
    const board = weekBoard(market, w.days);
    for (const s of STOCKS) {
      const p = stockPoints(board, s.symbol, scoring);
      if (!p) continue;
      const acc = pointSums.get(s.symbol) ?? { sum: 0, n: 0 };
      acc.sum += p.total;
      acc.n++;
      pointSums.set(s.symbol, acc);
    }
  }
  const rows = STOCKS.map((s) => {
    const st = half ? spanStats(market, s.symbol, weeks) : seasonStats(market, s.symbol, prior);
    const acc = pointSums.get(s.symbol);
    return {
      symbol: s.symbol,
      rank: 0,
      lastRet: st?.ret ?? 0,
      avgWeek: st?.avgWeek ?? 0,
      avgPoints: acc && acc.n > 0 ? acc.sum / acc.n : 0,
      beatRate: st && st.weeks > 0 ? st.weeksBeatIndex / st.weeks : 0,
    };
  }).sort((a, b) => b.avgPoints - a.avgPoints);
  rows.forEach((r, i) => (r.rank = i + 1));
  boards.set(key, rows);
  return rows;
}

/** Return, average week and weeks beating the S&P 500 over a run of game weeks. */
function spanStats(market: MarketData, symbol: string, weeks: ReturnType<typeof seasonWeeks>) {
  const series = market.series(symbol);
  const bench = market.benchmark();
  const rets: number[] = [];
  let beat = 0;
  for (const w of weeks) {
    const r = periodReturn(series, w.days);
    if (!r || r.daysCounted !== w.days.length) continue;
    rets.push(r.ret);
    const b = periodReturn(bench, w.days);
    if (b && r.ret > b.ret) beat++;
  }
  if (rets.length === 0) return null;
  const days = weeks.flatMap((w) => w.days);
  const whole = periodReturn(series, days);
  return {
    ret: whole?.ret ?? 0,
    avgWeek: rets.reduce((a, b) => a + b, 0) / rets.length,
    weeks: rets.length,
    weeksBeatIndex: beat,
  };
}

const METRIC: Record<Strategy, (r: BoardRow) => number> = {
  momentum: (r) => r.lastRet,
  steady: (r) => r.beatRate,
  contrarian: (r) => -r.lastRet,
  balanced: (r) => r.avgPoints,
};

/** A computer manager's own cheat sheet: its style, plus a little taste of its own. */
export function strategyRanking(board: readonly BoardRow[], strategy: Strategy, seedKey: string): string[] {
  const rng = seeded(seedKey);
  const metric = METRIC[strategy];
  const sorted = [...board].sort((a, b) => metric(a) - metric(b));
  const n = Math.max(1, sorted.length - 1);
  return sorted
    .map((r, i) => ({ symbol: r.symbol, score: i / n + gaussian(rng) * 0.08 }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.symbol);
}
