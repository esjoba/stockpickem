import { Screen } from '@/design';
import { useGameClock } from '@/game/clock';
import { PUBLIC_TEAM, useMyTeams } from '@/game/myTeams';
import { useLeague } from '@/game/useLeague';
import { useAppState } from '@/state/store';
import { MatchupView } from '@/features/league/MatchupView';
import { NoTeamYet, PublicMatchView } from '@/features/match/PublicMatchView';
import { useDemoClockHeader } from '@/features/nav/DemoClockHeader';

/** This week's head-to-head for the team picked in the nav bar. */
export default function MatchScreen() {
  const clock = useGameClock();
  const app = useAppState();
  const { active } = useMyTeams();
  const showPublic = app.activeTeam === PUBLIC_TEAM || !active?.leagueId;
  const header = useDemoClockHeader();

  return (
    <Screen header={header}>
      {showPublic ? (
        app.publicTeam ? <PublicMatchView clock={clock} team={app.publicTeam} /> : <NoTeamYet />
      ) : (
        <LeagueMatch leagueId={active!.leagueId!} />
      )}
    </Screen>
  );
}

function LeagueMatch({ leagueId }: { leagueId: string }) {
  const view = useLeague(leagueId);
  return view ? <MatchupView view={view} /> : null;
}
