/**
 * The season engine. From the league, the clock, the market and what the
 * manager has saved, it derives the draft, rosters, weekly lineups, matchups
 * and standings. Nothing here is stored; it is all recomputed from those inputs.
 */
import type { MarketData } from '@/data/market/types';
import { seeded, shuffle } from '@/data/market/random';
import { gameWeekMonday, practiceUntil, practiceWeek, seasonWeeks, type SeasonPhase, type SeasonWeek } from '@/domain/calendar';
import { bestAvailable, pickPosition, rosters, snakeOrder, type Pick } from '@/domain/draft';
import { firstLeagueWeek, playoffWeeks } from '@/domain/rules';
import { bracketSeeds, regularSeasonPairs } from '@/domain/schedule';
import { leagueScore, lineupPoints, outcome, type LineupPoints } from '@/domain/points';
import { rosterAt, tradesFor, type Trade } from '@/domain/roster';
import { defaultStarters, heroFor, starterCaps } from '@/domain/lineup';
import { addDays, type DateStr } from '@/domain/time';
import type { SeasonSave } from '@/state/store';

import type { League, Team } from './league';
import { draftBoard, strategyRanking } from './rankings';

export type DraftStatus = 'scheduled' | 'live' | 'complete';

export interface DraftState {
  season: number;
  order: string[];
  /** The team on the clock for every overall pick. */
  sequence: string[];
  picks: Pick[];
  status: DraftStatus;
  total: number;
}

export function draftOrder(league: League, season: number): string[] {
  return shuffle(
    league.teams.map((t) => t.id),
    seeded(`${league.id}:${season}:order`),
  );
}

/** The season whose draft is open now, if any. December is the redraft. */
export function openDraftSeason(phase: SeasonPhase): number | null {
  return phase.kind === 'offseason' ? phase.nextSeason : null;
}

function teamRanking(league: League, team: Team, season: number, market: MarketData): string[] {
  return strategyRanking(draftBoard(market, season, league.settings.scoring), team.strategy, `${league.id}:${season}:${team.id}`);
}

/** The pick a team makes when it is not choosing itself: its queue first, then its own rankings. */
export function autoPick(
  league: League,
  season: number,
  market: MarketData,
  picks: readonly Pick[],
  teamId: string,
  queue: readonly string[] = [],
): Pick | undefined {
  const order = draftOrder(league, season);
  const sequence = snakeOrder(order, league.settings.rosterSize);
  const overall = picks.length + 1;
  if (overall > sequence.length || sequence[overall - 1] !== teamId) return undefined;
  const taken = new Set(picks.map((p) => p.symbol));
  const roster = picks.filter((p) => p.teamId === teamId).map((p) => p.symbol);
  const team = league.teams.find((t) => t.id === teamId)!;
  const symbol =
    bestAvailable(queue, roster, taken, league.settings) ??
    bestAvailable(teamRanking(league, team, season, market), roster, taken, league.settings);
  if (!symbol) return undefined;
  const { round, slot } = pickPosition(overall, order.length);
  return { overall, round, slot, teamId, symbol };
}

const autoDrafts = new Map<string, Pick[]>();

/** Finishes a draft with every remaining pick made automatically. */
export function completeDraft(league: League, season: number, market: MarketData, existing: readonly Pick[]): Pick[] {
  const key = `${market.source}:${league.id}:${season}:${existing.map((p) => p.symbol).join(',')}`;
  const hit = autoDrafts.get(key);
  if (hit) return hit;
  const order = draftOrder(league, season);
  const sequence = snakeOrder(order, league.settings.rosterSize);
  const picks = [...existing];
  while (picks.length < sequence.length) {
    const next = autoPick(league, season, market, picks, sequence[picks.length]);
    if (!next) break;
    picks.push(next);
  }
  autoDrafts.set(key, picks);
  return picks;
}

/**
 * The first season that can be played back: a draft ranks stocks on the
 * season before, so that year needs prices too.
 */
export function firstPlayableSeason(market: MarketData): number {
  const first = market.benchmark().bars[0]?.d;
  const year = first ? Number(first.slice(0, 4)) : Number(market.asOf.slice(0, 4));
  return year + 1;
}

export function getDraft(league: League, season: number, phase: SeasonPhase, save: SeasonSave, market: MarketData): DraftState {
  const order = draftOrder(league, season);
  const sequence = snakeOrder(order, league.settings.rosterSize);
  const total = sequence.length;
  const base = { season, order, sequence, total };
  if (openDraftSeason(phase) === season) {
    if (!save.picks) return { ...base, picks: [], status: 'scheduled' };
    return { ...base, picks: save.picks, status: save.picks.length >= total ? 'complete' : 'live' };
  }
  const started = phase.kind === 'offseason' ? season < phase.nextSeason : season <= phase.season;
  if (!started) return { ...base, picks: [], status: 'scheduled' };
  // The season has begun: any draft left unfinished was completed by autopick.
  return { ...base, picks: completeDraft(league, season, market, save.picks ?? []), status: 'complete' };
}

export interface SeasonContext {
  league: League;
  season: number;
  market: MarketData;
  save: SeasonSave;
  draft: DraftState;
  /** Rosters as drafted. Use rosterFor for a week, which adds later swaps. */
  draftRosters: Map<string, string[]>;
  weeks: SeasonWeek[];
  /** The first week with games: 1, or later for a league that starts in February. */
  firstWeek: number;
  /** The last regular-season week; the playoffs follow. */
  regularWeeks: number;
  /** Team order used for the round robin. */
  scheduleOrder: string[];
}

/** The first week with games in a league's season. */
export function leagueFirstWeek(league: League, season: number): number {
  return firstLeagueWeek(league.settings.format ?? 'fullYear', seasonWeeks(season).map((w) => w.monday));
}

/**
 * The season's context. With `practice`, its first week with games is played
 * on that December week instead (see practiceFor).
 */
export function seasonContext(
  league: League,
  season: number,
  phase: SeasonPhase,
  save: SeasonSave,
  market: MarketData,
  practice?: SeasonWeek,
): SeasonContext {
  const draft = getDraft(league, season, phase, save, market);
  const firstWeek = leagueFirstWeek(league, season);
  const weeks = practice ? seasonWeeks(season).map((w) => (w.week === practice.week ? practice : w)) : seasonWeeks(season);
  return {
    league,
    season,
    market,
    save,
    draft,
    draftRosters: rosters(draft.picks),
    weeks,
    firstWeek,
    regularWeeks: weeks.length - playoffWeeks(league.settings),
    scheduleOrder: shuffle(
      league.teams.map((t) => t.id),
      seeded(`${league.id}:${season}:schedule`),
    ),
  };
}

/** The last trading day before a date that has a price, or undefined. */
function lastIndexBefore(market: MarketData, symbol: string, date: DateStr): number | undefined {
  const s = market.series(symbol);
  for (let d = addDays(date, -1), tries = 0; tries < 10; d = addDays(d, -1), tries++) {
    const i = s.index.get(d);
    if (i !== undefined) return i;
  }
  return s.bars.length > 0 && s.bars[s.bars.length - 1].d < date ? s.bars.length - 1 : undefined;
}

function trailingReturn(market: MarketData, symbol: string, before: DateStr, days = 20): number {
  const i = lastIndexBefore(market, symbol, before);
  if (i === undefined || i < days) return 0;
  const bars = market.series(symbol).bars;
  return bars[i].c / bars[i - days].c - 1;
}

/**
 * The season of a team a person manages: the user's own, or another
 * manager's in a league played online. Undefined for a computer manager.
 */
export function teamSave(ctx: SeasonContext, teamId: string): SeasonSave | undefined {
  const team = ctx.league.teams.find((t) => t.id === teamId);
  if (team?.isUser) return ctx.save;
  return ctx.save.others?.[teamId];
}

const tradeLists = new WeakMap<SeasonSave, Trade[]>();

/** Every trade people made with computer managers this season: the user's and, online, everyone's. */
export function allTrades(save: SeasonSave): Trade[] {
  if (!save.others) return save.trades ?? [];
  const hit = tradeLists.get(save);
  if (hit) return hit;
  const list = [...(save.trades ?? []), ...Object.values(save.others).flatMap((o) => o.trades ?? [])];
  tradeLists.set(save, list);
  return list;
}

/** A team's roster in a week: its draft with every swap made before that week locked. */
export function rosterFor(ctx: SeasonContext, teamId: string, week: number): string[] {
  const drafted = ctx.draftRosters.get(teamId) ?? [];
  const own = teamSave(ctx, teamId);
  if (own) return rosterAt(drafted, own.transactions ?? [], week);
  // Computer managers change only by trading with people.
  const trades = allTrades(ctx.save);
  return trades.length ? rosterAt(drafted, tradesFor(trades, teamId), week) : drafted;
}

/** Who owns each stock in a week. */
export function ownersAt(ctx: SeasonContext, week: number): Map<string, string> {
  const out = new Map<string, string>();
  for (const teamId of ctx.draftRosters.keys()) for (const s of rosterFor(ctx, teamId, week)) out.set(s, teamId);
  return out;
}

/** The starters a team plays in a week. */
export function startersFor(ctx: SeasonContext, teamId: string, week: number): string[] {
  const roster = rosterFor(ctx, teamId, week);
  const n = ctx.league.settings.starters;
  const team = ctx.league.teams.find((t) => t.id === teamId)!;
  const own = teamSave(ctx, teamId);
  if (own) {
    let best: string[] | undefined;
    let bestWeek = 0;
    for (const [k, lineup] of Object.entries(own.lineups ?? {})) {
      const w = Number(k);
      if (w <= week && w > bestWeek && lineup.length > 0 && lineup.length <= n && lineup.every((s) => roster.includes(s))) {
        best = lineup;
        bestWeek = w;
      }
    }
    return best ?? defaultStarters(roster, n, starterCaps(ctx.league.settings));
  }
  // Computer managers start their favourites in order, within the starting spots like everyone.
  const caps = starterCaps(ctx.league.settings);
  if (team.strategy === 'momentum' || team.strategy === 'contrarian') {
    const monday = ctx.weeks[week - 1]?.monday ?? ctx.market.asOf;
    const dir = team.strategy === 'momentum' ? -1 : 1;
    const ranked = [...roster]
      .map((s) => ({ s, r: trailingReturn(ctx.market, s, monday) }))
      .sort((a, b) => dir * (a.r - b.r))
      .map((x) => x.s);
    return defaultStarters(ranked, n, caps);
  }
  return defaultStarters(roster, n, caps);
}

/** The stock whose points count double for a team in a week. */
export function heroOf(ctx: SeasonContext, teamId: string, week: number, starters: readonly string[] = startersFor(ctx, teamId, week)): string | undefined {
  return heroFor(starters, teamSave(ctx, teamId)?.heroes, week);
}

export type WeekStatus = 'upcoming' | 'live' | 'final';

export function weekStatus(week: SeasonWeek, now: Date): WeekStatus {
  if (now.getTime() >= week.endAt.getTime()) return 'final';
  if (now.getTime() >= week.lockAt.getTime()) return 'live';
  return 'upcoming';
}

export interface TeamWeek {
  teamId: string;
  starters: string[];
  hero?: string;
  score: LineupPoints;
}

export type MatchupKind = 'regular' | 'quarterfinal' | 'semifinal' | 'final' | 'third';

export interface Matchup {
  week: number;
  kind: MatchupKind;
  home: TeamWeek;
  away: TeamWeek;
  status: WeekStatus;
  /** The winner once final; null for a tie. */
  winner?: string | null;
}

function teamWeek(ctx: SeasonContext, teamId: string, week: SeasonWeek, status: WeekStatus): TeamWeek {
  const starters = startersFor(ctx, teamId, week.week);
  const hero = heroOf(ctx, teamId, week.week, starters);
  const score =
    status === 'upcoming'
      ? { total: null, parts: starters.map((symbol) => ({ symbol, points: null, hero: symbol === hero })) }
      : lineupPoints(ctx.market, starters, week.days, ctx.league.settings.scoring, hero);
  return { teamId, starters, hero, score };
}

function play(ctx: SeasonContext, a: string, b: string, week: SeasonWeek, kind: MatchupKind, now: Date): Matchup {
  const status = weekStatus(week, now);
  const home = teamWeek(ctx, a, week, status);
  const away = teamWeek(ctx, b, week, status);
  let winner: string | null | undefined;
  if (status === 'final' && home.score.total !== null && away.score.total !== null) {
    const o = outcome(home.score.total, away.score.total);
    winner = o === 'win' ? a : o === 'loss' ? b : null;
  }
  return { week: week.week, kind, home, away, status, winner };
}

export interface StandingRow {
  teamId: string;
  wins: number;
  losses: number;
  ties: number;
  /** Points scored over the season; breaks ties in the standings. */
  pointsFor: number;
  pointsAgainst: number;
  /** Points per week played. */
  averagePoints: number;
  /** What the table is sorted by: wins and average points, weighed by the league's scoring. */
  score: number;
}

const standingsCache = new Map<string, StandingRow[]>();

function lineupKey(ctx: SeasonContext): string {
  return JSON.stringify([ctx.save.lineups, ctx.save.heroes ?? {}, ctx.save.transactions ?? [], ctx.save.trades ?? [], ctx.save.others ?? {}]);
}

/** Regular-season standings from every final week up to `now`. */
export function standings(ctx: SeasonContext, now: Date): StandingRow[] {
  const finals = ctx.weeks.slice(ctx.firstWeek - 1, ctx.regularWeeks).filter((w) => weekStatus(w, now) === 'final');
  const key = `${ctx.league.id}:${ctx.season}:${finals.length}:${ctx.market.id}:${lineupKey(ctx)}:${ctx.draft.picks.length}:${JSON.stringify(ctx.league.settings.scoring)}`;
  const hit = standingsCache.get(key);
  if (hit) return hit;
  const rows = new Map<string, StandingRow>(
    ctx.league.teams.map((t) => [t.id, { teamId: t.id, wins: 0, losses: 0, ties: 0, pointsFor: 0, pointsAgainst: 0, averagePoints: 0, score: 0 }]),
  );
  if (ctx.draft.status === 'complete') {
    for (const w of finals) {
      for (const [a, b] of regularSeasonPairs(ctx.scheduleOrder, w.week - ctx.firstWeek + 1)) {
        const m = play(ctx, a, b, w, 'regular', now);
        const ra = rows.get(a)!;
        const rb = rows.get(b)!;
        const sa = m.home.score.total ?? 0;
        const sb = m.away.score.total ?? 0;
        ra.pointsFor += sa;
        ra.pointsAgainst += sb;
        rb.pointsFor += sb;
        rb.pointsAgainst += sa;
        if (m.winner === a) {
          ra.wins++;
          rb.losses++;
        } else if (m.winner === b) {
          rb.wins++;
          ra.losses++;
        } else {
          ra.ties++;
          rb.ties++;
        }
      }
    }
  }
  const scoring = ctx.league.settings.scoring;
  for (const r of rows.values()) {
    const played = r.wins + r.losses + r.ties;
    r.averagePoints = played > 0 ? r.pointsFor / played : 0;
    r.score = leagueScore(r.wins, r.ties, r.averagePoints, scoring);
  }
  const sorted = [...rows.values()].sort((x, y) => y.score - x.score || y.pointsFor - x.pointsFor);
  standingsCache.set(key, sorted);
  return sorted;
}

export function isPlayoffWeek(ctx: SeasonContext, week: number): boolean {
  return week > ctx.regularWeeks;
}

/** Every matchup of a week. Playoff weeks are empty until the rounds before them are final. */
export function weekMatchups(ctx: SeasonContext, week: number, now: Date): Matchup[] {
  const w = ctx.weeks[week - 1];
  if (!w || ctx.draft.status !== 'complete' || week < ctx.firstWeek) return [];
  if (!isPlayoffWeek(ctx, week)) {
    return regularSeasonPairs(ctx.scheduleOrder, week - ctx.firstWeek + 1).map(([a, b]) => play(ctx, a, b, w, 'regular', now));
  }
  const lastRegular = ctx.weeks[ctx.regularWeeks - 1];
  if (weekStatus(lastRegular, now) !== 'final') return [];
  const table = standings(ctx, now).map((r) => r.teamId);
  const rounds = playoffWeeks(ctx.league.settings);
  const size = 2 ** rounds;
  // Each round pairs neighbours in bracket order; the winners move on in that order.
  let alive = bracketSeeds(size).map((seed) => table[seed]);
  let semis: Matchup[] = [];
  for (let round = 1; round <= rounds; round++) {
    const roundWeek = ctx.weeks[ctx.regularWeeks + round - 1];
    const left = rounds - round;
    const kind: MatchupKind = left === 0 ? 'final' : left === 1 ? 'semifinal' : 'quarterfinal';
    const games: Matchup[] = [];
    for (let i = 0; i < alive.length; i += 2) games.push(play(ctx, alive[i], alive[i + 1], roundWeek, kind, now));
    if (left === 0 && semis.length === 2) games.push(play(ctx, loserOf(semis[0]), loserOf(semis[1]), roundWeek, 'third', now));
    if (roundWeek.week === week) return games;
    if (games.some((m) => m.status !== 'final')) return [];
    if (kind === 'semifinal') semis = games;
    alive = games.map(winnerOf);
  }
  return [];
}

/** Who goes through: a tie goes to the higher seed, who is listed first. */
function winnerOf(m: Matchup): string {
  return m.winner === m.away.teamId ? m.away.teamId : m.home.teamId;
}

function loserOf(m: Matchup): string {
  return winnerOf(m) === m.home.teamId ? m.away.teamId : m.home.teamId;
}

export function matchupFor(ctx: SeasonContext, teamId: string, week: number, now: Date): Matchup | undefined {
  return weekMatchups(ctx, week, now).find((m) => m.home.teamId === teamId || m.away.teamId === teamId);
}

/** The champion once the final is decided. Ties go to the higher seed. */
export function champion(ctx: SeasonContext, now: Date): string | undefined {
  const final = weekMatchups(ctx, ctx.weeks.length, now).find((m) => m.kind === 'final');
  if (!final || final.status !== 'final') return undefined;
  return final.winner ?? final.home.teamId;
}

/**
 * The week whose rosters a screen shows: the one the manager can still change,
 * else the one being played, else the last.
 */
export function rosterWeek(ctx: SeasonContext, phase: SeasonPhase): number {
  const edit = editableWeek(ctx, phase);
  if (edit !== undefined) return edit;
  if (phase.kind === 'live' && phase.season === ctx.season) return phase.week.week;
  return ctx.weeks.length;
}

/** The week whose lineup the manager can still change, if any. */
export function editableWeek(ctx: SeasonContext, phase: SeasonPhase): number | undefined {
  if (ctx.draft.status !== 'complete') return undefined;
  // A December week holds the lineup it is played with until New York closes on Friday.
  if (phase.kind === 'live' && phase.week.practice) return undefined;
  if (phase.kind === 'offseason') return phase.nextSeason === ctx.season ? 1 : undefined;
  if (phase.season !== ctx.season) return undefined;
  const next = phase.kind === 'upcoming' ? phase.week.week : phase.week.week + 1;
  return next <= ctx.weeks.length ? next : undefined;
}

/**
 * The December week being played now: the game week under way, if the
 * offseason has room for all of it before the season's first lock.
 */
export function practiceMondayNow(phase: SeasonPhase, now: Date): DateStr | undefined {
  if (phase.kind !== 'offseason') return undefined;
  const monday = gameWeekMonday(now);
  const until = practiceUntil(practiceWeek(phase.nextSeason, 1, monday));
  return until.getTime() <= phase.firstLock.getTime() ? monday : undefined;
}

export interface Practice {
  /** The league's first week with games, on the December dates. */
  week: SeasonWeek;
  /** The phase the league plays in: live until the practice week ends. */
  phase: SeasonPhase;
}

/**
 * Once a league has drafted, every December week is played: from its lock
 * until the next Sunday's lock the week under way replaces the first week
 * with games of the season drafted for, scored on that week's real prices.
 * The weekend shows its result and opens lineups for the next one. From the
 * season's first lock, Week 1 is played on its real dates and December
 * counts for nothing.
 */
export function practiceFor(league: League, season: number, phase: SeasonPhase, now: Date): Practice | undefined {
  if (phase.kind !== 'offseason' || phase.nextSeason !== season) return undefined;
  const monday = practiceMondayNow(phase, now);
  if (!monday) return undefined;
  const week = practiceWeek(season, leagueFirstWeek(league, season), monday);
  const t = now.getTime();
  const until = practiceUntil(week).getTime();
  if (t < week.lockAt.getTime() || t >= until || until > phase.firstLock.getTime()) return undefined;
  return { week, phase: t < week.endAt.getTime() ? { kind: 'live', season, week } : phase };
}
