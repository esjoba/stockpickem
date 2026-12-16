import { Card, Divider, Row, Segmented, Stack, Stepper, Text } from '@/design';
import { heroMultiplier, type ScoringSettings } from '@/domain/points';

const PLACES = ['Best', 'Second', 'Third'];

type Gearing = '1' | '2';

/** Steppers for every scoring number: points per percent and the sector and index bonuses. */
export function ScoringEditor({ value, onChange }: { value: ScoringSettings; onChange: (next: ScoringSettings) => void }) {
  const winShare = Math.round((value.winWeight ?? 0.5) * 100);
  const setBonus = (kind: 'sectorBonus' | 'overallBonus', i: number, n: number) =>
    onChange({ ...value, [kind]: value[kind].map((b, j) => (j === i ? n : b)) });

  const bonusRows = (kind: 'sectorBonus' | 'overallBonus') =>
    PLACES.map((place, i) => (
      <Stack key={place}>
        {i > 0 ? <Divider /> : null}
        <Row justify="between" paddingY="sm">
          <Text variant="label">{place}</Text>
          <Stepper value={value[kind][i] ?? 0} onChange={(n) => setBonus(kind, i, n)} max={20} accessibilityLabel={`${place} ${kind === 'sectorBonus' ? 'in sector' : 'overall'} bonus`} />
        </Row>
      </Stack>
    ));

  return (
    <>
      <Card gap="sm">
        <Text variant="heading">League table</Text>
        <Row justify="between">
          <Text variant="label">Share from head-to-head wins</Text>
          <Stepper value={winShare} onChange={(n) => onChange({ ...value, winWeight: n / 100 })} min={0} max={100} step={10} accessibilityLabel="Percent of the league score from wins" />
        </Row>
        <Text variant="small" color="textMuted">
          {`The other ${100 - winShare}% comes from average weekly points.`}
        </Text>
      </Card>
      <Card gap="sm">
        <Text variant="heading">Return</Text>
        <Row justify="between">
          <Text variant="label">Points per 1% gained</Text>
          <Stepper value={value.pointsPerPercent} onChange={(n) => onChange({ ...value, pointsPerPercent: n })} min={0.5} max={5} step={0.5} accessibilityLabel="Points per percent" />
        </Row>
        <Segmented<Gearing>
          block
          options={[
            { value: '1', label: 'No gearing' },
            { value: '2', label: 'Geared 2x' },
          ]}
          value={(value.gearing ?? 1) > 1 ? '2' : '1'}
          onChange={(g) => onChange({ ...value, gearing: Number(g) })}
          accessibilityLabel="Gearing"
        />
        <Text variant="small" color="textMuted">
          Gearing doubles the points from every gain and every loss. Extra risky.
        </Text>
      </Card>
      <Card gap="sm">
        <Text variant="heading">Hero stock</Text>
        <Row justify="between">
          <Text variant="label">Hero points multiplier</Text>
          <Stepper
            value={heroMultiplier(value)}
            onChange={(n) => onChange({ ...value, heroMultiplier: n })}
            min={1}
            max={5}
            step={0.5}
            accessibilityLabel="Hero points multiplier"
          />
        </Row>
        <Text variant="small" color="textMuted">
          Each week a manager picks one starter as hero. Its points, gains and losses alike, are multiplied by this.
        </Text>
      </Card>
      <Card gap="none">
        <Text variant="heading">Best in sector</Text>
        {bonusRows('sectorBonus')}
      </Card>
      <Card gap="none">
        <Text variant="heading">Best in the S&P 500</Text>
        {bonusRows('overallBonus')}
      </Card>
    </>
  );
}
