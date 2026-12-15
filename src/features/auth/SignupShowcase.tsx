import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable } from 'react-native';

import { Badge, Card, Divider, PlayToggle, Points, Row, Stack, Text, TickerBadge, useReducedMotion } from '@/design';
import { getStock } from '@/data/universe';
import { initialsOf } from '@/game/myTeams';
import { StockRow } from '@/features/StockRow';
import { MatchReplay, ReplayResult } from '@/features/match/MatchReplay';

/** Ten names everyone knows, legal within the sector spots. */
const PICKS = ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'TSLA', 'GOOGL', 'JPM', 'V', 'LLY', 'COST'];
const PICK_POINTS = [4.2, 1.8, 9.6, -1.1, 6.3, 2.4, 0.7, 1.2, -2.5, 3.1];
/** A made-up week where the lead swaps back and forth. */
const MINE = [1.4, -0.9, 6.8, 3.2, 12.6];
const THEIRS = [3.1, 2.2, 4.5, 8.1, 9.4];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const RIVAL = "Sam's Squad";

type Scene = 'pick' | 'compete' | 'crown';

const STEPS: Array<{ scene: Scene; label: string }> = [
  { scene: 'pick', label: 'Pick your stocks' },
  { scene: 'compete', label: 'Compete against your friends' },
  { scene: 'crown', label: 'Get your crown' },
];

const PICK_MS = 320;
const HOLD_MS = 1400;
const DAY_MS = 850;
const CROWN_MS = 3600;

/**
 * The sign-up page's showcase: a roster filling up, a week-long head-to-head
 * that swings both ways, and the crown at the end. It loops.
 */
export function SignupShowcase({ teamName }: { teamName: string }) {
  const [scene, setScene] = useState<Scene>('pick');
  const [playing, setPlaying] = useState(true);
  const reduced = useReducedMotion();
  const live = playing && !reduced;
  const fade = useRef(new Animated.Value(0)).current;
  const name = teamName.trim() || 'Your team';

  useEffect(() => {
    fade.setValue(reduced ? 1 : 0);
    if (!reduced) Animated.timing(fade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    if (!live) return;
    const ms = scene === 'pick' ? PICKS.length * PICK_MS + HOLD_MS : scene === 'compete' ? (DAYS.length + 1) * DAY_MS + HOLD_MS : CROWN_MS;
    const t = setTimeout(() => setScene(scene === 'pick' ? 'compete' : scene === 'compete' ? 'crown' : 'pick'), ms);
    return () => clearTimeout(t);
  }, [scene, fade, live, reduced]);

  return (
    <Stack gap="lg">
      <Row gap="sm" justify="between" wrap>
        <Row gap="xs" wrap flex>
          {STEPS.map((s, i) => (
            <Pressable
              key={s.scene}
              onPress={() => {
                setScene(s.scene);
                setPlaying(false);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: s.scene === scene }}
              accessibilityLabel={s.label}
            >
              <Badge label={`${i + 1} ${s.label.toUpperCase()}`} tone={s.scene === scene ? 'accent' : 'neutral'} />
            </Pressable>
          ))}
        </Row>
        <PlayToggle playing={live} onChange={setPlaying} accessibilityLabel="Showcase playback" />
      </Row>
      <Animated.View style={{ opacity: fade }}>
        {scene === 'pick' ? <PickScene name={name} /> : null}
        {scene === 'compete' ? (
          <MatchReplay
            me={{ name, initials: initialsOf(name), color: 'sky', daily: MINE }}
            them={{ name: RIVAL, initials: 'SS', color: 'coral', daily: THEIRS }}
            days={DAYS}
            dayMs={DAY_MS}
            hideResult
          />
        ) : null}
        {scene === 'crown' ? (
          <ReplayResult won tie={false} margin={MINE[MINE.length - 1] - THEIRS[THEIRS.length - 1]} them={RIVAL} changes={3} />
        ) : null}
      </Animated.View>
    </Stack>
  );
}

export function PickScene({ name }: { name: string }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (count >= PICKS.length) return;
    const t = setTimeout(() => setCount((c) => c + 1), PICK_MS);
    return () => clearTimeout(t);
  }, [count]);
  const shown = PICKS.slice(0, count);
  return (
    <Card padding="md" gap="sm">
      <Row justify="between">
        <Text variant="heading">{name}</Text>
        <Text variant="label" color={count === PICKS.length ? 'accentText' : 'textMuted'} tabular>
          {`${count}/${PICKS.length} starters`}
        </Text>
      </Row>
      <Row gap="xs" wrap>
        {PICKS.map((s, i) => (
          <TickerBadge key={s} symbol={s} sector={getStock(s).sector} muted={i >= count} />
        ))}
      </Row>
      <Stack gap="none">
        {shown.slice(-4).map((s, i) => (
          <Stack key={s}>
            {i > 0 ? <Divider /> : null}
            <StockRow symbol={s} right={<Points value={PICK_POINTS[PICKS.indexOf(s)]} />} />
          </Stack>
        ))}
      </Stack>
    </Card>
  );
}
