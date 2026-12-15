import { Badge, Card, KeyValue, Row, Text, countdown, localMoment } from '@/design';
import type { LeagueView } from '@/game/useLeague';

/** Where the calendar stands: which week, when it locks and when it ends, in local time. */
export function SeasonClockCard({ view }: { view: LeagueView }) {
  const { phase, now, mode } = view;
  if (phase.kind === 'offseason') {
    return (
      <Card tone="sunken">
        <Row justify="between">
          <Text variant="heading">Offseason</Text>
          {mode === 'demo' ? <Badge label="DEMO CLOCK" tone="highlight" /> : null}
        </Row>
        <Text variant="small" color="textMuted">
          {`December is for the redraft. The ${phase.nextSeason} season starts when Tokyo opens on its first Monday.`}
        </Text>
        <KeyValue label="Week 1 locks" value={localMoment(phase.firstLock)} />
        <KeyValue label="Time left" value={countdown(phase.firstLock.getTime() - now.getTime())} />
      </Card>
    );
  }
  const w = phase.week;
  return (
    <Card tone={phase.kind === 'live' ? 'live' : 'sunken'}>
      <Row justify="between">
        <Text variant="heading">{`Week ${w.week} of ${phase.season}`}</Text>
        <Row gap="xs">
          {mode === 'demo' ? <Badge label="DEMO CLOCK" tone="highlight" /> : null}
          <Badge label={phase.kind === 'live' ? 'LIVE' : 'UP NEXT'} tone={phase.kind === 'live' ? 'live' : 'neutral'} />
        </Row>
      </Row>
      <Text variant="small" color="textMuted">
        Lineups lock when Tokyo opens on Monday. The week ends when New York closes on Friday. Times are shown in your time zone.
      </Text>
      <KeyValue label="Locks" value={localMoment(w.lockAt)} />
      <KeyValue label="Ends" value={localMoment(w.endAt)} />
      <KeyValue
        label={phase.kind === 'live' ? 'Time left' : 'Locks in'}
        value={countdown((phase.kind === 'live' ? w.endAt : w.lockAt).getTime() - now.getTime())}
      />
    </Card>
  );
}
