import { useWindowDimensions } from 'react-native';

import { Badge, Row, layout } from '@/design';
import { useGameClock } from '@/game/clock';

/** On a phone, a slim header that says the demo clock is on. A wide screen shows it in the nav bar. */
export function useDemoClockHeader() {
  const { mode } = useGameClock();
  const { width } = useWindowDimensions();
  if (mode !== 'demo' || width >= layout.splitBreakpoint) return undefined;
  return (
    <Row justify="end" paddingY="sm">
      <Badge label="DEMO CLOCK" tone="neutral" />
    </Row>
  );
}
