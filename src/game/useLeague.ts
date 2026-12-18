/** Everything a league screen needs, derived from the clock and saved state. */
import { useEffect, useMemo } from 'react';

import { previousSeasonOf, type SeasonPhase, type SeasonWeek } from '@/domain/calendar';
import { actions, getSeason, seasonKey, useAppState, withPending } from '@/state/store';

import { useGameClock, type GameClock } from './clock';
import { getLeague, leaguePhaseAt, withScoring, type League } from './league';
import { getDraft, practiceFor, seasonContext, type DraftState, type SeasonContext } from './season';

export interface LeagueView extends GameClock {
  league: League;
  /** The season the manager's team plays in: the next one once it is drafted. */
  ctx: SeasonContext;
  /** The season with results to show: last season during the offseason. */
  results: SeasonContext;
  /** The draft that is open now (December), if any. */
  openDraft: DraftState | null;
  /** A created league that has not played a season yet: ctx and results are its first season. */
  isNew: boolean;
  /**
   * The December week this league is playing, or has just played, with its
   * Week 1 matchups. `phase` is live while it is played.
   */
  practice?: SeasonWeek;
  /**
   * While a December week is being played: the season as it will be once the
   * week ends and the pending orders go through, with the phase to change it in.
   * Buys, sales and trades placed now are made against it.
   */
  orders?: { ctx: SeasonContext; phase: SeasonPhase };
}

export function useLeague(leagueId: string, tickMs?: number): LeagueView | undefined {
  const clock = useGameClock(tickMs);
  const app = useAppState();
  // Leagues are rebuilt with their edits on each read, so only re-read when those change.
  const base = useMemo(() => getLeague(leagueId), [leagueId, app.createdLeagues, app.leagueEdits, app.teamNames, app.profile, app.online]);
  const scoring = app.leagueScoring[leagueId];
  const league = useMemo(() => (base ? withScoring(base, scoring) : undefined), [base, scoring]);
  const { market } = clock;
  // A league that plays two seasons a year has a June redraft as well as December's.
  const format = league?.settings.format;
  const phase = useMemo(() => (format === 'twoSeasons' ? leaguePhaseAt(format, clock.now) : clock.phase), [format, clock]);

  const view = useMemo<LeagueView | undefined>(() => {
    if (!league) return undefined;
    const withPhase = { ...clock, phase };
    const make = (season: number) => seasonContext(league, season, phase, withPending(getSeason(app, league.id, season)), market);
    const first = league.firstSeason;
    if (phase.kind === 'offseason') {
      const next = phase.nextSeason;
      const save = getSeason(app, league.id, next);
      const openDraft = getDraft(league, next, phase, save, market);
      const drafted = openDraft.status === 'complete' && (first === undefined || first === next);
      const practice = drafted ? practiceFor(league, next, phase, clock.now) : undefined;
      if (practice) {
        const live = practice.phase.kind === 'live';
        // The week under way plays with the rosters it locked with; orders wait for it to end.
        const ctx = seasonContext(league, next, practice.phase, live ? save : withPending(save), market, practice.week);
        const isNew = first === next;
        const results = isNew || live ? ctx : make(previousSeasonOf(next));
        const orders = live ? { ctx: make(next), phase } : undefined;
        return { ...withPhase, phase: practice.phase, league, ctx, results, openDraft, isNew, practice: practice.week, orders };
      }
      if (first !== undefined && next <= first) {
        const ctx = make(first);
        return { ...withPhase, league, ctx, results: ctx, openDraft: next === first ? openDraft : null, isNew: true };
      }
      const results = make(previousSeasonOf(next));
      const ctx = openDraft.status === 'complete' ? make(next) : results;
      return { ...withPhase, league, ctx, results, openDraft, isNew: false };
    }
    if (first !== undefined && phase.season < first) {
      const ctx = make(first);
      return { ...withPhase, league, ctx, results: ctx, openDraft: null, isNew: true };
    }
    const ctx = make(phase.season);
    return { ...withPhase, league, ctx, results: ctx, openDraft: null, isNew: false };
  }, [league, phase, market, app, clock]);

  // Orders placed during a December week go through once it has ended.
  const settleSeason = view && !view.orders ? view.ctx.season : undefined;
  const waiting = league && settleSeason !== undefined ? (app.seasons[seasonKey(league.id, settleSeason)]?.pending?.length ?? 0) : 0;
  useEffect(() => {
    if (league && settleSeason !== undefined && waiting > 0) actions.settleOrders(league.id, settleSeason);
  }, [league, settleSeason, waiting]);

  return view;
}
