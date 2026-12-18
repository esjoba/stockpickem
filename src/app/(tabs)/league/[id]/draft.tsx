import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable } from 'react-native';

import {
  Avatar,
  Badge,
  Button,
  Card,
  Delta,
  Divider,
  Icon,
  Meter,
  Row,
  Screen,
  Segmented,
  Stack,
  Tabs,
  Text,
  TopBar,
  countdown,
  layout,
  localMoment,
  motion,
  space,
} from '@/design';
import { SECTORS, type Sector } from '@/data/universe';
import { checkPick, pickPosition, sectorCounts } from '@/domain/draft';
import { seasonLabel } from '@/domain/calendar';
import { isAdmin, teamById, userTeam } from '@/game/league';
import { boardSeasonLabel, draftBoard } from '@/game/rankings';
import { useLeague } from '@/game/useLeague';
import { DraftBoard } from '@/features/draft/DraftBoard';
import { useDraftRunner } from '@/features/draft/useDraftRunner';
import { SectorIcon } from '@/features/SectorIcon';
import { StockList, type StockColumn } from '@/features/StockList';
import { StockRow } from '@/features/StockRow';
import { actions, getSeason, isOnline, useAppState } from '@/state/store';
import { openStock } from '@/features/stock/openStock';

type Tab = 'stocks' | 'board' | 'team' | 'queue';
type Key = 'rank' | 'avg' | 'last' | 'beat';
type Mode = 'manual' | 'auto';

function DraftScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const view = useLeague(id, 1000);
  const app = useAppState();
  const [tab, setTab] = useState<Tab>('stocks');

  const back = () => (router.canGoBack() ? router.back() : router.replace(`/league/${id}`));
  if (!view || !view.openDraft) {
    return (
      <Screen header={<TopBar title="Draft" onBack={back} />}>
        <Card>
          <Text variant="heading">No draft is open</Text>
          <Text variant="small" color="textMuted">
            The redraft opens in December, after the season ends.
          </Text>
        </Card>
      </Screen>
    );
  }
  return <DraftRoom view={view} save={getSeason(app, view.league.id, view.openDraft.season)} tab={tab} setTab={setTab} onBack={back} />;
}

function DraftRoom({
  view,
  save,
  tab,
  setTab,
  onBack,
}: {
  view: NonNullable<ReturnType<typeof useLeague>>;
  save: ReturnType<typeof getSeason>;
  tab: Tab;
  setTab: (t: Tab) => void;
  onBack: () => void;
}) {
  const { league, market, now, phase } = view;
  const draft = view.openDraft!;
  const me = userTeam(league);
  const settings = league.settings;
  const clock = useDraftRunner(league, draft, save, market);

  const taken = useMemo(() => new Set(draft.picks.map((p) => p.symbol)), [draft.picks]);
  const myRoster = useMemo(() => draft.picks.filter((p) => p.teamId === me.id).map((p) => p.symbol), [draft.picks, me.id]);
  const board = useMemo(() => draftBoard(market, draft.season), [market, draft.season]);
  const boardBy = useMemo(() => new Map(board.map((r) => [r.symbol, r])), [board]);

  const draftNow = (symbol: string) => {
    if (!clock.userOnClock) return;
    const { round, slot } = pickPosition(draft.picks.length + 1, draft.order.length);
    actions.addPick(league.id, draft.season, { overall: draft.picks.length + 1, round, slot, teamId: me.id, symbol }, Date.now());
  };

  const columns = useMemo<Array<StockColumn<Key>>>(
    () => [
      {
        key: 'rank',
        label: 'Rank',
        value: (s) => -boardBy.get(s)!.rank,
        render: (s) => (
          <Text variant="label" color="textMuted" tabular>
            {boardBy.get(s)!.rank}
          </Text>
        ),
      },
      { key: 'avg', label: 'Avg week', value: (s) => boardBy.get(s)!.avgWeek, render: (s) => <Delta value={boardBy.get(s)!.avgWeek} /> },
      { key: 'last', label: boardSeasonLabel(draft.season), value: (s) => boardBy.get(s)!.lastRet, render: (s) => <Delta value={boardBy.get(s)!.lastRet} digits={0} /> },
    ],
    [boardBy, draft.season],
  );
  const include = useCallback((s: string) => !taken.has(s), [taken]);

  const onClockTeam = clock.onClock ? teamById(league, clock.onClock) : undefined;
  const pos = pickPosition(draft.picks.length + 1, draft.order.length);
  const upNext = draft.sequence.slice(draft.picks.length + 1, draft.picks.length + 6).map((t) => teamById(league, t));
  const myNext = draft.sequence.findIndex((t, i) => i >= draft.picks.length && t === me.id);
  const picksUntilMine = myNext < 0 ? undefined : myNext - draft.picks.length;

  const statusCard =
    draft.status === 'scheduled' ? (
      <Card>
        <Text variant="title">{`${seasonLabel(draft.season)} redraft`}</Text>
        <Text variant="small" color="textMuted">
          {`A snake draft over ${settings.rosterSize} rounds, ${settings.pickSeconds} seconds a pick, with sector spots sized by each sector's share of the index. It has to finish before Week 1 locks ${phase.kind === 'offseason' ? localMoment(phase.firstLock) : ''}.`}
        </Text>
        <Stack gap="xs">
          <Text variant="caption" color="textFaint">
            Draft order
          </Text>
          <Row gap="sm" wrap>
            {draft.order.map((tid, i) => {
              const t = teamById(league, tid);
              return (
                <Row key={tid} gap="xs">
                  <Text variant="caption" color="textMuted" tabular>
                    {i + 1}
                  </Text>
                  <Avatar initials={t.initials} color={t.color} size="sm" ring={t.isUser} />
                </Row>
              );
            })}
          </Row>
          <Text variant="caption" color="textMuted">
            {`You pick ${draft.order.indexOf(me.id) + 1} of ${draft.order.length} in round 1, then the order snakes back.`}
          </Text>
        </Stack>
        {!isOnline(league.id) || isAdmin(league) ? (
          <Button label="Start draft" icon="draft" onPress={() => actions.startDraft(league.id, draft.season, Date.now())} />
        ) : (
          <Text variant="small" color="textMuted">
            The draft starts when the league's admin starts it. Stay on this page and your first pick comes to you.
          </Text>
        )}
      </Card>
    ) : draft.status === 'complete' ? (
      <Card tone="accent">
        <Text variant="title">Draft complete</Text>
        <Text variant="small" color="textMuted">
          Your fourteen stocks are set. Pick your ten starters for Week 1 before it locks.
        </Text>
        <Button label="Set your lineup" onPress={() => router.replace(`/league/${league.id}`)} />
      </Card>
    ) : (
      <Card tone={clock.userOnClock ? 'accent' : 'plain'}>
        <Row justify="between" align="start">
          <Row gap="md" shrink>
            {onClockTeam ? <Avatar initials={onClockTeam.initials} color={onClockTeam.color} size="lg" ring={onClockTeam.isUser} /> : null}
            <Stack shrink gap="xxs">
              <Text variant="caption" color="textMuted">
                {`Round ${pos.round}, pick ${pos.slot}`}
              </Text>
              <Text variant="title">{clock.userOnClock ? "You're on the clock" : `${onClockTeam?.name} is picking`}</Text>
            </Stack>
          </Row>
          {clock.userOnClock && clock.deadline ? (
            <Text variant="display" tabular color={clock.deadline - now.getTime() < 10_000 ? 'loss' : 'text'}>
              {countdown(clock.deadline - now.getTime())}
            </Text>
          ) : null}
        </Row>
        <Row gap="xs">
          <Text variant="caption" color="textFaint">
            Next
          </Text>
          {upNext.map((t, i) => (
            <Avatar key={i} initials={t.initials} color={t.color} size="sm" ring={t.isUser} />
          ))}
          <Stack flex />
          <Text variant="caption" color="textMuted">
            {clock.userOnClock ? '' : picksUntilMine === undefined ? 'Your roster is full' : `Your pick in ${picksUntilMine}`}
          </Text>
        </Row>
        <Segmented<Mode>
          block
          options={[
            { value: 'manual', label: 'I pick' },
            { value: 'auto', label: 'Autopick' },
          ]}
          value={save.autopick ? 'auto' : 'manual'}
          onChange={(m) => actions.setAutopick(league.id, draft.season, m === 'auto')}
          accessibilityLabel="Who makes your picks"
        />
      </Card>
    );

  const header = (
    <Stack>
      <TopBar title={`${league.name} draft`} onBack={onBack} right={<Badge label={`${draft.picks.length}/${draft.total}`} tone="neutral" size="md" />} />
      <Tabs<Tab>
        tabs={[
          { value: 'stocks', label: 'Stocks' },
          { value: 'board', label: 'Board' },
          { value: 'team', label: `My team ${myRoster.length}` },
          { value: 'queue', label: `Queue ${save.queue.filter((q) => !taken.has(q)).length}` },
        ]}
        value={tab}
        onChange={setTab}
      />
    </Stack>
  );

  if (tab === 'stocks') {
    return (
      <Screen header={header} scroll={false}>
        <StockList
          columns={columns}
          sorts={[
            { value: 'rank', label: 'Rank' },
            { value: 'avg', label: 'Avg week' },
            { value: 'last', label: boardSeasonLabel(draft.season) },
          ]}
          include={include}
          onPress={(s) => openStock(s, `league=${league.id}`)}
          muted={(s) => !checkPick(s, myRoster, taken, settings).ok}
          detail={(s) => {
            const c = checkPick(s, myRoster, taken, settings);
            return c.ok ? undefined : c.reason;
          }}
          header={statusCard}
          trailing={(s) => (
            <DraftActions
              symbol={s}
              queued={save.queue.includes(s)}
              canDraft={clock.userOnClock && checkPick(s, myRoster, taken, settings).ok}
              onQueue={() => actions.toggleQueue(league.id, draft.season, s)}
              onDraft={() => draftNow(s)}
            />
          )}
        />
      </Screen>
    );
  }

  return (
    <Screen header={header}>
      {tab === 'board' ? (
        <Stack gap="lg">
          {statusCard}
          <DraftBoard league={league} draft={draft} />
        </Stack>
      ) : null}
      {tab === 'team' ? <MyDraftTeam roster={myRoster} sectorCaps={settings.sectorCaps} rosterSize={settings.rosterSize} leagueId={league.id} /> : null}
      {tab === 'queue' ? (
        <Stack gap="md">
          <Text variant="small" color="textMuted">
            Autopick takes the first stock in your queue that is still legal, then your rankings.
          </Text>
          <Card padding="md" gap="none">
            {save.queue.filter((q) => !taken.has(q)).length === 0 ? (
              <Text variant="small" color="textMuted">
                Your queue is empty. Star stocks in the list to add them.
              </Text>
            ) : (
              save.queue
                .filter((q) => !taken.has(q))
                .map((s, i) => (
                  <Stack key={s}>
                    {i > 0 ? <Divider /> : null}
                    <StockRow
                      symbol={s}
                      leading={
                        <Text variant="label" color="textFaint" tabular>
                          {i + 1}
                        </Text>
                      }
                      right={<Button size="sm" variant="quiet" icon="x" label="Remove" onPress={() => actions.toggleQueue(league.id, draft.season, s)} />}
                    />
                  </Stack>
                ))
            )}
          </Card>
        </Stack>
      ) : null}
    </Screen>
  );
}

function DraftActions({ symbol, queued, canDraft, onQueue, onDraft }: { symbol: string; queued: boolean; canDraft: boolean; onQueue: () => void; onDraft: () => void }) {
  return (
    <Row gap="xs" width={layout.rowActions} justify="end">
      <Pressable
        onPress={onQueue}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: queued }}
        accessibilityLabel={`Queue ${symbol}`}
        hitSlop={space.xs}
        style={({ pressed }) => ({ opacity: pressed ? motion.pressedOpacity : 1, padding: space.xs })}
      >
        <Icon name="star" size="sm" color={queued ? 'live' : 'textFaint'} filled={queued} />
      </Pressable>
      <Button size="sm" variant="secondary" label="Draft" disabled={!canDraft} onPress={onDraft} accessibilityLabel={`Draft ${symbol}`} />
    </Row>
  );
}

function MyDraftTeam({ roster, sectorCaps, rosterSize, leagueId }: { roster: string[]; sectorCaps: Record<Sector, number>; rosterSize: number; leagueId: string }) {
  const counts = sectorCounts(roster);
  return (
    <Stack gap="lg">
      <Card>
        <Text variant="heading">{`${roster.length} of ${rosterSize} stocks`}</Text>
        <Stack gap="sm">
          {SECTORS.map((s) => (
            <Row key={s} gap="md">
              <Stack width={layout.sectorLabel}>
                <SectorIcon sector={s} label />
              </Stack>
              <Stack flex>
                <Meter value={(counts.get(s) ?? 0) / sectorCaps[s]} />
              </Stack>
              <Text variant="caption" color="textMuted" tabular>
                {`${counts.get(s) ?? 0}/${sectorCaps[s]}`}
              </Text>
            </Row>
          ))}
        </Stack>
      </Card>
      <Card padding="md" gap="none">
        {roster.length === 0 ? (
          <Text variant="small" color="textMuted">
            No picks yet.
          </Text>
        ) : (
          roster.map((s, i) => (
            <Stack key={s}>
              {i > 0 ? <Divider /> : null}
              <StockRow
                symbol={s}
                onPress={() => openStock(s, `league=${leagueId}`)}
                leading={
                  <Text variant="label" color="textFaint" tabular>
                    {i + 1}
                  </Text>
                }
              />
            </Stack>
          ))
        )}
      </Card>
    </Stack>
  );
}


/** The tab bar keeps this screen mounted, so start fresh for each id. */
export default function DraftScreenKeyed() {
  const p = useLocalSearchParams<{ id?: string }>();
  return <DraftScreen key={p.id ?? ''} />;
}
