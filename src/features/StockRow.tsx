import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { CompanyLogo, Row, Stack, Text, colors, layout, motion, radius, space } from '@/design';
import { logoInitials, logoIsLight, logoUrl } from '@/data/logos';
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
  /** The week's hero: a gold bar along the row's edge. */
  hero?: boolean;
  /** Before the stock, outside its press area, such as a drag handle. */
  handle?: ReactNode;
}

/** One stock: logo, name, ticker and sector icon, and whatever numbers the screen needs. */
export function StockRow({ symbol, detail, right, onPress, muted, leading, hero, handle }: StockRowProps) {
  const stock = getStock(symbol);
  // Only the stock itself is pressable, so buttons in `right` are not nested in it.
  return (
    <Row gap="md" paddingY="sm">
      {hero ? <HeroBar /> : null}
      {handle}
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={`${stock.name}, ${symbol}, ${stock.sector}`}
        style={({ pressed }) => ({ flex: 1, minWidth: 0, opacity: pressed ? motion.pressedOpacity : 1 })}
      >
        <Row gap="md">
          {leading}
          <CompanyLogo uri={logoUrl(symbol)} initials={logoInitials(symbol)} lightMark={logoIsLight(symbol)} muted={muted} />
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

/** Sits on the edge of the card the row is in, outside the row's padding. */
function HeroBar() {
  return (
    <View
      style={{
        position: 'absolute',
        left: -space.md,
        top: space.sm,
        bottom: space.sm,
        width: layout.heroBar,
        borderTopRightRadius: radius.sm,
        borderBottomRightRadius: radius.sm,
        backgroundColor: colors.hero,
      }}
    />
  );
}
