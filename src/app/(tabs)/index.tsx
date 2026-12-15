import { router } from 'expo-router';

import { Avatar, Card, Points, Divider, Row, Screen, Stack, Text, countdown, localMoment, ordinal, record } from '@/design';
import { DEMO_LEAGUE, LEAGUES, teamById, userTeam } from '@/game/league';
import { matchupFor, standings } from '@/game/season';
import { useLeague, type LeagueView } from '@/game/useLeague';
import { SeasonClockCard } from '@/features/SeasonClockCard';

export default function LeaguesScreen() {
  const view = useLeague(DEMO_LEAGUE.id);
  return (
    <Screen>
      <Stack gap="xl">
        <Stack gap="xs">
          <Text variant="display">Leagues</Text>
          <Text color="textMuted">Draft S&P 500 stocks, start ten each week, and beat the manager across from you.</Text>
        </Stack>
        <Stack gap="md">
          {LEAGUES.map((l) => (view && l.id === view.league.id ? <LeagueCard key={l.id} view={view} /> : null))}
        </Stack>
        {view ? <SeasonClockCard view={view} /> : null}
      </Stack>
    </Screen>
  );
}

function LeagueCard({ view }: { view: LeagueView }) {
  const { league, ctx, results, phase, now, openDraft } = view;
  const me = userTeam(league);
  const table = standings(results, now);
  const myRow = table.find((r) => r.teamId === me.id)!;
  const rank = table.indexOf(myRow) + 1;

  let status: string;
  let matchupLine: React.ReactNode = null;
  if (openDraft && openDraft.status !== 'complete') {
    status =
      openDraft.status === 'live'
        ? `The ${openDraft.season} draft is under way.`
        : `The ${openDraft.season} redraft is open. Draft before Week 1 locks in ${countdown(phase.kind === 'offseason' ? phase.firstLock.getTime() - now.getTime() : 0)}.`;
  } else if (phase.kind === 'offseason') {
    status = `Drafted for ${ctx.season}. Week 1 locks ${localMoment(phase.firstLock)}.`;
  } else {
    const m = matchupFor(ctx, me.id, phase.week.week, now);
    status = phase.kind === 'live' ? `Week ${phase.week.week} is live.` : `Week ${phase.week.week} locks ${localMoment(phase.week.lockAt)}.`;
    if (m) {
      const mine = m.home.teamId === me.id ? m.home : m.away;
      const theirs = m.home.teamId === me.id ? m.away : m.home;
      const opp = teamById(league, theirs.teamId);
      matchupLine = (
        <Row gap="md" justify="between">
          <Row gap="sm">
            <Avatar initials={me.initials} color={me.color} size="sm" ring />
            <Points value={mine.score.total} variant="heading" />
          </Row>
          <Text variant="caption" color="textFaint">
            vs
          </Text>
          <Row gap="sm">
            <Points value={theirs.score.total} variant="heading" />
            <Avatar initials={opp.initials} color={opp.color} size="sm" />
          </Row>
        </Row>
      );
    }
  }

  return (
    <Card onPress={() => router.push(`/league/${league.id}`)} accessibilityLabel={`Open ${league.name}`}>
      <Row gap="md">
        <Avatar initials="FC" color="indigo" size="lg" />
        <Stack flex shrink gap="xxs">
          <Text variant="title">{league.name}</Text>
          <Text variant="small" color="textMuted">
            {`${league.teams.length} teams. ${me.name} is ${ordinal(rank)} at ${record(myRow.wins, myRow.losses, myRow.ties)} in ${results.season}.`}
          </Text>
        </Stack>
      </Row>
      <Divider />
      <Text variant="label">{status}</Text>
      {matchupLine}
    </Card>
  );
}
