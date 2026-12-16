import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Card, Divider, Icon, Points, Row, Segmented, Stack, Text, icon, layout, localMoment, motion, pts, record, shortDate } from '@/design';
import { phaseAt, practiceUntil, practiceWeek } from '@/domain/calendar';
import { formatLine, isAdmin, playoffLine, teamById } from '@/game/league';
import { practiceMondayNow, standings, weekMatchups } from '@/game/season';
import type { LeagueView } from '@/game/useLeague';
import { actions } from '@/state/store';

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
          {`Avg is points per week. Score weighs wins ${Math.round((s.scoring.winWeight ?? 0.5) * 100)}% and average points ${100 - Math.round((s.scoring.winWeight ?? 0.5) * 100)}%, and sets the order. Total points break a tie. Tap a team to see how it scored.`}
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
                      <Pressable style={{ flex: 1, minWidth: 0 }} onPress={() => router.push(`/team/${a.id}?league=${league.id}`)} accessibilityRole="button" accessibilityLabel={`See how ${a.name} scored`}>
                        <TeamChip team={a} size="sm" />
                      </Pressable>
                      <Stack width={layout.numberColumn} align="end">
                        <Points value={g.home.score.total} />
                      </Stack>
                      <Stack width={layout.numberColumn}>
                        <Points value={g.away.score.total} align="left" />
                      </Stack>
                      <Pressable style={{ flex: 1, minWidth: 0, alignItems: 'flex-end' }} onPress={() => router.push(`/team/${b.id}?league=${league.id}`)} accessibilityRole="button" accessibilityLabel={`See how ${b.name} scored`}>
                        <TeamChip team={b} size="sm" align="right" />
                      </Pressable>
                    </Row>
                  </Stack>
                </Stack>
              );
            })}
          </Card>
        </Stack>
      ) : null}

      <PracticeWeekCard view={view} />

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

/**
 * For the admin in December, once the draft is done: play the week under way
 * as a practice of the league's first matchups, on real prices.
 */
function PracticeWeekCard({ view }: { view: LeagueView }) {
  const { league, ctx, now, openDraft, practice } = view;
  const monday = practiceMondayNow(phaseAt(now), now);
  if (!isAdmin(league) || openDraft?.status !== 'complete' || (!practice && !monday)) return null;
  const week = practice ?? practiceWeek(ctx.season, ctx.firstWeek, monday!);
  const dates = `${shortDate(week.monday)} to ${shortDate(week.friday)}`;
  return (
    <Card tone="sunken" gap="sm">
      <Text variant="heading">Practice week</Text>
      <Text variant="small" color="textMuted">
        {practice
          ? `Week ${week.week} is being played from ${dates} as a practice, with the lineups locked on ${localMoment(week.lockAt)} and scored on real prices. It shows until ${localMoment(practiceUntil(week))}, then the league waits for the season again and the result counts for nothing.`
          : `Try your first matchups before the season starts: play Week ${week.week} on this week's real prices, from ${dates}, as if lineups had locked on ${localMoment(week.lockAt)}. It counts for nothing once the season starts.`}
      </Text>
      <Segmented<'off' | 'on'>
        options={[
          { value: 'off', label: 'Off' },
          { value: 'on', label: 'Play this week' },
        ]}
        value={practice ? 'on' : 'off'}
        onChange={(v) => actions.setPracticeWeek(league.id, v === 'on' ? week.monday : undefined)}
        accessibilityLabel="Practice week"
      />
    </Card>
  );
}
