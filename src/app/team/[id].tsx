import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { Avatar, Card, Divider, Points, Row, Screen, Segmented, Stack, Stepper, Text, TopBar, layout } from '@/design';
import { useGameClock } from '@/game/clock';
import { publicScoredTeam, leagueScoredTeam, scoreRange, type ScoredTeam } from '@/game/teamScores';
import { useLeague } from '@/game/useLeague';
import { useAppState } from '@/state/store';
import { StockRow } from '@/features/StockRow';

type Range = 'week' | 'last4' | 'season' | 'custom';

/**
 * Any team's points, stock by stock, over the latest week, the last four,
 * the season, or weeks of your choosing. Opened from the public leaderboard
 * and from league standings.
 */
export default function TeamScoresScreen() {
  const { id = '', league = '' } = useLocalSearchParams<{ id: string; league?: string }>();
  const clock = useGameClock();
  const { publicTeam } = useAppState();
  const view = useLeague(league);
  const team = useMemo<ScoredTeam | undefined>(
    () => (league ? (view ? leagueScoredTeam(view.results, clock.now, id) : undefined) : publicScoredTeam(clock.market, clock.phase, clock.now, id, publicTeam)),
    [league, view, clock, id, publicTeam],
  );
  const back = () => (router.canGoBack() ? router.back() : router.replace(league ? `/league/${league}` : '/leaderboard'));

  if (!team) {
    return (
      <Screen header={<TopBar title="Team" onBack={back} />}>
        <Text color="textMuted">This team isn't around any more. It may have left the league, or the season has moved on.</Text>
      </Screen>
    );
  }
  return <TeamScores team={team} league={league} onBack={back} />;
}

function TeamScores({ team, league, onBack }: { team: ScoredTeam; league?: string; onBack: () => void }) {
  const { market } = useGameClock();
  const first = team.played[0]?.week ?? 1;
  const last = team.played[team.played.length - 1]?.week ?? 1;
  const [from, setFrom] = useState(last);
  const [to, setTo] = useState(last);
  // When the latest week moves on, keep showing the latest week.
  useEffect(() => {
    setFrom((f) => Math.min(f, last));
    setTo((t) => (t === last - 1 ? last : Math.min(t, last)));
  }, [last]);

  const range: Range =
    from === last && to === last ? 'week' : to === last && from === Math.max(first, last - 3) ? 'last4' : from === first && to === last ? 'season' : 'custom';
  const pick = (r: Range) => {
    if (r === 'custom') return;
    setTo(last);
    setFrom(r === 'week' ? last : r === 'last4' ? Math.max(first, last - 3) : first);
  };
  const score = useMemo(() => scoreRange(market, team, from, to), [market, team, from, to]);
  const span = from === to ? `Week ${from}` : `Weeks ${from} to ${to}`;

  return (
    <Screen header={<TopBar title={team.name} onBack={onBack} />}>
      <Stack gap="xl">
        <Row gap="md">
          <Avatar initials={team.initials} color={team.color} size="lg" ring={team.isUser} />
          <Stack flex shrink gap="xxs">
            <Text variant="title" numberOfLines={1}>
              {team.name}
            </Text>
            <Text variant="small" color="textMuted">{`${team.manager}, ${team.where}, ${team.season}`}</Text>
          </Stack>
        </Row>

        {team.played.length === 0 ? (
          <Text color="textMuted">{`No weeks of ${team.season} have been played yet. Points show here once the first week starts.`}</Text>
        ) : (
          <>
            <Stack gap="md">
              <Segmented<Range>
                block
                options={[
                  { value: 'week', label: 'Week' },
                  { value: 'last4', label: '4 weeks' },
                  { value: 'season', label: 'Season' },
                  { value: 'custom', label: 'Custom' },
                ]}
                value={range}
                onChange={pick}
                accessibilityLabel="Weeks to show"
              />
              <Row justify="between" wrap gap="md">
                <Row gap="sm">
                  <Text variant="label" color="textMuted">
                    From week
                  </Text>
                  <Stepper value={from} min={first} max={to} onChange={setFrom} accessibilityLabel="First week" />
                </Row>
                <Row gap="sm">
                  <Text variant="label" color="textMuted">
                    To week
                  </Text>
                  <Stepper value={to} min={from} max={last} onChange={setTo} accessibilityLabel="Last week" />
                </Row>
              </Row>
            </Stack>

            <Card gap="xs">
              <Text variant="small" color="textMuted">
                {span}
              </Text>
              <Points value={score.total} variant="display" unit />
              {score.weeks.length > 1 ? (
                <Row gap="sm" wrap>
                  {score.weeks.map((w) => (
                    <Stack key={w.week} align="center" width={layout.numberColumn}>
                      <Text variant="caption" color="textFaint">{`Wk ${w.week}`}</Text>
                      <Points value={w.total} variant="small" />
                    </Stack>
                  ))}
                </Row>
              ) : null}
            </Card>

            <Stack gap="xs">
              <Text variant="heading">Points by stock</Text>
              <Text variant="small" color="textMuted">
                Every stock it started in these weeks, most points first. A stock earns a point for each percent it moves, plus bonuses for a top three week in its sector or the whole index.
              </Text>
              <Card padding="md" gap="none">
                {score.stocks.length === 0 ? (
                  <Text variant="small" color="textMuted">
                    It didn't start any stocks in these weeks.
                  </Text>
                ) : (
                  score.stocks.map((s, i) => (
                    <Stack key={s.symbol}>
                      {i > 0 ? <Divider /> : null}
                      <StockRow
                        symbol={s.symbol}
                        detail={s.starts > 1 ? `Started ${s.starts} weeks` : undefined}
                        onPress={() => router.push(`/stock/${s.symbol}${league ? `?league=${league}` : ''}`)}
                        right={<Points value={s.points} />}
                      />
                    </Stack>
                  ))
                )}
              </Card>
            </Stack>
          </>
        )}
      </Stack>
    </Screen>
  );
}
