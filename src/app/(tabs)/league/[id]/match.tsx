import { router, useLocalSearchParams } from 'expo-router';

import { Screen, Text, TopBar } from '@/design';
import { useLeague } from '@/game/useLeague';
import { MatchupView } from '@/features/league/MatchupView';

/** Any game in a league, opened from its scoreboard: ?team=<id>&season=<year>&week=<n>. */
function LeagueMatchScreen() {
  const p = useLocalSearchParams<{ id: string; team?: string; season?: string; week?: string }>();
  const view = useLeague(p.id);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/leagues'));
  const team = view?.league.teams.some((t) => t.id === p.team) ? p.team : undefined;
  const season = Number(p.season);
  const week = Number(p.week);
  const start = season > 0 && week > 0 ? { season, week } : undefined;

  return (
    <Screen header={<TopBar title="Matchup" onBack={back} />}>
      {view ? <MatchupView view={view} teamId={team} start={start} /> : <Text>League not found.</Text>}
    </Screen>
  );
}

/** The tab bar keeps this screen mounted, so start fresh for each game. */
export default function LeagueMatchScreenKeyed() {
  const p = useLocalSearchParams<{ id?: string; team?: string; season?: string; week?: string }>();
  return <LeagueMatchScreen key={`${p.id}-${p.team}-${p.season}-${p.week}`} />;
}
