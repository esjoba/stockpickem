import { useMemo, useState, type ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { Card, ColumnChart, Delta, Divider, Icon, Points, Row, Segmented, Stack, Text, colors, layout, pts, radius, type ColumnBar, type IconName } from '@/design';
import { seasonLabel } from '@/domain/calendar';
import { teamById, type League } from '@/game/league';
import { playedWeeks, seasonAwards, stockRanking, teamInsights, type Award, type InsightRange, type StockInsight, type TeamInsight, type TeamWeekScore } from '@/game/insights';
import type { LeagueView } from '@/game/useLeague';
import { StockRow } from '@/features/StockRow';
import { openStock } from '@/features/stock/openStock';

import { BadgesSection } from './BadgeViews';
import { TeamChip } from './TeamChip';

type Show = 'charts' | 'table';

const RANGE_LABEL: Record<InsightRange, string> = { week: 'Latest week', month: 'Last 4 weeks', season: 'Season' };

/** Charts, the best and worst owned stocks, and the season's awards. */
export function InsightsView({ view }: { view: LeagueView }) {
  const { league, results, now } = view;
  const [show, setShow] = useState<Show>('charts');
  const [range, setRange] = useState<InsightRange>('week');
  const weeks = playedWeeks(results, now);
  const lastWeek = weeks[weeks.length - 1];
  const live = lastWeek !== undefined && results.weeks[lastWeek - 1].endAt.getTime() > now.getTime();
  const insights = useMemo(() => teamInsights(results, now), [results, now]);
  const stocks = useMemo(() => stockRanking(results, now, range), [results, now, range]);
  const awards = useMemo(() => seasonAwards(insights), [insights]);

  if (weeks.length === 0) {
    return (
      <Card tone="sunken" gap="xs">
        <Text variant="heading">Insights start with Week 1</Text>
        <Text variant="small" color="textMuted">
          Once the first week has scores, this is where you see how every team is doing, the best and worst stocks in the league, and who is up for the season's awards.
        </Text>
      </Card>
    );
  }

  const weekLine = (s: TeamWeekScore) => `Week ${s.week} against ${teamById(league, s.opponent).name}${s.live ? ', still playing' : ''}`;
  const bars = (value: (t: TeamInsight) => number | undefined, detail: (t: TeamInsight) => string[]): ColumnBar[] =>
    insights
      .filter((t) => value(t) !== undefined)
      .sort((a, b) => value(b)! - value(a)!)
      .map((t) => {
        const team = teamById(league, t.teamId);
        return { key: t.teamId, label: team.initials, value: value(t)!, detail: [team.name, ...detail(t)], emphasis: team.isUser };
      });

  return (
    <Stack gap="xl">
      <Stack gap="md">
        <Row justify="between" align="center" wrap gap="sm">
          <Stack gap="xxs" shrink>
            <Text variant="heading">{live || weeks.length < results.weeks.length ? `${seasonLabel(results.season)} so far` : `The ${seasonLabel(results.season)} season`}</Text>
            <Text variant="caption" color="textMuted">
              {`${weeks.length} ${weeks.length === 1 ? 'week' : 'weeks'} played${live ? `, Week ${lastWeek} still playing` : ''}. Best on the left.`}
            </Text>
          </Stack>
          <Segmented<Show>
            options={[
              { value: 'charts', label: 'Charts' },
              { value: 'table', label: 'Table' },
            ]}
            value={show}
            onChange={setShow}
            accessibilityLabel="Show teams as"
          />
        </Row>
        {show === 'charts' ? (
          <>
            <ChartCard title="Average weekly points" note="Points per week played, playoffs included.">
              <ColumnChart bars={bars((t) => (t.weeks > 0 ? t.averagePoints : undefined), (t) => [`${t.weeks} ${t.weeks === 1 ? 'week' : 'weeks'}`])} />
            </ChartCard>
            <ChartCard title="Best week" note="Each team's highest weekly score. Hover or tap a column to see the week.">
              <ColumnChart bars={bars((t) => t.best?.total, (t) => [weekLine(t.best!)])} />
            </ChartCard>
            <ChartCard title="Worst week" note="Each team's lowest weekly score.">
              <ColumnChart tone="loss" bars={bars((t) => t.worst?.total, (t) => [weekLine(t.worst!)])} />
            </ChartCard>
          </>
        ) : (
          <TeamTable league={league} insights={insights} />
        )}
      </Stack>

      <Stack gap="md">
        <Row justify="between" align="center" wrap gap="sm">
          <Stack gap="xxs" shrink>
            <Text variant="heading">Stocks on a team</Text>
            <Text variant="caption" color="textMuted">
              {stocks.from === stocks.to ? `Week ${stocks.to}` : `Weeks ${stocks.from} to ${stocks.to}`}
            </Text>
          </Stack>
          <Segmented<InsightRange>
            options={(['week', 'month', 'season'] as const).map((r) => ({ value: r, label: RANGE_LABEL[r] }))}
            value={range}
            onChange={setRange}
            accessibilityLabel="Weeks to count"
          />
        </Row>
        <StockCard title="Top 3" rows={stocks.top} league={league} />
        <StockCard title="Bottom 3" rows={stocks.bottom} league={league} />
      </Stack>

      <Stack gap="md">
        <Text variant="heading">Season awards</Text>
        <AwardGrid awards={awards} league={league} />
      </Stack>

      <BadgesSection view={view} />
    </Stack>
  );
}

function ChartCard({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <Card gap="sm">
      <Stack gap="xxs">
        <Text variant="label">{title}</Text>
        <Text variant="caption" color="textMuted">
          {note}
        </Text>
      </Stack>
      {children}
    </Card>
  );
}

/** The charts as a table, for reading exact numbers or with a screen reader. */
function TeamTable({ league, insights }: { league: League; insights: TeamInsight[] }) {
  const rows = [...insights].sort((a, b) => b.averagePoints - a.averagePoints);
  const head = (label: string) => (
    <Stack width={layout.numberColumn} align="end">
      <Text variant="caption" color="textFaint">
        {label}
      </Text>
    </Stack>
  );
  return (
    <Card padding="md" gap="none">
      <Row paddingY="xs" gap="sm">
        <Stack flex>
          <Text variant="caption" color="textFaint">
            Team
          </Text>
        </Stack>
        {head('Avg')}
        {head('Best')}
        {head('Worst')}
      </Row>
      {rows.map((t) => (
        <Stack key={t.teamId}>
          <Divider />
          <Row paddingY="sm" gap="sm">
            <Stack flex shrink>
              <TeamChip team={teamById(league, t.teamId)} size="sm" />
            </Stack>
            <Stack width={layout.numberColumn} align="end">
              <Points value={t.weeks > 0 ? t.averagePoints : null} />
            </Stack>
            <Stack width={layout.numberColumn} align="end">
              <Points value={t.best?.total ?? null} />
            </Stack>
            <Stack width={layout.numberColumn} align="end">
              <Points value={t.worst?.total ?? null} />
            </Stack>
          </Row>
        </Stack>
      ))}
    </Card>
  );
}

function StockCard({ title, rows, league }: { title: string; rows: StockInsight[]; league: League }) {
  return (
    <Card padding="md" gap="xs">
      <Text variant="label">{title}</Text>
      {rows.length === 0 ? (
        <Text variant="small" color="textMuted">
          No stocks scored in these weeks.
        </Text>
      ) : (
        rows.map((r, i) => (
          <Stack key={r.symbol}>
            {i > 0 ? <Divider /> : null}
            <StockRow
              symbol={r.symbol}
              detail={`On ${teamById(league, r.owner).name}`}
              onPress={() => openStock(r.symbol, `league=${league.id}`)}
              right={
                <Stack align="end" gap="xxs">
                  <Points value={r.points} />
                  <Delta value={r.ret} variant="caption" />
                </Stack>
              }
            />
          </Stack>
        ))
      )}
    </Card>
  );
}

export const AWARD_ICON: Record<Award['key'], IconName> = { trader: 'awardTrader', earner: 'awardEarner', broke: 'awardBroke', bench: 'awardBench' };

function awardLine(a: Award, league: League): string {
  if (a.value === undefined) return a.key === 'trader' ? 'No adds, drops or trades yet' : 'Nobody yet';
  if (a.key === 'trader') return `${a.value} ${a.value === 1 ? 'move' : 'moves'}`;
  if (a.key === 'bench') return `${pts(a.value)} pts left on the bench`;
  const vs = a.opponent ? ` against ${teamById(league, a.opponent).name}` : '';
  return `${pts(a.value)} pts in Week ${a.week}${vs}`;
}

function AwardGrid({ awards, league }: { awards: Award[]; league: League }) {
  const { width } = useWindowDimensions();
  const twoUp = width >= layout.wideBreakpoint;
  const cards = awards.map((a) => {
    const team = a.teamId ? teamById(league, a.teamId) : undefined;
    return (
      <Stack key={a.key} flex={twoUp}>
        <Card gap="sm">
          <Row gap="md" align="start">
            <View
              style={{
                width: layout.awardBadge,
                height: layout.awardBadge,
                borderRadius: radius.full,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: a.key === 'broke' ? colors.loss : colors.accent,
              }}
            >
              <Icon name={AWARD_ICON[a.key]} color="onAccent" />
            </View>
            <Stack flex shrink gap="xxs">
              <Text variant="label">{a.title}</Text>
              <Text variant="caption" color="textMuted">
                {a.rule}
              </Text>
            </Stack>
          </Row>
          {team ? <TeamChip team={team} size="sm" detail={awardLine(a, league)} /> : <Text variant="small" color="textMuted">{awardLine(a, league)}</Text>}
        </Card>
      </Stack>
    );
  });
  if (!twoUp) return <Stack gap="md">{cards}</Stack>;
  return (
    <Stack gap="md">
      <Row gap="md" align="stretch">
        {cards.slice(0, 2)}
      </Row>
      <Row gap="md" align="stretch">
        {cards.slice(2)}
      </Row>
    </Stack>
  );
}
