import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Avatar, Badge, Screen, Stack, Tabs, Text, TopBar } from '@/design';
import { LeagueStocksView } from '@/features/league/LeagueStocksView';
import { LeagueTableView } from '@/features/league/LeagueTableView';
import { MatchupView } from '@/features/league/MatchupView';
import { TeamView } from '@/features/league/TeamView';
import { initialsOf } from '@/game/league';
import { useLeague } from '@/game/useLeague';

type Tab = 'matchup' | 'team' | 'stocks' | 'league';

function LeagueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const view = useLeague(id);
  const [tab, setTab] = useState<Tab>('matchup');

  if (!view) {
    return (
      <Screen>
        <Text>League not found.</Text>
      </Screen>
    );
  }

  const header = (
    <Stack>
      <TopBar
        title={view.league.name}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        leading={<Avatar initials={initialsOf(view.league.name)} color="indigo" size="sm" />}
        right={view.mode === 'demo' && !view.demoTeam ? <Badge label="DEMO CLOCK" tone="neutral" /> : undefined}
      />
      <Tabs<Tab>
        tabs={[
          { value: 'matchup', label: 'Matchup' },
          { value: 'team', label: 'Team' },
          { value: 'stocks', label: 'Stocks' },
          { value: 'league', label: 'League' },
        ]}
        value={tab}
        onChange={setTab}
      />
    </Stack>
  );

  if (tab === 'stocks') {
    return (
      <Screen header={header} scroll={false}>
        <>
          <LeagueStocksView view={view} />
        </>
      </Screen>
    );
  }

  return (
    <Screen header={header}>
      {tab === 'matchup' ? <MatchupView view={view} /> : null}
      {tab === 'team' ? <TeamView view={view} /> : null}
      {tab === 'league' ? <LeagueTableView view={view} /> : null}
    </Screen>
  );
}

/** The tab bar keeps this screen mounted, so start fresh for each id. */
export default function LeagueScreenKeyed() {
  const p = useLocalSearchParams<{ id?: string }>();
  return <LeagueScreen key={p.id ?? ''} />;
}
