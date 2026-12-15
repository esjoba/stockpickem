/**
 * The public game. Anyone can keep one public team: fourteen stocks within the
 * sector caps, any stocks at all, since no draft hands them out. Ten start each
 * week and every public team is ranked on one leaderboard by points.
 *
 * Until accounts are live the leaderboard is filled with computer players, each
 * picking in a style of its own, so there is a field to measure against.
 */
import type { MarketData } from '@/data/market/types';
import { seasonWeeks, type SeasonPhase } from '@/domain/calendar';
import { bestAvailable } from '@/domain/draft';
import { DEFAULT_SCORING, lineupPoints } from '@/domain/points';
import { fromWeekKey, rosterAt, weekKey } from '@/domain/roster';
import { DEFAULT_SETTINGS } from '@/domain/rules';
import type { PublicTeamSave } from '@/state/store';

import type { Strategy } from './league';
import { draftBoard, strategyRanking } from './rankings';
import { weekStatus } from './season';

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
    if (w <= key && w > bestKey && lineup.length === n && lineup.every((s) => roster.includes(s))) {
      best = lineup;
      bestKey = w;
    }
  }
  return best ?? roster.slice(0, n);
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
}

const boards = new Map<string, LeaderboardRow[]>();

/** The public leaderboard for a season, up to `now`. */
export function leaderboard(market: MarketData, season: number, now: Date, mine?: PublicTeamSave): LeaderboardRow[] {
  const finals = seasonWeeks(season).filter((w) => weekStatus(w, now) === 'final');
  const key = `${market.id}:${season}:${finals.length}:${JSON.stringify(mine ?? null)}`;
  const hit = boards.get(key);
  if (hit) return hit;

  const board = draftBoard(market, season, PUBLIC_SCORING);
  const rows: LeaderboardRow[] = FIELD.map((p) => {
    const roster = fillRoster(strategyRanking(board, p.strategy, `public:${p.id}:${season}`));
    const starters = roster.slice(0, PUBLIC_RULES.starters);
    let total = 0;
    let lastWeek: number | null = null;
    for (const w of finals) {
      lastWeek = lineupPoints(market, starters, w.days, PUBLIC_SCORING).total ?? 0;
      total += lastWeek;
    }
    return { id: p.id, name: p.name, manager: p.manager, isUser: false, total, lastWeek, weeksPlayed: finals.length, rank: 0 };
  });

  if (mine) {
    let total = 0;
    let lastWeek: number | null = null;
    let played = 0;
    for (const w of finals) {
      const k = weekKey(season, w.week);
      if (k < mine.startWeek) continue;
      lastWeek = lineupPoints(market, publicStarters(mine, k), w.days, PUBLIC_SCORING).total ?? 0;
      total += lastWeek;
      played++;
    }
    rows.push({ id: 'me', name: mine.name, manager: 'You', isUser: true, total, lastWeek, weeksPlayed: played, rank: 0 });
  }

  rows.sort((a, b) => b.total - a.total);
  rows.forEach((r, i) => (r.rank = i + 1));
  boards.set(key, rows);
  return rows;
}

/** A readable week, such as "Week 3 of 2027". */
export function weekLabel(key: number): string {
  const { season, week } = fromWeekKey(key);
  return `Week ${week} of ${season}`;
}
