import { router } from 'expo-router';
import type { ReactNode } from 'react';

import { Avatar, Card, Divider, Points, Row, Stack, Text, countdown, localMoment, ordinal, record, shortDate } from '@/design';
import { practiceUntil, redraftMonth, seasonLabel } from '@/domain/calendar';
import { initialsOf, teamById, userTeam } from '@/game/league';
import { matchupFor, standings } from '@/game/season';
import type { LeagueView } from '@/game/useLeague';
import { actions } from '@/state/store';

/** A league at a glance: where the team stands and this week's matchup. Opens the league. */
export function LeagueCard({ view }: { view: LeagueView }) {
  const { league, ctx, results, phase, now, openDraft } = view;
  const me = userTeam(league);
  const table = standings(results, now);
  const myRow = table.find((r) => r.teamId === me.id)!;
  const rank = table.indexOf(myRow) + 1;

  let status: string;
  let matchupLine: ReactNode = null;
  if (openDraft && openDraft.status !== 'complete') {
    status =
      openDraft.status === 'live'
        ? `The ${seasonLabel(openDraft.season)} draft is under way.`
        : `The ${seasonLabel(openDraft.season)} ${view.isNew ? 'draft' : 'redraft'} is open. Draft before Week 1 locks in ${countdown(phase.kind === 'offseason' ? phase.firstLock.getTime() - now.getTime() : 0)}.`;
  } else if (view.isNew && !view.practice && (phase.kind !== 'offseason' || phase.nextSeason < ctx.season)) {
    status = `The ${seasonLabel(ctx.season)} draft opens in ${redraftMonth(ctx.season)}.`;
  } else if (phase.kind === 'offseason') {
    status = view.practice
      ? `${redraftMonth(ctx.season)} week of ${shortDate(view.practice.monday)} is final. The next one locks ${localMoment(practiceUntil(view.practice))}.`
      : `Drafted for ${seasonLabel(ctx.season)}. Week 1 locks ${localMoment(phase.firstLock)}.`;
  } else {
    const m = matchupFor(ctx, me.id, phase.week.week, now);
    const first = ctx.weeks[ctx.firstWeek - 1];
    status =
      phase.week.week < ctx.firstWeek
        ? `The season starts in Week ${ctx.firstWeek}, which locks ${localMoment(first.lockAt)}.`
        : phase.kind === 'live'
          ? phase.week.practice
            ? `${redraftMonth(ctx.season)} week of ${shortDate(phase.week.monday)} is live.`
            : `Week ${phase.week.week} is live.`
          : `Week ${phase.week.week} locks ${localMoment(phase.week.lockAt)}.`;
    if (m) {
      const mine = m.home.teamId === me.id ? m.home : m.away;
      const theirs = m.home.teamId === me.id ? m.away : m.home;
      const opp = teamById(league, theirs.teamId);
      matchupLine = (
        <Row gap="md" justify="between">
          <Row gap="sm">
            <Avatar initials={me.initials} color={me.color} size="sm" ring />
            <Points value={mine.score.total} variant="heading" />
          </Row>
          <Text variant="caption" color="textFaint">
            vs
          </Text>
          <Row gap="sm">
            <Points value={theirs.score.total} variant="heading" />
            <Avatar initials={opp.initials} color={opp.color} size="sm" />
          </Row>
        </Row>
      );
    }
  }

  return (
    <Card
      onPress={() => {
        // Opening a league picks your team in it, so the League tab shows it.
        actions.setActiveTeam(league.id);
        router.navigate('/leagues');
      }}
      accessibilityLabel={`Open ${league.name}`}
    >
      <Row gap="md">
        <Avatar initials={initialsOf(league.name)} color="indigo" size="lg" />
        <Stack flex shrink gap="xxs">
          <Text variant="title">{league.name}</Text>
          <Text variant="small" color="textMuted">
            {view.isNew && myRow.wins + myRow.losses + myRow.ties === 0
              ? `${league.teams.length} teams. First season ${seasonLabel(ctx.season)}.`
              : `${league.teams.length} teams. ${me.name} is ${ordinal(rank)} at ${record(myRow.wins, myRow.losses, myRow.ties)} in ${seasonLabel(results.season)}.`}
          </Text>
        </Stack>
      </Row>
      <Divider />
      <Text variant="label">{status}</Text>
      {matchupLine}
    </Card>
  );
}
