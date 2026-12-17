import { useEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';

import { Button, IconButton, Row, Stack, Text, layout, localMoment, motion, toast } from '@/design';
import { useGameClock } from '@/game/clock';
import { DEMO_TEAM_ID } from '@/game/league';
import { demoStageIndex, demoStages, nextFinalIndex } from '@/game/demoTeam';
import { actions } from '@/state/store';

/**
 * The demo team's controls: step back or on through draft day and every
 * week of the season, play the season through a week at a time, or start
 * again from draft day. Shown in the nav bar while the demo team is picked.
 */
export function DemoBar() {
  const { now, demoTeam } = useGameClock();
  const { width } = useWindowDimensions();
  const wide = width >= layout.splitBreakpoint;
  const [playing, setPlaying] = useState(false);
  const stages = demoStages();
  const index = demoStageIndex(now.getTime());
  const stage = stages[index];
  const go = (i: number) => actions.setDemoAt(stages[i].at);

  // Playing: on to the next final week, one at a time, until the season ends.
  useEffect(() => {
    if (!playing || !demoTeam) return;
    const next = nextFinalIndex(index);
    if (next === undefined) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(() => go(next), motion.demoWeekMs);
    return () => clearTimeout(id);
  }, [playing, index, demoTeam]);

  if (!demoTeam) return null;
  const step = (by: number) => {
    setPlaying(false);
    go(Math.max(0, Math.min(stages.length - 1, index + by)));
  };
  const restart = () => {
    setPlaying(false);
    actions.restartDemo(DEMO_TEAM_ID, stages[0].at);
    toast('Back to draft day, with nothing picked');
  };
  const atEnd = index === stages.length - 1;

  return (
    <Row gap="xs" paddingY="xs" justify={wide ? 'start' : 'between'}>
      <IconButton icon="chevronLeft" accessibilityLabel="Step back" onPress={() => step(-1)} dimmed={index === 0} />
      <Stack shrink align={wide ? 'start' : 'center'} flex={!wide}>
        <Text variant="label" numberOfLines={1}>{`Demo: ${stage.label}`}</Text>
        <Text variant="caption" color="textMuted" numberOfLines={1}>
          {localMoment(now)}
        </Text>
      </Stack>
      <IconButton icon="chevronRight" accessibilityLabel="Step on" onPress={() => step(1)} dimmed={atEnd} />
      <IconButton
        icon={playing ? 'pause' : 'play'}
        accessibilityLabel={playing ? 'Pause the season' : 'Play the season a week at a time'}
        onPress={() => setPlaying((p) => !p && !atEnd)}
        variant="secondary"
      />
      <Button variant="quiet" size="sm" label={wide ? 'Back to draft day' : 'Restart'} onPress={restart} />
    </Row>
  );
}
