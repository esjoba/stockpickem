import { router } from 'expo-router';
import { useState } from 'react';

import { Badge, Button, Card, Divider, Meter, Points, Row, Stack, Text, countdown, layout, localMoment, sectorPalette } from '@/design';
import type { MarketData } from '@/data/market/types';
import { SECTORS, SECTOR_SHORT } from '@/data/universe';
import type { SeasonWeek } from '@/domain/calendar';
import { sectorCounts, type RosterRules } from '@/domain/draft';
import { stockPoints, weekBoard, type ScoringSettings } from '@/domain/points';
import { StockRow } from '@/features/StockRow';

export interface LineupEditorProps {
  roster: readonly string[];
  starters: readonly string[];
  rules: RosterRules;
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
  const counts = sectorCounts(roster);

  const move = (target: string) => {
    if (!selected) return;
    const next = starters.includes(selected)
      ? starters.map((s) => (s === selected ? target : s))
      : starters.map((s) => (s === target ? selected : s));
    onLineup(next);
    setSelected(null);
  };

  const rowFor = (s: string, isStarter: boolean) => {
    const canTarget = selected !== null && selected !== s && starters.includes(selected) !== isStarter;
    const isSelected = selected === s;
    return (
      <StockRow
        key={s}
        symbol={s}
        onPress={() => router.push(`/stock/${s}${stockQuery ? `?${stockQuery}` : ''}`)}
        right={
          <Row gap="md">
            {scoreWeek ? (
              <Stack align="end" gap="xxs">
                <Points value={pointsOf(s)} />
                <Text variant="caption" color="textFaint">
                  {`Week ${scoreWeek.week}`}
                </Text>
              </Stack>
            ) : null}
            {editable ? (
              <Button
                size="sm"
                variant={isSelected || canTarget ? 'secondary' : 'quiet'}
                icon="swap"
                label={isSelected ? 'Cancel' : canTarget ? (isStarter ? 'Bench' : 'Start') : 'Move'}
                accessibilityLabel={isSelected ? `Cancel moving ${s}` : canTarget ? `Swap ${s} with ${selected}` : `Move ${s}`}
                onPress={() => (isSelected ? setSelected(null) : canTarget ? move(s) : setSelected(s))}
              />
            ) : null}
          </Row>
        }
      />
    );
  };

  const list = (title: string, items: readonly string[], isStarter: boolean) => (
    <Stack gap="xs">
      <Text variant="heading">{`${title} ${items.length}`}</Text>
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
        <Card tone="highlight" gap="sm">
          <Text variant="label">{`${selected} is selected`}</Text>
          <Text variant="small" color="textMuted">
            {starters.includes(selected) ? 'Tap Bench on a bench stock to switch places with it.' : 'Tap Start on a starter to switch places with it.'}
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
          <Row gap="sm" wrap>
            {SECTORS.map((sector) => {
              const n = counts.get(sector) ?? 0;
              const cap = rules.sectorCaps[sector];
              return (
                <Stack key={sector} gap="xxs" width={layout.sectorMeter}>
                  <Text variant="micro" tint={sectorPalette[sector].fg}>
                    {`${SECTOR_SHORT[sector]} ${n}/${cap}`}
                  </Text>
                  <Meter value={n / cap} tint={sectorPalette[sector].fg} />
                </Stack>
              );
            })}
          </Row>
          <Text variant="caption" color="textMuted">
            Each sector has spots in line with its share of the S&P 500, so a small sector has fewer and its best stock is worth more.
          </Text>
        </Card>
      </Stack>
    </Stack>
  );
}
