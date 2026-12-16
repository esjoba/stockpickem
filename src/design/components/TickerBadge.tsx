import { View } from 'react-native';

import { colors } from '../theme';
import { layout, radius, space } from '../tokens';
import { Text } from './Text';

export interface TickerBadgeProps {
  symbol: string;
  /** Dimmed, for a stock that cannot be picked. */
  muted?: boolean;
}

/** The ticker in a fixed-width grey tile, the way fantasy apps show a position. */
export function TickerBadge({ symbol, muted }: TickerBadgeProps) {
  return (
    <View
      style={{
        width: layout.tickerBadge,
        paddingVertical: space.xs + space.xxs,
        borderRadius: radius.md,
        backgroundColor: colors.sunken,
        alignItems: 'center',
        opacity: muted ? layout.disabledOpacity : 1,
      }}
    >
      <Text variant="label" color="text" numberOfLines={1} adjustsFontSizeToFit>
        {symbol}
      </Text>
    </View>
  );
}
