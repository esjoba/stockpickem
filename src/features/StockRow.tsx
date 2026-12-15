import type { ReactNode } from 'react';
import { Pressable } from 'react-native';

import { Row, Stack, Text, TickerBadge, motion } from '@/design';
import { getStock, SECTOR_SHORT } from '@/data/universe';

export interface StockRowProps {
  symbol: string;
  /** A second line under the name; the sector by default. */
  detail?: string;
  right?: ReactNode;
  onPress?: () => void;
  muted?: boolean;
  leading?: ReactNode;
}

/** One stock: ticker on its sector colour, name, and whatever numbers the screen needs. */
export function StockRow({ symbol, detail, right, onPress, muted, leading }: StockRowProps) {
  const stock = getStock(symbol);
  // Only the stock itself is pressable, so buttons in `right` are not nested in it.
  return (
    <Row gap="md" paddingY="sm">
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={`${symbol}, ${stock.name}`}
        style={({ pressed }) => ({ flex: 1, minWidth: 0, opacity: pressed ? motion.pressedOpacity : 1 })}
      >
        <Row gap="md">
          {leading}
          <TickerBadge symbol={symbol} sector={stock.sector} muted={muted} />
          <Stack shrink flex gap="xxs">
            <Text variant="label" numberOfLines={1} color={muted ? 'textFaint' : 'text'}>
              {stock.name}
            </Text>
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              {detail ?? `${SECTOR_SHORT[stock.sector]} ${stock.subIndustry}`}
            </Text>
          </Stack>
        </Row>
      </Pressable>
      {right}
    </Row>
  );
}
