import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import {
  Avatar,
  Delta,
  Icon,
  Points,
  Row,
  Stack,
  Text,
  colors,
  layout,
  motion,
  pts,
  radius,
  space,
  type AvatarColor,
} from '@/design';
import { getStock, type Sector } from '@/data/universe';
import { pairBySector, type LineupPoints } from '@/domain/points';
import { SECTOR_ICON } from '@/features/SectorIcon';

/** One team in a head-to-head. */
export interface HeadToHeadSide {
  name: string;
  /** Under the name: the manager, the record, or both. */
  detail: string;
  /** Under the detail, in the same type: such as the win chance and projected score. */
  outlook?: readonly string[];
  initials: string;
  color: AvatarColor;
  /** The signed-in user's team, ringed in the accent. */
  mine?: boolean;
  score: LineupPoints;
}

type Part = LineupPoints['parts'][number];

export interface HeadToHeadProps {
  left: HeadToHeadSide;
  right: HeadToHeadSide;
  /** Shown between the team panels and the starters, such as the week so far. */
  chart?: ReactNode;
  onStockPress?: (symbol: string) => void;
}

/** Two lineups side by side: team panels with VS between, then the starters paired row by row. */
export function HeadToHead({ left, right, chart, onStockPress }: HeadToHeadProps) {
  const rows = pairBySector(left.score.parts, right.score.parts);
  return (
    <Stack gap="lg">
      <View>
        <Row gap="sm" align="stretch">
          <TeamPanel side={left} />
          <TeamPanel side={right} mirrored />
        </Row>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              width: layout.matchMiddle,
              height: layout.matchMiddle,
              borderRadius: radius.full,
              backgroundColor: colors.inverse,
              borderWidth: layout.borderStrong + layout.borderStrong,
              borderColor: colors.background,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text variant="micro" color="onInverse">
              VS
            </Text>
          </View>
        </View>
      </View>

      {chart}

      <Stack gap="sm">
        <Row justify="between" paddingX="xs">
          <Text variant="heading">Starters</Text>
          <Text variant="caption" color="textMuted">
            Paired by sector
          </Text>
        </Row>
        {rows.map((row, i) => (
          <Row key={`${row.sector}:${i}`} gap="xs" align="stretch">
            <StockCell part={row.left} onPress={onStockPress} />
            <SectorDisc sector={row.sector} />
            <StockCell part={row.right} onPress={onStockPress} mirrored />
          </Row>
        ))}
      </Stack>
    </Stack>
  );
}

function TeamPanel({ side, mirrored }: { side: HeadToHeadSide; mirrored?: boolean }) {
  const align = mirrored ? 'right' : 'left';
  return (
    <View
      style={{
        flex: 1,
        minWidth: 0,
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: layout.border,
        borderColor: colors.line,
        padding: space.md,
        // Room for the VS disc that sits over the gap.
        [mirrored ? 'paddingLeft' : 'paddingRight']: space.md + layout.matchMiddle / 2,
        gap: space.sm,
      }}
    >
      <Row gap="sm" justify={mirrored ? 'end' : 'start'}>
        {mirrored ? null : <Avatar initials={side.initials} color={side.color} size="sm" ring={side.mine} />}
        <Stack shrink flex align={mirrored ? 'end' : 'start'}>
          <Text variant="label" numberOfLines={1} align={align}>
            {side.name}
          </Text>
          <Text variant="caption" color="textMuted" numberOfLines={1} align={align}>
            {side.detail}
          </Text>
          {side.outlook?.map((line) => (
            <Text key={line} variant="caption" color="textMuted" numberOfLines={1} align={align}>
              {line}
            </Text>
          ))}
        </Stack>
        {mirrored ? <Avatar initials={side.initials} color={side.color} size="sm" ring={side.mine} /> : null}
      </Row>
      <Points value={side.score.total} variant="title" align={align} />
    </View>
  );
}

function SectorDisc({ sector }: { sector: Sector }) {
  return (
    <View style={{ width: layout.matchMiddle, alignItems: 'center', justifyContent: 'center' }}>
      <View
        accessibilityLabel={sector}
        style={{
          width: layout.matchMiddle,
          paddingVertical: space.xs,
          borderRadius: radius.full,
          backgroundColor: colors.sunken,
          alignItems: 'center',
        }}
      >
        <Icon name={SECTOR_ICON[sector]} size="sm" color="textMuted" />
      </View>
    </View>
  );
}

/** The gold bar along the outer edge of the hero's cell. */
function HeroBar({ side }: { side: 'left' | 'right' }) {
  return <View style={{ position: 'absolute', top: 0, bottom: 0, [side]: 0, width: layout.heroBar, backgroundColor: colors.hero }} />;
}

function StockCell({ part, mirrored, onPress }: { part?: Part; mirrored?: boolean; onPress?: (symbol: string) => void }) {
  const base = {
    flex: 1,
    minWidth: 0,
    minHeight: layout.matchRow,
    borderRadius: radius.md,
    padding: space.sm,
    gap: space.xxs,
  } as const;
  if (!part) {
    return (
      <View style={{ ...base, backgroundColor: colors.sunken, justifyContent: 'center' }}>
        <Text variant="caption" color="textFaint" align={mirrored ? 'right' : 'left'}>
          No stock here
        </Text>
      </View>
    );
  }
  const stock = getStock(part.symbol);
  const align = mirrored ? 'right' : 'left';
  const points = part.points?.total ?? null;
  const star = part.hero ? <Icon name="star" size="sm" color="hero" filled /> : null;
  const ticker = (
    <Row gap="xxs" shrink>
      {mirrored ? null : star}
      <Text variant="label" numberOfLines={1}>
        {part.symbol}
      </Text>
      {mirrored ? star : null}
    </Row>
  );
  const score = <Points value={points} align={align} />;
  return (
    <Pressable
      onPress={onPress ? () => onPress(part.symbol) : undefined}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${stock.name}, ${pts(points)} points${part.hero ? ', hero' : ''}`}
      style={({ pressed }) => ({
        ...base,
        backgroundColor: colors.surface,
        borderWidth: layout.border,
        borderColor: colors.line,
        overflow: 'hidden',
        opacity: pressed ? motion.pressedOpacity : 1,
      })}
    >
      {part.hero ? <HeroBar side={mirrored ? 'right' : 'left'} /> : null}
      <Row justify="between" gap="xs">
        {mirrored ? score : ticker}
        {mirrored ? ticker : score}
      </Row>
      <Text variant="caption" color="textMuted" numberOfLines={1} align={align}>
        {stock.name}
      </Text>
      <Delta value={part.points?.ret ?? null} variant="caption" align={align} />
    </Pressable>
  );
}
