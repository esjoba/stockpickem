import { Tabs } from 'expo-router';
import { useWindowDimensions } from 'react-native';

import { layout } from '@/design';
import { useNavLabels } from '@/game/navLabels';
import { NAV_TABS, NavBar } from '@/features/nav/NavBar';

const DETAILS = [
  'team/[id]',
  'stock/[symbol]',
  'league/[id]/index',
  'league/[id]/draft',
  'league/[id]/scoring',
  'league/[id]/settings',
  'swap',
  'send-invite',
  'create-league',
  'join-league',
  'new-team',
];

/** One bar for the team picker and the tabs, named for the picked team. */
export default function TabLayout() {
  const { width } = useWindowDimensions();
  const nav = useNavLabels();
  const titles: Record<string, string> = {
    index: nav.team,
    match: nav.match,
    leagues: nav.league,
    leaderboard: 'Ranking',
    stocks: 'Stocks',
    settings: 'Settings',
  };
  return (
    <Tabs
      // Back from a detail screen returns to wherever you came from.
      backBehavior="history"
      tabBar={(props) => <NavBar {...props} teams={nav.teams} active={nav.active} />}
      screenOptions={{
        headerShown: false,
        tabBarPosition: width >= layout.splitBreakpoint ? 'top' : 'bottom',
      }}
    >
      {NAV_TABS.map(({ name }) => (
        <Tabs.Screen key={name} name={name} options={{ title: titles[name] }} />
      ))}
      {/* Detail screens: no tab of their own, but the bar stays. */}
      {DETAILS.map((name) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
  );
}
