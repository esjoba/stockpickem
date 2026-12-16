import { router, useLocalSearchParams } from 'expo-router';

import { Avatar, Screen, Stack, Text, TopBar } from '@/design';
import { initialsOf, isAdmin } from '@/game/league';
import { useLeague } from '@/game/useLeague';
import { LeagueAdminView } from '@/features/league/admin/LeagueAdminView';

/** League settings for its admins: name, teams, invites, joining, draft and scoring. */
function LeagueSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const view = useLeague(id);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/leagues'));
  if (!view) {
    return (
      <Screen header={<TopBar title="League settings" onBack={back} />}>
        <Text>League not found.</Text>
      </Screen>
    );
  }
  const { league } = view;
  return (
    <Screen
      header={
        <TopBar title="League settings" onBack={back} leading={<Avatar initials={initialsOf(league.name)} color="indigo" size="sm" />} />
      }
    >
      {isAdmin(league) ? (
        <LeagueAdminView view={view} />
      ) : (
        <Stack gap="sm">
          <Text variant="heading">Only admins can change these</Text>
          <Text color="textMuted">{`Ask an admin of ${league.name} to change its settings or make you an admin.`}</Text>
        </Stack>
      )}
    </Screen>
  );
}

/** The tab bar keeps this screen mounted, so start fresh for each id. */
export default function LeagueSettingsScreenKeyed() {
  const p = useLocalSearchParams<{ id?: string }>();
  return <LeagueSettingsScreen key={p.id ?? ''} />;
}
