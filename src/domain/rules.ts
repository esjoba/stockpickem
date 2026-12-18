/** League rules. One place, so the draft, lineups and screens agree. */
import { SECTORS, STOCKS, type Sector } from '@/data/universe';

import { DEFAULT_SCORING, type ScoringSettings } from './points';

/**
 * When the league plays. A full year starts in the first week of January; ten
 * months start in the first week of February. Both end with the playoffs in
 * November, and December is the redraft. Two seasons split the year: January
 * to May, a redraft in June, July to November, a redraft in December, each
 * with its own playoffs.
 */
export type LeagueFormat = 'fullYear' | 'tenMonths' | 'twoSeasons';

export interface LeagueSettings {
  teamCount: number;
  format: LeagueFormat;
  /** Stocks each team holds. */
  rosterSize: number;
  /** Stocks that score each week. The rest sit on the bench. */
  starters: number;
  /** Most stocks a roster may hold from each GICS sector. */
  sectorCaps: Record<Sector, number>;
  /** Teams that reach the elimination playoff at the end of each season: 2, 4 or 8. */
  playoffTeams: number;
  /** Seconds a manager has to make a draft pick before autopick steps in. */
  pickSeconds: number;
  /** When the draft starts (epoch ms). Absent: the room opens whenever someone starts it. */
  draftAt?: number;
  /** Whether the admin approves new members, or a valid invite is enough. Approve by default. */
  joinPolicy?: JoinPolicy;
  /** Who may invite: admins only, or every member. Admins by default. */
  invitePolicy?: InvitePolicy;
  /** How long a trade offer stands. Until the next week locks by default. */
  tradeExpiry?: TradeExpiry;
  scoring: ScoringSettings;
}

export type JoinPolicy = 'approve' | 'open';
export type InvitePolicy = 'admins' | 'members';
/** How long a trade offer stands: until the next week locks, or a fixed number of days. */
export type TradeExpiry = 'lock' | '1d' | '3d' | '7d';
export const TRADE_EXPIRIES: readonly TradeExpiry[] = ['lock', '1d', '3d', '7d'];
export const TRADE_EXPIRY_LABELS: Record<TradeExpiry, string> = { lock: 'Until lock', '1d': '1 day', '3d': '3 days', '7d': '7 days' };

const EXPIRY_DAYS: Record<Exclude<TradeExpiry, 'lock'>, number> = { '1d': 1, '3d': 3, '7d': 7 };

/**
 * When a trade offer made at `proposedAt` lapses. `nextLock` is when the next
 * week that has not locked locks: with 'lock' the offer ends there; otherwise
 * it stands a fixed number of days, and if it is accepted after a lock it
 * applies from the week after.
 */
export function tradeOfferExpiresAt(proposedAt: number, nextLock: number, expiry: TradeExpiry = 'lock'): number {
  return expiry === 'lock' ? nextLock : proposedAt + EXPIRY_DAYS[expiry] * 86_400_000;
}

/** Draft pick clocks an admin can pick, in seconds. */
export const PICK_SECONDS = [30, 60, 120, 300] as const;

/** The longest a draft can run: every pick taking its full clock. */
export function draftLengthMs(settings: Pick<LeagueSettings, 'teamCount' | 'rosterSize' | 'pickSeconds'>): number {
  return settings.teamCount * settings.rosterSize * settings.pickSeconds * 1000;
}

/**
 * Why a draft can't start at `at`, if it can't: it has to be in the future
 * and finish, every pick on the clock, before Week 1 locks.
 */
export function draftTimeProblem(
  at: number,
  now: number,
  firstLock: number,
  settings: Pick<LeagueSettings, 'teamCount' | 'rosterSize' | 'pickSeconds'>,
): string | undefined {
  if (at <= now) return 'Pick a time that has not passed.';
  if (at + draftLengthMs(settings) > firstLock) return 'The draft has to finish before Week 1 locks. Pick an earlier time or a shorter pick clock.';
  return undefined;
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
  format: 'fullYear',
  rosterSize: 14,
  starters: 10,
  sectorCaps: sectorCapsFor(14),
  playoffTeams: 4,
  pickSeconds: 60,
  scoring: DEFAULT_SCORING,
};

/** League sizes a new league can pick. Even, so every team plays every week. */
export const LEAGUE_SIZES = [4, 6, 8, 10, 12] as const;

/** Playoff sizes: a final, semifinals, or quarterfinals. */
export const PLAYOFF_SIZES = [2, 4, 8] as const;

/** Weeks of playoffs: two teams play one week, four play two, eight play three. */
export function playoffWeeks(settings: Pick<LeagueSettings, 'playoffTeams'>): number {
  return Math.ceil(Math.log2(settings.playoffTeams));
}

/** The first regular-season week of a league: the first week whose Monday is in its starting month. */
export function firstLeagueWeek(format: LeagueFormat, mondays: readonly string[]): number {
  if (format !== 'tenMonths') return 1;
  const i = mondays.findIndex((m) => m.slice(5, 7) >= '02');
  return i < 0 ? 1 : i + 1;
}
