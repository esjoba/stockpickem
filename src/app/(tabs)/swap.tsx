import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { Button, Delta, Icon, Points, Screen, Stack, Text, TopBar, layout, toast } from '@/design';
import { getStock } from '@/data/universe';
import { canSwapStarter, starterCaps } from '@/domain/lineup';
import { checkTransaction, swapInLineup } from '@/domain/roster';
import { useGameClock } from '@/game/clock';
import { userTeam } from '@/game/league';
import { PUBLIC_TEAM } from '@/game/myTeams';
import { PUBLIC_RULES, PUBLIC_SCORING, publicEditWeek, publicHero, publicRoster, publicStarters } from '@/game/publicGame';
import { draftBoard } from '@/game/rankings';
import { researchRows } from '@/game/research';
import { editableWeek, heroOf, ownersAt, rosterFor, startersFor } from '@/game/season';
import { useLeague } from '@/game/useLeague';
import { actions, useAppState } from '@/state/store';
import { StockList, type StockColumn } from '@/features/StockList';

type Key = 'avg' | 'week' | 'ytd';

/** Pick the stock that replaces one on a team, from the stocks the rules allow. */
function SwapScreen() {
  const { team = PUBLIC_TEAM, drop = '' } = useLocalSearchParams<{ team: string; drop: string }>();
  const clock = useGameClock();
  const app = useAppState();
  const view = useLeague(team === PUBLIC_TEAM ? '' : team);
  const [choice, setChoice] = useState<string | null>(null);
  const { market, phase } = clock;

  // Everything the swap depends on, for a public team or a league team.
  const setup = useMemo(() => {
    if (team === PUBLIC_TEAM) {
      const mine = app.publicTeam;
      if (!mine) return undefined;
      const week = publicEditWeek(phase);
      return {
        week,
        season: Math.floor(week / 100),
        roster: publicRoster(mine, week),
        starters: publicStarters(mine, week),
        hero: publicHero(mine, week),
        taken: new Set<string>(),
        rules: PUBLIC_RULES,
        scoring: PUBLIC_SCORING,
        where: 'Any stock in the S&P 500',
      };
    }
    if (!view) return undefined;
    const week = editableWeek(view.ctx, view.phase);
    if (week === undefined) return undefined;
    const me = userTeam(view.league);
    const owners = ownersAt(view.ctx, week);
    const taken = new Set([...owners].filter(([, t]) => t !== me.id).map(([s]) => s));
    return {
      week,
      season: view.ctx.season,
      roster: rosterFor(view.ctx, me.id, week),
      starters: startersFor(view.ctx, me.id, week),
      hero: heroOf(view.ctx, me.id, week),
      taken,
      rules: view.league.settings,
      scoring: view.league.settings.scoring,
      where: `Stocks no other team in ${view.league.name} owns`,
    };
  }, [team, app.publicTeam, view, phase]);

  const rows = useMemo(() => new Map(researchRows(market).map((r) => [r.symbol, r])), [market]);
  // Only once there is a season: draftBoard needs a real one.
  const board = useMemo(
    () => new Map(setup ? draftBoard(market, setup.season, setup.scoring).map((r) => [r.symbol, r]) : []),
    [market, setup],
  );
  // A starter's replacement takes its place in the lineup, so it also needs a starting spot.
  const caps = useMemo(() => (setup ? starterCaps(setup.rules) : undefined), [setup]);
  const include = useCallback(
    (s: string) =>
      !!setup &&
      !!caps &&
      checkTransaction(drop, s, setup.roster, setup.taken, setup.rules).ok &&
      (!setup.starters.includes(drop) || canSwapStarter(drop, s, setup.starters, caps)),
    [setup, caps, drop],
  );
  const columns = useMemo<Array<StockColumn<Key>>>(
    () => [
      {
        key: 'avg',
        label: 'Pts/wk last year',
        wide: true,
        value: (s) => board.get(s)?.avgPoints ?? 0,
        render: (s) => <Points value={board.get(s)?.avgPoints} />,
      },
      { key: 'week', label: 'Last week', value: (s) => rows.get(s)?.lastWeek ?? 0, render: (s) => <Delta value={rows.get(s)?.lastWeek} /> },
      { key: 'ytd', label: 'This year', value: (s) => rows.get(s)?.ytd ?? 0, render: (s) => <Delta value={rows.get(s)?.ytd} digits={1} /> },
    ],
    [rows, board],
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const header = <TopBar title={`Replace ${drop}`} onBack={back} />;

  if (!setup || !drop || !setup.roster.includes(drop)) {
    return (
      <Screen header={header}>
        <Stack gap="lg">
          <Text color="textMuted">
            {!setup && team === PUBLIC_TEAM
              ? "You don't have a public team yet. Make one on the Team tab, then swap its stocks from there."
              : `${drop || 'That stock'} can't be replaced right now. Lineups may be locked, or it's no longer on your team.`}
          </Text>
          <Button variant="secondary" label="Back to your team" onPress={() => router.replace('/')} />
        </Stack>
      </Screen>
    );
  }

  const confirm = () => {
    if (!choice) return;
    const tx = { week: setup.week, drop, add: choice, at: Date.now() };
    const starters = swapInLineup(setup.starters, drop, choice);
    if (team === PUBLIC_TEAM) actions.swapPublicStock(tx, starters);
    else actions.swapStock(team, setup.season, tx, starters);
    // The new stock takes over as hero when it replaces the hero.
    if (setup.hero === drop) {
      if (team === PUBLIC_TEAM) actions.setPublicHero(setup.week, choice);
      else actions.setHero(team, setup.season, setup.week, choice);
    }
    toast(`${choice} in for ${drop} from next lock`);
    back();
  };

  const dropStock = getStock(drop);
  return (
    <Screen
      header={header}
      scroll={false}
      footer={
        <Button
          block
          icon="swap"
          disabled={!choice}
          label={choice ? `Swap ${drop} for ${choice}` : 'Pick a stock to swap in'}
          onPress={confirm}
        />
      }
    >
      <>
        <StockList
          columns={columns}
          sorts={[
            { value: 'avg', label: 'Points' },
            { value: 'week', label: 'Last week' },
            { value: 'ytd', label: 'This year' },
          ]}
          include={include}
          onPress={(s) => setChoice((c) => (c === s ? null : s))}
          trailingWidth={layout.hitTarget}
          trailing={(s) => (s === choice ? <Icon name="check" color="accentText" /> : null)}
          header={
            <Stack gap="xs">
              <Text variant="small" color="textMuted">
                {`${setup.where}, that keeps your team and starting sector spots within their limits. ${dropStock.name} leaves your team and the new stock takes its place in the lineup.`}
              </Text>
            </Stack>
          }
        />
      </>
    </Screen>
  );
}

/** The tab bar keeps this screen mounted, so start fresh for each team/drop. */
export default function SwapScreenKeyed() {
  const p = useLocalSearchParams<{ team?: string; drop?: string }>();
  return <SwapScreen key={(p.team ?? '') + ':' + (p.drop ?? '')} />;
}
