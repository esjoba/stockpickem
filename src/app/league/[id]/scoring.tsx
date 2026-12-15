import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button, Card, Divider, Row, Screen, Stack, Stepper, Text, TopBar } from '@/design';
import { DEFAULT_SCORING, type ScoringSettings } from '@/domain/points';
import { isAdmin } from '@/game/league';
import { useLeague } from '@/game/useLeague';
import { actions } from '@/state/store';
import { ScoringSummary } from '@/features/ScoringSummary';

const PLACES = ['Best', 'Second', 'Third'];

/** The league's scoring: the admin can change it, everyone else can read it. */
export default function ScoringScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const view = useLeague(id);
  const [draft, setDraft] = useState<ScoringSettings | null>(null);
  if (!view) return null;
  const { league } = view;
  const admin = isAdmin(league);
  const saved = league.settings.scoring;
  const value = draft ?? saved;
  const changed = JSON.stringify(value) !== JSON.stringify(saved);
  const isDefault = JSON.stringify(value) === JSON.stringify(DEFAULT_SCORING);
  const back = () => (router.canGoBack() ? router.back() : router.replace(`/league/${league.id}`));

  const setBonus = (kind: 'sectorBonus' | 'overallBonus', i: number, n: number) =>
    setDraft({ ...value, [kind]: value[kind].map((b, j) => (j === i ? n : b)) });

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
    <Screen
      header={<TopBar title="Scoring" onBack={back} />}
      footer={
        admin ? (
          <Button
            block
            label={changed ? 'Save scoring' : 'Saved'}
            disabled={!changed}
            onPress={() => {
              actions.setLeagueScoring(league.id, isDefault ? undefined : value);
              setDraft(null);
            }}
          />
        ) : undefined
      }
    >
      <Stack gap="lg">
        <Text color="textMuted">
          {admin
            ? `You run ${league.name}, so you set how stocks score. Changes count for every week of the season, played or not, so the table stays fair.`
            : `${league.name}'s admin sets how stocks score.`}
        </Text>
        {admin ? (
          <>
            <Card gap="sm">
              <Text variant="heading">Return</Text>
              <Row justify="between">
                <Text variant="label">Points per 1% gained</Text>
                <Stepper value={value.pointsPerPercent} onChange={(n) => setDraft({ ...value, pointsPerPercent: n })} min={0.5} max={5} step={0.5} accessibilityLabel="Points per percent" />
              </Row>
            </Card>
            <Card gap="none">
              <Text variant="heading">Best in sector</Text>
              {bonusRows('sectorBonus')}
            </Card>
            <Card gap="none">
              <Text variant="heading">Best in the S&P 500</Text>
              {bonusRows('overallBonus')}
            </Card>
            {!isDefault ? <Button variant="quiet" label="Back to the default scoring" onPress={() => setDraft(DEFAULT_SCORING)} /> : null}
          </>
        ) : null}
        <ScoringSummary scoring={value} title={admin ? 'In words' : 'How scoring works'} />
      </Stack>
    </Screen>
  );
}
