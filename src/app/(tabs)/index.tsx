import { Screen, SkeletonCard, Stack, useDataLoading } from '@/design';
import { useGameClock } from '@/game/clock';
import { LEAGUES, userTeam } from '@/game/league';
import { PUBLIC_TEAM, useMyTeams } from '@/game/myTeams';
import { useLeague } from '@/game/useLeague';
import { useAppState } from '@/state/store';
import { LeagueCard } from '@/features/league/LeagueCard';
import { LeagueTeamHeader, TeamView } from '@/features/league/TeamView';
import { PublicTeamView } from '@/features/team/PublicTeamView';
import { LeagueScoreboard, hasLeagueScoreboard } from '@/features/match/LeagueScoreboard';
import { useDemoClockHeader } from '@/features/nav/DemoClockHeader';

/** My team: the team picked in the nav bar, with its lineup for the week. */
export default function TeamScreen() {
  const clock = useGameClock();
  const app = useAppState();
  const { active } = useMyTeams();
  // Asking for the public team before it exists shows the card that makes it.
  const wantsPublic = app.activeTeam === PUBLIC_TEAM || !active;
  const current = wantsPublic ? undefined : active;
  const defaultName = app.profile?.teamName ?? userTeam(LEAGUES[0]).name;
  const header = useDemoClockHeader();
  // Rosters and scores come from prices: until the real ones arrive, show where they will be.
  const loading = useDataLoading();
  if (loading) {
    return (
      <Screen header={header}>
        <Stack gap="lg">
          <SkeletonCard rows={4} />
          <SkeletonCard rows={6} />
        </Stack>
      </Screen>
    );
  }

  return (
    <Screen header={header}>
      {current?.leagueId ? <LeagueTeam leagueId={current.leagueId} /> : <PublicTeamView clock={clock} defaultName={defaultName} />}
    </Screen>
  );
}

function LeagueTeam({ leagueId }: { leagueId: string }) {
  const view = useLeague(leagueId);
  if (!view) return <SkeletonCard rows={4} />;
  return (
    <Stack gap="lg">
      {hasLeagueScoreboard(view) ? (
        <LeagueScoreboard view={view} />
      ) : (
        <>
          <LeagueTeamHeader view={view} />
          <LeagueCard view={view} />
        </>
      )}
      <TeamView view={view} showHeader={false} />
    </Stack>
  );
}
