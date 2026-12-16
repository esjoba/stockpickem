import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { Avatar, Card, Divider, Points, Row, Screen, Segmented, Stack, Text, TopBar, WeekCalendar, layout, shortDate } from '@/design';
import { useGameClock } from '@/game/clock';
import { publicScoredTeam, leagueScoredTeam, scoreRange, type ScoredTeam } from '@/game/teamScores';
import { useLeague } from '@/game/useLeague';
import { useAppState } from '@/state/store';
import { StockRow } from '@/features/StockRow';
import { openStock } from '@/features/stock/openStock';

type Range = 'week' | 'last4' | 'season' | 'custom';

/**
 * Any team's points, stock by stock, over the latest week, the last four,
 * the season, or weeks of your choosing. Opened from the public leaderboard
 * and from league standings.
 */
function TeamScoresScreen() {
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

  const [mode, setMode] = useState<Range>('week');
  const preset = (r: Range): [number, number] => [r === 'week' ? last : r === 'last4' ? Math.max(first, last - 3) : first, last];
  const pick = (r: Range) => {
    setMode(r);
    if (r === 'custom') return;
    const [f, t] = preset(r);
    setFrom(f);
    setTo(t);
  };
  const score = useMemo(() => scoreRange(market, team, from, to), [market, team, from, to]);
  const fridayOf = (w: number) => team.played.find((x) => x.week === w)?.friday;
  const mondayOf = (w: number) => team.played.find((x) => x.week === w)?.monday;
  const dates = mondayOf(from) && fridayOf(to) ? `, ${shortDate(mondayOf(from)!)} to ${shortDate(fridayOf(to)!)}` : '';
  const span = `${from === to ? `Week ${from}` : `Weeks ${from} to ${to}`}${dates}`;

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
                  { value: 'last4', label: 'Last 4 weeks' },
                  { value: 'season', label: 'This season' },
                  { value: 'custom', label: 'Custom' },
                ]}
                value={mode}
                onChange={pick}
                accessibilityLabel="Weeks to show"
              />
              {mode === 'custom' ? (
                <Card>
                  <WeekCalendar
                    weeks={team.played}
                    from={from}
                    to={to}
                    onChange={(f, t) => {
                      setFrom(f);
                      setTo(t);
                    }}
                  />
                </Card>
              ) : null}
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
                        onPress={() => openStock(s.symbol, league ? `league=${league}` : undefined)}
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

/** The tab bar keeps this screen mounted, so start fresh for each id/league. */
export default function TeamScoresScreenKeyed() {
  const p = useLocalSearchParams<{ id?: string; league?: string }>();
  return <TeamScoresScreen key={(p.id ?? '') + ':' + (p.league ?? '')} />;
}
