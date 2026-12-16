import { router } from 'expo-router';
import { useState } from 'react';

import { Badge, Button, Card, Divider, Meter, Points, Row, Stack, Text, countdown, layout, localMoment } from '@/design';
import type { MarketData } from '@/data/market/types';
import { SECTORS, getStock } from '@/data/universe';
import type { SeasonWeek } from '@/domain/calendar';
import { sectorCounts } from '@/domain/draft';
import { canSwapStarter, starterCaps, type LineupRules } from '@/domain/lineup';
import { stockPoints, weekBoard, type ScoringSettings } from '@/domain/points';
import { ColumnHeads } from '@/features/ColumnHeads';
import { SECTOR_LABEL, SectorIcon } from '@/features/SectorIcon';
import { StockRow } from '@/features/StockRow';

export interface LineupEditorProps {
  roster: readonly string[];
  starters: readonly string[];
  rules: LineupRules;
  scoring: ScoringSettings;
  market: MarketData;
  now: Date;
  /** The week whose points each stock shows: the live one, else the last one played. */
  scoreWeek?: SeasonWeek;
  /** The week the lineup shown is for, such as "Week 3". */
  weekLabel: string;
  /** Set when the lineup can still change: when it locks. */
  lockAt?: Date;
  /** A line about the week being played while the next one is edited. */
  note?: string;
  onLineup: (starters: string[]) => void;
  /** Opens the list of stocks that can replace one. */
  onReplace: (symbol: string) => void;
  /** What a replacement can be: "a free agent" in a league, "any stock" on a public team. */
  replaceWith: string;
  stockQuery?: string;
}

/** A team's starters and bench, with moves between them and swaps for other stocks. */
export function LineupEditor(props: LineupEditorProps) {
  const { roster, starters, rules, scoring, market, scoreWeek, weekLabel, lockAt, now, note, onLineup, onReplace, replaceWith, stockQuery } = props;
  const [picked, setSelected] = useState<string | null>(null);
  // A stock swapped off the team is no longer selected.
  const selected = picked && roster.includes(picked) ? picked : null;
  const editable = lockAt !== undefined;
  const bench = roster.filter((s) => !starters.includes(s));
  const board = scoreWeek ? weekBoard(market, scoreWeek.days) : undefined;
  const pointsOf = (s: string) => (board ? (stockPoints(board, s, scoring)?.total ?? null) : null);
  const caps = starterCaps(rules);
  const startCounts = sectorCounts(starters);
  const teamCounts = sectorCounts(roster);

  /** Whether `s` can switch places with the selected stock, on the other side of the lineup. */
  const canPair = (s: string, isStarter: boolean) => {
    if (!selected || selected === s || starters.includes(selected) === isStarter) return false;
    return isStarter ? canSwapStarter(s, selected, starters, caps) : canSwapStarter(selected, s, starters, caps);
  };
  /** A stock on the other side that cannot switch in, because its sector's starting spots are taken. */
  const blocked = (s: string, isStarter: boolean) =>
    !!selected && selected !== s && starters.includes(selected) !== isStarter && !canPair(s, isStarter);

  const move = (target: string) => {
    if (!selected) return;
    const next = starters.includes(selected)
      ? starters.map((s) => (s === selected ? target : s))
      : starters.map((s) => (s === target ? selected : s));
    onLineup(next);
    setSelected(null);
  };

  const rowFor = (s: string, isStarter: boolean) => {
    const canTarget = canPair(s, isStarter);
    const isBlocked = blocked(s, isStarter);
    const isSelected = selected === s;
    const incoming = isStarter ? selected : s;
    return (
      <StockRow
        key={s}
        symbol={s}
        muted={isBlocked}
        detail={isBlocked && incoming ? `${SECTOR_LABEL[getStock(incoming).sector]} full` : undefined}
        onPress={() => router.push(`/stock/${s}${stockQuery ? `?${stockQuery}` : ''}`)}
        right={
          <Row gap="sm">
            {scoreWeek ? (
              <Stack width={layout.pointsColumn} align="end">
                <Points value={pointsOf(s)} />
              </Stack>
            ) : null}
            {editable ? (
              <Stack width={layout.moveButton} align="end">
                <Button
                  size="sm"
                  variant={isSelected || canTarget ? 'secondary' : 'quiet'}
                  icon="swap"
                  disabled={isBlocked}
                  label={isSelected ? 'Cancel' : canTarget ? (isStarter ? 'Bench' : 'Start') : isBlocked ? 'Full' : 'Move'}
                  accessibilityLabel={
                    isSelected ? `Cancel moving ${s}` : canTarget ? `Swap ${s} with ${selected}` : isBlocked ? `${s} can't switch with ${selected}: no starting spot free` : `Move ${s}`
                  }
                  onPress={() => (isSelected ? setSelected(null) : canTarget ? move(s) : setSelected(s))}
                />
              </Stack>
            ) : null}
          </Row>
        }
      />
    );
  };

  const list = (title: string, items: readonly string[], isStarter: boolean) => (
    <Stack gap="xs">
      <Row gap="sm" paddingX="md">
        <Stack flex>
          <Text variant="heading">{`${title} ${items.length}`}</Text>
        </Stack>
        {scoreWeek ? (
          <Stack width={layout.wideNumberColumn} align="end">
            <Text variant="caption" color="textFaint">
              {`Week ${scoreWeek.week}`}
            </Text>
          </Stack>
        ) : null}
        {editable ? <Stack width={layout.moveButton} /> : null}
      </Row>
      <Card padding="md" gap="none" tone={isStarter ? 'plain' : 'sunken'}>
        {items.map((s, i) => (
          <Stack key={s}>
            {i > 0 ? <Divider /> : null}
            {rowFor(s, isStarter)}
          </Stack>
        ))}
      </Card>
    </Stack>
  );

  const selectedSector = selected ? SECTOR_LABEL[getStock(selected).sector] : '';
  return (
    <Stack gap="lg">
      <Card tone={editable ? 'accent' : 'sunken'} gap="xs">
        <Row justify="between">
          <Text variant="heading">{`${weekLabel} lineup`}</Text>
          {editable ? <Badge label="OPEN" tone="accent" /> : <Badge label="LOCKED" tone="neutral" />}
        </Row>
        <Text variant="small" color="textMuted">
          {lockAt
            ? `Locks ${localMoment(lockAt)}, in ${countdown(lockAt.getTime() - now.getTime())}. Tap Move on a stock to start or bench it, or to replace it with ${replaceWith}.`
            : 'No lineup can be changed right now.'}
        </Text>
        {note ? (
          <Text variant="caption" color="textMuted">
            {note}
          </Text>
        ) : null}
      </Card>

      {selected ? (
        <Card tone="accent" gap="sm">
          <Text variant="label">{`${selected} is selected`}</Text>
          <Text variant="small" color="textMuted">
            {starters.includes(selected)
              ? `Tap Start on a bench stock to switch places with it. It can be another ${selectedSector} stock, or one from a sector with a free starting spot.`
              : `Tap Bench on a starter to switch places with it. ${selected} can take the place of a ${selectedSector} starter, or of any starter while ${selectedSector} has a free starting spot.`}
          </Text>
          <Row gap="sm" wrap>
            <Button variant="secondary" size="sm" icon="swap" label={`Replace ${selected}`} onPress={() => onReplace(selected)} />
            <Button variant="quiet" size="sm" label="Cancel" onPress={() => setSelected(null)} />
          </Row>
        </Card>
      ) : null}

      {list('Starters', starters, true)}
      {list('Bench', bench, false)}

      <Stack gap="xs">
        <Text variant="heading">Sector spots</Text>
        <Card gap="sm">
          <ColumnHeads
            label="Sector"
            columns={[
              { label: 'Starting', width: layout.wideNumberColumn },
              { label: 'On team', width: layout.numberColumn },
            ]}
          />
          {SECTORS.map((sector) => {
            const n = startCounts.get(sector) ?? 0;
            const cap = caps[sector];
            return (
              <Row key={sector} gap="md">
                <Stack flex shrink>
                  <SectorIcon sector={sector} label />
                </Stack>
                <Row gap="sm" width={layout.wideNumberColumn}>
                  <Stack flex>
                    <Meter value={n / cap} />
                  </Stack>
                  <Text variant="caption" color={n >= cap ? 'text' : 'textMuted'} tabular>
                    {`${n}/${cap}`}
                  </Text>
                </Row>
                <Stack width={layout.numberColumn} align="end">
                  <Text variant="caption" color="textMuted" tabular>
                    {`${teamCounts.get(sector) ?? 0}/${rules.sectorCaps[sector]}`}
                  </Text>
                </Stack>
              </Row>
            );
          })}
          <Text variant="caption" color="textMuted">
            Each sector has team and starting spots in line with its share of the S&P 500. A starter can only make way for a stock from its own sector, or from a sector with a free starting spot.
          </Text>
        </Card>
      </Stack>
    </Stack>
  );
}
