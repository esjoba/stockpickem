import { Tabs } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions } from 'react-native';

import { NavInsetProvider, layout } from '@/design';
import { useNavLabels } from '@/game/navLabels';
import { NAV_TABS, NavBar } from '@/features/nav/NavBar';

const DETAILS = [
  'team/[id]',
  'stock/[symbol]',
  'league/[id]/index',
  'league/[id]/draft',
  'league/[id]/match',
  'league/[id]/scoring',
  'league/[id]/settings',
  'swap',
  'trade',
  'send-invite',
  'create-league',
  'join-league',
  'new-team',
  'settings',
];

/** One bar for the team picker and the tabs, named for the picked team. */
export default function TabLayout() {
  const { width } = useWindowDimensions();
  const nav = useNavLabels();
  const wide = width >= layout.splitBreakpoint;
  // The bar floats over the screens, which scroll under it: they leave room for its height.
  const [barHeight, setBarHeight] = useState(0);
  const inset = { top: wide ? barHeight : 0, bottom: wide ? 0 : barHeight };
  const titles: Record<string, string> = {
    index: nav.team,
    match: nav.match,
    leagues: nav.league,
    leaderboard: 'Ranking',
    stocks: 'Stocks',
  };
  return (
    <NavInsetProvider value={inset}>
    <Tabs
      // Back from a detail screen returns to wherever you came from.
      backBehavior="history"
      tabBar={(props) => <NavBar {...props} teams={nav.teams} active={nav.active} onHeight={setBarHeight} />}
      screenOptions={{
        headerShown: false,
        tabBarPosition: wide ? 'top' : 'bottom',
      }}
    >
      {NAV_TABS.map(({ name }) => (
        <Tabs.Screen key={name} name={name} options={{ title: titles[name], tabBarAccessibilityLabel: name === 'match' ? nav.matchLabel : undefined }} />
      ))}
      {/* Detail screens: no tab of their own, but the bar stays. */}
      {DETAILS.map((name) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
    </NavInsetProvider>
  );
}
