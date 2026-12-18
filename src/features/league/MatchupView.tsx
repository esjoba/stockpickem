import { router } from 'expo-router';
import { useMemo, useState } from 'react';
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
  RaceChart,
  WeekPicker,
  colors,
  countdown,
  localMoment,
  ordinal,
  pts,
  record,
  weekday,
  type WeekRef,
} from '@/design';
import { isSplitSeason, nextSeasonOf, redraftMonth, seasonLabel, seasonWeeks, splitSeason } from '@/domain/calendar';
import { dailyTotals } from '@/domain/points';
import { lineupHistory, projectMatch, weeksBefore, winPercent, type Projection } from '@/domain/projection';
import { teamById, userTeam } from '@/game/league';
import { champion, firstPlayableSeason, matchupFor, rosterFor, seasonContext, standings, weekStatus, type Matchup, type SeasonContext, type TeamWeek } from '@/game/season';
import { getSeason, useAppState } from '@/state/store';
import type { LeagueView } from '@/game/useLeague';

import { HeadToHead } from '@/features/match/HeadToHead';

import { MatchBadges } from './BadgeViews';
import { TeamChip } from './TeamChip';
import { openStock } from '@/features/stock/openStock';

const KIND_LABEL = { regular: '', quarterfinal: 'Quarterfinal', semifinal: 'Semifinal', final: 'Final', third: 'Third place' } as const;

function defaultWeek(view: LeagueView): number {
  const { phase, ctx } = view;
  if (phase.kind === 'offseason') return ctx.season === phase.nextSeason ? ctx.firstWeek : ctx.weeks.length;
  return Math.max(phase.week.week, ctx.firstWeek);
}

/** The last week of the season being played that has a matchup to show: up to next week while one is live. */
function lastViewable(view: LeagueView): number {
  const { phase, ctx } = view;
  if (phase.kind === 'offseason') return ctx.season === phase.nextSeason ? ctx.firstWeek : ctx.weeks.length;
  return Math.min(ctx.weeks.length, Math.max(ctx.firstWeek, phase.week.week + (phase.kind === 'live' ? 1 : 0)));
}

export interface MatchupViewProps {
  view: LeagueView;
  /** The team whose game to show, on the left. The manager's own team when left out. */
  teamId?: string;
  /** The week to open on, and its season. This week when left out. */
  start?: WeekRef;
}

/** A team's head-to-head for a week of the league, with a picker for other weeks and seasons. */
export function MatchupView({ view, teamId, start }: MatchupViewProps) {
  const { ctx, results, phase, now, openDraft, league, market } = view;
  const app = useAppState();
  const [pick, setPick] = useState<WeekRef>(() => start ?? { season: ctx.season, week: defaultWeek(view) });
  const me = teamId ? teamById(league, teamId) : userTeam(league);

  // Seasons from the first one with a full year of prices before it, so its draft has data.
  const options = useMemo(() => {
    const list: Array<{ season: number; weeks: number[]; label: string }> = [];
    // A league that plays two seasons a year numbers them by year and half.
    const firstYear = firstPlayableSeason(market);
    const first = isSplitSeason(ctx.season) ? splitSeason(firstYear, 1) : firstYear;
    for (let season = Math.min(first, ctx.season); season <= ctx.season; season = nextSeasonOf(season)) {
      const count = season === ctx.season ? lastViewable(view) : seasonWeeks(season).length;
      list.push({ season, weeks: Array.from({ length: count }, (_, i) => i + 1), label: seasonLabel(season) });
    }
    return list;
  }, [market, ctx.season, view]);

  const shown = useMemo(
    () =>
      pick.season === ctx.season
        ? ctx
        : pick.season === results.season
          ? results
          : seasonContext(league, pick.season, phase, getSeason(app, league.id, pick.season), market),
    [pick.season, ctx, results, league, phase, app, market],
  );

  // Offseason before the redraft is done: recap last season and point to the draft.
  const recap = !teamId && openDraft && openDraft.status !== 'complete' && ctx === results;
  const week = Math.min(pick.week, shown.weeks.length);
  const w = shown.weeks[week - 1];
  const m = matchupFor(shown, me.id, week, now);

  // A created league before its first season: only the draft, or when it opens.
  if (view.isNew) {
    if (recap) return <SeasonRecap view={view} />;
    if (!openDraft) {
      return (
        <Card tone="sunken">
          <Text variant="heading">{`${league.name} starts in ${seasonLabel(ctx.season)}`}</Text>
          <Text variant="small" color="textMuted">
            {`The draft for its first season opens in ${redraftMonth(ctx.season)}. Invite your friends before then.`}
          </Text>
        </Card>
      );
    }
  }
  const status = weekStatus(w, now);
  const current = phase.kind === 'offseason' ? undefined : { season: phase.season, week: phase.week.week };

  return (
    <Stack gap="lg">
      {recap ? <SeasonRecap view={view} /> : null}
      <WeekPicker
        options={options}
        value={{ season: shown.season, week }}
        onChange={setPick}
        current={current}
        describe={(v) => (v.week > shown.regularWeeks && v.season === shown.season ? 'Playoffs' : undefined)}
      />

      {m ? (
        <MatchupCard view={view} ctx={shown} matchup={m} teamId={me.id} />
      ) : (
        <Card tone="sunken">
          <Text variant="heading">{week > shown.regularWeeks ? 'Playoffs' : 'No matchup'}</Text>
          <Text variant="small" color="textMuted">
            {week > shown.regularWeeks
              ? status === 'final' || weekStatus(shown.weeks[shown.regularWeeks - 1], now) === 'final'
                ? `${me.name} did not reach the playoffs this season.`
                : 'The bracket is set when the regular season ends.'
              : week < shown.firstWeek
                ? `${league.name} starts in Week ${shown.firstWeek}.`
                : 'There is no game for this week.'}
          </Text>
        </Card>
      )}
    </Stack>
  );
}

/** What the scores don't show yet: when lineups lock, or that scoring waits for the open. */
function statusLine(view: LeagueView, ctx: SeasonContext, m: Matchup): string | null {
  const w = ctx.weeks[m.week - 1];
  if (m.status === 'upcoming') {
    return `Lineups lock ${localMoment(w.lockAt)}, in ${countdown(w.lockAt.getTime() - view.now.getTime())}.`;
  }
  if (m.status === 'live' && !w.days.some((d) => d <= view.market.asOf)) return 'Scores start at the New York open.';
  return null;
}

function MatchupCard({ view, ctx, matchup: m, teamId }: { view: LeagueView; ctx: SeasonContext; matchup: Matchup; teamId: string }) {
  const { league, now, market } = view;
  const line = statusLine(view, ctx, m);
  const me = teamById(league, teamId);
  const mine = m.home.teamId === me.id ? m.home : m.away;
  const theirs = m.home.teamId === me.id ? m.away : m.home;
  const opp = teamById(league, theirs.teamId);
  const w = ctx.weeks[m.week - 1];
  const scoring = league.settings.scoring;
  const counted = useMemo(() => w.days.filter((d) => d <= market.asOf), [w, market]);

  // Both lineups replayed over the year before this week: projected score and win chance.
  const projection = useMemo(() => {
    const past = weeksBefore(market, w.days[0]);
    if (past.length < MIN_PROJECTION_WEEKS) return undefined;
    const a = lineupHistory(market, mine, past, scoring);
    const b = lineupHistory(market, theirs, past, scoring);
    if (m.status !== 'live') return projectMatch(a, b);
    const left = (w.days.length - counted.length) / w.days.length;
    return projectMatch(a, b, { mine: mine.score.total ?? 0, theirs: theirs.score.total ?? 0, left });
  }, [market, w, mine, theirs, scoring, m.status, counted]);
  const outlook = (p: Projection, chance: number) => {
    const pct = `${winPercent(chance, false)}% to win`;
    return [m.status === 'final' ? `Was ${pct}` : pct, `Projected ${pts(p.mean)}`];
  };

  // Running totals at each close, for the chart.
  const daily = useMemo(() => {
    if (m.status === 'upcoming' || counted.length === 0) return undefined;
    const run = (t: TeamWeek) => [0, ...dailyTotals(market, t.starters, counted, scoring, t.hero).map((v) => v ?? 0)];
    return { mine: run(mine), theirs: run(theirs) };
  }, [m.status, counted, market, mine, theirs, scoring]);
  // Records for the season being played, so a new season starts at 0-0.
  const table = standings(ctx, now);
  const rec = (id: string) => {
    const r = table.find((x) => x.teamId === id)!;
    return record(r.wins, r.losses, r.ties);
  };
  const roster = rosterFor(ctx, me.id, m.week);
  const bench = roster.filter((s) => !mine.starters.includes(s));
  const teamIds = useMemo(() => [mine.teamId, theirs.teamId], [mine.teamId, theirs.teamId]);

  return (
    <Stack gap="lg">
      <Stack gap="sm">
        <Row justify="between">
          {m.kind !== 'regular' ? (
            <Badge label={KIND_LABEL[m.kind].toUpperCase()} tone="highlight" />
          ) : ctx.weeks[m.week - 1].practice ? (
            <Badge label="DECEMBER" tone="highlight" />
          ) : (
            <Stack />
          )}
          <Badge
            label={m.status === 'live' ? 'LIVE' : m.status === 'final' ? 'FINAL' : 'UPCOMING'}
            tone={m.status === 'live' ? 'live' : m.status === 'final' ? 'neutral' : 'accent'}
          />
        </Row>
        {line ? (
          <Text variant="small" color="textMuted">
            {line}
          </Text>
        ) : null}
      </Stack>

      <HeadToHead
        left={{
          name: me.name,
          detail: me.isUser ? rec(me.id) : `${me.manager}, ${rec(me.id)}`,
          initials: me.initials,
          color: me.color,
          mine: me.isUser,
          score: mine.score,
          outlook: projection ? outlook(projection.mine, projection.winChance) : undefined,
        }}
        right={{
          name: opp.name,
          detail: opp.isUser ? rec(opp.id) : `${opp.manager}, ${rec(opp.id)}`,
          initials: opp.initials,
          color: opp.color,
          mine: opp.isUser,
          score: theirs.score,
          outlook: projection ? outlook(projection.theirs, 1 - projection.winChance) : undefined,
        }}
        chart={daily ? <MatchChart mine={daily.mine} theirs={daily.theirs} days={w.days.map((d) => weekday(d))} final={m.status === 'final'} /> : undefined}
        onStockPress={(s) => openStock(s, `league=${league.id}`)}
      />

      {m.status === 'final' ? <MatchBadges ctx={ctx} now={now} week={m.week} teamIds={teamIds} /> : null}

      {bench.length > 0 ? (
        <Card padding="md" gap="sm" tone="sunken">
          <Text variant="caption" color="textFaint">
            {me.isUser ? 'Your bench, not scoring' : `Bench of ${me.name}, not scoring`}
          </Text>
          <Row gap="sm" wrap>
            {bench.map((s) => (
              <Pressable key={s} onPress={() => openStock(s, `league=${league.id}`)} accessibilityLabel={s}>
                <TickerBadge symbol={s} muted />
              </Pressable>
            ))}
          </Row>
        </Card>
      ) : null}
    </Stack>
  );
}

/** The most weeks a projection needs before it is shown. */
const MIN_PROJECTION_WEEKS = 8;

/** The week so far as a chart, Monday's open to Friday's close, with a readout on hover or touch. */
function MatchChart({ mine, theirs, days, final }: { mine: number[]; theirs: number[]; days: string[]; final: boolean }) {
  const [focus, setFocus] = useState<number | null>(null);
  return (
    <Card gap="sm">
      <Text variant="heading">{final ? 'How the match went' : 'Match so far'}</Text>
      <RaceChart
        series={[
          { values: theirs, color: colors.textFaint },
          { values: mine, color: colors.accent },
        ]}
        labels={['', ...days]}
        progress={mine.length - 1}
        focus={focus}
        onFocus={setFocus}
      />
    </Card>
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
      <Text variant="heading">{view.isNew ? `The ${seasonLabel(openDraft?.season ?? view.ctx.season)} draft is open` : `The ${seasonLabel(openDraft?.season ?? view.ctx.season)} redraft is open`}</Text>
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
          <Icon name="league" color="highlight" />
          <Text variant="heading">{`${seasonLabel(results.season)} champion`}</Text>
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
