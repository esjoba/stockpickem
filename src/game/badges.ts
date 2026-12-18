/**
 * In-season badges: things a team earns in a week, such as a hot streak, a
 * photo finish or a stock that came out of nowhere. Unlike the season awards,
 * which go to one team at the end, a badge can be earned by any team, again
 * and again. Only weeks that are final hand out badges.
 */
import { seasonWeeks, seasonYear } from '@/domain/calendar';
import { dailyTotals, leagueScore, outcome, stockPoints, weekBoard, type WeekBoard } from '@/domain/points';
import { weeklyReturns, stdev } from '@/domain/stats';

import { isPlayoffWeek, rosterFor, weekMatchups, type Matchup, type SeasonContext } from './season';

export type BadgeKey =
  | 'hotStreak'
  | 'iceCold'
  | 'icarus'
  | 'phoenix'
  | 'photoFinish'
  | 'comebackKid'
  | 'marginCall'
  | 'badBeat'
  | 'giantKiller'
  | 'johnCena'
  | 'topOfTheTape'
  | 'calledIt'
  | 'tenForTen'
  | 'redWedding'
  | 'paperHands';

/** The numbers the badges are judged by. Point cut-offs were set on the 2025 and 2026 seasons with the default scoring. */
export const BADGE_RULES = {
  /** Wins (or losses) in a row that earn a streak badge, each once per streak. */
  streaks: [3, 5, 8],
  /** The smallest fall or jump from one week's score to the next for Icarus and Phoenix. */
  swing: 75,
  /** A win by less than this is a photo finish. */
  photoFinish: 1,
  /** How far behind at the second-to-last close a comeback starts. */
  comeback: 20,
  /** A loss by at least this is a margin call. */
  marginCall: 60,
  /** Standard deviations above its own average week a starter must beat. */
  johnCenaSd: 3,
  /** Weeks of history behind a stock's average, and the fewest it needs. */
  historyWeeks: 52,
  minHistoryWeeks: 26,
  /** Regular-season weeks played before there is a leader to topple. */
  giantKillerAfter: 3,
  /** The S&P 500 ranks a stock let go must reach for paper hands. */
  paperHandsRank: 3,
} as const;

export interface BadgeInfo {
  key: BadgeKey;
  title: string;
  /** How it is earned. */
  rule: string;
  flavour: string;
  /** Whether it is good news or bad for the team that earns it. */
  good: boolean;
}

const R = BADGE_RULES;
const streakList = `${R.streaks.slice(0, -1).join(', ')} and ${R.streaks[R.streaks.length - 1]}`;

/** Every badge, in the order they are shown. */
export const BADGES: readonly BadgeInfo[] = [
  { key: 'hotStreak', title: 'Hot streak', rule: `${streakList} wins in a row. A tie ends the streak`, flavour: "Three straight. Don't touch anything.", good: true },
  { key: 'iceCold', title: 'Ice cold', rule: `${streakList} losses in a row`, flavour: 'Have you tried turning your portfolio off and on again?', good: false },
  { key: 'icarus', title: 'Icarus', rule: `The league's biggest fall from one week's score to the next, at least ${R.swing} points`, flavour: 'Flew too close to the sun.', good: false },
  { key: 'phoenix', title: 'Phoenix', rule: `The league's biggest jump from a loss to a win the next week, at least ${R.swing} points`, flavour: 'Back from the ashes.', good: true },
  { key: 'photoFinish', title: 'Photo finish', rule: `Won by less than ${R.photoFinish} point`, flavour: 'Decided by a rounding error.', good: true },
  { key: 'comebackKid', title: 'Comeback kid', rule: `Behind by ${R.comeback} or more at the second-to-last close, and won`, flavour: "It's not over until the closing bell.", good: true },
  { key: 'marginCall', title: 'Margin call', rule: `Lost by ${R.marginCall} points or more`, flavour: 'Please deposit additional funds.', good: false },
  { key: 'badBeat', title: 'Bad beat', rule: 'The second-best score in the league, and still lost', flavour: 'Wrong opponent, wrong week.', good: false },
  { key: 'giantKiller', title: 'Giant killer', rule: 'Beat the league leader from the bottom third of the table', flavour: 'David sends his regards.', good: true },
  { key: 'johnCena', title: 'John Cena', rule: `A starter beat its own average week by more than ${R.johnCenaSd} standard deviations`, flavour: "You didn't see that coming.", good: true },
  { key: 'topOfTheTape', title: 'Top of the tape', rule: 'Started the best stock in the S&P 500 that week', flavour: 'Best stock in America, and you had it.', good: true },
  { key: 'calledIt', title: 'Called it', rule: "The hero was the team's best starter", flavour: 'Star player, star pick.', good: true },
  { key: 'tenForTen', title: 'Ten for ten', rule: 'Every starter finished the week up', flavour: 'All green.', good: true },
  { key: 'redWedding', title: 'Red wedding', rule: 'Every starter finished the week down', flavour: 'Nobody survived.', good: false },
  { key: 'paperHands', title: 'Paper hands', rule: `Let go of a stock that finished in the S&P 500's top ${R.paperHandsRank} the next week`, flavour: 'Sold the bottom.', good: false },
];

export const BADGE_INFO = Object.fromEntries(BADGES.map((b) => [b.key, b])) as Record<BadgeKey, BadgeInfo>;

export interface EarnedBadge {
  key: BadgeKey;
  teamId: string;
  week: number;
  /** The team played, for badges won in a matchup. */
  opponent?: string;
  /** The stock behind it: John Cena, Top of the tape, Called it, Paper hands. */
  symbol?: string;
  /** Its number: the streak length, the swing or margin in points, or the stock's return. */
  value?: number;
}

interface Side {
  teamId: string;
  opponent: string;
  total: number;
  theirs: number;
  starters: string[];
  hero?: string;
  matchup: Matchup;
  home: boolean;
}

/** A stock's weekly returns over the season before and this one, keyed by each week's Monday. */
const histories = new Map<string, Array<{ monday: string; ret: number }>>();

function history(ctx: SeasonContext, symbol: string): Array<{ monday: string; ret: number }> {
  const key = `${ctx.market.id}:${ctx.season}:${symbol}`;
  let h = histories.get(key);
  if (!h) {
    const series = ctx.market.series(symbol);
    // Whole calendar years, so a league playing two seasons a year looks back the same way.
    const year = seasonYear(ctx.season);
    h = [year - 1, year].flatMap((year) => {
      const mondays = new Map(seasonWeeks(year).map((w) => [w.week, w.monday]));
      return weeklyReturns(series, year).map((w) => ({ monday: mondays.get(w.week)!, ret: w.ret }));
    });
    histories.set(key, h);
  }
  return h;
}

/** Whether a stock's week beat its average week before it by the John Cena margin. */
export function beatsItsUsual(past: readonly number[], ret: number, sd: number = R.johnCenaSd): boolean {
  if (past.length < R.minHistoryWeeks) return false;
  const mean = past.reduce((a, b) => a + b, 0) / past.length;
  const s = stdev(past);
  return s > 0 && ret > mean + sd * s;
}

function johnCena(ctx: SeasonContext, symbol: string, monday: string, ret: number): boolean {
  const past = history(ctx, symbol)
    .filter((w) => w.monday < monday)
    .slice(-R.historyWeeks)
    .map((w) => w.ret);
  return beatsItsUsual(past, ret);
}

/** The team or teams with the largest value, if it reaches `min`. */
function leaders(values: ReadonlyMap<string, number>, min: number): Array<[string, number]> {
  let best = -Infinity;
  for (const v of values.values()) best = Math.max(best, v);
  if (best < min) return [];
  return [...values].filter(([, v]) => Math.abs(v - best) < 0.005);
}

const cache = new Map<string, EarnedBadge[]>();

function cacheKey(ctx: SeasonContext, finals: number): string {
  return [
    ctx.league.id,
    ctx.season,
    ctx.market.id,
    finals,
    ctx.draft.picks.length,
    JSON.stringify([ctx.save.lineups, ctx.save.heroes ?? {}, ctx.save.transactions ?? [], ctx.save.trades ?? [], ctx.save.others ?? {}, ctx.league.settings.scoring]),
  ].join(':');
}

/** Every badge earned this season so far, week by week. */
export function earnedBadges(ctx: SeasonContext, now: Date): EarnedBadge[] {
  if (ctx.draft.status !== 'complete') return [];
  const weeks = ctx.weeks.filter((w) => w.week >= ctx.firstWeek && w.endAt.getTime() <= now.getTime());
  const key = cacheKey(ctx, weeks.length);
  const hit = cache.get(key);
  if (hit) return hit;

  const scoring = ctx.league.settings.scoring;
  // Point cut-offs are set for 1 point per percent; a league that scores returns higher scales them.
  const scale = Math.max(scoring.pointsPerPercent * (scoring.gearing ?? 1), 0.01);
  const out: EarnedBadge[] = [];
  const streak = new Map<string, { dir: 1 | -1; n: number }>();
  const lastWeek = new Map<string, { week: number; total: number; lost: boolean }>();
  // The table before each week, kept as the weeks go: wins, ties, points and weeks played.
  const table = new Map(ctx.league.teams.map((t) => [t.id, { wins: 0, ties: 0, points: 0, played: 0 }]));
  let regularPlayed = 0;

  for (const w of weeks) {
    const matchups = weekMatchups(ctx, w.week, now).filter((m) => m.status === 'final');
    if (matchups.length === 0) continue;
    const board: WeekBoard = weekBoard(ctx.market, w.days);
    const sides: Side[] = matchups.flatMap((m) => {
      const a = m.home;
      const b = m.away;
      if (a.score.total === null || b.score.total === null) return [];
      return [
        { teamId: a.teamId, opponent: b.teamId, total: a.score.total, theirs: b.score.total, starters: a.starters, hero: a.hero, matchup: m, home: true },
        { teamId: b.teamId, opponent: a.teamId, total: b.score.total, theirs: a.score.total, starters: b.starters, hero: b.hero, matchup: m, home: false },
      ];
    });
    const give = (b: EarnedBadge) => out.push(b);

    // The table as it stood when the week locked.
    const ranked = [...table.entries()]
      .map(([teamId, r]) => ({ teamId, score: leagueScore(r.wins, r.ties, r.played ? r.points / r.played : 0, scoring), points: r.points }))
      .sort((x, y) => y.score - x.score || y.points - x.points)
      .map((r) => r.teamId);
    const regular = !isPlayoffWeek(ctx, w.week);
    const leader = regular && regularPlayed >= R.giantKillerAfter ? ranked[0] : undefined;
    const bottomFrom = ranked.length - Math.floor(ranked.length / 3);

    // The week's scores, best first, for the bad beat.
    const totals = sides.map((s) => s.total).sort((x, y) => y - x);
    const second = totals.find((t) => outcome(t, totals[0]) === 'loss');

    const falls = new Map<string, number>();
    const jumps = new Map<string, number>();

    for (const s of sides) {
      const result = outcome(s.total, s.theirs);
      const margin = s.total - s.theirs;
      const vs = { teamId: s.teamId, week: w.week, opponent: s.opponent };

      // Streaks: a tie ends either kind.
      const prev = streak.get(s.teamId);
      const dir = result === 'win' ? 1 : result === 'loss' ? -1 : 0;
      const run = dir === 0 ? undefined : prev && prev.dir === dir ? { dir, n: prev.n + 1 } : { dir, n: 1 };
      if (run) streak.set(s.teamId, run as { dir: 1 | -1; n: number });
      else streak.delete(s.teamId);
      if (run && (R.streaks as readonly number[]).includes(run.n)) give({ ...vs, key: run.dir === 1 ? 'hotStreak' : 'iceCold', value: run.n });

      const before = lastWeek.get(s.teamId);
      if (before && before.week === w.week - 1) {
        falls.set(s.teamId, before.total - s.total);
        if (before.lost && result === 'win') jumps.set(s.teamId, s.total - before.total);
      }
      lastWeek.set(s.teamId, { week: w.week, total: s.total, lost: result === 'loss' });

      if (result === 'win' && margin < R.photoFinish) give({ ...vs, key: 'photoFinish', value: margin });
      if (result === 'loss' && -margin >= R.marginCall * scale) give({ ...vs, key: 'marginCall', value: -margin });
      if (result === 'loss' && second !== undefined && outcome(s.total, second) === 'tie' && totals.filter((t) => outcome(t, second) === 'tie').length === 1) {
        give({ ...vs, key: 'badBeat', value: s.total });
      }
      if (result === 'win' && leader !== undefined && s.opponent === leader && ranked.indexOf(s.teamId) >= bottomFrom) give({ ...vs, key: 'giantKiller' });

      if (result === 'win' && w.days.length >= 2) {
        const side = s.home ? s.matchup.home : s.matchup.away;
        const other = s.home ? s.matchup.away : s.matchup.home;
        const mine = dailyTotals(ctx.market, side.starters, w.days, scoring, side.hero);
        const theirs = dailyTotals(ctx.market, other.starters, w.days, scoring, other.hero);
        const i = w.days.length - 2;
        const gap = (theirs[i] ?? 0) - (mine[i] ?? 0);
        if (mine[i] !== null && theirs[i] !== null && gap >= R.comeback * scale) give({ ...vs, key: 'comebackKid', value: gap });
      }

      // The starters, by their own points (the hero's not multiplied).
      const parts = s.starters.map((symbol) => ({ symbol, p: stockPoints(board, symbol, scoring) })).filter((x) => x.p !== null);
      for (const { symbol, p } of parts) {
        if (p!.overallRank === 1) give({ ...vs, key: 'topOfTheTape', symbol, value: p!.ret });
        if (p!.ret > 0 && johnCena(ctx, symbol, w.monday, p!.ret)) give({ ...vs, key: 'johnCena', symbol, value: p!.ret });
      }
      const hero = parts.find((x) => x.symbol === s.hero);
      if (hero && parts.length > 1 && parts.every((x) => x.p!.total <= hero.p!.total)) give({ ...vs, key: 'calledIt', symbol: hero.symbol, value: hero.p!.total });
      const full = parts.length === ctx.league.settings.starters;
      if (full && parts.every((x) => x.p!.ret > 0)) give({ ...vs, key: 'tenForTen' });
      if (full && parts.every((x) => x.p!.ret < 0)) give({ ...vs, key: 'redWedding' });
    }

    for (const [teamId, value] of leaders(falls, R.swing * scale)) give({ key: 'icarus', teamId, week: w.week, value });
    for (const [teamId, value] of leaders(jumps, R.swing * scale)) give({ key: 'phoenix', teamId, week: w.week, value });

    // Paper hands: stocks a team had last week and not this week, that then ranked near the top.
    if (w.week > ctx.firstWeek) {
      for (const t of ctx.league.teams) {
        const now = new Set(rosterFor(ctx, t.id, w.week));
        for (const symbol of rosterFor(ctx, t.id, w.week - 1)) {
          if (now.has(symbol)) continue;
          const rank = board.overallRank.get(symbol);
          if (rank !== undefined && rank <= R.paperHandsRank) give({ key: 'paperHands', teamId: t.id, week: w.week, symbol, value: board.returns.get(symbol) });
        }
      }
    }

    if (regular) {
      regularPlayed++;
      for (const s of sides) {
        const r = table.get(s.teamId);
        if (!r) continue;
        const o = outcome(s.total, s.theirs);
        if (o === 'win') r.wins++;
        if (o === 'tie') r.ties++;
        r.points += s.total;
        r.played++;
      }
    }
  }
  const order = new Map(BADGES.map((b, i) => [b.key, i]));
  out.sort((a, b) => a.week - b.week || order.get(a.key)! - order.get(b.key)!);
  cache.set(key, out);
  return out;
}

/** The badges a team earned in one week. */
export function badgesIn(earned: readonly EarnedBadge[], teamId: string, week: number): EarnedBadge[] {
  return earned.filter((b) => b.teamId === teamId && b.week === week);
}

export interface BadgeCount {
  key: BadgeKey;
  /** Times each team earned it, most first. */
  teams: Array<{ teamId: string; count: number; lastWeek: number }>;
  total: number;
}

/** How often each badge was earned, and by whom. */
export function badgeCounts(earned: readonly EarnedBadge[]): BadgeCount[] {
  return BADGES.map(({ key }) => {
    const byTeam = new Map<string, { teamId: string; count: number; lastWeek: number }>();
    for (const b of earned) {
      if (b.key !== key) continue;
      const row = byTeam.get(b.teamId) ?? { teamId: b.teamId, count: 0, lastWeek: 0 };
      row.count++;
      row.lastWeek = Math.max(row.lastWeek, b.week);
      byTeam.set(b.teamId, row);
    }
    const teams = [...byTeam.values()].sort((a, b) => b.count - a.count || b.lastWeek - a.lastWeek);
    return { key, teams, total: teams.reduce((s, t) => s + t.count, 0) };
  });
}
