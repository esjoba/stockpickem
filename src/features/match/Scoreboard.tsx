import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  Avatar,
  Card,
  Icon,
  IconButton,
  Points,
  Row,
  Sparkline,
  Stack,
  Text,
  colors,
  layout,
  motion,
  pts,
  radius,
  space,
  type AvatarColor,
} from '@/design';
import { RenameField } from '@/features/team/TeamHeader';

export interface ScoreSide {
  name: string;
  initials: string;
  color: AvatarColor;
  /** The week's points so far, or null before it starts. */
  score: number | null;
  /** Running total at each counted day's close. */
  daily: readonly number[];
  /** Under the name, such as the manager. */
  detail?: string;
}

export interface ScoreboardProps {
  /** Where the game is played, such as the league's name. Pressing it opens that place. */
  where: string;
  onWhere?: () => void;
  week: number;
  status: 'upcoming' | 'live' | 'final';
  me: ScoreSide;
  them: ScoreSide;
  /** The week's trading days, such as "Mon", including any not played yet. */
  days: readonly string[];
  /** A fact the scores don't show, such as how many days have counted. */
  note?: string;
  onRename?: (name: string) => void;
  /** Opens the full matchup. */
  onOpen: () => void;
}

/** How far a lead tips the bar: a lead this size fills about three quarters. */
const LEAD_SCALE = 20;

/**
 * This week's game at the top of the Team tab: both scores, who is ahead,
 * and a thin line of how the week has gone, Monday to Friday.
 */
export function Scoreboard({ where, onWhere, week, status, me, them, days, note, onRename, onOpen }: ScoreboardProps) {
  const [editing, setEditing] = useState(false);
  const a = me.score ?? 0;
  const b = them.score ?? 0;
  const lead = Math.round((a - b) * 100) / 100;
  const share = 0.5 + 0.5 * Math.tanh(lead / LEAD_SCALE);
  const started = status !== 'upcoming' && me.score !== null;
  const leader = lead > 0 ? me.name : them.name;
  const leadLine = !started
    ? 'Scores start at the New York open on Monday.'
    : lead === 0
      ? status === 'final'
        ? 'A tie.'
        : 'Level.'
      : `${leader} ${status === 'final' ? 'won' : 'leads'} by ${pts(Math.abs(lead)).replace('+', '')}`;
  const statusLabel = status === 'live' ? `Week ${week} live` : status === 'final' ? `Week ${week} final` : `Week ${week} next`;

  const side = (s: ScoreSide, mine: boolean) => (
    <Stack flex shrink gap="sm" align={mine ? 'start' : 'end'}>
      <Row gap="sm">
        {mine ? <Avatar initials={s.initials} color={s.color} size="md" ring /> : null}
        <Stack shrink align={mine ? 'start' : 'end'}>
          <Row gap="xxs">
            <Stack shrink>
              <Text variant="label" numberOfLines={1}>
                {s.name}
              </Text>
            </Stack>
            {mine && onRename ? <IconButton icon="edit" accessibilityLabel="Rename your team" onPress={() => setEditing(true)} /> : null}
          </Row>
          {s.detail ? (
            <Text variant="caption" color="textFaint" numberOfLines={1}>
              {s.detail}
            </Text>
          ) : null}
        </Stack>
        {mine ? null : <Avatar initials={s.initials} color={s.color} size="md" />}
      </Row>
      <Points value={s.score} variant="hero" rollIn />
    </Stack>
  );

  return (
    <Card gap="lg">
      <Row justify="between" gap="md">
        <Pressable
          onPress={onWhere}
          disabled={!onWhere}
          accessibilityRole={onWhere ? 'link' : undefined}
          style={({ pressed }) => ({ flexShrink: 1, opacity: pressed ? motion.pressedOpacity : 1 })}
        >
          <Row gap="xxs">
            <Icon name="trophy" size="sm" color="textMuted" />
            <Text variant="small" color="textMuted" numberOfLines={1}>
              {where}
            </Text>
          </Row>
        </Pressable>
        <Row gap="xxs">
          <Icon name={status === 'final' ? 'check' : status === 'live' ? 'bolt' : 'clock'} size="sm" color={status === 'live' ? 'accentText' : 'textMuted'} />
          <Text variant="label" color={status === 'live' ? 'accentText' : 'textMuted'}>
            {statusLabel}
          </Text>
        </Row>
      </Row>

      {editing && onRename ? <RenameField name={me.name} onRename={onRename} onDone={() => setEditing(false)} /> : null}

      <Row gap="md" align="end">
        {side(me, true)}
        <Text variant="caption" color="textFaint">
          vs
        </Text>
        {side(them, false)}
      </Row>

      <Stack gap="xs">
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={leadLine}
          style={{ flexDirection: 'row', height: layout.leadBar, gap: layout.borderStrong }}
        >
          <View style={{ flex: share, backgroundColor: colors.accent, borderRadius: radius.full }} />
          <View style={{ flex: 1 - share, backgroundColor: colors.line, borderRadius: radius.full }} />
        </View>
        <Text variant="small" color="textMuted">
          {leadLine}
        </Text>
      </Stack>

      {started ? (
        <Sparkline
          labels={days}
          series={[
            { values: [0, ...them.daily], color: colors.textFaint },
            { values: [0, ...me.daily], color: colors.accent, strong: true },
          ]}
        />
      ) : null}

      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        style={({ pressed }) => ({ opacity: pressed ? motion.pressedOpacity : 1, paddingTop: space.xs, borderTopWidth: layout.border, borderTopColor: colors.line })}
      >
        <Row justify="between" gap="md" paddingY="xs">
          <Text variant="small" color="textMuted">
            {note ?? ''}
          </Text>
          <Row gap="xxs">
            <Text variant="label" color="accentText">
              Open the match
            </Text>
            <Icon name="chevronRight" size="sm" color="accentText" />
          </Row>
        </Row>
      </Pressable>
    </Card>
  );
}
