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

/** How long the league table takes to play through its weeks, up to the last move. */
export const CLIMB_MS = (TOTALS.length - 1) * motion.showcaseStepMs + motion.slowMs;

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

/** When each part of the playoffs happens, in ms from the slide showing. */
const FILL_AT = motion.showcaseStepMs;
const SEMIS_AT = FILL_AT + motion.showcaseStepMs;
const ADVANCE_AT = SEMIS_AT + motion.showcaseGameMs + motion.showcaseStepMs / 2;
const FINAL_AT = ADVANCE_AT + motion.showcaseStepMs;
const CROWN_AT = FINAL_AT + motion.showcaseGameMs;

/** How long the playoffs take, from the empty bracket to the crown and awards. */
export const CROWN_MS = CROWN_AT + motion.slowMs;

/** Milliseconds since the scene showed, ticking each frame until `until`. */
function useElapsed(until: number, reduced: boolean): number {
  const [elapsed, setElapsed] = useState(reduced ? until : 0);
  useEffect(() => {
    if (reduced) return setElapsed(until);
    const start = Date.now();
    let frame = 0;
    const tick = () => {
      const t = Math.min(until, Date.now() - start);
      setElapsed(t);
      if (t < until) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [until, reduced]);
  return elapsed;
}

/**
 * A match's score as it plays out, from 0 to `final` at `p` = 1. The loser
 * starts quicker and the winner comes back, so the lead changes hands.
 */
function liveScore(final: number, p: number, won: boolean): number {
  const swing = won ? -0.15 : 0.15;
  return final * (p + swing * Math.sin(Math.PI * p));
}

/**
 * The season's end: an empty bracket, the four semifinalists, the semifinals
 * played out, the winners into the final, the final played out, then the
 * champion's crown and all four awards at once.
 */
export function PlayoffCrown() {
  const reduced = useReducedMotion();
  const t = useElapsed(CROWN_AT, reduced);
  const played = (from: number) => Math.max(0, Math.min(1, (t - from) / motion.showcaseGameMs));

  return (
    <Stack gap="md">
      <Row gap="none" align="stretch">
        <Stack flex gap="sm">
          <MatchBox match={MATCHES[0]} entered={t >= FILL_AT} started={t >= SEMIS_AT} progress={played(SEMIS_AT)} />
          <MatchBox match={MATCHES[1]} entered={t >= FILL_AT} started={t >= SEMIS_AT} progress={played(SEMIS_AT)} />
        </Stack>
        <BracketLines on={t >= ADVANCE_AT} />
        <Stack flex justify="center">
          <MatchBox
            match={MATCHES[2]}
            entered={t >= ADVANCE_AT}
            started={t >= FINAL_AT}
            progress={played(FINAL_AT)}
            crowned={t >= CROWN_AT}
          />
        </Stack>
      </Row>
      <Reveal on={t >= CROWN_AT}>
        <Card padding="md" gap="sm">
          <Text variant="heading">Season awards</Text>
          {AWARDS.map((a) => (
            <AwardLine key={a.key} award={a} />
          ))}
        </Card>
      </Reveal>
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

/**
 * One playoff match: two team spots, empty until the teams enter, with scores
 * that count up while it plays. Once over, the winner stays in full and the
 * loser fades; the champion of the final gets the crown.
 */
function MatchBox({
  match,
  entered,
  started,
  progress,
  crowned,
}: {
  match: PlayoffMatch;
  entered: boolean;
  started: boolean;
  progress: number;
  crowned?: boolean;
}) {
  const aWon = match.scores[0] > match.scores[1];
  const over = progress >= 1;
  return (
    <Card padding="sm" gap="xs">
      <Text variant="caption" color="textMuted">
        {match.round}
      </Text>
      <TeamSpot team={entered ? match.a : undefined} score={started ? liveScore(match.scores[0], progress, aWon) : undefined} won={over && aWon} lost={over && !aWon} crowned={crowned && aWon} />
      <TeamSpot team={entered ? match.b : undefined} score={started ? liveScore(match.scores[1], progress, !aWon) : undefined} won={over && !aWon} lost={over && aWon} crowned={crowned && !aWon} />
    </Card>
  );
}

/** A team's spot in the bracket, as a pill: empty, then the team and its score. */
function TeamSpot({ team, score, won, lost, crowned }: { team?: ShowTeam; score?: number; won: boolean; lost: boolean; crowned?: boolean }) {
  const tone = lost ? 'textMuted' : 'text';
  return (
    <View
      style={{
        height: layout.showcasePill,
        borderRadius: radius.full,
        paddingHorizontal: space.sm,
        justifyContent: 'center',
        backgroundColor: colors.sunken,
      }}
    >
      {team ? (
        <Row gap="sm" justify="between">
          <Row gap="xs" flex>
            <Text variant="small" weight={won ? 'bold' : undefined} color={tone} numberOfLines={1}>
              {team.name}
            </Text>
            {crowned ? <Icon name="crown" size="sm" color="crown" /> : null}
          </Row>
          {score !== undefined ? (
            <Text variant="small" weight={won ? 'bold' : undefined} color={tone} tabular>
              {score.toFixed(1)}
            </Text>
          ) : null}
        </Row>
      ) : null}
    </View>
  );
}
