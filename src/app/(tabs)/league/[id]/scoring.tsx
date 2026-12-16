import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button, Screen, Stack, Text, TopBar } from '@/design';
import { DEFAULT_SCORING, type ScoringSettings } from '@/domain/points';
import { isAdmin } from '@/game/league';
import { useLeague } from '@/game/useLeague';
import { actions } from '@/state/store';
import { ScoringSummary } from '@/features/ScoringSummary';
import { ScoringEditor } from '@/features/league/ScoringEditor';

/** The league's scoring: the admin can change it, everyone else can read it. */
function ScoringScreen() {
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
            <ScoringEditor value={value} onChange={setDraft} />
            {!isDefault ? <Button variant="quiet" label="Back to the default scoring" onPress={() => setDraft(DEFAULT_SCORING)} /> : null}
          </>
        ) : null}
        <ScoringSummary scoring={value} title={admin ? 'In words' : 'How scoring works'} league />
      </Stack>
    </Screen>
  );
}

/** The tab bar keeps this screen mounted, so start fresh for each id. */
export default function ScoringScreenKeyed() {
  const p = useLocalSearchParams<{ id?: string }>();
  return <ScoringScreen key={p.id ?? ''} />;
}
