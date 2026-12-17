import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Avatar, Card, Divider, Icon, Points, Row, Screen, SectionHeader, Stack, Text, TopBar, icon, layout, motion, pts } from '@/design';
import { useGameClock } from '@/game/clock';
import { initialsOf } from '@/game/myTeams';
import { leaderboard, leaderboardSeason } from '@/game/publicGame';
import { usePublicEntry } from '@/game/demoTeam';
import { ScoringSummary } from '@/features/ScoringSummary';
import { PUBLIC_SCORING } from '@/game/publicGame';

/** Places gained or lost since last week, as an arrow and a number. */
function RankMove({ move }: { move: number }) {
  if (move === 0) return null;
  const up = move > 0;
  return (
    <Row gap="xxs" accessibilityLabel={`${up ? 'Up' : 'Down'} ${Math.abs(move)} since last week`}>
      <Icon name={up ? 'arrowUp' : 'arrowDown'} color={up ? 'gain' : 'loss'} size="sm" />
      <Text variant="micro" color={up ? 'gain' : 'loss'} tabular>
        {String(Math.abs(move))}
      </Text>
    </Row>
  );
}

/** Every public team, ranked by points this season. */
export default function LeaderboardScreen() {
  const { market, phase, now, demoTeam } = useGameClock();
  const publicTeam = usePublicEntry();
  const season = leaderboardSeason(phase);
  const rows = leaderboard(market, season, now, publicTeam);
  const done = rows[0]?.weeksPlayed ?? 0;
  const header = <TopBar title={`Public leaderboard ${season}`} />;

  return (
    <Screen header={header}>
      <Stack gap="lg">
        <SectionHeader
          title={
            done === 0
              ? `The ${season} season hasn't played a week yet`
              : `${rows.length} teams after ${done} ${done === 1 ? 'week' : 'weeks'}${phase.kind === 'offseason' ? ', final' : ''}`
          }
          infoLabel="About the public leaderboard"
          info="Every public team picks from the whole S&P 500 within the sector spots. Tap a team to see how it scored."
        />
        <Card padding="md" gap="none">
          <Row gap="md" paddingY="xs">
            <Stack width={layout.rankColumn}>
              <Text variant="caption" color="textFaint">
                #
              </Text>
            </Stack>
            <Stack flex>
              <Text variant="caption" color="textFaint">
                Team
              </Text>
            </Stack>
            <Stack width={layout.numberColumn} align="end">
              <Text variant="caption" color="textFaint">
                Last week
              </Text>
            </Stack>
            <Stack width={layout.numberColumn} align="end">
              <Text variant="caption" color="textFaint">
                Points
              </Text>
            </Stack>
            <Stack width={icon.small} />
          </Row>
          {rows.map((r) => (
            <Stack key={r.id}>
              <Divider />
              <Pressable
                // The demo team's own page is its Team tab.
                onPress={() => (r.isUser && demoTeam ? router.navigate('/') : router.push(`/team/${r.id}`))}
                accessibilityRole="button"
                accessibilityLabel={`${r.name}, ${pts(r.total)} points. See its stocks and weeks`}
                style={({ pressed }) => ({ opacity: pressed ? motion.pressedOpacity : 1 })}
              >
              <Row gap="md" paddingY="sm">
                <Stack width={layout.rankColumn}>
                  <Text variant="label" color={r.isUser ? 'accentText' : 'textMuted'} tabular>
                    {r.weeksPlayed > 0 ? String(r.rank) : '–'}
                  </Text>
                  <RankMove move={r.move} />
                </Stack>
                <Avatar initials={initialsOf(r.name)} color={r.isUser ? 'sky' : 'indigo'} size="sm" ring={r.isUser} />
                <Stack flex shrink>
                  <Text variant="label" numberOfLines={1}>
                    {r.name}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {r.isUser && r.weeksPlayed < done ? `You, ${r.weeksPlayed} of ${done} weeks` : r.manager}
                  </Text>
                </Stack>
                <Stack width={layout.numberColumn} align="end">
                  <Points value={r.lastWeek} variant="small" />
                </Stack>
                <Stack width={layout.numberColumn} align="end">
                  <Points value={r.weeksPlayed > 0 ? r.total : null} />
                </Stack>
                <Icon name="chevronRight" color="textFaint" size="sm" />
              </Row>
              </Pressable>
            </Stack>
          ))}
        </Card>
        <ScoringSummary scoring={PUBLIC_SCORING} />
      </Stack>
    </Screen>
  );
}
