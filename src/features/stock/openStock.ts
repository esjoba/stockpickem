import { router } from 'expo-router';
import { Dimensions } from 'react-native';

import { layout } from '@/design';

/**
 * Opens a stock's page. On a wide window it slides in as a side panel over the
 * page you are on, so that page stays in view; on a phone it is a page of its own.
 * `query` is extra search params, such as `league=…`.
 */
export function openStock(symbol: string, query?: string) {
  const wide = Dimensions.get('window').width >= layout.splitBreakpoint;
  router.push(`/${wide ? 'stock-panel' : 'stock'}/${symbol}${query ? `?${query}` : ''}`);
}
