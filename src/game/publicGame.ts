/**
 * The public game. Anyone can keep one public team: fourteen stocks within the
 * sector caps, any stocks at all, since no draft hands them out. Ten start each
 * week and every public team is ranked on one leaderboard by points.
 *
 * Until accounts are live the leaderboard is filled with computer players, each
 * picking in a style of its own, so there is a field to measure against.
 */
import type { MarketData } from '@/data/market/types';
import { seeded } from '@/data/market/random';
import { seasonWeeks, type SeasonPhase, type SeasonWeek } from '@/domain/calendar';
import { bestAvailable } from '@/domain/draft';
import { defaultStarters, heroFor, starterCaps } from '@/domain/lineup';
import { DEFAULT_SCORING, dailyTotals, lineupPoints, outcome, type LineupPoints, type Outcome } from '@/domain/points';
import { fromWeekKey, rosterAt, weekKey } from '@/domain/roster';
import { DEFAULT_SETTINGS } from '@/domain/rules';
import type { PublicTeamSave } from '@/state/store';

import type { Strategy } from './league';
import { draftBoard, strategyRanking } from './rankings';
import { weekStatus, type WeekStatus } from './season';

/** Public teams play by the default rules and scoring. */
export const PUBLIC_RULES = DEFAULT_SETTINGS;
export const PUBLIC_SCORING = DEFAULT_SCORING;

/** The week key a public team can still change: the next week that has not locked. */
export function publicEditWeek(phase: SeasonPhase): number {
  if (phase.kind === 'offseason') return weekKey(phase.nextSeason, 1);
  if (phase.kind === 'upcoming') return weekKey(phase.season, phase.week.week);
  const next = phase.week.week + 1;
  return next <= seasonWeeks(phase.season).length ? weekKey(phase.season, next) : weekKey(phase.season + 1, 1);
}

/** The season the leaderboard shows: the one being played, or the one just finished. */
export function leaderboardSeason(phase: SeasonPhase): number {
  return phase.kind === 'offseason' ? phase.nextSeason - 1 : phase.season;
}

/** A full legal roster from a ranked list: what "fill my team for me" picks. */
export function fillRoster(ranked: readonly string[], keep: readonly string[] = []): string[] {
  const roster = [...keep];
  const none = new Set<string>();
  for (const s of ranked) {
    if (roster.length >= PUBLIC_RULES.rosterSize) break;
    if (bestAvailable([s], roster, none, PUBLIC_RULES)) roster.push(s);
  }
  return roster;
}

/** A starting public team: the best average weeks of last season, within the caps. */
export function suggestedRoster(market: MarketData, season: number): string[] {
  return fillRoster(draftBoard(market, season, PUBLIC_SCORING).map((r) => r.symbol));
}

export function publicRoster(team: PublicTeamSave, key: number): string[] {
  return rosterAt(team.start, team.transactions, key);
}

export function publicStarters(team: PublicTeamSave, key: number): string[] {
  const roster = publicRoster(team, key);
  const n = PUBLIC_RULES.starters;
  let best: string[] | undefined;
  let bestKey = 0;
  for (const [k, lineup] of Object.entries(team.lineups)) {
    const w = Number(k);
    if (w <= key && w > bestKey && lineup.length > 0 && lineup.length <= n && lineup.every((s) => roster.includes(s))) {
      best = lineup;
      bestKey = w;
    }
  }
  return best ?? defaultStarters(roster, n, starterCaps(PUBLIC_RULES));
}

/** The public team's hero in a week: its pick, else the first starter. */
export function publicHero(team: PublicTeamSave, key: number, starters: readonly string[] = publicStarters(team, key)): string | undefined {
  return heroFor(starters, team.heroes, key);
}

interface FieldPlayer {
  id: string;
  name: string;
  manager: string;
  strategy: Strategy;
}

const FIELD_NAMES: Array<[string, string]> = [
  ['Compound Interest', 'Hana'], ['Bear Necessities', 'Oskar'], ['Alpha Seekers', 'Leah'], ['Blue Chip Kids', 'Noah'],
  ['The Long Game', 'Ines'], ['Green Candles', 'Kofi'], ['Stop Loss Squad', 'Freja'], ['Dollar Cost', 'Mateo'],
  ['Bid and Ask', 'Yuki'], ['Market Makers', 'Amara'], ['Ten Baggers', 'Emil'], ['Golden Cross', 'Zara'],
  ['Dead Cat Bounce', 'Rui'], ['Paper Hands', 'Nora'], ['Closing Bell', 'Idris'], ['Value Trap', 'Linnea'],
  ['Rally Caps', 'Diego'], ['Opening Gap', 'Mei'], ['Beta Blockers', 'Anton'], ['Risk On', 'Saoirse'],
  ['Hedge Hogs', 'Viktor'], ['Fat Tails', 'Chiara'], ['Bulls Eye', 'Tariq'], ['Sideways Market', 'Astrid'],
];
const STYLES: Strategy[] = ['balanced', 'momentum', 'steady', 'contrarian'];

const FIELD: FieldPlayer[] = FIELD_NAMES.map(([name, manager], i) => ({
  id: `public-${i}`,
  name,
  manager,
  strategy: STYLES[i % STYLES.length],
}));

export interface LeaderboardRow {
  id: string;
  name: string;
  manager: string;
  isUser: boolean;
  /** Points over every final week of the season. */
  total: number;
  /** Points in the latest final week. */
  lastWeek: number | null;
  weeksPlayed: number;
  rank: number;
  /** Places gained (positive) or lost since the week before. Zero before the second week. */
  move: number;
}

const boards = new Map<string, LeaderboardRow[]>();

/** A computer player on the public leaderboard, by id. */
export function fieldPlayer(id: string): { id: string; name: string; manager: string } | undefined {
  return FIELD.find((p) => p.id === id);
}

/** A computer player's starters: the first ten of its roster that fit the starting spots. */
export function fieldStarters(roster: readonly string[]): string[] {
  return defaultStarters(roster, PUBLIC_RULES.starters, starterCaps(PUBLIC_RULES));
}

/** A computer player's roster for a season. It starts the first ten within the starting spots every week. */
export function fieldRoster(market: MarketData, season: number, id: string): string[] {
  const p = FIELD.find((f) => f.id === id);
  if (!p) return [];
  const board = draftBoard(market, season, PUBLIC_SCORING);
  return fillRoster(strategyRanking(board, p.strategy, `public:${p.id}:${season}`));
}

/** The public leaderboard for a season, up to `now`. */
export function leaderboard(market: MarketData, season: number, now: Date, mine?: PublicTeamSave): LeaderboardRow[] {
  const finals = seasonWeeks(season).filter((w) => weekStatus(w, now) === 'final');
  const key = `${market.id}:${season}:${finals.length}:${JSON.stringify(mine ?? null)}`;
  const hit = boards.get(key);
  if (hit) return hit;

  const rows: LeaderboardRow[] = FIELD.map((p) => {
    const roster = fieldRoster(market, season, p.id);
    const starters = fieldStarters(roster);
    let total = 0;
    let lastWeek: number | null = null;
    for (const w of finals) {
      lastWeek = lineupPoints(market, starters, w.days, PUBLIC_SCORING, starters[0]).total ?? 0;
      total += lastWeek;
    }
    return { id: p.id, name: p.name, manager: p.manager, isUser: false, total, lastWeek, weeksPlayed: finals.length, rank: 0, move: 0 };
  });

  if (mine) {
    let total = 0;
    let lastWeek: number | null = null;
    let played = 0;
    for (const w of finals) {
      const k = weekKey(season, w.week);
      // Only the latest final week counts as last week.
      lastWeek = null;
      if (k < mine.startWeek) continue;
      const starters = publicStarters(mine, k);
      lastWeek = lineupPoints(market, starters, w.days, PUBLIC_SCORING, publicHero(mine, k, starters)).total ?? 0;
      total += lastWeek;
      played++;
    }
    rows.push({ id: 'me', name: mine.name, manager: 'You', isUser: true, total, lastWeek, weeksPlayed: played, rank: 0, move: 0 });
  }

  if (finals.length >= 2) {
    const before = [...rows].sort((a, b) => b.total - (b.lastWeek ?? 0) - (a.total - (a.lastWeek ?? 0)));
    const was = new Map(before.map((r, i) => [r.id, i + 1]));
    rows.sort((a, b) => b.total - a.total);
    rows.forEach((r, i) => {
      r.rank = i + 1;
      r.move = (was.get(r.id) ?? r.rank) - r.rank;
    });
  } else {
    rows.sort((a, b) => b.total - a.total);
    rows.forEach((r, i) => (r.rank = i + 1));
  }
  boards.set(key, rows);
  return rows;
}

/** A readable week, such as "Week 3 of 2027". */
export function weekLabel(key: number): string {
  const { season, week } = fromWeekKey(key);
  return `Week ${week} of ${season}`;
}

export interface PublicSide {
  name: string;
  manager: string;
  starters: string[];
  hero?: string;
  score: LineupPoints;
}

export interface PublicMatch {
  key: number;
  week: SeasonWeek;
  status: WeekStatus;
  me: PublicSide;
  opponent: PublicSide;
  /** Once final. */
  outcome?: Outcome;
}

/**
 * A computer opponent for one week: a full lineup in its own style that holds
 * none of the user's starters, so the match is about the picks that differ.
 */
export function weeklyOpponent(market: MarketData, key: number, avoid: readonly string[]): { name: string; manager: string; starters: string[] } {
  const { season } = fromWeekKey(key);
  const rng = seeded(`public-opponent:${key}`);
  const player = FIELD[Math.floor(rng() * FIELD.length)];
  const ranked = strategyRanking(draftBoard(market, season, PUBLIC_SCORING), player.strategy, `public-opponent:${key}:${player.id}`);
  const skip = new Set(avoid);
  const starters = fieldStarters(fillRoster(ranked.filter((s) => !skip.has(s))));
  return { name: player.name, manager: player.manager, starters };
}

/** The public team's heads-up match in a week, against a computer opponent. */
export function publicMatch(market: MarketData, team: PublicTeamSave, key: number, now: Date): PublicMatch | undefined {
  const { season, week: n } = fromWeekKey(key);
  const week = seasonWeeks(season)[n - 1];
  if (!week) return undefined;
  const status = weekStatus(week, now);
  const mine = publicStarters(team, Math.max(key, team.startWeek));
  const myHero = publicHero(team, Math.max(key, team.startWeek), mine);
  const opp = weeklyOpponent(market, key, mine);
  const score = (starters: string[], hero: string | undefined): LineupPoints =>
    status === 'upcoming'
      ? { total: null, parts: starters.map((symbol) => ({ symbol, points: null, hero: symbol === hero })) }
      : lineupPoints(market, starters, week.days, PUBLIC_SCORING, hero);
  const me = { name: team.name, manager: 'You', starters: mine, hero: myHero, score: score(mine, myHero) };
  const opponent = { ...opp, hero: opp.starters[0], score: score(opp.starters, opp.starters[0]) };
  const result =
    status === 'final' && me.score.total !== null && opponent.score.total !== null ? outcome(me.score.total, opponent.score.total) : undefined;
  return { key, week, status, me, opponent, outcome: result };
}

/** The week key the Match tab shows: the live week, else the next one, else the last one played. */
export function publicMatchWeek(phase: SeasonPhase): number {
  if (phase.kind === 'live') return weekKey(phase.season, phase.week.week);
  if (phase.kind === 'upcoming') return weekKey(phase.season, phase.week.week);
  const last = seasonWeeks(phase.nextSeason - 1);
  return weekKey(phase.nextSeason - 1, last.length);
}

/** The last week that has finished, for a replay. */
export function lastFinishedWeek(now: Date): number {
  const year = now.getUTCFullYear();
  for (const season of [year, year - 1]) {
    const done = seasonWeeks(season).filter((w) => weekStatus(w, now) === 'final');
    if (done.length > 0) return weekKey(season, done[done.length - 1].week);
  }
  return weekKey(year - 1, 1);
}

/** Both sides' running totals at each close of a match's week, for a replay. */
export function matchDaily(market: MarketData, match: PublicMatch): { me: number[]; opponent: number[]; days: string[] } {
  const days = match.week.days.filter((d) => d <= market.asOf);
  const run = (side: PublicSide) => dailyTotals(market, side.starters, days, PUBLIC_SCORING, side.hero).map((v) => v ?? 0);
  return { me: run(match.me), opponent: run(match.opponent), days };
}

/** Public teams whose name or manager matches a search, for inviting them to a league. */
export function searchPublicTeams(query: string, limit = 6): Array<{ id: string; name: string; manager: string }> {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  return FIELD.filter((p) => p.name.toLowerCase().includes(q) || p.manager.toLowerCase().includes(q))
    .slice(0, limit)
    .map(({ id, name, manager }) => ({ id, name, manager }));
}
