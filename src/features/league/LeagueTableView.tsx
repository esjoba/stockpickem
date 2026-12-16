import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Card, Divider, Points, Row, Stack, Text, layout, pts, record } from '@/design';
import { formatLine, isAdmin, playoffLine, teamById } from '@/game/league';
import { standings, weekMatchups } from '@/game/season';
import type { LeagueView } from '@/game/useLeague';

import { TeamChip } from './TeamChip';

export function LeagueTableView({ view }: { view: LeagueView }) {
  const { league, results, now, phase } = view;
  const table = standings(results, now);
  const s = league.settings;
  const scoreWeek = phase.kind === 'offseason' ? undefined : phase.week.week;
  const games = scoreWeek ? weekMatchups(results, scoreWeek, now) : [];

  return (
    <Stack gap="lg">
      <Stack gap="xs">
        <Text variant="heading">{`${results.season} standings`}</Text>
        <Card padding="md" gap="none">
          <Row paddingY="xs" gap="sm">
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
                Avg
              </Text>
            </Stack>
            <Stack width={layout.numberColumn} align="end">
              <Text variant="caption" color="textFaint">
                Score
              </Text>
            </Stack>
          </Row>
          {table.map((r, i) => {
            const team = teamById(league, r.teamId);
            return (
              <Stack key={r.teamId}>
                {i === s.playoffTeams ? (
                  <Row paddingY="xs" gap="sm">
                    <Stack flex>
                      <Divider />
                    </Stack>
                    <Text variant="micro" color="textFaint">
                      PLAYOFF LINE
                    </Text>
                    <Stack flex>
                      <Divider />
                    </Stack>
                  </Row>
                ) : i > 0 ? (
                  <Divider />
                ) : null}
                <Row paddingY="sm" gap="sm">
                  <Stack width={layout.rankColumn}>
                    <Text variant="label" color={i < s.playoffTeams ? 'text' : 'textFaint'} tabular>
                      {i + 1}
                    </Text>
                  </Stack>
                  <Stack flex shrink>
                    <TeamChip team={team} size="sm" detail={`${team.isUser ? 'You' : team.manager}, ${record(r.wins, r.losses, r.ties)}`} />
                  </Stack>
                  <Stack width={layout.numberColumn} align="end">
                    <Points value={r.averagePoints} />
                  </Stack>
                  <Stack width={layout.numberColumn} align="end">
                    <Text variant="label" tabular>
                      {r.score.toFixed(1)}
                    </Text>
                  </Stack>
                </Row>
              </Stack>
            );
          })}
        </Card>
        <Text variant="caption" color="textMuted">
          {`Avg is points per week. Score weighs wins ${Math.round((s.scoring.winWeight ?? 0.5) * 100)}% and average points ${100 - Math.round((s.scoring.winWeight ?? 0.5) * 100)}%, and sets the order. Total points break a tie.`}
        </Text>
      </Stack>

      {games.length > 0 ? (
        <Stack gap="xs">
          <Text variant="heading">{`Week ${scoreWeek} scoreboard`}</Text>
          <Card padding="md" gap="none">
            {games.map((g, i) => {
              const a = teamById(league, g.home.teamId);
              const b = teamById(league, g.away.teamId);
              return (
                <Stack key={a.id}>
                  {i > 0 ? <Divider /> : null}
                  <Stack accessibilityLabel={`${a.name} ${pts(g.home.score.total)} points against ${b.name} ${pts(g.away.score.total)} points`}>
                    <Row paddingY="sm" gap="sm">
                      <Stack flex shrink>
                        <TeamChip team={a} size="sm" />
                      </Stack>
                      <Stack width={layout.numberColumn} align="end">
                        <Points value={g.home.score.total} />
                      </Stack>
                      <Stack width={layout.numberColumn}>
                        <Points value={g.away.score.total} align="left" />
                      </Stack>
                      <Stack flex shrink align="end">
                        <TeamChip team={b} size="sm" align="right" />
                      </Stack>
                    </Row>
                  </Stack>
                </Stack>
              );
            })}
          </Card>
        </Stack>
      ) : null}

      <Card tone="sunken" gap="xs">
        <Text variant="heading">League rules</Text>
        <Text variant="small" color="textMuted">
          {`${s.teamCount} teams, each with ${s.rosterSize} stocks and ${s.starters} starters. Sector spots are sized by each sector's share of the index. ${formatLine(s.format ?? 'fullYear')} ${playoffLine(s.playoffTeams)}`}
        </Text>
        <Pressable onPress={() => router.push(`/league/${league.id}/scoring`)} accessibilityRole="link">
          <Text variant="label" color="accentText">
            {isAdmin(league) ? 'Scoring, which you can change' : 'How scoring works'}
          </Text>
        </Pressable>
      </Card>
    </Stack>
  );
}
