import { router } from 'expo-router';
import { Pressable, useWindowDimensions } from 'react-native';

import { Card, Divider, Icon, Points, Row, Stack, Text, icon, layout, motion, pts, record, } from '@/design';
import { seasonLabel } from '@/domain/calendar';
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
  const stacked = useWindowDimensions().width < layout.splitBreakpoint;

  return (
    <Stack gap="lg">
      <Stack gap="xs">
        <Text variant="heading">{`${seasonLabel(results.season)} standings`}</Text>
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
            <Stack width={icon.small} />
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
                <Pressable
                  onPress={() => router.push(`/team/${team.id}?league=${league.id}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`${team.name}, ${record(r.wins, r.losses, r.ties)}, ${pts(r.pointsFor)} points. See its stocks and weeks`}
                  style={({ pressed }) => ({ opacity: pressed ? motion.pressedOpacity : 1 })}
                >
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
                  <Icon name="chevronRight" color="textFaint" size="sm" />
                </Row>
                </Pressable>
              </Stack>
            );
          })}
        </Card>
        <Text variant="caption" color="textMuted">
          {`Ranked by Score, which counts ${Math.round((s.scoring.winWeight ?? 0.5) * 100)}% for wins and ${100 - Math.round((s.scoring.winWeight ?? 0.5) * 100)}% for Avg, the average points per week. Ties go to the most total points.`}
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
                  <Pressable
                    onPress={() => router.push(`/league/${league.id}/match?team=${b.isUser ? b.id : a.id}&season=${results.season}&week=${scoreWeek}`)}
                    accessibilityRole="button"
                    accessibilityLabel={`${a.name} ${pts(g.home.score.total)} points against ${b.name} ${pts(g.away.score.total)} points. See the matchup`}
                    style={({ pressed }) => ({ opacity: pressed ? motion.pressedOpacity : 1 })}
                  >
                    {stacked ? (
                      // Phones: one team a line, so both names fit.
                      <Row paddingY="sm" gap="sm">
                        <Stack flex shrink gap="xs">
                          {[
                            { team: a, score: g.home.score.total },
                            { team: b, score: g.away.score.total },
                          ].map(({ team, score }) => (
                            <Row key={team.id} gap="sm">
                              <Stack flex shrink>
                                <TeamChip team={team} size="sm" />
                              </Stack>
                              <Stack width={layout.numberColumn} align="end">
                                <Points value={score} />
                              </Stack>
                            </Row>
                          ))}
                        </Stack>
                        <Icon name="chevronRight" color="textFaint" size="sm" />
                      </Row>
                    ) : (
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
                        <Row flex shrink justify="end">
                          <TeamChip team={b} size="sm" align="right" />
                        </Row>
                        <Icon name="chevronRight" color="textFaint" size="sm" />
                      </Row>
                    )}
                  </Pressable>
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

