/** The names the tab bar shows, which follow the team picked in the team picker. */
import { useMemo } from 'react';

import { useAppState } from '@/state/store';

import { useGameClock } from './clock';
import { teamById, userTeam } from './league';
import { PUBLIC_TEAM, useMyTeams, type MyTeam } from './myTeams';
import { publicMatch, publicMatchWeek } from './publicGame';
import { matchupFor } from './season';
import { useLeague } from './useLeague';

export interface NavLabels {
  active: MyTeam | undefined;
  teams: MyTeam[];
  /** The team's name, or "Team" before there is one. */
  team: string;
  /** This week's opponent, or "Match". The tab's VS icon says the rest. */
  match: string;
  /** "Match against <opponent>", for screen readers. */
  matchLabel: string;
  /** The picked team's league, or "Leagues" for the public team. */
  league: string;
  /** The league the League tab shows, if the picked team plays in one. */
  leagueId?: string;
}

export function useNavLabels(): NavLabels {
  const app = useAppState();
  const clock = useGameClock();
  const { teams, active } = useMyTeams();
  const isPublic = app.activeTeam === PUBLIC_TEAM || !active?.leagueId;
  const leagueId = isPublic ? undefined : active?.leagueId;
  const view = useLeague(leagueId ?? '');
  const { market, phase, now } = clock;
  const publicTeam = app.publicTeam;

  const opponent = useMemo(() => {
    if (isPublic) {
      if (!publicTeam) return undefined;
      return publicMatch(market, publicTeam, publicMatchWeek(phase), now)?.opponent.name;
    }
    if (!view || view.phase.kind === 'offseason') return undefined;
    const me = userTeam(view.league);
    const m = matchupFor(view.ctx, me.id, Math.max(view.phase.week.week, view.ctx.firstWeek), view.now);
    if (!m) return undefined;
    return teamById(view.league, m.home.teamId === me.id ? m.away.teamId : m.home.teamId).name;
  }, [isPublic, publicTeam, market, phase, now, view]);

  const teamName = isPublic ? publicTeam?.name : active?.name;
  return {
    active: isPublic ? teams.find((t) => t.key === PUBLIC_TEAM) : active,
    teams,
    team: teamName ?? 'Team',
    match: opponent ?? 'Match',
    matchLabel: opponent ? `Match against ${opponent}` : 'Match',
    league: view ? view.league.name : 'Leagues',
    leagueId: view ? leagueId : undefined,
  };
}
