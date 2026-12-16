/**
 * The leagues in the app: a demo league with nine computer managers, and the
 * leagues the user creates. Computer managers, each with a drafting and lineup
 * style, play every spot a person has not taken, so a draft and a season can
 * always be played.
 */
import type { AvatarColor } from '@/design/tokens';
import { DEFAULT_SCORING, type ScoringSettings } from '@/domain/points';
import { DEFAULT_SETTINGS, type LeagueFormat, type LeagueSettings } from '@/domain/rules';
import { getState } from '@/state/store';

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
  /** The first season a created league plays. Absent for leagues with seasons before. */
  firstSeason?: number;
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

/** Leagues every player can join with an invite. */
export const LEAGUES: League[] = [DEMO_LEAGUE];

/** Every league on this device: the built-in ones and the ones the user created. */
export function allLeagues(): League[] {
  const { createdLeagues, teamNames } = getState();
  return [...LEAGUES, ...createdLeagues].map((l) => withTeamName(l, teamNames[l.id]));
}

const renamed = new WeakMap<League, { name: string; league: League }>();

/** A league with the user's team under the name they gave it. The same object for the same name, so memos hold. */
function withTeamName(league: League, name: string | undefined): League {
  if (!name) return league;
  const hit = renamed.get(league);
  if (hit && hit.name === name) return hit.league;
  const next = { ...league, teams: league.teams.map((t) => (t.isUser ? { ...t, name, initials: initialsOf(name) } : t)) };
  renamed.set(league, { name, league: next });
  return next;
}

export function getLeague(id: string): League | undefined {
  return allLeagues().find((l) => l.id === id);
}

export const LEAGUE_NAME_MIN = 2;
export const LEAGUE_NAME_MAX = 32;

export function leagueNameProblem(value: string): string | undefined {
  const name = value.trim();
  if (name.length < LEAGUE_NAME_MIN) return 'Give your league a name.';
  if (name.length > LEAGUE_NAME_MAX) return `Keep it to ${LEAGUE_NAME_MAX} characters.`;
  return undefined;
}

export interface NewLeague {
  name: string;
  teamCount: number;
  format: LeagueFormat;
  playoffTeams: number;
  scoring?: ScoringSettings;
}

/** The user's team in a new league, then computer managers for the open spots. */
export function makeLeague(input: NewLeague, id: string, userTeamName: string, firstSeason?: number): League {
  const computers = DEMO_LEAGUE.teams.filter((t) => !t.isUser).slice(0, input.teamCount - 1);
  const you = DEMO_LEAGUE.teams.find((t) => t.isUser)!;
  const name = userTeamName.trim() || you.name;
  return {
    id,
    name: input.name.trim(),
    adminTeamId: you.id,
    firstSeason,
    settings: {
      ...DEFAULT_SETTINGS,
      teamCount: input.teamCount,
      format: input.format,
      playoffTeams: Math.min(input.playoffTeams, input.teamCount),
      scoring: input.scoring ?? DEFAULT_SCORING,
    },
    teams: [{ ...you, name, initials: initialsOf(name) }, ...computers],
  };
}

/** When a league's season runs, in a sentence. */
export function formatLine(format: LeagueFormat): string {
  return format === 'tenMonths'
    ? 'The season runs from the first week of February to the end of November.'
    : 'The season runs from the first week of January to the end of November.';
}

/** Who reaches the playoffs and how they play, in a sentence. */
export function playoffLine(playoffTeams: number): string {
  if (playoffTeams <= 2) return `The top ${playoffTeams} meet in a final in the last week.`;
  if (playoffTeams <= 4) return `The top ${playoffTeams} play semifinals and a final over the last two weeks.`;
  return `The top ${playoffTeams} play quarterfinals, semifinals and a final over the last three weeks.`;
}

/** The first season a league made now can play: the one being drafted, else next year's. */
export function nextDraftSeason(phase: { kind: string; nextSeason?: number; season?: number }): number {
  return phase.kind === 'offseason' ? phase.nextSeason! : phase.season! + 1;
}

/** Two letters for a team or league badge. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2);
  return letters.toUpperCase();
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
