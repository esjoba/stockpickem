import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button, Screen, Stack, Text, TopBar, weekday } from '@/design';
import { useGameClock } from '@/game/clock';
import { initialsOf } from '@/game/myTeams';
import { lastFinishedWeek, matchDaily, publicEditWeek, publicMatch, weekLabel } from '@/game/publicGame';
import { useAppState } from '@/state/store';
import { MatchReplay } from '@/features/match/MatchReplay';

/**
 * Last week, replayed: the public team's starters against a computer opponent
 * that could pick any stocks but those, day by day from Monday to Friday.
 */
export default function ReplayScreen() {
  const clock = useGameClock();
  const { publicTeam } = useAppState();
  const { next: then } = useLocalSearchParams<{ next?: string }>();
  const touring = then === 'onboarding';
  const [done, setDone] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  // During the tour there is no going back to the team step.
  const header = <TopBar title="Last week, replayed" onBack={touring ? undefined : back} />;

  if (!publicTeam) {
    return (
      <Screen header={header}>
        <Text color="textMuted">Make a public team first, then see how it would have done.</Text>
      </Screen>
    );
  }

  const key = lastFinishedWeek(clock.now);
  const match = publicMatch(clock.market, publicTeam, key, clock.now);
  if (!match) return null;
  const daily = matchDaily(clock.market, match);
  const next = weekLabel(publicEditWeek(clock.phase));

  return (
    <Screen
      header={header}
      footer={
        done ? (
          touring ? (
            <Button block label="Continue the tour" onPress={() => router.replace({ pathname: '/onboarding', params: { step: 'leagues' } })} />
          ) : (
            <Button block label={`Set my lineup for ${next}`} onPress={() => router.navigate('/')} />
          )
        ) : undefined
      }
    >
      <Stack gap="lg">
        <Stack gap="xs">
          <Text variant="title">{`${publicTeam.name} against ${match.opponent.name}`}</Text>
          <Text color="textMuted">
            {`${weekLabel(key)}, played with the lineup you just set. ${match.opponent.manager} could start any stocks except yours. Every close moves the score.`}
          </Text>
        </Stack>
        <MatchReplay
          me={{ name: publicTeam.name, initials: initialsOf(publicTeam.name), color: 'sky', daily: daily.me }}
          them={{ name: match.opponent.name, initials: initialsOf(match.opponent.name), color: 'coral', daily: daily.opponent }}
          days={match.week.days.map((d) => weekday(d))}
          onFinish={() => setDone(true)}
        />
      </Stack>
    </Screen>
  );
}
