import { router } from 'expo-router';
import { useState } from 'react';

import { Button, Card, Screen, Segmented, Stack, Text, TextField, TopBar } from '@/design';
import { DEFAULT_SCORING, type ScoringSettings } from '@/domain/points';
import { LEAGUE_SIZES, PLAYOFF_SIZES, type LeagueFormat } from '@/domain/rules';
import { useGameClock } from '@/game/clock';
import { draftLine, formatLine, leagueNameProblem, leaguePhaseAt, makeLeague, nextDraftSeason, playoffLine } from '@/game/league';
import { actions, useAppState } from '@/state/store';
import { ScoringSummary } from '@/features/ScoringSummary';
import { ScoringEditor } from '@/features/league/ScoringEditor';
import { createOnlineLeague, newLeagueId, playsOnline } from '@/online/sync';

type Scoring = 'default' | 'custom';

/** Start a league: its name, size, season, playoffs and, if wanted, its scoring. */
export default function CreateLeagueScreen() {
  const { profile } = useAppState();
  const { now } = useGameClock();
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [size, setSize] = useState(10);
  const [format, setFormat] = useState<LeagueFormat>('fullYear');
  const [playoffs, setPlayoffs] = useState(4);
  const [scoringMode, setScoringMode] = useState<Scoring>('default');
  const [scoring, setScoring] = useState<ScoringSettings>(DEFAULT_SCORING);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/leagues'));

  const playoffOptions = PLAYOFF_SIZES.filter((p) => p <= size);
  const pickSize = (n: number) => {
    setSize(n);
    if (playoffs > n) setPlayoffs(Math.max(...PLAYOFF_SIZES.filter((p) => p <= n)));
  };

  const create = async () => {
    const problem = leagueNameProblem(name);
    if (problem) return setNameError(problem);
    // Online, the league lives on the server so friends on other devices can join it.
    const id = playsOnline ? newLeagueId() : `league-${Date.now().toString(36)}`;
    const league = makeLeague(
      { name, teamCount: size, format, playoffTeams: playoffs, scoring: scoringMode === 'custom' ? scoring : undefined },
      id,
      profile?.teamName ?? '',
      nextDraftSeason(leaguePhaseAt(format, now)),
    );
    if (playsOnline) {
      setBusy(true);
      setError(undefined);
      const result = await createOnlineLeague(league, profile?.teamName ?? '');
      setBusy(false);
      if (!result.ok) return setError(result.error);
    } else {
      actions.createLeague(league);
    }
    router.replace('/leagues');
  };

  return (
    <Screen header={<TopBar title="Create a league" onBack={back} />} footer={
        <Stack gap="sm">
          {error ? (
            <Text variant="small" color="loss">
              {error}
            </Text>
          ) : null}
          <Button block label="Create league" loading={busy} onPress={create} />
        </Stack>
      }
    >
      <Stack gap="lg">
        <Text color="textMuted">You run the league you create: you invite your friends and can change its scoring later.</Text>
        <TextField
          kind="name"
          label="League name"
          value={name}
          onChangeText={(v) => {
            setName(v);
            setNameError(undefined);
          }}
          placeholder="Friday Close Club"
          error={nameError}
        />

        <Card gap="sm">
          <Text variant="heading">Teams</Text>
          <Segmented<string>
            block
            options={LEAGUE_SIZES.map((n) => ({ value: String(n), label: String(n) }))}
            value={String(size)}
            onChange={(v) => pickSize(Number(v))}
            accessibilityLabel="Number of teams"
          />
          <Text variant="small" color="textMuted">
            Computer managers play any spot your friends haven't taken by the draft.
          </Text>
        </Card>

        <Card gap="sm">
          <Text variant="heading">Season</Text>
          <Segmented<LeagueFormat>
            block
            options={[
              { value: 'fullYear', label: 'Full year' },
              { value: 'tenMonths', label: '10 months' },
              { value: 'twoSeasons', label: 'Two seasons' },
            ]}
            value={format}
            onChange={setFormat}
            accessibilityLabel="Season length"
          />
          <Text variant="small" color="textMuted">
            {`${formatLine(format)} ${draftLine(format)}`}
          </Text>
        </Card>

        <Card gap="sm">
          <Text variant="heading">Playoffs</Text>
          <Segmented<string>
            block
            options={playoffOptions.map((n) => ({ value: String(n), label: `Top ${n}` }))}
            value={String(playoffs)}
            onChange={(v) => setPlayoffs(Number(v))}
            accessibilityLabel="Teams in the playoffs"
          />
          <Text variant="small" color="textMuted">
            {`${playoffLine(playoffs)} Lose once and you're out.`}
          </Text>
        </Card>

        <Card gap="sm">
          <Text variant="heading">Scoring</Text>
          <Segmented<Scoring>
            block
            options={[
              { value: 'default', label: 'Default' },
              { value: 'custom', label: 'Custom' },
            ]}
            value={scoringMode}
            onChange={setScoringMode}
            accessibilityLabel="Scoring"
          />
          <Text variant="small" color="textMuted">
            Optional. You can change the scoring any time from the league's Scoring page.
          </Text>
        </Card>
        {scoringMode === 'custom' ? <ScoringEditor value={scoring} onChange={setScoring} /> : null}
        <ScoringSummary scoring={scoringMode === 'custom' ? scoring : DEFAULT_SCORING} title="Scoring in words" league />
      </Stack>
    </Screen>
  );
}
