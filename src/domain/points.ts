/**
 * Points: how a stock's week becomes fantasy points.
 *
 * By default a stock earns one point per percent it gains (and loses one per
 * percent it falls), a bonus for finishing in the top three of its sector
 * that week, and a bigger one for the top three of the whole S&P 500. Ranks
 * are taken across the whole index, not just the stocks people started, so a
 * stock's points never depend on who else is in your league.
 *
 * League admins can change every number here.
 */
import type { MarketData } from '@/data/market/types';
import { SECTORS, STOCKS, getStock, type Sector } from '@/data/universe';

import { periodReturn } from './scoring';
import type { DateStr } from './time';

export interface ScoringSettings {
  /** Points per percentage point of return. */
  pointsPerPercent: number;
  /** Bonus for first, second, third... in the stock's own sector. */
  sectorBonus: number[];
  /** Bonus for first, second, third... across the whole S&P 500. */
  overallBonus: number[];
  /**
   * Multiplies the points from return, gains and losses alike: 2 is geared,
   * extra risky. Bonuses are not geared. Absent means 1.
   */
  gearing?: number;
  /**
   * How much of the league score comes from head-to-head wins; the rest is
   * average weekly points. 0.5 weighs them equally. Absent means 0.5.
   */
  winWeight?: number;
  /** What the week's hero stock's points are multiplied by. Absent means 2. */
  heroMultiplier?: number;
}

export const DEFAULT_SCORING: ScoringSettings = {
  pointsPerPercent: 1,
  sectorBonus: [3, 2, 1],
  overallBonus: [6, 4, 2],
  gearing: 1,
  winWeight: 0.5,
  heroMultiplier: 2,
};

/** The hero's multiplier: 2 unless the league changed it. */
export function heroMultiplier(scoring: ScoringSettings): number {
  return scoring.heroMultiplier ?? DEFAULT_SCORING.heroMultiplier!;
}

/**
 * A team's league score: wins (a tie is half) weighed against average weekly
 * points. At the default 50/50, 30 wins and 10 points a week make 20.
 */
export function leagueScore(wins: number, ties: number, averagePoints: number, scoring: ScoringSettings): number {
  const w = scoring.winWeight ?? DEFAULT_SCORING.winWeight!;
  return w * (wins + ties / 2) + (1 - w) * averagePoints;
}

/** Every stock's return in a week and where it ranked. */
export interface WeekBoard {
  returns: Map<string, number>;
  /** 1-based rank across the index. */
  overallRank: Map<string, number>;
  /** 1-based rank within the stock's sector. */
  sectorRank: Map<string, number>;
  /** Stocks with a price in the week, by sector, for "3rd of 21". */
  sectorSize: Map<Sector, number>;
}

const boards = new Map<string, WeekBoard>();

export function weekBoard(market: MarketData, days: readonly DateStr[]): WeekBoard {
  const key = `${market.id}:${days[0]}:${days.length}`;
  const hit = boards.get(key);
  if (hit) return hit;
  const returns = new Map<string, number>();
  for (const s of STOCKS) {
    const r = periodReturn(market.series(s.symbol), days);
    if (r) returns.set(s.symbol, r.ret);
  }
  // Highest return first; ties broken by ticker so ranks are stable.
  const sorted = [...returns.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const overallRank = new Map<string, number>();
  const sectorRank = new Map<string, number>();
  const sectorSize = new Map<Sector, number>();
  sorted.forEach(([symbol], i) => {
    overallRank.set(symbol, i + 1);
    const sector = getStock(symbol).sector;
    const n = (sectorSize.get(sector) ?? 0) + 1;
    sectorSize.set(sector, n);
    sectorRank.set(symbol, n);
  });
  const board = { returns, overallRank, sectorRank, sectorSize };
  boards.set(key, board);
  return board;
}

export interface StockPoints {
  symbol: string;
  ret: number;
  fromReturn: number;
  sectorBonus: number;
  overallBonus: number;
  total: number;
  overallRank: number;
  sectorRank: number;
}

export function stockPoints(board: WeekBoard, symbol: string, scoring: ScoringSettings): StockPoints | null {
  const ret = board.returns.get(symbol);
  if (ret === undefined) return null;
  const overallRank = board.overallRank.get(symbol)!;
  const sectorRank = board.sectorRank.get(symbol)!;
  const fromReturn = ret * 100 * scoring.pointsPerPercent * (scoring.gearing ?? 1);
  const sectorBonus = scoring.sectorBonus[sectorRank - 1] ?? 0;
  const overallBonus = scoring.overallBonus[overallRank - 1] ?? 0;
  return {
    symbol,
    ret,
    fromReturn,
    sectorBonus,
    overallBonus,
    total: fromReturn + sectorBonus + overallBonus,
    overallRank,
    sectorRank,
  };
}

export interface LineupPoints {
  /** Sum of the starters' points. Null before the week has a trading day. */
  total: number | null;
  /** Each starter's points; the hero's total is already multiplied. */
  parts: Array<{ symbol: string; points: StockPoints | null; hero?: boolean }>;
}

/** A stock's points as the week's hero: the total multiplied, gains and losses alike. */
export function asHero(points: StockPoints | null, scoring: ScoringSettings): StockPoints | null {
  return points ? { ...points, total: points.total * heroMultiplier(scoring) } : null;
}

/** A lineup's week: the sum of its starters, with the hero's points multiplied. */
export function lineupPoints(
  market: MarketData,
  starters: readonly string[],
  days: readonly DateStr[],
  scoring: ScoringSettings,
  hero?: string,
): LineupPoints {
  const board = weekBoard(market, days);
  const parts = starters.map((symbol) => {
    const points = stockPoints(board, symbol, scoring);
    return symbol === hero ? { symbol, points: asHero(points, scoring), hero: true } : { symbol, points };
  });
  const priced = parts.filter((p) => p.points !== null);
  const total = priced.length === 0 ? null : priced.reduce((s, p) => s + p.points!.total, 0);
  return { total, parts };
}

export type Outcome = 'win' | 'loss' | 'tie';

/** Points are compared to a hundredth; closer than that is a tie. */
export function outcome(mine: number, theirs: number): Outcome {
  const a = Math.round(mine * 100);
  const b = Math.round(theirs * 100);
  return a > b ? 'win' : a < b ? 'loss' : 'tie';
}

/**
 * A lineup's running total after each trading day of a week, as the scoreboard
 * would have shown it at each close: returns so far, and ranks so far.
 */
export function dailyTotals(
  market: MarketData,
  starters: readonly string[],
  days: readonly DateStr[],
  scoring: ScoringSettings,
  hero?: string,
): Array<number | null> {
  return days.map((_, i) => lineupPoints(market, starters, days.slice(0, i + 1), scoring, hero).total);
}

/** One row of a head-to-head: a sector, and each side's stock in it if it has one. */
export interface MatchRow {
  sector: Sector;
  left?: LineupPoints['parts'][number];
  right?: LineupPoints['parts'][number];
}

/**
 * Starters face off sector by sector, the way a fantasy matchup lines up
 * position by position. Sectors go in index order; within one the best scorer
 * meets the best scorer, and a side with fewer stocks there leaves a gap.
 */
export function pairBySector(left: LineupPoints['parts'], right: LineupPoints['parts']): MatchRow[] {
  const value = (p: LineupPoints['parts'][number]) => p.points?.total ?? -Infinity;
  const inSector = (parts: LineupPoints['parts'], s: Sector) =>
    parts.filter((p) => getStock(p.symbol).sector === s).sort((a, b) => value(b) - value(a));
  const rows: MatchRow[] = [];
  for (const sector of SECTORS) {
    const l = inSector(left, sector);
    const r = inSector(right, sector);
    for (let i = 0; i < Math.max(l.length, r.length); i++) rows.push({ sector, left: l[i], right: r[i] });
  }
  return rows;
}
