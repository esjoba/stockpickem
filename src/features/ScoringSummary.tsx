import { Card, Text } from '@/design';
import type { ScoringSettings } from '@/domain/points';

function places(bonus: readonly number[]): string {
  const names = ['best', 'second', 'third', 'fourth', 'fifth'];
  return bonus.map((b, i) => `${b} for ${names[i] ?? `number ${i + 1}`}`).join(', ');
}

/** How a stock's week turns into points, in words. */
export function ScoringSummary({ scoring, title = 'How scoring works' }: { scoring: ScoringSettings; title?: string }) {
  const sector = scoring.sectorBonus.filter((b) => b > 0);
  const overall = scoring.overallBonus.filter((b) => b > 0);
  return (
    <Card tone="sunken" gap="xs">
      <Text variant="heading">{title}</Text>
      <Text variant="small" color="textMuted">
        {`Each starter earns ${scoring.pointsPerPercent} ${scoring.pointsPerPercent === 1 ? 'point' : 'points'} for every percent it gains in the week, and loses the same for every percent it falls.`}
      </Text>
      {sector.length > 0 ? (
        <Text variant="small" color="textMuted">
          {`Within its sector, the week's top stocks earn a bonus: ${places(sector)}.`}
        </Text>
      ) : null}
      {overall.length > 0 ? (
        <Text variant="small" color="textMuted">
          {`Across the whole S&P 500, the week's top stocks earn more: ${places(overall)}.`}
        </Text>
      ) : null}
      <Text variant="small" color="textMuted">
        A team's week is the sum of its ten starters. Ranks count every stock in the index, whether anyone started it or not.
      </Text>
    </Card>
  );
}
