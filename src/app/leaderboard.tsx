import { router } from 'expo-router';

import { Avatar, Card, Divider, Points, Row, Screen, Stack, Text, TopBar, layout } from '@/design';
import { useGameClock } from '@/game/clock';
import { initialsOf } from '@/game/myTeams';
import { leaderboard, leaderboardSeason } from '@/game/publicGame';
import { useAppState } from '@/state/store';
import { ScoringSummary } from '@/features/ScoringSummary';
import { PUBLIC_SCORING } from '@/game/publicGame';

/** Every public team, ranked by points this season. */
export default function LeaderboardScreen() {
  const { market, phase, now } = useGameClock();
  const { publicTeam } = useAppState();
  const season = leaderboardSeason(phase);
  const rows = leaderboard(market, season, now, publicTeam);
  const done = rows[0]?.weeksPlayed ?? 0;
  const header = <TopBar title={`Public leaderboard ${season}`} onBack={() => (router.canGoBack() ? router.back() : router.replace('/leagues'))} />;

  return (
    <Screen header={header}>
      <Stack gap="lg">
        <Text color="textMuted">
          {done === 0
            ? `The ${season} season hasn't played a week yet.`
            : `${rows.length} teams after ${done} ${done === 1 ? 'week' : 'weeks'}${phase.kind === 'offseason' ? ', final' : ''}. Every public team picks from the whole S&P 500 within the sector spots.`}
        </Text>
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
          </Row>
          {rows.map((r) => (
            <Stack key={r.id}>
              <Divider />
              <Row gap="md" paddingY="sm">
                <Stack width={layout.rankColumn}>
                  <Text variant="label" color={r.isUser ? 'accentText' : 'textMuted'} tabular>
                    {r.weeksPlayed > 0 ? String(r.rank) : '–'}
                  </Text>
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
              </Row>
            </Stack>
          ))}
        </Card>
        <ScoringSummary scoring={PUBLIC_SCORING} />
      </Stack>
    </Screen>
  );
}
