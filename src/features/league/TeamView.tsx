import { router } from 'expo-router';
import { useMemo } from 'react';

import { Button, Card, Stack, Text, localMoment, ordinal, record, shortDate } from '@/design';
import { practiceUntil, redraftMonth, seasonLabel } from '@/domain/calendar';
import { nextDraftSeason, userTeam } from '@/game/league';
import { editableWeek, heroOf, rosterFor, rosterWeek, standings, startersFor } from '@/game/season';
import type { LeagueView } from '@/game/useLeague';
import { actions } from '@/state/store';
import { LineupEditor } from '@/features/team/LineupEditor';
import { TeamHeader } from '@/features/team/TeamHeader';
import { TradeOffers } from './TradeOffers';

/** The manager's team in a league: lineup, swaps with free agents, and where it stands. */
export function TeamView({ view, showHeader = true }: { view: LeagueView; showHeader?: boolean }) {
  const { league, ctx, results, phase, now, market, openDraft } = view;
  const me = userTeam(league);
  const editWeek = editableWeek(ctx, phase);
  const shownWeek = rosterWeek(ctx, phase);
  const roster = rosterFor(ctx, me.id, shownWeek);
  const starters = startersFor(ctx, me.id, shownWeek);

  // Each stock shows the most relevant week: this one while live, otherwise the last one played.
  const scoreWeek = useMemo(() => {
    if (phase.kind === 'live' && phase.season === ctx.season) return phase.week;
    const done = ctx.weeks.filter((w) => w.endAt.getTime() <= now.getTime());
    return done[done.length - 1];
  }, [phase, ctx, now]);

  if (roster.length === 0) {
    return (
      <Card>
        <Text variant="heading">No team yet</Text>
        <Text variant="small" color="textMuted">
          {openDraft ? `Your ${seasonLabel(openDraft.season)} roster is made in the draft.` : `Your roster is made in the ${redraftMonth(nextDraftSeason(phase))} draft.`}
        </Text>
        {openDraft ? <Button label="Go to the draft" onPress={() => router.push(`/league/${league.id}/draft`)} /> : null}
      </Card>
    );
  }

  const lockAt = editWeek ? ctx.weeks[editWeek - 1].lockAt : undefined;

  return (
    <Stack gap="lg">
      {showHeader ? <LeagueTeamHeader view={view} /> : null}
      <TradeOffers view={view} />
      <LineupEditor
        roster={roster}
        starters={starters}
        rules={league.settings}
        scoring={league.settings.scoring}
        market={market}
        now={now}
        scoreWeek={scoreWeek}
        hero={heroOf(ctx, me.id, shownWeek, starters)}
        onHero={(s) => editWeek && actions.setHero(league.id, ctx.season, editWeek, s)}
        scoreHero={scoreWeek ? heroOf(ctx, me.id, scoreWeek.week) : undefined}
        weekLabel={`Week ${shownWeek}`}
        lockAt={lockAt}
        note={
          view.practice
            ? phase.kind === 'live'
              ? `The ${redraftMonth(ctx.season)} week of ${shortDate(view.practice.monday)} is being played with this lineup. You can change it again when New York closes, ${localMoment(view.practice.endAt)}.`
              : `Changes play from the next ${redraftMonth(ctx.season)} week, locking ${localMoment(practiceUntil(view.practice))}.`
            : phase.kind === 'live' && editWeek
              ? `Week ${phase.week.week} is being played with the lineup you locked. Changes here start in Week ${editWeek}.`
              : undefined
        }
        onLineup={(next) => editWeek && actions.setLineup(league.id, ctx.season, editWeek, next)}
        onReplace={(s) => router.push(`/swap?team=${league.id}&drop=${s}`)}
        replaceWith="a stock no other team in the league owns"
        stockQuery={`league=${league.id}`}
      />
    </Stack>
  );
}

/** The manager's team name, renamable, and where it stands in the league. */
export function LeagueTeamHeader({ view }: { view: LeagueView }) {
  const { league, ctx, results, now } = view;
  const me = userTeam(league);
  const table = standings(results, now);
  const rowIndex = table.findIndex((r) => r.teamId === me.id);
  const row = table[rowIndex];
  const subtitle = !row
    ? league.name
    : view.isNew && row.wins + row.losses + row.ties === 0
      ? `First season ${seasonLabel(ctx.season)}`
      : ctx.season === results.season
        ? `${ordinal(rowIndex + 1)} in ${seasonLabel(results.season)} at ${record(row.wins, row.losses, row.ties)}`
        : `Drafted for ${seasonLabel(ctx.season)}. Finished ${ordinal(rowIndex + 1)} in ${seasonLabel(results.season)}.`;
  return (
    <TeamHeader
      name={me.name}
      initials={me.initials}
      color={me.color}
      subtitle={subtitle}
      onRename={(name) => actions.renameLeagueTeam(league.id, name)}
    />
  );
}
