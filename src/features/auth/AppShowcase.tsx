import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import {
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
} from '@/design';
import { MatchReplay } from '@/features/match/MatchReplay';
import { CLIMB_MS, CROWN_MS, LeagueClimb, PlayoffCrown } from './ShowcaseScenes';
import { PICK_SCENE_MS, PickScene } from './SignupShowcase';

const MINE = [1.4, -0.9, 6.8, 3.2, 12.6];
const THEIRS = [3.1, 2.2, 4.5, 8.1, 9.4];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const DAY_MS = 700;

interface Slide {
  title: string;
  body: string;
  /** The screen's name in the window's title bar. */
  screenName: string;
  /** Beside the screen's name, such as the week it shows. */
  when?: string;
  /** How long the slide's own animation runs; it moves on a short rest after. */
  ms: number;
  screen: () => ReactNode;
}

const SLIDES: Slide[] = [
  {
    title: 'Pick ten stocks',
    body: 'Fill your roster with S&P 500 stocks, with spots for every sector, and start ten each week.',
    screenName: 'Lineup',
    when: 'Week 11',
    ms: PICK_SCENE_MS,
    screen: () => <PickScene name="Bull Run" />,
  },
  {
    title: 'Play a friend head to head',
    body: "Lineups lock Sunday at 23:59 CET. Every price move until Friday's close swings the lead.",
    screenName: 'Matchup',
    when: 'Week 11',
    ms: DAYS.length * DAY_MS,
    screen: () => (
      <MatchReplay
        me={{ name: 'Bull Run', initials: 'BR', color: 'sky', daily: MINE }}
        them={{ name: "Sam's Squad", initials: 'SS', color: 'coral', daily: THEIRS }}
        days={DAYS}
        dayMs={DAY_MS}
        replayable={false}
      />
    ),
  },
  {
    title: 'Climb your league',
    body: 'Private leagues with a December draft. Every week you win, lose and move up or down the table.',
    screenName: 'Standings',
    ms: CLIMB_MS,
    screen: () => <LeagueClimb />,
  },
  {
    title: 'Take the crown',
    body: 'The top teams meet in the playoffs for the title, and the season ends with four awards.',
    screenName: 'Playoffs',
    when: 'Season end',
    ms: CROWN_MS,
    screen: () => <PlayoffCrown />,
  },
];

/** A plain app window around a live piece of the app: a title bar and the screen. */
function AppWindow({ title, when, children }: { title: string; when?: string; children: ReactNode }) {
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
        ...elevation.float,
      }}
    >
      <Row gap="sm" justify="between" paddingX="md" paddingY="sm" background="surface">
        <Row gap="sm">
          <Logo size={space.xl} />
          <Text variant="label">{title}</Text>
        </Row>
        {when ? (
          <Text variant="caption" color="textMuted">
            {when}
          </Text>
        ) : null}
      </Row>
      <Divider />
      <View style={{ flex: 1, padding: space.md }}>{children}</View>
    </View>
  );
}

/**
 * The bar beside a step: an empty track for every step, and for the one
 * showing a fill that runs from top to bottom while it plays.
 */
function StepBar({ on, ms, reduced }: { on: boolean; ms: number; reduced: boolean }) {
  const fill = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    fill.stopAnimation();
    if (!on) return fill.setValue(0);
    if (reduced) return fill.setValue(1);
    fill.setValue(0);
    const run = Animated.timing(fill, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [on, ms, reduced, fill]);
  return (
    <View style={{ width: layout.borderStrong, alignSelf: 'stretch' }}>
      <View
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: colors.onAccent,
          opacity: layout.trackOpacity,
        }}
      />
      <Animated.View
        style={{
          width: '100%',
          height: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          backgroundColor: colors.onAccent,
        }}
      />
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
    const t = setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), slide.ms + motion.showcaseRestMs);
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
          <AppWindow title={slide.screenName} when={slide.when}>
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
                    <StepBar on={on} ms={s.ms} reduced={reduced} />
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
