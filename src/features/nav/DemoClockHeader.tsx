import { useWindowDimensions } from 'react-native';

import { Badge, Row, layout } from '@/design';
import { useGameClock } from '@/game/clock';

/** On a phone, a slim header that says the demo clock is on. A wide screen shows it in the nav bar. */
export function useDemoClockHeader() {
  const { mode, demoTeam } = useGameClock();
  const { width } = useWindowDimensions();
  // The demo team has its own controls in the nav bar.
  if (mode !== 'demo' || demoTeam || width >= layout.splitBreakpoint) return undefined;
  return (
    <Row justify="end" paddingY="sm">
      <Badge label="DEMO CLOCK" tone="neutral" />
    </Row>
  );
}
