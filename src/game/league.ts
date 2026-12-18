/**
 * The leagues in the app: a demo league with nine computer managers, and the
 * leagues the user creates. Computer managers, each with a drafting and lineup
 * style, play every spot a person has not taken, so a draft and a season can
 * always be played.
 */
import type { AvatarColor } from '@/design/tokens';
import { nextSeasonOf, phaseAt, splitPhaseAt, type SeasonPhase } from '@/domain/calendar';
import { DEFAULT_SCORING, type ScoringSettings } from '@/domain/points';
import { DEFAULT_SETTINGS, type InvitePolicy, type JoinPolicy, type LeagueFormat, type LeagueSettings, type TradeExpiry } from '@/domain/rules';
import { getState, type OnlineLeague } from '@/state/store';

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
  /** Managed by a person, in a league played online. The user's own team has `isUser` too. */
  human?: boolean;
  strategy: Strategy;
}

export interface League {
  id: string;
  name: string;
  /** Teams whose managers run the league: settings, members, draft time and scoring. */
  adminTeamIds: string[];
  settings: LeagueSettings;
  /** The first season a created league plays. Absent for leagues with seasons before. */
  firstSeason?: number;
  teams: Team[];
  /** The code that joins a league played online. */
  inviteCode?: string;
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
  adminTeamIds: ['you'],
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

/** The league the demo team plays in. Its clock is the demo's own, so the 2026 season can be played again and again. */
export const DEMO_TEAM_ID = 'demo-team';
/** The season the demo team plays: the last full one with real prices. */
export const DEMO_SEASON = 2026;

/** Whether the signed-in account may have the demo team: the server says so (`auth.demoTeamAccess`). */
export function canHaveDemoTeam(app: { profile?: unknown; demoAccess?: boolean }): boolean {
  return !!app.profile && !!app.demoAccess;
}

export const DEMO_TEAM_LEAGUE: League = {
  id: DEMO_TEAM_ID,
  name: 'Demo League',
  adminTeamIds: ['you'],
  settings: DEFAULT_SETTINGS,
  firstSeason: DEMO_SEASON,
  teams: DEMO_LEAGUE.teams.map((t) => (t.isUser ? { ...t, name: 'Demo Team', initials: 'DT' } : t)),
};

/** Leagues every player can join with an invite. */
export const LEAGUES: League[] = [DEMO_LEAGUE];

/** Every league the user can see: the built-in ones, the demo team's, the ones created on this device and the ones played online. */
export function allLeagues(): League[] {
  const { createdLeagues, leagueEdits, teamNames, online, profile } = getState();
  const demo = canHaveDemoTeam(getState()) ? [DEMO_TEAM_LEAGUE] : [];
  const onlineLeagues = Object.values(online).map((o) => fromOnline(o, profile?.id));
  return [...LEAGUES, ...demo, ...createdLeagues.map(fromSave), ...onlineLeagues].map((l) => withTeamName(withEdits(l, leagueEdits[l.id]), teamNames[l.id]));
}

const builtOnline = new WeakMap<OnlineLeague, { me: string | undefined; league: League }>();

/**
 * A league played online as the user sees it: each member on the team they
 * manage, the user's own marked `isUser`, computer managers on the rest.
 */
export function fromOnline(o: OnlineLeague, me: string | undefined): League {
  const hit = builtOnline.get(o);
  if (hit && hit.me === me) return hit.league;
  const byTeam = new Map(o.members.map((m) => [m.teamId, m]));
  const base = fromSave(o.league);
  const league: League = {
    ...base,
    inviteCode: o.inviteCode,
    teams: base.teams.map((t) => {
      const m = byTeam.get(t.id);
      if (!m) return { ...t, isUser: false, human: false, manager: t.isUser ? 'Computer' : t.manager };
      const mine = m.userId === me;
      return { ...t, name: m.teamName, initials: initialsOf(m.teamName), manager: mine ? 'You' : m.manager, isUser: mine, human: true };
    }),
  };
  builtOnline.set(o, { me, league });
  return league;
}

const migrated = new WeakMap<League, League>();

/** Leagues saved before admins became a list kept one `adminTeamId`. The same object each time, so memos hold. */
function fromSave(league: League & { adminTeamId?: string }): League {
  if (league.adminTeamIds) return league;
  const hit = migrated.get(league);
  if (hit) return hit;
  const { adminTeamId, ...rest } = league;
  const next = { ...rest, adminTeamIds: adminTeamId ? [adminTeamId] : [] };
  migrated.set(league, next);
  return next;
}

const edited = new WeakMap<League, { edits: LeagueEdits; league: League }>();

/** `applyEdits`, giving the same object for the same edits, so memos hold. */
function withEdits(league: League, edits: LeagueEdits | undefined): League {
  if (!edits) return league;
  const hit = edited.get(league);
  if (hit && hit.edits === edits) return hit.league;
  const next = applyEdits(league, edits);
  edited.set(league, { edits, league: next });
  return next;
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
    adminTeamIds: [you.id],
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
  if (format === 'twoSeasons') return 'Two seasons a year: January to May with a redraft in June, then July to November with a redraft in December.';
  return format === 'tenMonths'
    ? 'The season runs from the first week of February to the end of November.'
    : 'The season runs from the first week of January to the end of November.';
}

/** When a league with this format drafts, in a sentence. */
export function draftLine(format: LeagueFormat): string {
  return format === 'twoSeasons' ? 'Each season has its own draft and playoffs.' : 'The draft is in December.';
}

/** Where a league with this format is in its year: two seasons a year have a June redraft too. */
export function leaguePhaseAt(format: LeagueFormat | undefined, now: Date): SeasonPhase {
  return format === 'twoSeasons' ? splitPhaseAt(now) : phaseAt(now);
}

/** Who reaches the playoffs and how they play, in a sentence. */
export function playoffLine(playoffTeams: number): string {
  if (playoffTeams <= 2) return `The top ${playoffTeams} meet in a final in the last week.`;
  if (playoffTeams <= 4) return `The top ${playoffTeams} play semifinals and a final over the last two weeks.`;
  return `The top ${playoffTeams} play quarterfinals, semifinals and a final over the last three weeks.`;
}

/** The first season a league made now can play: the one being drafted, else the next one. */
export function nextDraftSeason(phase: SeasonPhase): number {
  return phase.kind === 'offseason' ? phase.nextSeason : nextSeasonOf(phase.season);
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
  return league.adminTeamIds.includes(userTeam(league).id);
}

/** Whether the user may invite people to the league. */
export function canInvite(league: League): boolean {
  return isAdmin(league) || league.settings.invitePolicy === 'members';
}

/** When the league's draft starts, if its admin set a time. Undefined: the room is open now. */
export function draftStartsAt(league: League): number | undefined {
  return league.settings.draftAt;
}

/**
 * The code that joins this league. The demo league's is DEMO, which works on
 * every device; a league played online has its own from the server; others
 * come from the league id and work on this device only.
 */
export function leagueInviteCode(league: League): string {
  if (league.inviteCode) return league.inviteCode;
  if (league.id === DEMO_LEAGUE.id) return 'DEMO';
  let h = 0;
  for (const c of league.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += letters[h % letters.length];
    h = Math.floor(h / letters.length) + (i + 1) * 7919;
  }
  return code;
}

/** Someone the admin invited who has not joined yet. */
export interface PendingInvite {
  /** A team found by name, or an email address. */
  kind: 'team' | 'email';
  /** The team name or the email. */
  to: string;
  at: number;
}

/**
 * What a league's admins changed after it was made. Kept apart from the
 * league, like its scoring, so the demo league can be run too.
 */
export interface LeagueEdits {
  name?: string;
  adminTeamIds?: string[];
  /** Teams whose managers were removed. A computer manager plays the spot until someone joins. */
  removed?: string[];
  draftAt?: number | null;
  pickSeconds?: number;
  joinPolicy?: JoinPolicy;
  invitePolicy?: InvitePolicy;
  tradeExpiry?: TradeExpiry;
  invites?: PendingInvite[];
}

/** The name an open spot shows once its manager is removed. */
export const OPEN_SPOT = 'Open spot';

/** A league with its admins' changes. */
export function applyEdits(league: League, edits: LeagueEdits | undefined): League {
  if (!edits) return league;
  const removed = new Set(edits.removed ?? []);
  const { draftAt, pickSeconds, joinPolicy, invitePolicy, tradeExpiry } = edits;
  const settings = { ...league.settings };
  if (draftAt !== undefined) {
    if (draftAt === null) delete settings.draftAt;
    else settings.draftAt = draftAt;
  }
  if (pickSeconds !== undefined) settings.pickSeconds = pickSeconds;
  if (joinPolicy) settings.joinPolicy = joinPolicy;
  if (invitePolicy) settings.invitePolicy = invitePolicy;
  if (tradeExpiry) settings.tradeExpiry = tradeExpiry;
  return {
    ...league,
    name: edits.name ?? league.name,
    adminTeamIds: (edits.adminTeamIds ?? league.adminTeamIds).filter((id) => !removed.has(id)),
    settings,
    teams: league.teams.map((t) =>
      removed.has(t.id) && !t.isUser && !t.human ? { ...t, name: OPEN_SPOT, manager: 'Computer', initials: 'OS' } : t,
    ),
  };
}

/** Why the user can't remove a team, if they can't. */
export function removeProblem(league: League, teamId: string): string | undefined {
  const team = league.teams.find((t) => t.id === teamId);
  if (!team) return 'That team is not in the league.';
  if (team.isUser) return "You can't remove your own team.";
  if (team.name === OPEN_SPOT) return 'That spot is already open.';
  return undefined;
}

/** Admins after giving or taking away one team's admin rights. Never fewer than one. */
export function toggleAdmin(league: League, teamId: string): string[] {
  const has = league.adminTeamIds.includes(teamId);
  if (!has) return [...league.adminTeamIds, teamId];
  const next = league.adminTeamIds.filter((id) => id !== teamId);
  return next.length ? next : league.adminTeamIds;
}

/** The draft room opens this long before the draft starts. */
export const DRAFT_ROOM_OPENS_MS = 10 * 60 * 1000;

/**
 * When managers can go into the draft room: ten minutes before the draft
 * starts, or now when no time is set.
 */
export function draftRoomOpensAt(draftAt: number | undefined): number | undefined {
  return draftAt === undefined ? undefined : draftAt - DRAFT_ROOM_OPENS_MS;
}

export function teamById(league: League, id: string): Team {
  const t = league.teams.find((x) => x.id === id);
  if (!t) throw new Error(`Unknown team ${id}`);
  return t;
}

export function userTeam(league: League): Team {
  return league.teams.find((t) => t.isUser)!;
}
