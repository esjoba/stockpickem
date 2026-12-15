import { View } from 'react-native';

import { layout, radius, sectorPalette, space } from '../tokens';
import { Text } from './Text';

export interface TickerBadgeProps {
  symbol: string;
  sector: keyof typeof sectorPalette;
  /** Dimmed, for a stock that cannot be picked. */
  muted?: boolean;
}

/** The ticker on its sector colour, the way fantasy apps show a position. */
export function TickerBadge({ symbol, sector, muted }: TickerBadgeProps) {
  const tone = sectorPalette[sector];
  return (
    <View
      style={{
        width: layout.tickerBadge,
        paddingVertical: space.xs + space.xxs,
        borderRadius: radius.md,
        backgroundColor: tone.bg,
        alignItems: 'center',
        opacity: muted ? layout.disabledOpacity : 1,
      }}
    >
      <Text variant="label" tint={tone.fg} numberOfLines={1} adjustsFontSizeToFit>
        {symbol}
      </Text>
    </View>
  );
}
