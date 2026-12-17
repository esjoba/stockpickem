import type { BottomTabBarProps } from 'expo-router/tabs';
import { router } from 'expo-router';
import { Platform, Pressable, View, useWindowDimensions } from 'react-native';

import { Avatar, Badge, Icon, Menu, Text, colors, layout, motion, space, type IconName } from '@/design';
import { useGameClock } from '@/game/clock';
import type { MyTeam } from '@/game/myTeams';
import { actions } from '@/state/store';

import { DemoBar } from './DemoBar';

/** The routes that are tabs, in order, with their icons. Every other route is a detail screen. */
export const NAV_TABS: ReadonlyArray<{ name: string; icon: IconName }> = [
  { name: 'index', icon: 'team' },
  { name: 'match', icon: 'versus' },
  { name: 'leagues', icon: 'league' },
  { name: 'leaderboard', icon: 'ranking' },
  { name: 'stocks', icon: 'stocks' },
];

/** Under the teams in the picker: a new team, then the player's settings. */
const PICKER_FOOTER = [
  { key: 'new', label: 'Create a new team', detail: 'A public team or a league team', leading: <Icon name="plus" color="textMuted" /> },
  { key: 'settings', label: 'Settings', detail: 'Account, notifications and appearance', leading: <Icon name="settings" color="textMuted" /> },
];

/**
 * The one navigation bar: the team picker, then the tabs, named for the picked team.
 * Along the top on a wide screen, along the bottom on a phone.
 */
export function NavBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  teams,
  active,
  onHeight,
}: BottomTabBarProps & { teams: MyTeam[]; active: MyTeam | undefined; onHeight: (height: number) => void }) {
  const { width } = useWindowDimensions();
  const wide = width >= layout.splitBreakpoint;
  const { mode, demoTeam } = useGameClock();
  const focusedKey = state.routes[state.index]?.key;

  const tabs = NAV_TABS.flatMap(({ name, icon }) => {
    const route = state.routes.find((r) => r.name === name);
    const options = route ? descriptors[route.key]?.options : undefined;
    return route ? [{ route, icon, label: options?.title ?? name, spoken: options?.tabBarAccessibilityLabel }] : [];
  });

  const press = (key: string) => {
    const event = emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true });
    if (key !== focusedKey && !event.defaultPrevented) navigateToTab(key);
  };

  const picker = (
    <Menu
      trigger={<Avatar initials={active?.initials ?? '+'} color={active?.color ?? 'sky'} size="sm" ring />}
      indicator="switch"
      accessibilityLabel={active ? `Team: ${active.name}. Switch team` : 'Pick or make a team'}
      value={active?.key}
      items={teams.map((t) => ({
        key: t.key,
        label: t.name,
        detail: t.where,
        leading: <Avatar initials={t.initials} color={t.color} size="sm" />,
      }))}
      onSelect={actions.setActiveTeam}
      footer={PICKER_FOOTER}
      onFooter={(key) => router.push(key === 'settings' ? '/settings' : '/new-team')}
    />
  );

  const items = tabs.map(({ route, icon, label, spoken }) => {
    const focused = route.key === focusedKey;
    const tint = focused ? 'accentText' : 'textMuted';
    return (
      <Pressable
        key={route.key}
        onPress={() => press(route.key)}
        role="tab"
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={spoken ?? label}
        style={({ pressed }) => ({
          flex: wide ? undefined : 1,
          flexShrink: 1,
          minWidth: 0,
          minHeight: layout.hitTarget,
          flexDirection: wide ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: wide ? space.sm : space.xxs,
          paddingHorizontal: wide ? space.md : space.xxs,
          borderBottomWidth: wide ? layout.borderStrong : 0,
          borderBottomColor: focused && wide ? colors.accent : 'transparent',
          alignSelf: 'stretch',
          opacity: pressed ? motion.pressedOpacity : 1,
        })}
      >
        <Icon name={icon} color={tint} size={wide ? 'sm' : 'md'} />
        <Text variant={wide ? 'label' : 'micro'} color={tint} numberOfLines={1} weight={focused ? 'bold' : undefined}>
          {label}
        </Text>
      </Pressable>
    );
  });

  // The demo team's clock controls: under the tabs on a wide screen, above them on a phone.
  const demoRow = (
    <View
      style={{
        width: '100%',
        maxWidth: wide ? layout.maxWideWidth : undefined,
        alignSelf: 'center',
        paddingHorizontal: wide ? layout.gutter : space.sm,
        borderColor: colors.line,
        borderTopWidth: wide ? layout.border : 0,
        borderBottomWidth: wide ? 0 : layout.border,
      }}
    >
      <DemoBar />
    </View>
  );

  return (
    <View
      onLayout={(e) => onHeight(Math.round(e.nativeEvent.layout.height))}
      style={{
        // See-through: the page scrolls under the bar and shows, blurred, on the web.
        position: 'absolute',
        left: 0,
        right: 0,
        top: wide ? 0 : undefined,
        bottom: wide ? undefined : 0,
        zIndex: 10,
        backgroundColor: colors.glass,
        ...(Platform.OS === 'web' ? ({ backdropFilter: `blur(${layout.glassBlur}px) saturate(180%)`, WebkitBackdropFilter: `blur(${layout.glassBlur}px) saturate(180%)` } as object) : null),
        borderColor: colors.line,
        borderTopWidth: wide ? 0 : layout.border,
        borderBottomWidth: wide ? layout.border : 0,
        paddingTop: wide ? insets.top : 0,
        paddingBottom: wide ? 0 : insets.bottom,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      {demoTeam && !wide ? demoRow : null}
      <View
        role="tablist"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: layout.tabBarHeight,
          width: '100%',
          maxWidth: wide ? layout.maxWideWidth : undefined,
          alignSelf: 'center',
          paddingHorizontal: wide ? layout.gutter : space.xs,
          gap: wide ? space.xs : 0,
        }}
      >
        <View style={{ paddingRight: wide ? space.md : space.xs, paddingLeft: wide ? 0 : space.xs }}>{picker}</View>
        {items}
        {wide && mode === 'demo' && !demoTeam ? (
          <View style={{ marginLeft: 'auto', paddingLeft: space.md }}>
            <Badge label="DEMO CLOCK" tone="neutral" />
          </View>
        ) : null}
      </View>
      {demoTeam && wide ? demoRow : null}
    </View>
  );
}

