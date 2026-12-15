/**
 * Draft rankings, the stock-market version of a fantasy cheat sheet.
 * Stocks are ranked by their average scored week in the season before the
 * draft, since a weekly return is exactly what a starter is worth.
 */
import type { MarketData } from '@/data/market/types';
import { STOCKS } from '@/data/universe';
import { seasonStats } from '@/domain/stats';

import { gaussian, seeded } from '@/data/market/random';
import type { Strategy } from './league';

export interface BoardRow {
  symbol: string;
  rank: number;
  /** Calendar-year return of the season before the draft. */
  lastRet: number;
  avgWeek: number;
  /** Share of weeks it beat the S&P 500. */
  beatRate: number;
}

const boards = new Map<string, BoardRow[]>();

/** Rankings for the draft before `season`, from the season before it. */
export function draftBoard(market: MarketData, season: number): BoardRow[] {
  // Once the prior season is over its numbers stop changing; until then they move with the data.
  const settled = market.asOf >= `${season}-01-01`;
  const key = settled ? `${market.source}:${season}` : `${market.id}:${season}`;
  const hit = boards.get(key);
  if (hit) return hit;
  const prior = season - 1;
  const rows = STOCKS.map((s) => {
    const st = seasonStats(market, s.symbol, prior);
    return {
      symbol: s.symbol,
      rank: 0,
      lastRet: st?.ret ?? 0,
      avgWeek: st?.avgWeek ?? 0,
      beatRate: st && st.weeks > 0 ? st.weeksBeatIndex / st.weeks : 0,
    };
  }).sort((a, b) => b.avgWeek - a.avgWeek);
  rows.forEach((r, i) => (r.rank = i + 1));
  boards.set(key, rows);
  return rows;
}

const METRIC: Record<Strategy, (r: BoardRow) => number> = {
  momentum: (r) => r.lastRet,
  steady: (r) => r.beatRate,
  contrarian: (r) => -r.lastRet,
  balanced: (r) => r.avgWeek,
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
