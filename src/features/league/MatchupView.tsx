import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import {
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  Icon,
  Row,
  Stack,
  Text,
  TickerBadge,
  countdown,
  layout,
  localMoment,
  motion,
  ordinal,
  Points,
  pts,
  record,
  space,
} from '@/design';
import { getStock } from '@/data/universe';
import { teamById, userTeam } from '@/game/league';
import { champion, matchupFor, rosterFor, standings, weekStatus, type Matchup, type TeamWeek } from '@/game/season';
import type { LeagueView } from '@/game/useLeague';

import { TeamChip } from './TeamChip';

const KIND_LABEL = { regular: '', semifinal: 'Semifinal', final: 'Final', third: 'Third place' } as const;

function defaultWeek(view: LeagueView): number {
  const { phase, ctx } = view;
  if (phase.kind === 'offseason') return ctx.season === phase.nextSeason ? 1 : ctx.weeks.length;
  return phase.week.week;
}

export function MatchupView({ view }: { view: LeagueView }) {
  const { ctx, results, phase, now, openDraft, league } = view;
  const [week, setWeek] = useState(() => defaultWeek(view));
  const me = userTeam(league);

  // Offseason before the redraft is done: recap last season and point to the draft.
  if (openDraft && openDraft.status !== 'complete' && ctx === results) {
    return <SeasonRecap view={view} />;
  }

  const lastViewable = phase.kind === 'offseason' ? (ctx.season === phase.nextSeason ? 1 : ctx.weeks.length) : Math.min(ctx.weeks.length, phase.week.week + (phase.kind === 'live' ? 1 : 0));
  const w = ctx.weeks[week - 1];
  const m = matchupFor(ctx, me.id, week, now);
  const status = weekStatus(w, now);

  return (
    <Stack gap="lg">
      <Row justify="between">
        <StepButton icon="chevronLeft" label="Previous week" disabled={week <= 1} onPress={() => setWeek(week - 1)} />
        <Stack align="center" gap="xxs">
          <Text variant="heading">{`Week ${week}`}</Text>
          <Text variant="caption" color="textMuted">
            {`${ctx.season} season`}
          </Text>
        </Stack>
        <StepButton icon="chevronRight" label="Next week" disabled={week >= lastViewable} onPress={() => setWeek(week + 1)} />
      </Row>

      {m ? (
        <MatchupCard view={view} matchup={m} />
      ) : (
        <Card tone="sunken">
          <Text variant="heading">{week > ctx.regularWeeks ? 'Playoffs' : 'No matchup'}</Text>
          <Text variant="small" color="textMuted">
            {week > ctx.regularWeeks
              ? status === 'final' || weekStatus(ctx.weeks[ctx.regularWeeks - 1], now) === 'final'
                ? `${me.name} did not reach the playoffs this season.`
                : 'The bracket is set when the regular season ends.'
              : 'There is no game for this week.'}
          </Text>
        </Card>
      )}
    </Stack>
  );
}

function StepButton({ icon, label, disabled, onPress }: { icon: 'chevronLeft' | 'chevronRight'; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={space.sm}
      style={({ pressed }) => ({ opacity: disabled ? layout.disabledOpacity : pressed ? motion.pressedOpacity : 1, padding: space.sm })}
    >
      <Icon name={icon} />
    </Pressable>
  );
}

function statusLine(view: LeagueView, m: Matchup, mine: TeamWeek, theirs: TeamWeek): string {
  const w = view.ctx.weeks[m.week - 1];
  if (m.status === 'upcoming') {
    return `Lineups lock ${localMoment(w.lockAt)}, in ${countdown(w.lockAt.getTime() - view.now.getTime())}.`;
  }
  const a = mine.score.total ?? 0;
  const b = theirs.score.total ?? 0;
  const gap = `${Math.abs(a - b).toFixed(1)} points`;
  if (m.status === 'live') {
    const counted = w.days.filter((d) => d <= view.market.asOf).length;
    const left = w.days.length - counted;
    const lead = a === b ? 'Level' : a > b ? `You lead by ${gap}` : `You trail by ${gap}`;
    return counted === 0 ? 'Live. Scores start at the New York open.' : `${lead} after ${counted} of ${w.days.length} trading days. ${left === 0 ? 'Final close pending.' : `${left} to go.`}`;
  }
  if (m.winner === null) return 'Final. A tie.';
  return m.winner === mine.teamId ? `Final. You won by ${gap}.` : `Final. You lost by ${gap}.`;
}

function MatchupCard({ view, matchup: m }: { view: LeagueView; matchup: Matchup }) {
  const { league, ctx, now } = view;
  const me = userTeam(league);
  const mine = m.home.teamId === me.id ? m.home : m.away;
  const theirs = m.home.teamId === me.id ? m.away : m.home;
  const opp = teamById(league, theirs.teamId);
  // Records for the season being played, so a new season starts at 0-0.
  const table = standings(ctx, now);
  const rec = (id: string) => {
    const r = table.find((x) => x.teamId === id)!;
    return record(r.wins, r.losses, r.ties);
  };
  const sortParts = (t: TeamWeek) => [...t.score.parts].sort((a, b) => (b.points?.total ?? -Infinity) - (a.points?.total ?? -Infinity));
  const left = sortParts(mine);
  const right = sortParts(theirs);
  const roster = rosterFor(view.ctx, me.id, m.week);
  const bench = roster.filter((s) => !mine.starters.includes(s));

  return (
    <Stack gap="lg">
      <Card padding="xl" tone={m.status === 'live' ? 'live' : 'plain'}>
        <Row justify="between">
          {m.kind !== 'regular' ? <Badge label={KIND_LABEL[m.kind].toUpperCase()} tone="highlight" /> : <Stack />}
          <Badge
            label={m.status === 'live' ? 'LIVE' : m.status === 'final' ? 'FINAL' : 'UPCOMING'}
            tone={m.status === 'live' ? 'live' : m.status === 'final' ? 'neutral' : 'accent'}
          />
        </Row>
        <Row justify="between" align="start">
          <Stack align="start" gap="sm" flex shrink>
            <Avatar initials={me.initials} color={me.color} size="lg" ring />
            <Stack gap="xxs">
              <Text variant="label" numberOfLines={1}>
                {me.name}
              </Text>
              <Text variant="caption" color="textMuted">
                {rec(me.id)}
              </Text>
            </Stack>
            <Points value={mine.score.total} variant="display" />
          </Stack>
          <Stack align="end" gap="sm" flex shrink>
            <Avatar initials={opp.initials} color={opp.color} size="lg" />
            <Stack gap="xxs" align="end">
              <Text variant="label" numberOfLines={1} align="right">
                {opp.name}
              </Text>
              <Text variant="caption" color="textMuted" align="right">
                {`${opp.manager}, ${rec(opp.id)}`}
              </Text>
            </Stack>
            <Points value={theirs.score.total} variant="display" align="right" />
          </Stack>
        </Row>
        <Text variant="small" color="textMuted">
          {statusLine(view, m, mine, theirs)}
        </Text>
      </Card>

      <Card padding="md" gap="none">
        <Row paddingX="xs" paddingY="xs" justify="between">
          <Text variant="caption" color="textFaint">
            Your starters
          </Text>
          <Text variant="caption" color="textFaint">
            {`${opp.manager}'s starters`}
          </Text>
        </Row>
        {left.map((p, i) => (
          <Stack key={p.symbol}>
            {i > 0 ? <Divider /> : null}
            <Row paddingY="sm" gap="sm">
              <PartCell symbol={p.symbol} value={p.points?.total ?? null} />
              <PartCell symbol={right[i]?.symbol} value={right[i]?.points?.total ?? null} mirrored />
            </Row>
          </Stack>
        ))}
      </Card>

      {bench.length > 0 ? (
        <Card padding="md" gap="sm" tone="sunken">
          <Text variant="caption" color="textFaint">
            Your bench, not scoring
          </Text>
          <Row gap="sm" wrap>
            {bench.map((s) => (
              <Pressable key={s} onPress={() => router.push(`/stock/${s}?league=${league.id}`)} accessibilityLabel={s}>
                <TickerBadge symbol={s} sector={getStock(s).sector} muted />
              </Pressable>
            ))}
          </Row>
        </Card>
      ) : null}
    </Stack>
  );
}

function PartCell({ symbol, value: points, mirrored }: { symbol?: string; value: number | null; mirrored?: boolean }) {
  if (!symbol) return <Stack flex />;
  const stock = getStock(symbol);
  const badge = <TickerBadge symbol={symbol} sector={stock.sector} />;
  const value = <Points value={points} align={mirrored ? 'left' : 'right'} />;
  return (
    <Pressable
      onPress={() => router.push(`/stock/${symbol}`)}
      accessibilityLabel={`${symbol} ${pts(points)} points`}
      style={({ pressed }) => ({ flex: 1, opacity: pressed ? motion.pressedOpacity : 1 })}
    >
      <Row gap="sm" justify="between">
        {mirrored ? value : badge}
        {mirrored ? badge : value}
      </Row>
    </Pressable>
  );
}

function SeasonRecap({ view }: { view: LeagueView }) {
  const { results, league, now, openDraft } = view;
  const me = userTeam(league);
  const table = standings(results, now);
  const myIndex = table.findIndex((r) => r.teamId === me.id);
  const mine = table[myIndex];
  const champId = champion(results, now);
  const champ = champId ? teamById(league, champId) : undefined;
  return (
    <Stack gap="lg">
      <Card padding="xl" tone="highlight">
        <Row gap="sm">
          <Icon name="trophy" color="highlight" />
          <Text variant="heading">{`${results.season} champion`}</Text>
        </Row>
        {champ ? (
          <TeamChip team={champ} size="lg" detail={`${champ.manager} won the final.`} />
        ) : (
          <Text color="textMuted">The final is still being played.</Text>
        )}
        <Divider />
        <Text variant="small">
          {`${me.name} finished the regular season ${ordinal(myIndex + 1)} at ${record(mine.wins, mine.losses, mine.ties)}, with ${pts(mine.pointsFor)} points.`}
        </Text>
      </Card>
      <Card>
        <Text variant="heading">{`The ${openDraft?.season} redraft is open`}</Text>
        <Text variant="small" color="textMuted">
          Every team starts fresh. Draft fourteen stocks before Week 1 locks, or autopick finishes your roster for you.
        </Text>
        <Button label="Go to the draft" icon="grid" onPress={() => router.push(`/league/${league.id}/draft`)} />
      </Card>
    </Stack>
  );
}
