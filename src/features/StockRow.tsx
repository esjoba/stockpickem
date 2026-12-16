import type { ReactNode } from 'react';
import { Pressable } from 'react-native';

import { CompanyLogo, Row, Stack, Text, motion } from '@/design';
import { logoInitials, logoUrl } from '@/data/logos';
import { getStock } from '@/data/universe';
import { SectorIcon } from './SectorIcon';

export interface StockRowProps {
  symbol: string;
  /** A second line under the name, in place of the sector. */
  detail?: string;
  right?: ReactNode;
  onPress?: () => void;
  muted?: boolean;
  leading?: ReactNode;
}

/** One stock: logo, name, ticker and sector icon, and whatever numbers the screen needs. */
export function StockRow({ symbol, detail, right, onPress, muted, leading }: StockRowProps) {
  const stock = getStock(symbol);
  // Only the stock itself is pressable, so buttons in `right` are not nested in it.
  return (
    <Row gap="md" paddingY="sm">
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={`${stock.name}, ${symbol}, ${stock.sector}`}
        style={({ pressed }) => ({ flex: 1, minWidth: 0, opacity: pressed ? motion.pressedOpacity : 1 })}
      >
        <Row gap="md">
          {leading}
          <CompanyLogo uri={logoUrl(symbol)} initials={logoInitials(symbol)} muted={muted} />
          <Stack shrink flex gap="xxs">
            <Text variant="label" numberOfLines={1} color={muted ? 'textFaint' : 'text'}>
              {stock.name}
            </Text>
            <Row gap="sm">
              <Text variant="caption" weight="bold" color="textMuted">
                {symbol}
              </Text>
              {detail ? (
                <Text variant="caption" color="textMuted" numberOfLines={1}>
                  {detail}
                </Text>
              ) : (
                <SectorIcon sector={stock.sector} label />
              )}
            </Row>
          </Stack>
        </Row>
      </Pressable>
      {right}
    </Row>
  );
}
