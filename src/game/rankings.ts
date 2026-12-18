/**
 * Draft rankings, the stock-market version of a fantasy cheat sheet.
 * Stocks are ranked by their average points per week in the season before the
 * draft, under the league's scoring, since that is what a starter is worth.
 */
import type { MarketData } from '@/data/market/types';
import { STOCKS } from '@/data/universe';
import { seasonWeeks, seasonYear } from '@/domain/calendar';
import { DEFAULT_SCORING, stockPoints, weekBoard, type ScoringSettings } from '@/domain/points';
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
 * Rankings for the draft before `season`, from the calendar year before the
 * one it is played in. Both seasons of a split year rank on the year before.
 */
export function draftBoard(market: MarketData, seasonId: number, scoring: ScoringSettings = DEFAULT_SCORING): BoardRow[] {
  const season = seasonYear(seasonId);
  // Once the prior season is over its numbers stop changing; until then they move with the data.
  const settled = market.asOf >= `${season}-01-01`;
  const key = `${settled ? market.source : market.id}:${season}:${JSON.stringify(scoring)}`;
  const hit = boards.get(key);
  if (hit) return hit;
  const prior = season - 1;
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
    const st = seasonStats(market, s.symbol, prior);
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
