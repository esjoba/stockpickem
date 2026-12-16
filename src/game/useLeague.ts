/** Everything a league screen needs, derived from the clock and saved state. */
import { useMemo } from 'react';

import { getSeason, useAppState } from '@/state/store';

import { useGameClock, type GameClock } from './clock';
import { getLeague, withScoring, type League } from './league';
import { getDraft, seasonContext, type DraftState, type SeasonContext } from './season';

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
}

export function useLeague(leagueId: string, tickMs?: number): LeagueView | undefined {
  const clock = useGameClock(tickMs);
  const app = useAppState();
  // Leagues are rebuilt with their edits on each read, so only re-read when those change.
  const base = useMemo(() => getLeague(leagueId), [leagueId, app.createdLeagues, app.leagueEdits, app.teamNames]);
  const scoring = app.leagueScoring[leagueId];
  const league = useMemo(() => (base ? withScoring(base, scoring) : undefined), [base, scoring]);
  const { phase, market } = clock;

  return useMemo(() => {
    if (!league) return undefined;
    const make = (season: number) => seasonContext(league, season, phase, getSeason(app, league.id, season), market);
    const first = league.firstSeason;
    if (phase.kind === 'offseason') {
      const next = phase.nextSeason;
      const openDraft = getDraft(league, next, phase, getSeason(app, league.id, next), market);
      if (first !== undefined && next <= first) {
        const ctx = make(first);
        return { ...clock, league, ctx, results: ctx, openDraft: next === first ? openDraft : null, isNew: true };
      }
      const results = make(next - 1);
      const ctx = openDraft.status === 'complete' ? make(next) : results;
      return { ...clock, league, ctx, results, openDraft, isNew: false };
    }
    if (first !== undefined && phase.season < first) {
      const ctx = make(first);
      return { ...clock, league, ctx, results: ctx, openDraft: null, isNew: true };
    }
    const ctx = make(phase.season);
    return { ...clock, league, ctx, results: ctx, openDraft: null, isNew: false };
  }, [league, phase, market, app, clock]);
}
