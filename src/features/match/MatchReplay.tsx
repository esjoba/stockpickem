import { useEffect, useRef, useState } from 'react';

import { Avatar, Badge, Button, Card, Icon, Points, RaceChart, Row, Stack, Text, colors, motion, useReducedMotion, valueAt, type AvatarColor } from '@/design';

export interface ReplaySide {
  name: string;
  initials: string;
  color: AvatarColor;
  /** Running total at each day's close. */
  daily: readonly number[];
}

export interface MatchReplayProps {
  me: ReplaySide;
  them: ReplaySide;
  /** The week's trading days, such as "Mon", including any not played yet. */
  days: readonly string[];
  /** Start playing as soon as it shows. */
  autoplay?: boolean;
  /** Play again from the start once it ends, for a showcase. */
  loop?: boolean;
  dayMs?: number;
  /** Offer a Replay button once it ends. Off in the sign-in showcase, where it reads as replaying the tour. */
  replayable?: boolean;
  onFinish?: () => void;
}

/** Counts the times the lead changed hands, ignoring days level. */
export function leadChanges(a: readonly number[], b: readonly number[]): number {
  let last = 0;
  let changes = 0;
  for (let i = 0; i < a.length; i++) {
    const sign = Math.sign(Math.round((a[i] - b[i]) * 100));
    if (sign !== 0 && last !== 0 && sign !== last) changes++;
    if (sign !== 0) last = sign;
  }
  return changes;
}

/** A heads-up week played back day by day, Monday's open to Friday's close. */
export function MatchReplay({ me, them, days, autoplay = true, loop, dayMs = motion.replayDayMs, replayable = true, onFinish }: MatchReplayProps) {
  // The line starts at zero at Monday's open; each day is marked at its close.
  const labels = ['', ...days];
  const a = [0, ...me.daily];
  const b = [0, ...them.daily];
  const end = Math.min(a.length, b.length) - 1;
  const [focus, setFocus] = useState<number | null>(null);
  const [progress, setProgress] = useState(autoplay ? 0 : end);
  const [run, setRun] = useState(autoplay ? 1 : 0);
  const finished = useRef(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (run === 0) return;
    if (reduced) {
      // No race: show the final standings straight away.
      setProgress(end);
      if (!finished.current) {
        finished.current = true;
        onFinish?.();
      }
      return;
    }
    let frame = 0;
    const start = Date.now();
    finished.current = false;
    const tick = () => {
      const p = Math.min(end, (Date.now() - start) / dayMs);
      setProgress(p);
      if (p < end) frame = requestAnimationFrame(tick);
      else if (!finished.current) {
        finished.current = true;
        onFinish?.();
        if (loop) setTimeout(() => setRun((r) => r + 1), dayMs * 2.5);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // A new run restarts the clock; the other inputs are fixed for a replay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, reduced]);

  const at = focus ?? progress;
  const mine = valueAt(a, at);
  const theirs = valueAt(b, at);
  const lead = Math.round((mine - theirs) * 100);
  const done = progress >= end;
  const final = end === days.length;
  const day = Math.min(end, Math.floor(at));
  const status = focus === null && done && final ? 'Final' : day === 0 ? 'Monday open' : `${days[day - 1]} close`;

  const side = (s: ReplaySide, value: number, leading: boolean, align: 'start' | 'end') => (
    <Stack flex gap="xs" align={align}>
      <Row gap="sm">
        {align === 'start' ? <Avatar initials={s.initials} color={s.color} size="md" ring={leading} /> : null}
        <Stack align={align} shrink>
          <Text variant="label" numberOfLines={1}>
            {s.name}
          </Text>
          {leading ? <Badge label={done && final && focus === null ? 'WINNER' : 'LEADS'} tone={done && final && focus === null ? 'highlight' : 'accent'} /> : null}
        </Stack>
        {align === 'end' ? <Avatar initials={s.initials} color={s.color} size="md" ring={leading} /> : null}
      </Row>
      <Points value={value} variant="display" roll={false} />
    </Stack>
  );

  return (
    <Card gap="lg">
        <Row justify="between" align="start" gap="md">
          {side(me, mine, lead > 0, 'start')}
          {side(them, theirs, lead < 0, 'end')}
        </Row>
        <RaceChart
          series={[
            { values: a, color: colors.accent },
            { values: b, color: colors.textFaint },
          ]}
          labels={labels}
          progress={progress}
          focus={done ? focus : null}
          onFocus={done ? setFocus : undefined}
        />
        <Row justify="between">
          <Text variant="caption" color="textMuted">
            {status}
          </Text>
          {done && !loop && replayable ? <Button size="sm" variant="quiet" icon="replay" label="Replay" onPress={() => setRun((r) => r + 1)} /> : null}
        </Row>
    </Card>
  );
}

export function ReplayResult({ won, tie, margin, them, changes }: { won: boolean; tie: boolean; margin: number; them: string; changes: number }) {
  const swings = changes === 0 ? '' : changes === 1 ? ' The lead changed hands once.' : ` The lead changed hands ${changes} times.`;
  return (
    <Card tone={won ? 'highlight' : 'sunken'} gap="sm">
      <Stack align="center" gap="sm">
        {won ? <Icon name="crown" color="highlight" size="lg" /> : null}
        <Text variant="title" align="center">
          {won ? 'You won your matchup this week!' : tie ? 'A dead heat' : `${them} took this one`}
        </Text>
        <Text variant="small" color="textMuted" align="center">
          {tie ? `Level at the Friday close.${swings}` : `${won ? 'By' : 'They won by'} ${margin.toFixed(1)} points.${swings}`}
        </Text>
      </Stack>
    </Card>
  );
}
