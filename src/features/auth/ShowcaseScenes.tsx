import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, View } from 'react-native';

import {
  Avatar,
  Badge,
  Card,
  Divider,
  Icon,
  Row,
  Stack,
  Text,
  colors,
  layout,
  motion,
  pts,
  radius,
  space,
  useReducedMotion,
  type AvatarColor,
} from '@/design';
import { AWARD_ICON } from '@/features/league/InsightsView';
import type { Award } from '@/game/insights';

interface ShowTeam {
  name: string;
  initials: string;
  color: AvatarColor;
  me?: boolean;
}

const BULL: ShowTeam = { name: 'Bull Run', initials: 'BR', color: 'sky', me: true };
const SAM: ShowTeam = { name: "Sam's Squad", initials: 'SS', color: 'coral' };
const INDEX: ShowTeam = { name: 'Index Huggers', initials: 'IH', color: 'teal' };
const DIAMOND: ShowTeam = { name: 'Diamond Hands', initials: 'DH', color: 'amber' };
const BEAR: ShowTeam = { name: 'Bear Necessities', initials: 'BN', color: 'pink' };
const TEAMS = [BULL, SAM, INDEX, DIAMOND, BEAR];

/**
 * Season points after weeks 5 to 11, in the order of TEAMS. Bull Run goes
 * 5th, 3rd, 4th, 2nd, 4th, 2nd and finally 1st. Every team has a losing
 * week or two along the way, as real portfolios do.
 */
const FIRST_WEEK = 5;
const TOTALS: number[][] = [
  [185, 210, 205, 198, 190],
  [247, 258, 252, 238, 210],
  [239, 278, 254, 263, 196],
  [294, 303, 269, 257, 226],
  [282, 325, 287, 288, 264],
  [340, 347, 308, 279, 306],
  [381, 330, 314, 293, 295],
];

/** Each team's place, from 0, in a week's table. */
function placesAt(week: number): number[] {
  const totals = TOTALS[week];
  const order = TEAMS.map((_, i) => i).sort((a, b) => totals[b] - totals[a]);
  const places: number[] = [];
  order.forEach((team, place) => (places[team] = place));
  return places;
}

/** How long the league table takes to play through its weeks and rest on the last. */
export const CLIMB_MS = TOTALS.length * motion.showcaseStepMs + motion.showcaseSlideMs / 2;

/**
 * A league table over several weeks, each team sliding to its new place as the
 * points come in, with Bull Run climbing from fifth to first.
 */
export function LeagueClimb() {
  const reduced = useReducedMotion();
  const [week, setWeek] = useState(reduced ? TOTALS.length - 1 : 0);
  const rowH = layout.showcaseTableRow;
  const offsets = useRef(placesAt(0).map((p) => new Animated.Value(p * rowH))).current;

  useEffect(() => {
    if (reduced || week >= TOTALS.length - 1) return;
    const t = setTimeout(() => setWeek((w) => w + 1), motion.showcaseStepMs);
    return () => clearTimeout(t);
  }, [week, reduced]);

  const places = placesAt(week);
  const before = week > 0 ? placesAt(week - 1) : places;

  useEffect(() => {
    places.forEach((p, i) => {
      if (reduced) offsets[i].setValue(p * rowH);
      else Animated.timing(offsets[i], { toValue: p * rowH, duration: motion.slowMs, useNativeDriver: true }).start();
    });
    // The places follow from the week.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week, reduced]);

  return (
    <Card padding="md" gap="sm">
      <Row justify="between">
        <Text variant="heading">Friday Close Club</Text>
        <Badge label={`WEEK ${FIRST_WEEK + week}`} tone="neutral" />
      </Row>
      <View style={{ height: rowH * TEAMS.length }}>
        {TEAMS.map((t, i) => {
          const gained = week > 0 ? TOTALS[week][i] - TOTALS[week - 1][i] : null;
          const moved = before[i] - places[i];
          return (
            <Animated.View
              key={t.name}
              style={{ position: 'absolute', left: 0, right: 0, height: rowH, transform: [{ translateY: offsets[i] }] }}
            >
              {places[i] > 0 ? <Divider /> : null}
              <Row gap="sm" justify="between" flex>
                <Row gap="sm" flex>
                  <View style={{ width: space.lg }}>
                    <Text variant="label" color={t.me ? 'accentText' : 'textFaint'} tabular>
                      {`${places[i] + 1}`}
                    </Text>
                  </View>
                  <Avatar initials={t.initials} color={t.color} size="sm" ring={t.me} />
                  <Stack gap="none" flex shrink>
                    <Text variant="label" weight={t.me ? 'heavy' : undefined} numberOfLines={1}>
                      {t.name}
                    </Text>
                    <Text variant="caption" color="textMuted" tabular>
                      {gained === null ? 'Season so far' : `${pts(gained)} this week`}
                    </Text>
                  </Stack>
                </Row>
                <Row gap="xs">
                  {moved !== 0 ? <Icon name={moved > 0 ? 'arrowUp' : 'arrowDown'} size="sm" color={moved > 0 ? 'gain' : 'loss'} /> : null}
                  <Text variant="label" tabular>
                    {TOTALS[week][i].toFixed(1)}
                  </Text>
                </Row>
              </Row>
            </Animated.View>
          );
        })}
      </View>
    </Card>
  );
}

interface PlayoffMatch {
  round: string;
  a: ShowTeam;
  b: ShowTeam;
  scores: [number, number];
}

const MATCHES: PlayoffMatch[] = [
  { round: 'Semifinal', a: BULL, b: DIAMOND, scores: [52.4, 41.8] },
  { round: 'Semifinal', a: SAM, b: INDEX, scores: [47.1, 44.6] },
  { round: 'Final', a: BULL, b: SAM, scores: [58.3, 49.7] },
];

const AWARDS: Array<{ key: Award['key']; title: string; team: ShowTeam }> = [
  { key: 'earner', title: 'Big earner', team: BULL },
  { key: 'trader', title: 'High-frequency trader', team: SAM },
  { key: 'bench', title: 'Hindsight capital', team: DIAMOND },
  { key: 'broke', title: 'Putting the broke in brokerage', team: BEAR },
];

/** The semifinals, the final, then each award: one at a time. */
const REVEALS = MATCHES.length + AWARDS.length;

export const CROWN_MS = (REVEALS + 1) * motion.showcaseStepMs + motion.showcaseSlideMs / 2;

/** The season's end: a playoff decided match by match, then the four awards handed out. */
export function PlayoffCrown() {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? REVEALS : 0);

  useEffect(() => {
    if (reduced || shown >= REVEALS) return;
    const t = setTimeout(() => setShown((n) => n + 1), motion.showcaseStepMs);
    return () => clearTimeout(t);
  }, [shown, reduced]);

  return (
    <Stack gap="md">
      <Row gap="none" align="stretch">
        <Stack flex gap="sm">
          <Reveal on={shown > 0}>
            <MatchBox match={MATCHES[0]} />
          </Reveal>
          <Reveal on={shown > 1}>
            <MatchBox match={MATCHES[1]} />
          </Reveal>
        </Stack>
        <BracketLines on={shown > 2} />
        <Stack flex justify="center">
          <Reveal on={shown > 2}>
            <MatchBox match={MATCHES[2]} champion />
          </Reveal>
        </Stack>
      </Row>
      <Card padding="md" gap="sm">
        <Text variant="heading">Season awards</Text>
        {AWARDS.map((a, i) => (
          <Reveal key={a.key} on={shown > MATCHES.length + i}>
            <AwardLine award={a} />
          </Reveal>
        ))}
      </Card>
    </Stack>
  );
}

/** One award: its medal, its name and the team that won it. */
function AwardLine({ award }: { award: (typeof AWARDS)[number] }) {
  return (
    <Row gap="sm">
      <View
        style={{
          width: layout.avatar.sm,
          height: layout.avatar.sm,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: award.key === 'broke' ? colors.loss : colors.accent,
        }}
      >
        <Icon name={AWARD_ICON[award.key]} size="sm" color="onAccent" />
      </View>
      <Stack flex shrink gap="none">
        <Text variant="small" weight="bold" numberOfLines={1}>
          {award.title}
        </Text>
        <Text variant="caption" color="textMuted" numberOfLines={1}>
          {award.team.name}
        </Text>
      </Stack>
    </Row>
  );
}

/**
 * The bracket between the semifinals and the final: a line out of the middle
 * of each semifinal, joined, and one line on into the final.
 */
function BracketLines({ on }: { on: boolean }) {
  const line = { borderColor: on ? colors.textMuted : colors.line };
  const half = space.sm / 2;
  return (
    <View style={{ flexDirection: 'row', width: space.xl }}>
      <Stack flex gap="sm">
        <View style={{ flex: 1 }}>
          <View style={[{ position: 'absolute', left: 0, right: 0, top: '50%', bottom: -half, borderTopWidth: layout.border, borderRightWidth: layout.border }, line]} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={[{ position: 'absolute', left: 0, right: 0, top: -half, bottom: '50%', borderBottomWidth: layout.border, borderRightWidth: layout.border }, line]} />
        </View>
      </Stack>
      <Stack flex justify="center">
        <View style={[{ borderTopWidth: layout.border }, line]} />
      </Stack>
    </View>
  );
}

/** Fades its content in once `on` turns true, keeping its space meanwhile. */
function Reveal({ on, children }: { on: boolean; children: ReactNode }) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) return opacity.setValue(on ? 1 : 0);
    Animated.timing(opacity, { toValue: on ? 1 : 0, duration: motion.slowMs, useNativeDriver: true }).start();
  }, [on, opacity, reduced]);
  return <Animated.View style={{ opacity }}>{children}</Animated.View>;
}

/** One playoff match: both teams and scores, the winner in full and the loser faded. */
function MatchBox({ match, champion }: { match: PlayoffMatch; champion?: boolean }) {
  const aWon = match.scores[0] > match.scores[1];
  const line = (t: ShowTeam, score: number, won: boolean) => (
    <Row gap="sm" justify="between">
      <Row gap="xs" flex>
        <Text variant="small" weight={won ? 'bold' : undefined} color={won ? 'text' : 'textMuted'} numberOfLines={1}>
          {t.name}
        </Text>
        {won && champion ? <Icon name="crown" size="sm" color="crown" /> : null}
      </Row>
      <Text variant="small" weight={won ? 'bold' : undefined} color={won ? 'text' : 'textMuted'} tabular>
        {score.toFixed(1)}
      </Text>
    </Row>
  );
  return (
    <Card padding="sm" gap="xs">
      <Text variant="caption" color="textMuted">
        {match.round}
      </Text>
      {line(match.a, match.scores[0], aWon)}
      {line(match.b, match.scores[1], !aWon)}
    </Card>
  );
}
