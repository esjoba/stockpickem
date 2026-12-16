import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, View } from 'react-native';

import {
  Avatar,
  Badge,
  Card,
  Divider,
  Logo,
  Row,
  Stack,
  Text,
  colors,
  elevation,
  layout,
  motion,
  radius,
  space,
  useReducedMotion,
  type AvatarColor,
} from '@/design';
import { MatchReplay, ReplayResult } from '@/features/match/MatchReplay';
import { PickScene } from './SignupShowcase';

const MINE = [1.4, -0.9, 6.8, 3.2, 12.6];
const THEIRS = [3.1, 2.2, 4.5, 8.1, 9.4];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const DAY_MS = 700;

const TABLE: Array<{ name: string; initials: string; color: AvatarColor; record: string; points: number; me?: boolean }> = [
  { name: 'Bull Run', initials: 'BR', color: 'sky', record: '9-2', points: 412.6, me: true },
  { name: "Sam's Squad", initials: 'SS', color: 'coral', record: '8-3', points: 398.1 },
  { name: 'Index Huggers', initials: 'IH', color: 'teal', record: '7-4', points: 371.4 },
  { name: 'Diamond Hands', initials: 'DH', color: 'amber', record: '5-6', points: 340.9 },
  { name: 'Bear Necessities', initials: 'BN', color: 'pink', record: '3-8', points: 301.2 },
];

interface Slide {
  title: string;
  body: string;
  /** The screen's name in the window's title bar. */
  screenName: string;
  /** How long the slide stays when playing. */
  ms: number;
  screen: () => ReactNode;
}

const SLIDES: Slide[] = [
  {
    title: 'Pick ten stocks',
    body: 'Start ten S&P 500 stocks each week, with spots for every sector.',
    screenName: 'Lineup',
    ms: motion.showcaseSlideMs,
    screen: () => <PickScene name="Bull Run" />,
  },
  {
    title: 'Play a friend head to head',
    body: "Lineups lock Sunday at 23:59 CET. Every price move until Friday's close swings the lead.",
    screenName: 'Matchup',
    ms: (DAYS.length + 2) * DAY_MS + motion.showcaseSlideMs / 2,
    screen: () => (
      <MatchReplay
        me={{ name: 'Bull Run', initials: 'BR', color: 'sky', daily: MINE }}
        them={{ name: "Sam's Squad", initials: 'SS', color: 'coral', daily: THEIRS }}
        days={DAYS}
        dayMs={DAY_MS}
        hideResult
      />
    ),
  },
  {
    title: 'Climb your league',
    body: 'Private leagues with a December draft, a season and a playoff.',
    screenName: 'Standings',
    ms: motion.showcaseSlideMs,
    screen: () => <MiniTable />,
  },
  {
    title: 'Take the crown',
    body: 'Own a stock for one week and find out whose read was best.',
    screenName: 'Result',
    ms: motion.showcaseSlideMs,
    screen: () => <ReplayResult won tie={false} margin={MINE[4] - THEIRS[4]} them="Sam's Squad" changes={3} />,
  },
];

function MiniTable() {
  return (
    <Card padding="md" gap="sm">
      <Row justify="between">
        <Text variant="heading">Friday Close Club</Text>
        <Badge label="WEEK 11" tone="neutral" />
      </Row>
      <Stack gap="none">
        {TABLE.map((t, i) => (
          <Stack key={t.name}>
            {i > 0 ? <Divider /> : null}
            <Row gap="sm" justify="between" paddingY="sm">
              <Row gap="sm" flex>
                <Text variant="label" color="textFaint" tabular>
                  {`${i + 1}`}
                </Text>
                <Avatar initials={t.initials} color={t.color} size="sm" ring={t.me} />
                <Stack gap="none" flex>
                  <Text variant="label" numberOfLines={1}>
                    {t.name}
                  </Text>
                  <Text variant="caption" color="textMuted" tabular>
                    {t.record}
                  </Text>
                </Stack>
              </Row>
              <Text variant="label" tabular>
                {t.points.toFixed(1)}
              </Text>
            </Row>
          </Stack>
        ))}
      </Stack>
    </Card>
  );
}

/** A plain app window around a live piece of the app: a title bar and the screen. */
function AppWindow({ title, children }: { title: string; children: ReactNode }) {
  const w = layout.showcaseWindow;
  return (
    <View
      style={{
        width: w.width,
        maxWidth: '100%',
        height: w.height,
        borderRadius: radius.lg,
        backgroundColor: colors.background,
        overflow: 'hidden',
        ...elevation.menu,
      }}
    >
      <Row gap="sm" justify="between" paddingX="md" paddingY="sm" background="surface">
        <Row gap="sm">
          <Logo size={space.xl} />
          <Text variant="label">{title}</Text>
        </Row>
        <Text variant="caption" color="textMuted">
          Week 11
        </Text>
      </Row>
      <Divider />
      <View style={{ flex: 1, padding: space.md }}>{children}</View>
    </View>
  );
}

/**
 * The sign-in page's showcase: live pieces of the app in a plain window on the
 * brand colour, one feature at a time beside a list of the four steps. It moves
 * on by itself unless motion is reduced; choosing a step jumps to it.
 */
export function AppShowcase({ compact }: { compact?: boolean }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;
  const slide = SLIDES[index];

  useEffect(() => {
    if (reduced) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), slide.ms);
    return () => clearTimeout(t);
  }, [index, reduced, slide.ms]);

  useEffect(() => {
    if (reduced) return fade.setValue(1);
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: motion.slowMs, useNativeDriver: true }).start();
  }, [index, fade, reduced]);

  return (
    <View
      style={{
        flex: compact ? undefined : 1,
        alignSelf: compact ? 'stretch' : undefined,
        backgroundColor: colors.accent,
        borderRadius: radius.xl,
        padding: compact ? space.lg : space.xxl,
        gap: compact ? space.lg : space.xxl,
        overflow: 'hidden',
      }}
    >
      <Stack gap="sm">
        <Text variant={compact ? 'display' : 'hero'} color="onAccent">
          Ten stocks. One week. All the bragging rights.
        </Text>
        <Text variant="body" color="onAccentMuted">
          Fantasy sports for the S&P 500. Real market data, real wins against your friends, no money on the line.
        </Text>
      </Stack>

      <Row gap="xxl" align="center" justify="center">
        <Animated.View style={{ opacity: fade, alignItems: 'center', maxWidth: '100%' }} accessibilityLiveRegion="polite">
          <AppWindow title={slide.screenName}>
            {/* A new key restarts the slide's own animation each time it shows. */}
            <View key={index} pointerEvents="none" aria-hidden>
              {slide.screen()}
            </View>
          </AppWindow>
        </Animated.View>

        {compact ? null : (
          <Stack gap="xl" flex>
            {SLIDES.map((s, i) => {
              const on = i === index;
              return (
                <Pressable key={s.title} onPress={() => setIndex(i)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={s.title}>
                  <Row gap="lg" align="start">
                    <View
                      style={{
                        width: layout.borderStrong,
                        alignSelf: 'stretch',
                        backgroundColor: on ? colors.onAccent : 'transparent',
                      }}
                    />
                    <View style={{ flex: 1, gap: space.xs, opacity: on ? 1 : layout.quietOpacity }}>
                      <Text variant="heading" color="onAccent">
                        {s.title}
                      </Text>
                      {on ? (
                        <Text variant="small" color="onAccentMuted">
                          {s.body}
                        </Text>
                      ) : null}
                    </View>
                  </Row>
                </Pressable>
              );
            })}
          </Stack>
        )}
      </Row>

      {compact ? (
        <Stack gap="xxs">
          <Text variant="heading" color="onAccent">
            {slide.title}
          </Text>
          <Text variant="small" color="onAccentMuted">
            {slide.body}
          </Text>
        </Stack>
      ) : null}
    </View>
  );
}
