/**
 * The leagues in the app. For now one demo league with nine computer managers,
 * each with a drafting and lineup style, so a draft and a season can be played.
 */
import type { AvatarColor } from '@/design/tokens';
import type { ScoringSettings } from '@/domain/points';
import { DEFAULT_SETTINGS, type LeagueSettings } from '@/domain/rules';

/**
 * How a computer manager drafts and sets a lineup.
 * momentum: chases last season's winners and starts its hottest stocks.
 * steady: prefers stocks that beat the index most weeks.
 * contrarian: buys last season's losers, hoping they bounce.
 * balanced: takes the best average week.
 */
export type Strategy = 'momentum' | 'steady' | 'contrarian' | 'balanced';

export interface Team {
  id: string;
  name: string;
  manager: string;
  initials: string;
  color: AvatarColor;
  isUser: boolean;
  strategy: Strategy;
}

export interface League {
  id: string;
  name: string;
  /** The team whose manager runs the league and can change its scoring. */
  adminTeamId: string;
  settings: LeagueSettings;
  teams: Team[];
}

export const STRATEGY_LABEL: Record<Strategy, string> = {
  momentum: 'Chases momentum',
  steady: 'Plays it steady',
  contrarian: 'Buys the losers',
  balanced: 'Balanced',
};

export const DEMO_LEAGUE: League = {
  id: 'friday-close-club',
  name: 'Friday Close Club',
  adminTeamId: 'you',
  settings: DEFAULT_SETTINGS,
  teams: [
    { id: 'you', name: 'Bull Run', manager: 'You', initials: 'BR', color: 'mint', isUser: true, strategy: 'balanced' },
    { id: 'maya', name: 'Diamond Hands', manager: 'Maya', initials: 'DH', color: 'violet', isUser: false, strategy: 'momentum' },
    { id: 'jonas', name: 'Theta Gang', manager: 'Jonas', initials: 'TG', color: 'sky', isUser: false, strategy: 'steady' },
    { id: 'priya', name: 'Buy The Dip', manager: 'Priya', initials: 'BD', color: 'coral', isUser: false, strategy: 'contrarian' },
    { id: 'lars', name: 'Dividend Dad', manager: 'Lars', initials: 'DD', color: 'amber', isUser: false, strategy: 'steady' },
    { id: 'sofia', name: 'Mean Reversion', manager: 'Sofia', initials: 'MR', color: 'pink', isUser: false, strategy: 'contrarian' },
    { id: 'tom', name: 'Index Huggers', manager: 'Tom', initials: 'IH', color: 'teal', isUser: false, strategy: 'balanced' },
    { id: 'aisha', name: 'Moonshot Capital', manager: 'Aisha', initials: 'MC', color: 'indigo', isUser: false, strategy: 'momentum' },
    { id: 'mikkel', name: 'Bagholders FC', manager: 'Mikkel', initials: 'BF', color: 'lime', isUser: false, strategy: 'balanced' },
    { id: 'elena', name: 'Short Squeeze', manager: 'Elena', initials: 'SS', color: 'brown', isUser: false, strategy: 'momentum' },
  ],
};

export const LEAGUES: League[] = [DEMO_LEAGUE];

export function getLeague(id: string): League | undefined {
  return LEAGUES.find((l) => l.id === id);
}

/** A league with the scoring its admin set, if any. */
export function withScoring(league: League, scoring: ScoringSettings | undefined): League {
  return scoring ? { ...league, settings: { ...league.settings, scoring } } : league;
}

export function isAdmin(league: League): boolean {
  return userTeam(league).id === league.adminTeamId;
}

export function teamById(league: League, id: string): Team {
  const t = league.teams.find((x) => x.id === id);
  if (!t) throw new Error(`Unknown team ${id}`);
  return t;
}

export function userTeam(league: League): Team {
  return league.teams.find((t) => t.isUser)!;
}
