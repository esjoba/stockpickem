import { Tabs } from 'expo-router';

import { Icon, colors, fontFamily, layout, typeScale, type IconName } from '@/design';

function tabIcon(name: IconName) {
  return ({ focused }: { focused: boolean }) => <Icon name={name} color={focused ? 'text' : 'textFaint'} />;
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          minHeight: layout.tabBarHeight,
        },
        tabBarLabelStyle: { fontFamily: fontFamily.sans, ...typeScale.caption, fontWeight: '700' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Team', tabBarIcon: tabIcon('users') }} />
      <Tabs.Screen name="match" options={{ title: 'Match', tabBarIcon: tabIcon('bolt') }} />
      <Tabs.Screen name="leagues" options={{ title: 'Leagues', tabBarIcon: tabIcon('trophy') }} />
      <Tabs.Screen name="stocks" options={{ title: 'Stocks', tabBarIcon: tabIcon('chart') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: tabIcon('settings') }} />
    </Tabs>
  );
}
