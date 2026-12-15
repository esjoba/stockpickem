import { Avatar, Badge, Menu, Row, Screen, Stack, Text } from '@/design';
import { useGameClock } from '@/game/clock';
import { LEAGUES, userTeam } from '@/game/league';
import { PUBLIC_TEAM, useMyTeams, type MyTeam } from '@/game/myTeams';
import { useLeague } from '@/game/useLeague';
import { actions, useAppState } from '@/state/store';
import { LeagueCard } from '@/features/league/LeagueCard';
import { TeamView } from '@/features/league/TeamView';
import { PublicTeamView } from '@/features/team/PublicTeamView';

/** My team: pick which of my teams to manage at the top left, then set its lineup for the week. */
export default function TeamScreen() {
  const clock = useGameClock();
  const app = useAppState();
  const { teams, active } = useMyTeams();
  // Asking for the public team before it exists shows the card that makes it.
  const wantsPublic = app.activeTeam === PUBLIC_TEAM || !active;
  const current = wantsPublic ? undefined : active;
  const defaultName = app.profile?.teamName ?? userTeam(LEAGUES[0]).name;

  const trigger = (t: Pick<MyTeam, 'name' | 'initials' | 'color' | 'where'>) => (
    <Row gap="sm">
      <Avatar initials={t.initials} color={t.color} size="sm" ring />
      <Stack shrink>
        <Text variant="heading" numberOfLines={1}>
          {t.name}
        </Text>
        <Text variant="caption" color="textMuted" numberOfLines={1}>
          {t.where}
        </Text>
      </Stack>
    </Row>
  );

  const shown = current ?? teams.find((t) => t.key === PUBLIC_TEAM) ?? { name: 'New public team', initials: '+', color: 'sky' as const, where: 'Public leaderboard' };
  const header = (
    <Row justify="between" gap="md" paddingY="sm">
      <Menu
        trigger={trigger(shown)}
        accessibilityLabel={`Team: ${shown.name}. Switch team`}
        value={current?.key ?? PUBLIC_TEAM}
        items={teams.map((t) => ({
          key: t.key,
          label: t.name,
          detail: t.where,
          leading: <Avatar initials={t.initials} color={t.color} size="sm" />,
        }))}
        onSelect={actions.setActiveTeam}
        footer={app.publicTeam ? undefined : { key: 'new', label: 'Make a public team', detail: 'Any stocks, on the public leaderboard' }}
        onFooter={() => actions.setActiveTeam(PUBLIC_TEAM)}
      />
      {clock.mode === 'demo' ? <Badge label="DEMO CLOCK" tone="highlight" /> : null}
    </Row>
  );

  return (
    <Screen header={header}>
      {current?.leagueId ? <LeagueTeam leagueId={current.leagueId} /> : <PublicTeamView clock={clock} defaultName={defaultName} />}
    </Screen>
  );
}

function LeagueTeam({ leagueId }: { leagueId: string }) {
  const view = useLeague(leagueId);
  if (!view) return null;
  return (
    <Stack gap="lg">
      <LeagueCard view={view} />
      <TeamView view={view} showHeader={false} />
    </Stack>
  );
}
