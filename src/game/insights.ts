/**
 * League insights: how every team has scored this season, the best and worst
 * stocks the teams own, and the season's awards. All derived from the season
 * engine, like the standings.
 */
import { stockPoints, weekBoard } from '@/domain/points';

import { allTrades, rosterFor, teamSave, weekMatchups, weekStatus, type SeasonContext } from './season';

/** One team's score in one week, with who it played. */
export interface TeamWeekScore {
  teamId: string;
  week: number;
  total: number;
  opponent: string;
  /** The week is still being played, so the score can change. */
  live: boolean;
}

export interface TeamInsight {
  teamId: string;
  /** Weeks with a score. */
  weeks: number;
  averagePoints: number;
  best?: TeamWeekScore;
  worst?: TeamWeekScore;
  /** Adds, drops and trades this season. */
  moves: number;
  /** Points its bench scored above the starters it could have replaced. */
  benchPoints: number;
}

export type InsightRange = 'week' | 'month' | 'season';

export interface StockInsight {
  symbol: string;
  /** The team that owned it in the last week of the range it was owned. */
  owner: string;
  points: number;
  /** Its return over the weeks it was owned, compounded. */
  ret: number;
  weeks: number;
}

export interface StockRanking {
  /** The weeks counted, both included. Undefined before any week has a score. */
  from?: number;
  to?: number;
  top: StockInsight[];
  bottom: StockInsight[];
}

export interface Award {
  key: 'trader' | 'earner' | 'broke' | 'bench';
  title: string;
  /** What it is given for. */
  rule: string;
  teamId?: string;
  /** The winning number in words, such as "42.1 pts in Week 7 against Theta Gang". */
  value?: number;
  week?: number;
  opponent?: string;
}

/** Weeks with scores so far: final ones and the one being played. */
export function playedWeeks(ctx: SeasonContext, now: Date): number[] {
  if (ctx.draft.status !== 'complete') return [];
  return ctx.weeks.filter((w) => w.week >= ctx.firstWeek && weekStatus(w, now) !== 'upcoming').map((w) => w.week);
}

function cacheKey(ctx: SeasonContext, now: Date): string {
  const weeks = playedWeeks(ctx, now);
  const liveWeek = ctx.weeks.find((w) => weekStatus(w, now) === 'live');
  // A live week's scores move with the market, so it keys on the hour.
  const live = liveWeek ? `${liveWeek.week}@${Math.floor(now.getTime() / 3_600_000)}` : '';
  return [
    ctx.league.id,
    ctx.season,
    ctx.market.id,
    weeks.length,
    live,
    ctx.draft.picks.length,
    JSON.stringify([ctx.save.lineups, ctx.save.heroes ?? {}, ctx.save.transactions ?? [], ctx.save.trades ?? [], ctx.save.others ?? {}, ctx.league.settings.scoring]),
  ].join(':');
}

/** How many adds, drops and trades a team made this season. */
export function movesFor(ctx: SeasonContext, teamId: string): number {
  // A person's side of a trade is in their transactions too; computer managers change only by trading with people.
  const own = teamSave(ctx, teamId);
  if (own) return (own.transactions ?? []).length;
  return allTrades(ctx.save).filter((t) => t.team === teamId).length;
}

/**
 * Points a lineup left on its bench in a week: its best bench stocks set
 * against its worst starters, pair by pair, counting only where the bench
 * stock scored more. Sector spots are left out, so it is an upper bound.
 */
export function benchPointsIn(starterPoints: readonly number[], benchPoints: readonly number[]): number {
  const bench = [...benchPoints].sort((a, b) => b - a);
  const starters = [...starterPoints].sort((a, b) => a - b);
  let left = 0;
  for (let i = 0; i < Math.min(bench.length, starters.length); i++) {
    const gap = bench[i] - starters[i];
    if (gap <= 0) break;
    left += gap;
  }
  return left;
}

const insightCache = new Map<string, TeamInsight[]>();

/** Each team's season so far, in league order. */
export function teamInsights(ctx: SeasonContext, now: Date): TeamInsight[] {
  const key = cacheKey(ctx, now);
  const hit = insightCache.get(key);
  if (hit) return hit;
  const scoring = ctx.league.settings.scoring;
  const rows = new Map<string, TeamInsight & { sum: number }>(
    ctx.league.teams.map((t) => [t.id, { teamId: t.id, weeks: 0, averagePoints: 0, sum: 0, moves: movesFor(ctx, t.id), benchPoints: 0 }]),
  );
  for (const week of playedWeeks(ctx, now)) {
    const board = weekBoard(ctx.market, ctx.weeks[week - 1].days);
    const value = (sym: string) => stockPoints(board, sym, scoring)?.total ?? 0;
    for (const m of weekMatchups(ctx, week, now)) {
      for (const [side, other] of [
        [m.home, m.away],
        [m.away, m.home],
      ] as const) {
        const total = side.score.total;
        const row = rows.get(side.teamId);
        if (total === null || !row) continue;
        const s: TeamWeekScore = { teamId: side.teamId, week, total, opponent: other.teamId, live: m.status !== 'final' };
        row.weeks++;
        row.sum += total;
        if (!row.best || total > row.best.total) row.best = s;
        if (!row.worst || total < row.worst.total) row.worst = s;
        const bench = rosterFor(ctx, side.teamId, week).filter((sym) => !side.starters.includes(sym));
        row.benchPoints += benchPointsIn(side.starters.map(value), bench.map(value));
      }
    }
  }
  const out = [...rows.values()].map(({ sum, ...r }) => ({ ...r, averagePoints: r.weeks > 0 ? sum / r.weeks : 0 }));
  insightCache.set(key, out);
  return out;
}

/** The weeks a range covers, counting back from the last played week. */
export function rangeWeeks(played: readonly number[], range: InsightRange): number[] {
  if (played.length === 0) return [];
  if (range === 'week') return played.slice(-1);
  if (range === 'month') return played.slice(-4);
  return [...played];
}

/** The owned stocks that scored the most and the fewest points over a range. */
export function stockRanking(ctx: SeasonContext, now: Date, range: InsightRange, count = 3): StockRanking {
  const weeks = rangeWeeks(playedWeeks(ctx, now), range);
  if (weeks.length === 0) return { top: [], bottom: [] };
  const scoring = ctx.league.settings.scoring;
  const tally = new Map<string, StockInsight & { growth: number }>();
  for (const week of weeks) {
    const board = weekBoard(ctx.market, ctx.weeks[week - 1].days);
    for (const t of ctx.league.teams) {
      for (const symbol of rosterFor(ctx, t.id, week)) {
        const p = stockPoints(board, symbol, scoring);
        if (!p) continue;
        const row = tally.get(symbol) ?? { symbol, owner: t.id, points: 0, ret: 0, weeks: 0, growth: 1 };
        row.owner = t.id;
        row.points += p.total;
        row.growth *= 1 + p.ret;
        row.weeks++;
        tally.set(symbol, row);
      }
    }
  }
  const rows = [...tally.values()].map(({ growth, ...r }) => ({ ...r, ret: growth - 1 }));
  const byPoints = [...rows].sort((a, b) => b.points - a.points || a.symbol.localeCompare(b.symbol));
  const top = byPoints.slice(0, count);
  const bottom = byPoints
    .slice()
    .reverse()
    .filter((r) => !top.includes(r))
    .slice(0, count);
  return { from: weeks[0], to: weeks[weeks.length - 1], top, bottom };
}

function leader<T>(items: readonly T[], value: (x: T) => number | undefined, dir: 1 | -1): T | undefined {
  let best: T | undefined;
  let bestValue = 0;
  for (const x of items) {
    const v = value(x);
    if (v === undefined) continue;
    if (best === undefined || dir * (v - bestValue) > 0) {
      best = x;
      bestValue = v;
    }
  }
  return best;
}

/** The season's four awards. An award with nothing to give yet has no team. */
export function seasonAwards(insights: readonly TeamInsight[]): Award[] {
  const trader = leader(insights, (t) => (t.moves > 0 ? t.moves : undefined), 1);
  const earner = leader(insights, (t) => t.best?.total, 1);
  const broke = leader(insights, (t) => t.worst?.total, -1);
  const bench = leader(insights, (t) => (t.benchPoints > 0 ? t.benchPoints : undefined), 1);
  return [
    { key: 'trader', title: 'High-frequency trader', rule: 'Most adds, drops and trades', teamId: trader?.teamId, value: trader?.moves },
    {
      key: 'earner',
      title: 'Big earner',
      rule: 'The best single week',
      teamId: earner?.teamId,
      value: earner?.best?.total,
      week: earner?.best?.week,
      opponent: earner?.best?.opponent,
    },
    {
      key: 'broke',
      title: 'Putting the broke in brokerage',
      rule: 'The worst single week',
      teamId: broke?.teamId,
      value: broke?.worst?.total,
      week: broke?.worst?.week,
      opponent: broke?.worst?.opponent,
    },
    { key: 'bench', title: 'Hindsight capital', rule: 'Most points left on the bench', teamId: bench?.teamId, value: bench?.benchPoints },
  ];
}
