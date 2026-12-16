import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import { Button, Card, Points, Row, Stack, Text, TextField, TickerBadge, ordinal, weekday } from '@/design';
import { seasonWeeks } from '@/domain/calendar';
import { fromWeekKey, weekKey } from '@/domain/roster';
import type { GameClock } from '@/game/clock';
import { PUBLIC_TEAM, initialsOf } from '@/game/myTeams';
import {
  PUBLIC_RULES,
  PUBLIC_SCORING,
  leaderboard,
  leaderboardSeason,
  publicHero,
  publicEditWeek,
  publicMatch,
  publicMatchWeek,
  matchDaily,
  publicRoster,
  publicStarters,
  suggestedRoster,
  weekLabel,
} from '@/game/publicGame';
import { actions, useAppState, type PublicTeamSave } from '@/state/store';
import { LineupEditor } from './LineupEditor';
import { TeamHeader } from './TeamHeader';
import { Scoreboard } from '@/features/match/Scoreboard';

/** The user's public team, or the card that makes one. */
export function PublicTeamView({ clock, defaultName }: { clock: GameClock; defaultName: string }) {
  const { publicTeam } = useAppState();
  return publicTeam ? <PublicTeam clock={clock} team={publicTeam} /> : <CreatePublicTeam clock={clock} defaultName={defaultName} />;
}

function CreatePublicTeam({ clock, defaultName }: { clock: GameClock; defaultName: string }) {
  const { market, phase } = clock;
  const [name, setName] = useState(defaultName);
  const start = publicEditWeek(phase);
  const roster = useMemo(() => suggestedRoster(market, fromWeekKey(start).season), [market, start]);
  const create = () => {
    actions.createPublicTeam({ name: name.trim() || defaultName, startWeek: start, start: roster, lineups: {}, transactions: [] });
    actions.setActiveTeam(PUBLIC_TEAM);
    // Straight into a match: last week, replayed with the team just made.
    router.push('/replay');
  };

  return (
    <Card gap="lg">
      <Stack gap="xs">
        <Text variant="title">Make your public team</Text>
        <Text color="textMuted">
          {`Pick any fourteen S&P 500 stocks and start ten each week. Every public team is ranked on one leaderboard. Yours plays from ${weekLabel(start)}.`}
        </Text>
      </Stack>
      <TextField kind="name" value={name} onChangeText={setName} placeholder="Team name" accessibilityLabel="Team name" />
      <Stack gap="xs">
        <Text variant="label">A team to start with</Text>
        <Text variant="small" color="textMuted">
          Last year's best stocks for points, within the sector spots. Swap any of them once the team is made.
        </Text>
        <Row gap="xs" wrap>
          {roster.map((s) => (
            <TickerBadge key={s} symbol={s} />
          ))}
        </Row>
      </Stack>
      <Button label="Make my team" icon="check" onPress={create} />
    </Card>
  );
}

function PublicTeam({ clock, team }: { clock: GameClock; team: PublicTeamSave }) {
  const { market, phase, now } = clock;
  const editKey = publicEditWeek(phase);
  const { season: editSeason, week: editWeekNo } = fromWeekKey(editKey);
  const lockAt = seasonWeeks(editSeason)[editWeekNo - 1]?.lockAt;
  const roster = publicRoster(team, editKey);
  const starters = publicStarters(team, editKey);

  const boardSeason = leaderboardSeason(phase);
  const rows = leaderboard(market, boardSeason, now, team);
  const mine = rows.find((r) => r.isUser)!;

  // Each stock shows this week's points while live, otherwise the last week played.
  const scoreWeek = useMemo(() => {
    if (phase.kind === 'live') return phase.week;
    const done = seasonWeeks(boardSeason).filter((w) => w.endAt.getTime() <= now.getTime());
    return done[done.length - 1];
  }, [phase, boardSeason, now]);

  const scoreKey = scoreWeek ? weekKey(phase.kind === 'live' ? phase.season : boardSeason, scoreWeek.week) : undefined;

  // This week's heads-up while it's live; between weeks, the one that just finished.
  const matchKey = phase.kind === 'upcoming' && phase.week.week > 1 ? weekKey(phase.season, phase.week.week - 1) : publicMatchWeek(phase);
  const match = matchKey >= team.startWeek ? publicMatch(market, team, matchKey, now) : undefined;
  const daily = match && match.status !== 'upcoming' ? matchDaily(market, match) : undefined;

  const standing =
    mine.weeksPlayed > 0
      ? `${ordinal(mine.rank)} of ${rows.length} on the ${boardSeason} leaderboard.`
      : `On the leaderboard from ${weekLabel(team.startWeek)}.`;

  return (
    <Stack gap="lg">
      {match && match.status !== 'upcoming' ? (
        <Scoreboard
          where={mine.weeksPlayed > 0 ? `${ordinal(mine.rank)} of ${rows.length} on the public leaderboard` : 'Public leaderboard'}
          onWhere={() => router.push('/leaderboard')}
          week={match.week.week}
          status={match.status}
          me={{ name: team.name, initials: initialsOf(team.name), color: 'sky', score: match.me.score.total, daily: daily?.me ?? [] }}
          them={{
            name: match.opponent.name,
            initials: initialsOf(match.opponent.name),
            color: 'coral',
            score: match.opponent.score.total,
            daily: daily?.opponent ?? [],
            detail: match.opponent.manager,
          }}
          days={match.week.days.map((d) => weekday(d))}
          note={match.status === 'live' ? `${daily?.days.length ?? 0} of ${match.week.days.length} trading days counted.` : 'Final at the Friday close.'}
          onRename={actions.renamePublicTeam}
          onOpen={() => router.navigate('/match')}
        />
      ) : (
        <TeamHeader
          name={team.name}
          initials={initialsOf(team.name)}
          color="sky"
          subtitle={standing}
          onRename={actions.renamePublicTeam}
          onPress={() => router.push('/leaderboard')}
          accessibilityLabel="Open the public leaderboard"
          right={
            mine.weeksPlayed > 0 ? (
              <Stack align="end" gap="xxs">
                <Points value={mine.total} variant="heading" />
                <Text variant="caption" color="textFaint">
                  {`${boardSeason} points`}
                </Text>
              </Stack>
            ) : undefined
          }
        />
      )}
      <LineupEditor
        roster={roster}
        starters={starters}
        rules={PUBLIC_RULES}
        scoring={PUBLIC_SCORING}
        market={market}
        now={now}
        scoreWeek={scoreWeek}
        hero={publicHero(team, editKey, starters)}
        onHero={(s) => actions.setPublicHero(editKey, s)}
        scoreHero={scoreKey !== undefined && scoreKey >= team.startWeek ? publicHero(team, scoreKey) : undefined}
        weekLabel={weekLabel(editKey)}
        lockAt={lockAt}
        note={phase.kind === 'live' ? `Week ${phase.week.week} is being played with the lineup you locked. Changes here start in ${weekLabel(editKey)}.` : undefined}
        onLineup={(next) => actions.setPublicLineup(editKey, next)}
        onReplace={(s) => router.push(`/swap?team=public&drop=${s}`)}
        replaceWith="any S&P 500 stock"
      />
    </Stack>
  );
}
