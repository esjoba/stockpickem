import { router } from 'expo-router';
import { useState } from 'react';

import { Avatar, Button, Row, Screen, Stack, Tabs, Text, TopBar } from '@/design';
import { LEAGUES, allLeagues, initialsOf } from '@/game/league';
import { useNavLabels } from '@/game/navLabels';
import { useLeague } from '@/game/useLeague';
import { useAppState } from '@/state/store';
import { LeagueCard } from '@/features/league/LeagueCard';
import { DraftTabView } from '@/features/league/DraftTabView';
import { InsightsView } from '@/features/league/InsightsView';
import { LeagueSettingsView } from '@/features/league/LeagueSettingsView';
import { LeagueTableView } from '@/features/league/LeagueTableView';
import { SeasonClockCard } from '@/features/SeasonClockCard';

/** The league of the team picked in the nav bar, or ways into one for the public team. */
export default function LeaguesScreen() {
  const { leagueId } = useNavLabels();
  return leagueId ? <LeagueTab key={leagueId} leagueId={leagueId} /> : <NoLeague />;
}

type Tab = 'table' | 'draft' | 'insights' | 'settings';

function LeagueTab({ leagueId }: { leagueId: string }) {
  const view = useLeague(leagueId);
  const [tab, setTab] = useState<Tab>('table');
  if (!view) return null;

  const header = (
    <Stack>
      <TopBar title={view.league.name} leading={<Avatar initials={initialsOf(view.league.name)} color="indigo" size="sm" />} />
      <Tabs<Tab>
        tabs={[
          { value: 'table', label: 'Table' },
          { value: 'draft', label: 'Draft' },
          { value: 'insights', label: 'Insights' },
          { value: 'settings', label: 'Settings' },
        ]}
        value={tab}
        onChange={setTab}
      />
    </Stack>
  );

  return (
    <Screen header={header}>
      {tab === 'table' ? <LeagueTableView view={view} /> : null}
      {tab === 'draft' ? <DraftTabView view={view} /> : null}
      {tab === 'insights' ? <InsightsView view={view} /> : null}
      {tab === 'settings' ? <LeagueSettingsView view={view} /> : null}
    </Screen>
  );
}

function NoLeague() {
  const { leagues } = useAppState();
  const demo = useLeague(LEAGUES[0].id);
  const mine = allLeagues().filter((l) => leagues.includes(l.id));
  return (
    <Screen>
      <Stack gap="xl">
        <Stack gap="xs">
          <Text variant="display">Leagues</Text>
          <Text color="textMuted">
            {mine.length === 0
              ? "You're not in a league yet. A league is a group of friends who draft in December and play each other every week during the year."
              : 'Pick one of your league teams to see its league here, or start another league.'}
          </Text>
        </Stack>
        {mine.length > 0 ? (
          <Stack gap="md">
            <Text variant="heading">Your league teams</Text>
            {mine.map((l) => (
              <LeagueCardFor key={l.id} id={l.id} />
            ))}
          </Stack>
        ) : null}
        <Row gap="sm">
          <Stack flex>
            <Button block variant={mine.length === 0 ? 'primary' : 'secondary'} label="Create a league" onPress={() => router.push('/create-league')} />
          </Stack>
          <Stack flex>
            <Button block variant="secondary" label="Join a league" onPress={() => router.push('/join-league')} />
          </Stack>
        </Row>
        {demo ? <SeasonClockCard view={demo} /> : null}
      </Stack>
    </Screen>
  );
}

function LeagueCardFor({ id }: { id: string }) {
  const view = useLeague(id);
  return view ? <LeagueCard view={view} /> : null;
}
