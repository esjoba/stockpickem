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
import { teamById, userTeam } from '@/game/league';
import { champion, matchupFor, rosterFor, standings, weekStatus, type Matchup, type TeamWeek } from '@/game/season';
import type { LeagueView } from '@/game/useLeague';

import { HeadToHead } from '@/features/match/HeadToHead';

import { TeamChip } from './TeamChip';

const KIND_LABEL = { regular: '', quarterfinal: 'Quarterfinal', semifinal: 'Semifinal', final: 'Final', third: 'Third place' } as const;

function defaultWeek(view: LeagueView): number {
  const { phase, ctx } = view;
  if (phase.kind === 'offseason') return ctx.season === phase.nextSeason ? ctx.firstWeek : ctx.weeks.length;
  return Math.max(phase.week.week, ctx.firstWeek);
}

export function MatchupView({ view }: { view: LeagueView }) {
  const { ctx, results, phase, now, openDraft, league } = view;
  const [week, setWeek] = useState(() => defaultWeek(view));
  const me = userTeam(league);

  if (view.isNew && !openDraft) {
    return (
      <Card tone="sunken">
        <Text variant="heading">{`${league.name} starts in ${ctx.season}`}</Text>
        <Text variant="small" color="textMuted">
          {`The draft for its first season opens in December. Invite your friends before then.`}
        </Text>
      </Card>
    );
  }

  // Offseason before the redraft is done: recap last season and point to the draft.
  if (openDraft && openDraft.status !== 'complete' && ctx === results) {
    return <SeasonRecap view={view} />;
  }

  const lastViewable = phase.kind === 'offseason' ? (ctx.season === phase.nextSeason ? ctx.firstWeek : ctx.weeks.length) : Math.min(ctx.weeks.length, Math.max(ctx.firstWeek, phase.week.week + (phase.kind === 'live' ? 1 : 0)));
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
              : week < ctx.firstWeek
                ? `${league.name} starts in Week ${ctx.firstWeek}.`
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
  const roster = rosterFor(view.ctx, me.id, m.week);
  const bench = roster.filter((s) => !mine.starters.includes(s));

  return (
    <Stack gap="lg">
      <Stack gap="sm">
        <Row justify="between">
          {m.kind !== 'regular' ? <Badge label={KIND_LABEL[m.kind].toUpperCase()} tone="highlight" /> : <Stack />}
          <Badge
            label={m.status === 'live' ? 'LIVE' : m.status === 'final' ? 'FINAL' : 'UPCOMING'}
            tone={m.status === 'live' ? 'live' : m.status === 'final' ? 'neutral' : 'accent'}
          />
        </Row>
        <Text variant="small" color="textMuted">
          {statusLine(view, m, mine, theirs)}
        </Text>
      </Stack>

      <HeadToHead
        left={{ name: me.name, detail: rec(me.id), initials: me.initials, color: me.color, mine: true, score: mine.score }}
        right={{ name: opp.name, detail: `${opp.manager}, ${rec(opp.id)}`, initials: opp.initials, color: opp.color, score: theirs.score }}
        onStockPress={(s) => router.push(`/stock/${s}?league=${league.id}`)}
      />

      {bench.length > 0 ? (
        <Card padding="md" gap="sm" tone="sunken">
          <Text variant="caption" color="textFaint">
            Your bench, not scoring
          </Text>
          <Row gap="sm" wrap>
            {bench.map((s) => (
              <Pressable key={s} onPress={() => router.push(`/stock/${s}?league=${league.id}`)} accessibilityLabel={s}>
                <TickerBadge symbol={s} muted />
              </Pressable>
            ))}
          </Row>
        </Card>
      ) : null}
    </Stack>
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
  const draftCard = (
    <Card>
      <Text variant="heading">{view.isNew ? `The ${openDraft?.season} draft is open` : `The ${openDraft?.season} redraft is open`}</Text>
      <Text variant="small" color="textMuted">
        {view.isNew
          ? 'Invite your friends, then draft fourteen stocks before Week 1 locks, or autopick fills your roster for you.'
          : 'Every team starts fresh. Draft fourteen stocks before Week 1 locks, or autopick finishes your roster for you.'}
      </Text>
      <Button label="Go to the draft" icon="grid" onPress={() => router.push(`/league/${league.id}/draft`)} />
    </Card>
  );
  if (view.isNew) return draftCard;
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
      {draftCard}
    </Stack>
  );
}
