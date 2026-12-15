import { Avatar, Badge, Row, Screen, Stack, Text } from '@/design';
import { useGameClock } from '@/game/clock';
import { PUBLIC_TEAM, useMyTeams } from '@/game/myTeams';
import { useLeague } from '@/game/useLeague';
import { useAppState } from '@/state/store';
import { MatchupView } from '@/features/league/MatchupView';
import { NoTeamYet, PublicMatchView } from '@/features/match/PublicMatchView';

/** This week's head-to-head for the team picked on the Team tab. */
export default function MatchScreen() {
  const clock = useGameClock();
  const app = useAppState();
  const { active } = useMyTeams();
  const showPublic = app.activeTeam === PUBLIC_TEAM || !active?.leagueId;

  const header = active ? (
    <Row justify="between" gap="md" paddingY="sm">
      <Row gap="sm">
        <Avatar initials={active.initials} color={active.color} size="sm" ring />
        <Stack shrink>
          <Text variant="heading" numberOfLines={1}>
            {showPublic && app.publicTeam ? app.publicTeam.name : active.name}
          </Text>
          <Text variant="caption" color="textMuted">
            {showPublic ? 'Public heads-up' : active.where}
          </Text>
        </Stack>
      </Row>
      {clock.mode === 'demo' ? <Badge label="DEMO CLOCK" tone="highlight" /> : null}
    </Row>
  ) : undefined;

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
