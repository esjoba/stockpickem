import { Card, Text } from '@/design';
import { heroMultiplier, leagueScore, type ScoringSettings } from '@/domain/points';

function places(bonus: readonly number[]): string {
  const names = ['best', 'second', 'third', 'fourth', 'fifth'];
  return bonus.map((b, i) => `${b} for ${names[i] ?? `number ${i + 1}`}`).join(', ');
}

/** How a stock's week turns into points, in words. */
export function ScoringSummary({ scoring, title = 'How scoring works', league }: { scoring: ScoringSettings; title?: string; league?: boolean }) {
  const gearing = scoring.gearing ?? 1;
  const winShare = Math.round((scoring.winWeight ?? 0.5) * 100);
  const sector = scoring.sectorBonus.filter((b) => b > 0);
  const overall = scoring.overallBonus.filter((b) => b > 0);
  return (
    <Card tone="sunken" gap="xs">
      <Text variant="heading">{title}</Text>
      <Text variant="small" color="textMuted">
        {`Each starter earns ${scoring.pointsPerPercent} ${scoring.pointsPerPercent === 1 ? 'point' : 'points'} for every percent it gains in the week, and loses the same for every percent it falls.`}
        {gearing > 1 ? ` Gearing multiplies that by ${gearing}, losses too.` : ''}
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
        {`A team's week is the sum of its ten starters, with its hero's points counted ${heroMultiplier(scoring)}x. Ranks count every stock in the index, whether anyone started it or not.`}
      </Text>
      {league ? (
        <Text variant="small" color="textMuted">
          {winShare === 100
            ? 'The table ranks teams by head-to-head wins, a tie counting half.'
            : winShare === 0
              ? 'The table ranks teams by average weekly points.'
              : `The table ranks teams by league score: ${winShare}% head-to-head wins and ${100 - winShare}% average weekly points. At ${winShare}/${100 - winShare}, 30 wins and 10 points a week score ${Number(leagueScore(30, 0, 10, scoring).toFixed(1))}.`}
        </Text>
      ) : null}
    </Card>
  );
}
