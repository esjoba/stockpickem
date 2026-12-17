/**
 * The demo team: a league team on a clock of its own, set to the 2026 season,
 * so a draft, a matchup and a season on the public leaderboard can be shown
 * again and again. The demo steps through fixed moments: draft day, then
 * every week once while it is being played and once when it is final.
 */
import { useMemo } from 'react';

import { seasonWeeks } from '@/domain/calendar';
import { weekKey } from '@/domain/roster';
import { addDays, centralEuropeTime, newYorkTime } from '@/domain/time';
import { useAppState, type PublicTeamSave } from '@/state/store';

import { DEMO_SEASON, DEMO_TEAM_ID, canHaveDemoTeam, userTeam } from './league';
import type { SeasonContext } from './season';
import { useLeague } from './useLeague';

export type DemoStageKind = 'draft' | 'live' | 'final';

export interface DemoStage {
  kind: DemoStageKind;
  /** The season week, for a live or final stage. */
  week?: number;
  at: number;
  /** Such as "Week 12, live". */
  label: string;
}

const HOUR_MS = 60 * 60 * 1000;

let stages: DemoStage[] | undefined;

/** Every moment the demo can stand on, in order. */
export function demoStages(): DemoStage[] {
  if (stages) return stages;
  const weeks = seasonWeeks(DEMO_SEASON);
  // Draft day: the Sunday afternoon before Week 1 locks that evening.
  const draftDay = centralEuropeTime(addDays(weeks[0].monday, -1), 14, 0);
  const out: DemoStage[] = [{ kind: 'draft', at: draftDay.getTime(), label: 'Draft day' }];
  for (const w of weeks) {
    // Live: an hour after the close of the week's middle day, with two or more closes still to come.
    const mid = w.days[Math.max(0, Math.min(2, w.days.length - 2))];
    out.push({ kind: 'live', week: w.week, at: newYorkTime(mid, 17).getTime(), label: `Week ${w.week}, live` });
    // Final: the Saturday morning after.
    out.push({ kind: 'final', week: w.week, at: w.endAt.getTime() + 15 * HOUR_MS, label: `Week ${w.week}, final` });
  }
  stages = out;
  return out;
}

/** The stage the demo clock stands on: the last one at or before it. */
export function demoStageIndex(at: number): number {
  const all = demoStages();
  let i = 0;
  while (i + 1 < all.length && all[i + 1].at <= at) i++;
  return i;
}

/** The next final week from a stage, for playing the season through. */
export function nextFinalIndex(from: number): number | undefined {
  const all = demoStages();
  for (let i = from + 1; i < all.length; i++) if (all[i].kind === 'final') return i;
  return undefined;
}

/**
 * The demo team as a public team: its drafted roster, lineups and swaps, so
 * it also plays on the public leaderboard from Week 1.
 */
export function demoPublicTeam(ctx: SeasonContext): PublicTeamSave | undefined {
  if (ctx.draft.status !== 'complete') return undefined;
  const me = userTeam(ctx.league);
  const start = ctx.draftRosters.get(me.id);
  if (!start) return undefined;
  const key = (w: string | number) => String(weekKey(ctx.season, Number(w)));
  return {
    name: me.name,
    startWeek: weekKey(ctx.season, ctx.firstWeek),
    start,
    lineups: Object.fromEntries(Object.entries(ctx.save.lineups).map(([w, l]) => [key(w), l])),
    heroes: Object.fromEntries(Object.entries(ctx.save.heroes ?? {}).map(([w, h]) => [key(w), h])),
    transactions: (ctx.save.transactions ?? []).map((t) => ({ ...t, week: weekKey(ctx.season, t.week) })),
  };
}

/**
 * The team that stands for the user on the public leaderboard: the demo team
 * while it is picked, else the public team.
 */
export function usePublicEntry(): PublicTeamSave | undefined {
  const app = useAppState();
  const demo = app.activeTeam === DEMO_TEAM_ID && app.leagues.includes(DEMO_TEAM_ID) && canHaveDemoTeam(app.profile?.email);
  const view = useLeague(demo ? DEMO_TEAM_ID : '');
  return useMemo(() => {
    if (!demo) return app.publicTeam;
    return view && view.ctx.season === DEMO_SEASON ? demoPublicTeam(view.ctx) : undefined;
  }, [demo, view, app.publicTeam]);
}
