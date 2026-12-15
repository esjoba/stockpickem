/** League rules. One place, so the draft, lineups and screens agree. */
import { SECTORS, STOCKS, type Sector } from '@/data/universe';

import { DEFAULT_SCORING, type ScoringSettings } from './points';

export interface LeagueSettings {
  teamCount: number;
  /** Stocks each team holds. */
  rosterSize: number;
  /** Stocks that score each week. The rest sit on the bench. */
  starters: number;
  /** Most stocks a roster may hold from each GICS sector. */
  sectorCaps: Record<Sector, number>;
  /** Teams that reach the playoffs at the end of November. */
  playoffTeams: number;
  /** Seconds a manager has to make a draft pick before autopick steps in. */
  pickSeconds: number;
  scoring: ScoringSettings;
}

/**
 * How much room the caps leave beyond a sector's share of the index. At 1.5 a
 * 14-stock roster may hold 3 Tech, Industrials or Financials, 2 Health Care or
 * Consumer Discretionary, and 1 from each of the six small sectors.
 */
export const DEFAULT_CAP_ROOM = 1.5;

/**
 * Caps sized by each sector's share of the S&P 500, never below one. Small
 * sectors get few spots, so owning their best stock is worth more.
 */
export function sectorCapsFor(rosterSize: number, room = DEFAULT_CAP_ROOM): Record<Sector, number> {
  const caps = {} as Record<Sector, number>;
  for (const s of SECTORS) {
    const share = STOCKS.filter((x) => x.sector === s).length / STOCKS.length;
    caps[s] = Math.max(1, Math.round(share * rosterSize * room));
  }
  return caps;
}

/** A roster can be filled only if the caps add up to at least its size. */
export function capsFillRoster(caps: Record<Sector, number>, rosterSize: number): boolean {
  return SECTORS.reduce((n, s) => n + caps[s], 0) >= rosterSize;
}

export const DEFAULT_SETTINGS: LeagueSettings = {
  teamCount: 10,
  rosterSize: 14,
  starters: 10,
  sectorCaps: sectorCapsFor(14),
  playoffTeams: 4,
  pickSeconds: 60,
  scoring: DEFAULT_SCORING,
};

/** Weeks of playoffs: a four-team bracket takes two. */
export function playoffWeeks(settings: LeagueSettings): number {
  return Math.ceil(Math.log2(settings.playoffTeams));
}
