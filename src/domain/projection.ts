/**
 * Projections: how a head-to-head is likely to end, from how its two lineups
 * scored in the weeks before it.
 *
 * Each lineup is replayed over the last year of complete weeks, starter by
 * starter with its hero, which gives a mean weekly score and a standard
 * deviation. The mean is the projected score; mean ± 2 standard deviations is
 * the range about 95% of weeks land in. The win probability uses the same
 * weeks for the difference between the two lineups, so stocks both teams lean
 * on (one market, shared sectors) move together rather than being counted as
 * independent.
 *
 * While a week is live, the days already played are known: the projection is
 * the score so far plus the mean scaled to the days left, and the spread
 * shrinks with the square root of the days left.
 */
import type { MarketData } from '@/data/market/types';

import { seasonWeeks, type SeasonWeek } from './calendar';
import { lineupPoints, type ScoringSettings } from './points';
import { stdev } from './stats';
import type { DateStr } from './time';

/** How many complete weeks before the game a projection looks back on. */
export const PROJECTION_WEEKS = 52;

/** The complete scored weeks before `day`, at most `n` of them, oldest first. */
export function weeksBefore(market: MarketData, day: DateStr, n = PROJECTION_WEEKS): SeasonWeek[] {
  const year = Number(day.slice(0, 4));
  const weeks = [...seasonWeeks(year - 1), ...seasonWeeks(year)].filter(
    (w) => w.days[w.days.length - 1] < day && w.days[w.days.length - 1] <= market.asOf,
  );
  return weeks.slice(-n);
}

export interface Lineup {
  starters: readonly string[];
  hero?: string;
}

/** A lineup's points in each of `weeks`, hero included. */
export function lineupHistory(market: MarketData, lineup: Lineup, weeks: readonly SeasonWeek[], scoring: ScoringSettings): number[] {
  return weeks.map((w) => lineupPoints(market, lineup.starters, w.days, scoring, lineup.hero).total ?? 0);
}

export interface Projection {
  /** Expected points at the week's end. */
  mean: number;
  /** About 95% of weeks end between these. */
  low: number;
  high: number;
}

export interface MatchProjection {
  mine: Projection;
  theirs: Projection;
  /** Chance the first lineup outscores the second, 0 to 1. A tie counts as half. */
  winChance: number;
}

/** The standard normal cumulative distribution (Abramowitz and Stegun 7.1.26). */
export function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

function mean(xs: readonly number[]): number {
  return xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length;
}

/**
 * Projects a game from both lineups' past weeks. `soFar` is each side's score
 * with `left` of the week's trading days still to play, as a share from 1
 * (none played) to 0 (all played); left out, the week has not started.
 */
export function projectMatch(
  mine: readonly number[],
  theirs: readonly number[],
  soFar: { mine: number; theirs: number; left: number } = { mine: 0, theirs: 0, left: 1 },
): MatchProjection {
  const left = Math.max(0, Math.min(1, soFar.left));
  const scale = Math.sqrt(left);
  const side = (history: readonly number[], score: number): Projection => {
    const m = score + mean(history) * left;
    const sd = stdev(history) * scale;
    return { mean: m, low: m - 2 * sd, high: m + 2 * sd };
  };
  const diff = mine.map((v, i) => v - (theirs[i] ?? 0));
  const lead = soFar.mine - soFar.theirs + mean(diff) * left;
  const sd = stdev(diff) * scale;
  // No spread left (the week is over, or no history): whoever leads wins.
  const winChance = sd < 1e-9 ? (Math.abs(lead) < 0.005 ? 0.5 : lead > 0 ? 1 : 0) : normalCdf(lead / sd);
  return { mine: side(mine, soFar.mine), theirs: side(theirs, soFar.theirs), winChance };
}

/** A win chance as a whole percent, kept off 0% and 100% while anything is left to play. */
export function winPercent(chance: number, settled: boolean): number {
  const p = Math.round(chance * 100);
  return settled ? p : Math.max(1, Math.min(99, p));
}
