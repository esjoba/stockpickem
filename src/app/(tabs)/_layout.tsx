import { Tabs } from 'expo-router';

import { Icon, colors, font, layout, type IconName } from '@/design';

function tabIcon(name: IconName) {
  return ({ focused }: { focused: boolean }) => <Icon name={name} color={focused ? 'accentText' : 'textFaint'} />;
}

const DETAILS = [
  'leaderboard',
  'team/[id]',
  'stock/[symbol]',
  'league/[id]/index',
  'league/[id]/draft',
  'league/[id]/scoring',
  'swap',
  'send-invite',
  'create-league',
  'join-league',
];

export default function TabLayout() {
  return (
    <Tabs
      // Back from a detail screen returns to wherever you came from.
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accentText,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          minHeight: layout.tabBarHeight,
        },
        tabBarLabelStyle: font('caption', '700'),
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Team', tabBarIcon: tabIcon('users') }} />
      <Tabs.Screen name="match" options={{ title: 'Match', tabBarIcon: tabIcon('bolt') }} />
      <Tabs.Screen name="leagues" options={{ title: 'Leagues', tabBarIcon: tabIcon('trophy') }} />
      <Tabs.Screen name="stocks" options={{ title: 'Stocks', tabBarIcon: tabIcon('chart') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: tabIcon('settings') }} />
      {/* Detail screens: no tab of their own, but the tab bar stays. */}
      {DETAILS.map((name) => (
        <Tabs.Screen key={name} name={name} options={{ tabBarItemStyle: { display: 'none' } }} />
      ))}
    </Tabs>
  );
}
