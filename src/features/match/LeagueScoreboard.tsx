import { router } from 'expo-router';
import { useMemo } from 'react';

import { weekday } from '@/design';
import { dailyTotals } from '@/domain/points';
import { teamById, userTeam } from '@/game/league';
import { matchupFor, type TeamWeek } from '@/game/season';
import type { LeagueView } from '@/game/useLeague';
import { actions } from '@/state/store';

import { Scoreboard } from './Scoreboard';

/**
 * The week to put on the scoreboard: the live one, or between weeks the one
 * that just finished. Nothing in the offseason or before the league's first week.
 */
function scoreboardWeek(view: LeagueView): number | undefined {
  const { phase, ctx } = view;
  if (phase.kind === 'offseason' || phase.season !== ctx.season) return undefined;
  const w = phase.kind === 'live' ? phase.week.week : phase.week.week - 1;
  return w >= ctx.firstWeek ? w : undefined;
}

/** Whether there is a league game to put on the scoreboard. */
export function hasLeagueScoreboard(view: LeagueView): boolean {
  const w = scoreboardWeek(view);
  return !!w && !!matchupFor(view.ctx, userTeam(view.league).id, w, view.now);
}

/** The manager's league game this week as a scoreboard, or null when there is no game to show. */
export function LeagueScoreboard({ view }: { view: LeagueView }) {
  const { league, ctx, now, market } = view;
  const me = userTeam(league);
  const weekNo = scoreboardWeek(view);
  const m = weekNo ? matchupFor(ctx, me.id, weekNo, now) : undefined;

  const data = useMemo(() => {
    if (!m) return undefined;
    const w = ctx.weeks[m.week - 1];
    const counted = w.days.filter((d) => d <= market.asOf);
    const run = (t: TeamWeek) => dailyTotals(market, t.starters, counted, league.settings.scoring, t.hero).map((v) => v ?? 0);
    const mine = m.home.teamId === me.id ? m.home : m.away;
    const theirs = m.home.teamId === me.id ? m.away : m.home;
    return { w, counted, mine, theirs, myDaily: run(mine), theirDaily: run(theirs) };
  }, [m, ctx, market, league, me.id]);

  if (!m || !data) return null;
  const { w, counted, mine, theirs } = data;
  const opp = teamById(league, theirs.teamId);
  const note =
    m.status === 'live'
      ? counted.length === 0
        ? 'Scores start at the New York open.'
        : `${counted.length} of ${w.days.length} trading days counted.`
      : m.status === 'final'
        ? 'Final at the Friday close.'
        : undefined;

  return (
    <Scoreboard
      where={league.name}
      onWhere={() => {
        actions.setActiveTeam(league.id);
        router.navigate('/leagues');
      }}
      week={m.week}
      status={m.status}
      me={{ name: me.name, initials: me.initials, color: me.color, score: mine.score.total, daily: data.myDaily }}
      them={{ name: opp.name, initials: opp.initials, color: opp.color, score: theirs.score.total, daily: data.theirDaily, detail: opp.manager }}
      days={w.days.map((d) => weekday(d))}
      note={note}
      onRename={(name) => actions.renameLeagueTeam(league.id, name)}
      onOpen={() => router.navigate('/match')}
    />
  );
}
