import { useState } from 'react';
import { Animated, View } from 'react-native';

import {
  Button,
  Card,
  Divider,
  DragHandle,
  Icon,
  IconButton,
  Meter,
  Points,
  Row,
  SectionHeader,
  Stack,
  Text,
  colors,
  countdown,
  elevation,
  layout,
  localMoment,
  radius,
  space,
  toast,
} from '@/design';
import type { MarketData } from '@/data/market/types';
import { SECTORS, getStock } from '@/data/universe';
import type { SeasonWeek } from '@/domain/calendar';
import { sectorCounts } from '@/domain/draft';
import { canSwapStarter, dropInLineup, lineupProblems, starterCaps, type LineupRules } from '@/domain/lineup';
import { asHero, heroMultiplier, stockPoints, weekBoard, type ScoringSettings } from '@/domain/points';
import { ColumnHeads } from '@/features/ColumnHeads';
import { SECTOR_LABEL, SectorIcon } from '@/features/SectorIcon';
import { StockRow } from '@/features/StockRow';
import { useRowDrag } from './useRowDrag';
import { openStock } from '@/features/stock/openStock';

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
  /** The hero of the week being set, whose points count double. */
  hero?: string;
  /** Makes a starter the hero of the week being set. */
  onHero?: (symbol: string) => void;
  /** The hero of the week whose points are shown, so its points show multiplied. */
  scoreHero?: string;
}

/** A team's starters and bench, with moves between them and swaps for other stocks. */
export function LineupEditor(props: LineupEditorProps) {
  const { roster, starters, rules, scoring, market, scoreWeek, weekLabel, lockAt, now, note, onLineup, onReplace, replaceWith, stockQuery, hero, onHero, scoreHero } = props;
  const [picked, setSelected] = useState<string | null>(null);
  // A stock swapped off the team is no longer selected.
  const selected = picked && roster.includes(picked) ? picked : null;
  const editable = lockAt !== undefined;
  const bench = roster.filter((s) => !starters.includes(s));
  const board = scoreWeek ? weekBoard(market, scoreWeek.days) : undefined;
  const pointsOf = (s: string) => {
    if (!board) return null;
    const p = stockPoints(board, s, scoring);
    return (s === scoreHero ? asHero(p, scoring) : p)?.total ?? null;
  };
  const caps = starterCaps(rules);
  const problems = lineupProblems(roster, starters, rules);
  const multiplier = heroMultiplier(scoring);
  const startCounts = sectorCounts(starters);
  const teamCounts = sectorCounts(roster);

  /** Dropping one stock on another switches them, within the starting spots. */
  const drag = useRowDrag((dragged, target) => {
    const drop = dropInLineup(starters, dragged, target, caps);
    if (drop.kind === 'full') return warnSector(drop.incoming);
    if (drop.kind === 'none') return;
    // Without a pick the first starter is the hero, so a new first starter would take over: keep the hero picked.
    if (hero && onHero && drop.starters[0] !== hero && drop.starters.includes(hero)) onHero(hero);
    onLineup(drop.starters);
    setSelected(null);
  }, editable);
  // While a stock is dragged, the rows show where it can go, as when it's selected.
  const active = drag.dragging ?? selected;

  /** Whether `s` can switch places with the active stock, on the other side of the lineup. */
  const canPair = (s: string, isStarter: boolean) => {
    if (!active || active === s || starters.includes(active) === isStarter) return false;
    return isStarter ? canSwapStarter(s, active, starters, caps) : canSwapStarter(active, s, starters, caps);
  };
  /** A stock on the other side that cannot switch in, because its sector's starting spots are taken. */
  const blocked = (s: string, isStarter: boolean) =>
    !!active && active !== s && starters.includes(active) !== isStarter && !canPair(s, isStarter);

  const move = (target: string) => {
    if (!selected) return;
    const next = starters.includes(selected)
      ? starters.map((s) => (s === selected ? target : s))
      : starters.map((s) => (s === target ? selected : s));
    onLineup(next);
    setSelected(null);
  };

  const warnFull = (s: string, isStarter: boolean) => {
    if (selected) warnSector(isStarter ? selected : s);
  };

  function warnSector(incoming: string) {
    const sector = getStock(incoming).sector;
    toast(
      `${SECTOR_LABEL[sector]} has all ${caps[sector]} starting ${caps[sector] === 1 ? 'spot' : 'spots'} taken. ${incoming} can only start in place of a ${SECTOR_LABEL[sector]} starter.`,
      'error',
    );
  }

  const rowFor = (s: string, isStarter: boolean) => {
    const canTarget = canPair(s, isStarter);
    const isBlocked = blocked(s, isStarter);
    const isSelected = selected === s;
    const isHero = isStarter && s === hero;
    const incoming = isStarter ? active : s;
    const moveLabel = isSelected
      ? `Cancel moving ${s}`
      : canTarget
        ? `${isStarter ? 'Bench' : 'Start'} ${s} in place of ${selected}`
        : isBlocked
          ? `${s} can't switch with ${selected}: no starting spot free`
          : `Move ${s}`;
    return (
      <StockRow
        key={s}
        symbol={s}
        hero={isHero}
        handle={editable ? <DragHandle accessibilityLabel={`Drag ${s}`} handlers={drag.handlers(s)} active={drag.dragging === s} /> : undefined}
        muted={isBlocked}
        detail={isBlocked && incoming ? `${SECTOR_LABEL[getStock(incoming).sector]} full` : undefined}
        onPress={() => openStock(s, stockQuery)}
        right={
          <Row gap="xs">
            <Stack width={layout.iconButton}>
              {isStarter ? (
                <IconButton
                  icon="star"
                  filled={isHero}
                  color={isHero ? 'hero' : 'textFaint'}
                  selected={isHero}
                  accessibilityLabel={isHero ? `${s} is your hero this week` : `Make ${s} your hero`}
                  onPress={editable && onHero && !isHero ? () => onHero(s) : undefined}
                />
              ) : null}
            </Stack>
            {scoreWeek ? (
              <Stack width={layout.pointsColumn} align="end">
                <Points value={pointsOf(s)} />
              </Stack>
            ) : null}
            {editable ? (
              <Stack width={layout.iconButton} align="end">
                <IconButton
                  icon={isSelected ? 'x' : canTarget ? (isStarter ? 'arrowDown' : 'arrowUp') : 'swap'}
                  variant={isSelected || canTarget ? 'secondary' : 'quiet'}
                  color={isSelected || canTarget ? 'accentText' : 'textMuted'}
                  dimmed={isBlocked}
                  selected={isSelected}
                  accessibilityLabel={moveLabel}
                  onPress={() => (isSelected ? setSelected(null) : canTarget ? move(s) : isBlocked ? warnFull(s, isStarter) : setSelected(s))}
                />
              </Stack>
            ) : null}
          </Row>
        }
      />
    );
  };

  const sectorSpots = (
    <Stack gap="sm">
      <Text variant="small" color="textMuted">
        Each sector has team and starting spots in line with its share of the S&P 500. A starter can only make way for a stock from its own sector, or from a sector with a free starting spot.
      </Text>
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
    </Stack>
  );

  const list = (title: string, items: readonly string[], isStarter: boolean) => (
    <Stack gap="xs">
      <Stack paddingX="md">
        <SectionHeader
          title={`${title} ${items.length}`}
          info={isStarter ? sectorSpots : undefined}
          infoLabel="Sector spots"
          right={
            <Row gap="sm">
              {scoreWeek ? (
                <Stack width={layout.wideNumberColumn} align="end">
                  <Text variant="caption" color="textFaint">
                    {`Week ${scoreWeek.week}`}
                  </Text>
                </Stack>
              ) : null}
              {editable ? <Stack width={layout.iconButton} /> : null}
            </Row>
          }
        />
      </Stack>
      <Card padding="md" gap="none" tone={isStarter ? 'plain' : 'sunken'}>
        {items.map((s, i) => {
          // The row the dragged stock would land on, if it can.
          const fits = !!drag.dragging && drag.over === s && dropInLineup(starters, drag.dragging, s, caps).kind !== 'full' && s !== drag.dragging;
          return (
            <Stack key={s}>
              {i > 0 ? <Divider /> : null}
              <View
                ref={drag.rowRef(s)}
                style={{
                  marginHorizontal: -space.sm,
                  paddingHorizontal: space.sm,
                  borderRadius: radius.md,
                  borderWidth: layout.borderStrong,
                  borderColor: fits ? colors.accent : 'transparent',
                  backgroundColor: fits ? colors.accentWash : 'transparent',
                  opacity: drag.dragging === s ? layout.dragSourceOpacity : 1,
                }}
              >
                {rowFor(s, isStarter)}
              </View>
            </Stack>
          );
        })}
      </Card>
    </Stack>
  );

    return (
    <View ref={drag.containerRef}>
      <Stack gap="lg">
        <Stack gap="xs">
          <SectionHeader
            title={`${weekLabel} lineup`}
            variant="title"
            infoLabel="How the lineup works"
            info={
              lockAt ? (
                <>
                  <Text variant="small" color="textMuted">{`Locks ${localMoment(lockAt)}. Changes save as you make them.`}</Text>
                  <Text variant="small" color="textMuted">{`Drag a stock by its handle onto another to switch them, or tap the arrows on a stock to start or bench it, or to replace it with ${replaceWith}.`}</Text>
                  <Text variant="small" color="textMuted">{`Tap a star to make that starter your hero: its points count ${multiplier}x this week.`}</Text>
                </>
              ) : (
                'No lineup can be changed right now.'
              )
            }
            right={
              lockAt ? (
                <Row gap="xxs">
                  <Icon name="clock" size="sm" color="accentText" />
                  <Text variant="label" color="accentText" tabular>{`Locks in ${countdown(lockAt.getTime() - now.getTime())}`}</Text>
                </Row>
              ) : (
                <Row gap="xxs">
                  <Icon name="lock" size="sm" color="textMuted" />
                  <Text variant="label" color="textMuted">
                    Locked
                  </Text>
                </Row>
              )
            }
          />
          {note ? (
            <Text variant="small" color="textMuted">
              {note}
            </Text>
          ) : null}
        </Stack>

        {problems.length > 0 ? (
          <Card gap="xs">
            <Row gap="sm">
              <Icon name="alert" color="loss" />
              <Text variant="heading">Too many stocks from one sector</Text>
            </Row>
            {problems.map((p) => (
              <Text key={`${p.kind}:${p.sector}`} variant="small" color="textMuted">
                {p.kind === 'starting'
                  ? `${p.count} ${SECTOR_LABEL[p.sector]} stocks start, and only ${p.cap} can. Bench ${p.count - p.cap === 1 ? 'one' : p.count - p.cap} before the lineup locks.`
                  : `Your team holds ${p.count} ${SECTOR_LABEL[p.sector]} stocks, and only ${p.cap} are allowed. Replace ${p.count - p.cap === 1 ? 'one' : p.count - p.cap}.`}
              </Text>
            ))}
          </Card>
        ) : null}

        {selected ? (
          <Card tone="accent" gap="sm">
            <Text variant="label">{`${selected} is selected`}</Text>
            <Text variant="small" color="textMuted">
              {starters.includes(selected)
                ? `Tap the up arrow on a bench stock to start it instead.`
                : `Tap the down arrow on a starter to bench it for ${selected}.`}
            </Text>
            <Row gap="sm" wrap>
              <Button variant="secondary" size="sm" icon="swap" label={`Replace ${selected}`} onPress={() => onReplace(selected)} />
              <Button variant="quiet" size="sm" label="Cancel" onPress={() => setSelected(null)} />
            </Row>
          </Card>
        ) : null}

        {list('Starters', starters, true)}
        {list('Bench', bench, false)}

      </Stack>
      {drag.ghost && drag.dragging ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: drag.ghost.top,
            transform: [{ translateY: drag.ghost.shift }],
            paddingHorizontal: space.md,
            backgroundColor: colors.surface,
            borderRadius: radius.lg,
            borderWidth: layout.border,
            borderColor: colors.line,
            opacity: layout.dragGhostOpacity,
            ...elevation.float,
          }}
        >
          <StockRow
            symbol={drag.dragging}
            hero={drag.dragging === hero && starters.includes(drag.dragging)}
            handle={<DragHandle accessibilityLabel={`Dragging ${drag.dragging}`} handlers={{}} active />}
            right={scoreWeek ? <Points value={pointsOf(drag.dragging)} /> : undefined}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}
