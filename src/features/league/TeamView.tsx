import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import {
  Avatar,
  Badge,
  Button,
  Card,
  Delta,
  Divider,
  Meter,
  Row,
  Stack,
  Text,
  countdown,
  layout,
  localMoment,
  ordinal,
  record,
  sectorPalette,
} from '@/design';
import { SECTOR_SHORT } from '@/data/universe';
import { sectorCounts } from '@/domain/draft';
import { periodReturn } from '@/domain/scoring';
import { userTeam } from '@/game/league';
import { editableWeek, standings, startersFor } from '@/game/season';
import type { LeagueView } from '@/game/useLeague';
import { actions } from '@/state/store';
import { StockRow } from '@/features/StockRow';

export function TeamView({ view }: { view: LeagueView }) {
  const { league, ctx, results, phase, now, market, openDraft } = view;
  const me = userTeam(league);
  const roster = ctx.rosters.get(me.id) ?? [];
  const editWeek = editableWeek(ctx, phase);
  const [selected, setSelected] = useState<string | null>(null);

  // The lineup shown: the one being edited, or the live week's when nothing is editable.
  const shownWeek = editWeek ?? (phase.kind === 'offseason' ? ctx.weeks.length : phase.week.week);
  const starters = startersFor(ctx, me.id, shownWeek);
  const bench = roster.filter((s) => !starters.includes(s));

  // Show each stock's most relevant number: this week while live, otherwise the last full week.
  const scoreWeek = useMemo(() => {
    if (phase.kind === 'live' && phase.season === ctx.season) return phase.week;
    const done = ctx.weeks.filter((w) => w.endAt.getTime() <= now.getTime());
    return done[done.length - 1];
  }, [phase, ctx, now]);
  const weekRet = (s: string) => (scoreWeek ? (periodReturn(market.series(s), scoreWeek.days)?.ret ?? null) : null);

  if (roster.length === 0) {
    return (
      <Card>
        <Text variant="heading">No team yet</Text>
        <Text variant="small" color="textMuted">
          {openDraft ? `Your ${openDraft.season} roster is made in the draft.` : 'Your roster is made in the December draft.'}
        </Text>
        {openDraft ? <Button label="Go to the draft" onPress={() => router.push(`/league/${league.id}/draft`)} /> : null}
      </Card>
    );
  }

  const table = standings(results, now);
  const rowIndex = table.findIndex((r) => r.teamId === me.id);
  const row = table[rowIndex];
  const counts = sectorCounts(roster);
  const lockAt = editWeek ? ctx.weeks[editWeek - 1].lockAt : undefined;

  const swap = (target: string) => {
    if (!editWeek || !selected) return;
    const next = starters.includes(selected)
      ? starters.map((s) => (s === selected ? target : s))
      : starters.map((s) => (s === target ? selected : s));
    actions.setLineup(league.id, ctx.season, editWeek, next);
    setSelected(null);
  };

  const rowFor = (s: string, isStarter: boolean) => {
    const canTarget = selected !== null && selected !== s && starters.includes(selected) !== isStarter;
    const isSelected = selected === s;
    return (
      <StockRow
        key={s}
        symbol={s}
        onPress={() => router.push(`/stock/${s}?league=${league.id}`)}
        right={
          <Row gap="md">
            {scoreWeek ? (
              <Stack align="end" gap="xxs">
                <Delta value={weekRet(s)} />
                <Text variant="caption" color="textFaint">
                  {`Week ${scoreWeek.week}`}
                </Text>
              </Stack>
            ) : null}
            {editWeek ? (
              <Button
                size="sm"
                variant={isSelected || canTarget ? 'secondary' : 'quiet'}
                icon="swap"
                label={isSelected ? 'Cancel' : canTarget ? (isStarter ? 'Bench' : 'Start') : 'Move'}
                accessibilityLabel={isSelected ? `Cancel moving ${s}` : canTarget ? `Swap ${s} with ${selected}` : `Move ${s}`}
                onPress={() => (isSelected ? setSelected(null) : canTarget ? swap(s) : setSelected(s))}
              />
            ) : null}
          </Row>
        }
      />
    );
  };

  return (
    <Stack gap="lg">
      <Card>
        <Row gap="md">
          <Avatar initials={me.initials} color={me.color} size="lg" ring />
          <Stack flex shrink gap="xxs">
            <Text variant="title">{me.name}</Text>
            <Text variant="small" color="textMuted">
              {ctx.season === results.season
                ? `${ordinal(rowIndex + 1)} in ${results.season} at ${record(row.wins, row.losses, row.ties)}`
                : `Drafted for ${ctx.season}. Finished ${ordinal(rowIndex + 1)} in ${results.season}.`}
            </Text>
          </Stack>
        </Row>
        <Row gap="xs" wrap>
          {[...counts.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([sector, n]) => (
              <Stack key={sector} gap="xxs" width={layout.sectorMeter}>
                <Text variant="micro" tint={sectorPalette[sector].fg}>
                  {`${SECTOR_SHORT[sector]} ${n}/${league.settings.sectorCaps[sector]}`}
                </Text>
                <Meter value={n / league.settings.sectorCaps[sector]} tint={sectorPalette[sector].fg} />
              </Stack>
            ))}
        </Row>
      </Card>

      <Card tone={editWeek ? 'accent' : 'sunken'} gap="xs">
        <Row justify="between">
          <Text variant="heading">{editWeek ? `Week ${editWeek} lineup` : `Week ${shownWeek} lineup`}</Text>
          {editWeek ? <Badge label="OPEN" tone="accent" /> : <Badge label="LOCKED" tone="neutral" />}
        </Row>
        <Text variant="small" color="textMuted">
          {lockAt
            ? `Locks ${localMoment(lockAt)}, in ${countdown(lockAt.getTime() - now.getTime())}. Tap Move on a stock, then pick who takes its place.`
            : 'No lineup can be changed right now.'}
        </Text>
        {phase.kind === 'live' && editWeek ? (
          <Text variant="caption" color="textMuted">
            {`Week ${phase.week.week} is being played with the lineup you locked. Changes here start in Week ${editWeek}.`}
          </Text>
        ) : null}
      </Card>

      <Stack gap="xs">
        <Text variant="heading">{`Starters ${starters.length}`}</Text>
        <Card padding="md" gap="none">
          {starters.map((s, i) => (
            <Stack key={s}>
              {i > 0 ? <Divider /> : null}
              {rowFor(s, true)}
            </Stack>
          ))}
        </Card>
      </Stack>

      <Stack gap="xs">
        <Text variant="heading">{`Bench ${bench.length}`}</Text>
        <Card padding="md" gap="none" tone="sunken">
          {bench.map((s, i) => (
            <Stack key={s}>
              {i > 0 ? <Divider /> : null}
              {rowFor(s, false)}
            </Stack>
          ))}
        </Card>
      </Stack>
    </Stack>
  );
}
