import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, View } from 'react-native';

import {
  Avatar,
  Badge,
  Card,
  DeviceFrame,
  Divider,
  Icon,
  PlayToggle,
  Row,
  Stack,
  Text,
  colors,
  elevation,
  motion,
  radius,
  space,
  useReducedMotion,
  type AvatarColor,
  type IconName,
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
  /** How long the slide stays when playing. */
  ms: number;
  chip: { icon: IconName; label: string; tone: 'gain' | 'live' | 'highlight' | 'accent' };
  screen: () => ReactNode;
}

const SLIDES: Slide[] = [
  {
    title: 'Pick ten stocks',
    body: 'Start ten S&P 500 stocks each week, with spots for every sector.',
    ms: motion.showcaseSlideMs,
    chip: { icon: 'chart', label: 'NVDA +9.6 pts', tone: 'gain' },
    screen: () => <PickScene name="Bull Run" />,
  },
  {
    title: 'Play a friend head to head',
    body: 'Monday open to Friday close. Every price move swings the lead.',
    ms: (DAYS.length + 2) * DAY_MS + motion.showcaseSlideMs / 2,
    chip: { icon: 'bolt', label: 'Lead changed 3 times', tone: 'live' },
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
    ms: motion.showcaseSlideMs,
    chip: { icon: 'trophy', label: '4 wins in a row', tone: 'accent' },
    screen: () => <MiniTable />,
  },
  {
    title: 'Take the crown',
    body: 'Own a stock for one week and find out whose read was best.',
    ms: motion.showcaseSlideMs,
    chip: { icon: 'crown', label: 'Won by 3.2 pts', tone: 'highlight' },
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
            <Row gap="sm" justify="between">
              <Row gap="sm" flex>
                <Text variant="label" color="textMuted" tabular>
                  {`${i + 1}`}
                </Text>
                <Avatar initials={t.initials} color={t.color} size="sm" ring={t.me} />
                <Stack gap="none" flex>
                  <Text variant="label" weight={t.me ? 'bold' : undefined} numberOfLines={1}>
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

/** A stat that floats beside the phone, bobbing gently unless motion is reduced. */
function FloatingChip({ chip, reduced }: { chip: Slide['chip']; reduced: boolean }) {
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: motion.showcaseSlideMs / 2, useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: motion.showcaseSlideMs / 2, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob, reduced]);
  const fg = chip.tone === 'gain' ? colors.gain : chip.tone === 'live' ? colors.live : chip.tone === 'highlight' ? colors.highlight : colors.accentText;
  return (
    <Animated.View
      style={{
        transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -space.sm] }) }],
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
        paddingVertical: space.sm,
        paddingHorizontal: space.md,
        borderRadius: radius.full,
        backgroundColor: colors.surface,
        ...elevation.menu,
      }}
    >
      <Icon name={chip.icon} size="sm" tint={fg} />
      <Text variant="label" tint={fg} tabular>
        {chip.label}
      </Text>
    </Animated.View>
  );
}

/**
 * The sign-in page's showcase: live pieces of the app in a phone frame, on
 * the brand colour, one feature at a time with a caption. It plays on its
 * own, pauses on request, and starts paused when motion is reduced.
 */
export function AppShowcase({ compact }: { compact?: boolean }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const fade = useRef(new Animated.Value(1)).current;
  const live = playing && !reduced;
  const slide = SLIDES[index];

  useEffect(() => {
    if (!live) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), slide.ms);
    return () => clearTimeout(t);
  }, [index, live, slide.ms]);

  useEffect(() => {
    if (reduced) return fade.setValue(1);
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: motion.slowMs, useNativeDriver: true }).start();
  }, [index, fade, reduced]);

  const go = (i: number) => {
    setIndex(i);
    setPlaying(false);
  };

  return (
    <View
      style={{
        flex: compact ? undefined : 1,
        backgroundColor: colors.accent,
        borderRadius: radius.xl,
        padding: compact ? space.lg : space.xxl,
        gap: compact ? space.lg : space.xl,
        overflow: 'hidden',
      }}
    >
      <Stack gap="sm">
        <Text variant={compact ? 'display' : 'hero'} color="onAccent">
          Ten stocks. One week. All the bragging rights.
        </Text>
        <Text variant="body" color="onAccent">
          Fantasy sports for the S&P 500. Real prices, your friends, no money on the line.
        </Text>
      </Stack>

      <Row gap="xl" align="center" justify="center">
        <Animated.View style={{ opacity: fade, alignItems: 'center' }} accessibilityLiveRegion="polite">
          <DeviceFrame compact={compact}>
            {/* A new key restarts the slide's own animation each time it shows. */}
            <View key={index} pointerEvents="none" aria-hidden>
              {slide.screen()}
            </View>
          </DeviceFrame>
          <View style={{ position: 'absolute', bottom: compact ? space.lg : space.xxxl, right: -space.lg }}>
            <FloatingChip chip={slide.chip} reduced={reduced} />
          </View>
        </Animated.View>

        {compact ? null : (
          <Stack gap="lg" flex>
            {SLIDES.map((s, i) => {
              const on = i === index;
              return (
                <Pressable key={s.title} onPress={() => go(i)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={s.title}>
                  <Row gap="md" align="start">
                    <View style={{ width: space.xs, alignSelf: 'stretch', borderRadius: radius.full, backgroundColor: on ? colors.onAccent : colors.scrim }} />
                    <Stack gap="xxs" flex>
                      <Text variant="heading" color="onAccent">
                        {s.title}
                      </Text>
                      {on ? (
                        <Text variant="small" color="onAccent">
                          {s.body}
                        </Text>
                      ) : null}
                    </Stack>
                  </Row>
                </Pressable>
              );
            })}
          </Stack>
        )}
      </Row>

      <Row justify="between" gap="md">
        {compact ? (
          <Stack gap="xxs" flex>
            <Text variant="heading" color="onAccent">
              {slide.title}
            </Text>
            <Text variant="small" color="onAccent">
              {slide.body}
            </Text>
          </Stack>
        ) : null}
        <Row gap="xs" flex={!compact}>
          {SLIDES.map((s, i) => (
            <Pressable
              key={s.title}
              onPress={() => go(i)}
              accessibilityRole="button"
              accessibilityLabel={`Show ${s.title}`}
              accessibilityState={{ selected: i === index }}
              hitSlop={space.sm}
              style={{
                width: i === index ? space.xl : space.sm,
                height: space.sm,
                borderRadius: radius.full,
                backgroundColor: i === index ? colors.onAccent : colors.scrim,
              }}
            />
          ))}
        </Row>
        <PlayToggle playing={live} onChange={setPlaying} onBrand />
      </Row>
    </View>
  );
}
