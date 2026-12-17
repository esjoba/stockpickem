import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { Badge, Card, CompanyLogo, Points, Row, Stack, Text, colors, layout, radius, space, useReducedMotion } from '@/design';
import { logoInitials, logoIsLight, logoUrl } from '@/data/logos';
import { getStock } from '@/data/universe';
import { initialsOf } from '@/game/myTeams';
import { SectorIcon } from '@/features/SectorIcon';
import { MatchReplay, ReplayResult } from '@/features/match/MatchReplay';

/** Ten names everyone knows, each with a logo, legal within the default starting spots by sector. */
const PICKS = ['AAPL', 'MSFT', 'AMZN', 'META', 'JPM', 'V', 'LLY', 'GE', 'WMT', 'XOM'];
/** Names that fit a small roster spot. */
const SHORT_NAME: Record<string, string> = {
  AAPL: 'Apple',
  MSFT: 'Microsoft',
  AMZN: 'Amazon',
  META: 'Meta',
  JPM: 'JPMorgan',
  V: 'Visa',
  LLY: 'Eli Lilly',
  GE: 'GE Aerospace',
  WMT: 'Walmart',
  XOM: 'ExxonMobil',
};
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
 * that swings both ways, and the crown at the end. It loops unless motion is
 * reduced; choosing a step jumps to it.
 */
export function SignupShowcase({ teamName }: { teamName: string }) {
  const [scene, setScene] = useState<Scene>('pick');
  const reduced = useReducedMotion();
  const fade = useRef(new Animated.Value(0)).current;
  const name = teamName.trim() || 'Your team';

  useEffect(() => {
    fade.setValue(reduced ? 1 : 0);
    if (!reduced) Animated.timing(fade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    if (reduced) return;
    const ms = scene === 'pick' ? PICKS.length * PICK_MS + HOLD_MS : scene === 'compete' ? (DAYS.length + 1) * DAY_MS + HOLD_MS : CROWN_MS;
    const t = setTimeout(() => setScene(scene === 'pick' ? 'compete' : scene === 'compete' ? 'crown' : 'pick'), ms);
    return () => clearTimeout(t);
  }, [scene, fade, reduced]);

  return (
    <Stack gap="lg">
      <Row gap="xs" wrap>
        {STEPS.map((s, i) => (
          <Pressable
            key={s.scene}
            onPress={() => setScene(s.scene)}
            accessibilityRole="tab"
            accessibilityState={{ selected: s.scene === scene }}
            accessibilityLabel={s.label}
          >
            <Badge label={`${i + 1} ${s.label.toUpperCase()}`} tone={s.scene === scene ? 'accent' : 'neutral'} />
          </Pressable>
        ))}
      </Row>
      <Animated.View style={{ opacity: fade }}>
        {scene === 'pick' ? <PickScene name={name} /> : null}
        {scene === 'compete' ? (
          <MatchReplay
            me={{ name, initials: initialsOf(name), color: 'sky', daily: MINE }}
            them={{ name: RIVAL, initials: 'SS', color: 'coral', daily: THEIRS }}
            days={DAYS}
            dayMs={DAY_MS}
            replayable={false}
          />
        ) : null}
        {scene === 'crown' ? (
          <ReplayResult won tie={false} margin={MINE[MINE.length - 1] - THEIRS[THEIRS.length - 1]} them={RIVAL} changes={3} />
        ) : null}
      </Animated.View>
    </Stack>
  );
}

/** How long the roster takes to fill, from the first spot to the last. */
export const PICK_SCENE_MS = PICKS.length * PICK_MS;

export function PickScene({ name }: { name: string }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (count >= PICKS.length) return;
    const t = setTimeout(() => setCount((c) => c + 1), PICK_MS);
    return () => clearTimeout(t);
  }, [count]);
  const full = count === PICKS.length;
  const rows = [0, 2, 4, 6, 8];
  return (
    <Card padding="md" gap="md">
      <Row justify="between">
        <Text variant="heading">{name}</Text>
        <Text variant="label" color={full ? 'accentText' : 'textMuted'} tabular>
          {`${count}/${PICKS.length} starters`}
        </Text>
      </Row>
      <Stack gap="sm">
        {rows.map((r) => (
          <Row key={r} gap="sm">
            <RosterSpot symbol={PICKS[r]} points={PICK_POINTS[r]} filled={r < count} />
            <RosterSpot symbol={PICKS[r + 1]} points={PICK_POINTS[r + 1]} filled={r + 1 < count} />
          </Row>
        ))}
      </Stack>
    </Card>
  );
}

/** One spot on the roster: the sector it is for while open, then the stock that fills it. */
function RosterSpot({ symbol, points, filled }: { symbol: string; points: number; filled: boolean }) {
  const stock = getStock(symbol);
  return (
    <View
      style={{
        flex: 1,
        minWidth: 0,
        height: layout.showcaseSlot,
        borderRadius: radius.md,
        borderWidth: layout.border,
        borderStyle: filled ? 'solid' : 'dashed',
        borderColor: filled ? colors.line : colors.textFaint,
        backgroundColor: filled ? colors.surface : colors.sunken,
        paddingHorizontal: space.sm,
        justifyContent: 'center',
      }}
    >
      {filled ? (
        <Row gap="sm">
          <CompanyLogo uri={logoUrl(symbol)} initials={logoInitials(symbol)} lightMark={logoIsLight(symbol)} />
          <Stack flex shrink gap="none">
            <Text variant="small" weight="bold" numberOfLines={1}>
              {SHORT_NAME[symbol] ?? stock.name}
            </Text>
            <Points value={points} variant="caption" />
          </Stack>
        </Row>
      ) : (
        <Row gap="sm" justify="center">
          <SectorIcon sector={stock.sector} label />
        </Row>
      )}
    </View>
  );
}
