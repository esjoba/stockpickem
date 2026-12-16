/**
 * Any team's points over a run of weeks, stock by stock: how a rival on the
 * leaderboard or in a league scored what it did.
 */
import type { MarketData } from '@/data/market/types';
import type { AvatarColor } from '@/design/tokens';
import { seasonWeeks, type SeasonPhase, type SeasonWeek } from '@/domain/calendar';
import { lineupPoints, type ScoringSettings } from '@/domain/points';
import { weekKey } from '@/domain/roster';
import type { PublicTeamSave } from '@/state/store';

import { teamById } from './league';
import { initialsOf } from './myTeams';
import { PUBLIC_RULES, PUBLIC_SCORING, fieldPlayer, fieldRoster, leaderboardSeason, publicHero, publicStarters } from './publicGame';
import { heroOf, startersFor, weekStatus, type SeasonContext } from './season';

export interface ScoredTeam {
  name: string;
  manager: string;
  initials: string;
  color: AvatarColor;
  isUser: boolean;
  /** Where it plays, such as "Public leaderboard" or the league's name. */
  where: string;
  season: number;
  scoring: ScoringSettings;
  /** Weeks with points so far: final ones and the live one. */
  played: SeasonWeek[];
  /** The starters in a week, or none if the team did not play it. */
  startersIn: (week: SeasonWeek) => string[];
  /** The week's hero, whose points count extra. */
  heroIn: (week: SeasonWeek, starters: string[]) => string | undefined;
}

function playedWeeks(season: number, now: Date): SeasonWeek[] {
  return seasonWeeks(season).filter((w) => weekStatus(w, now) !== 'upcoming');
}

/** A public team: a computer player on the leaderboard, or the user's own ('me'). */
export function publicScoredTeam(
  market: MarketData,
  phase: SeasonPhase,
  now: Date,
  id: string,
  mine: PublicTeamSave | undefined,
): ScoredTeam | undefined {
  const season = leaderboardSeason(phase);
  const base = { where: 'Public leaderboard', season, scoring: PUBLIC_SCORING, played: playedWeeks(season, now) };
  if (id === 'me') {
    if (!mine) return undefined;
    return {
      ...base,
      name: mine.name,
      manager: 'You',
      initials: initialsOf(mine.name),
      color: 'sky',
      isUser: true,
      startersIn: (w) => {
        const k = weekKey(season, w.week);
        return k < mine.startWeek ? [] : publicStarters(mine, k);
      },
      heroIn: (w, starters) => publicHero(mine, weekKey(season, w.week), starters),
    };
  }
  const p = fieldPlayer(id);
  if (!p) return undefined;
  const starters = fieldRoster(market, season, id).slice(0, PUBLIC_RULES.starters);
  return { ...base, name: p.name, manager: p.manager, initials: initialsOf(p.name), color: 'indigo', isUser: false, startersIn: () => starters, heroIn: () => starters[0] };
}

/** A team in a league season. */
export function leagueScoredTeam(ctx: SeasonContext, now: Date, teamId: string): ScoredTeam | undefined {
  if (!ctx.league.teams.some((t) => t.id === teamId)) return undefined;
  const t = teamById(ctx.league, teamId);
  return {
    name: t.name,
    manager: t.isUser ? 'You' : t.manager,
    initials: t.initials,
    color: t.color,
    isUser: t.isUser,
    where: ctx.league.name,
    season: ctx.season,
    scoring: ctx.league.settings.scoring,
    played: ctx.draft.status === 'complete' ? playedWeeks(ctx.season, now) : [],
    startersIn: (w) => startersFor(ctx, teamId, w.week),
    heroIn: (w, starters) => heroOf(ctx, teamId, w.week, starters),
  };
}

export interface StockTally {
  symbol: string;
  points: number;
  /** Weeks it started in the range. */
  starts: number;
  /** Its best single week. */
  best: number;
}

export interface RangeScore {
  total: number;
  weeks: Array<{ week: number; total: number | null }>;
  /** Every stock that started in the range, most points first. */
  stocks: StockTally[];
}

/** Points from week `from` to week `to`, both included. */
export function scoreRange(market: MarketData, team: ScoredTeam, from: number, to: number): RangeScore {
  const tally = new Map<string, StockTally>();
  const weeks: RangeScore['weeks'] = [];
  let total = 0;
  for (const w of team.played) {
    if (w.week < from || w.week > to) continue;
    const starters = team.startersIn(w);
    if (starters.length === 0) {
      weeks.push({ week: w.week, total: null });
      continue;
    }
    const score = lineupPoints(market, starters, w.days, team.scoring, team.heroIn(w, starters));
    weeks.push({ week: w.week, total: score.total });
    total += score.total ?? 0;
    for (const p of score.parts) {
      if (!p.points) continue;
      const t = tally.get(p.symbol) ?? { symbol: p.symbol, points: 0, starts: 0, best: -Infinity };
      t.points += p.points.total;
      t.starts++;
      t.best = Math.max(t.best, p.points.total);
      tally.set(p.symbol, t);
    }
  }
  const stocks = [...tally.values()].sort((a, b) => b.points - a.points);
  return { total, weeks, stocks };
}
