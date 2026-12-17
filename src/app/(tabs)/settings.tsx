import { useState } from 'react';

import { Button, Card, ConfirmDialog, KeyValue, Row, Screen, Segmented, Stack, Text, shortDateYear, toast } from '@/design';
import { usePriceStatus } from '@/data/market/source';
import { DEMO_NOW, useGameClock } from '@/game/clock';
import { DEMO_LEAGUE, DEMO_SEASON, DEMO_TEAM_ID } from '@/game/league';
import { demoStages } from '@/game/demoTeam';
import { actions, useAppState, type Appearance, type ClockMode } from '@/state/store';
import { auth } from '@/auth';
import { router } from 'expo-router';

export default function SettingsScreen() {
  const { mode, market } = useGameClock();
  const { profile, appearance, leagues, activeTeam } = useAppState();
  const hasDemo = leagues.includes(DEMO_TEAM_ID);
  const prices = usePriceStatus();
  const s = DEMO_LEAGUE.settings;
  const [asking, setAsking] = useState<'signOut' | 'reset' | 'removeDemo' | null>(null);
  return (
    <Screen>
      <Stack gap="xl">
        <Text variant="display">Settings</Text>

        {profile ? (
          <Card>
            <Text variant="heading">Account</Text>
            <KeyValue label="Team name" value={profile.teamName} />
            <KeyValue label="Email" value={profile.email} />
            <Row gap="sm" wrap>
              <Button variant="secondary" icon="users" label="Invite a friend" onPress={() => router.push('/send-invite')} />
              <Button
                variant="quiet"
                label="Sign out"
                onPress={() => setAsking('signOut')}
              />
            </Row>
          </Card>
        ) : null}

        <Card>
          <Text variant="heading">Appearance</Text>
          <Segmented<Appearance>
            block
            options={[
              { value: 'system', label: 'Match device' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            value={appearance}
            onChange={actions.setAppearance}
            accessibilityLabel="Appearance"
          />
        </Card>

        <Card>
          <Text variant="heading">Demo team</Text>
          <Text variant="small" color="textMuted">
            {`A league team on a clock of its own, set to the ${DEMO_SEASON} season. Step from draft day through every week to show a draft, a matchup and the public leaderboard moving, then go back to draft day and show it again. Your other teams stay on today's date.`}
          </Text>
          {hasDemo ? (
            <Row gap="sm" wrap>
              {activeTeam !== DEMO_TEAM_ID ? (
                <Button variant="secondary" label="Pick the demo team" onPress={() => actions.setActiveTeam(DEMO_TEAM_ID)} />
              ) : null}
              <Button variant="quiet" label="Remove the demo team" onPress={() => setAsking('removeDemo')} />
            </Row>
          ) : (
            <Button
              variant="secondary"
              icon="play"
              label="Add the demo team"
              onPress={() => {
                actions.addDemoTeam(DEMO_TEAM_ID, demoStages()[0].at);
                router.navigate('/');
              }}
            />
          )}
        </Card>

        <Card>
          <Text variant="heading">Testing clock</Text>
          <Text variant="small" color="textMuted">
            {`Live follows today's date. The demo clock stops on ${shortDateYear(DEMO_NOW.toISOString().slice(0, 10))}, a Wednesday evening mid-season, so you can try a live matchup while the real season is off.`}
          </Text>
          <Segmented<ClockMode>
            block
            options={[
              { value: 'live', label: 'Live' },
              { value: 'demo', label: 'Mid-season demo' },
            ]}
            value={mode}
            onChange={actions.setClock}
            accessibilityLabel="Clock"
          />
        </Card>

        <Card>
          <Text variant="heading">How it works</Text>
          <Stack gap="sm">
            <Text variant="small">
              {`In a league, each team drafts ${s.rosterSize} S&P 500 stocks in a snake draft in December, with room for each sector sized by its share of the index. Big sectors like technology get 3 spots, small ones like utilities get 1.`}
            </Text>
            <Text variant="small">
              Outside a league, a public team holds any stocks within the same sector spots and is ranked on the public leaderboard.
            </Text>
            <Text variant="small">
              {`Every week you start ${s.starters} and bench ${s.rosterSize - s.starters}. Lineups lock on Sunday at 23:59 CET.`}
            </Text>
            <Text variant="small">
              A stock's week runs from Monday's open to Friday's close in New York. It earns a point for every percent it gains, plus a bonus for a top three finish in its sector and a bigger one for a top three finish in the whole S&P 500. Your week is the sum of your starters, and the higher total wins the matchup.
            </Text>
            <Text variant="small">
              {`The season runs from the first Monday of January to the end of November. The top ${s.playoffTeams} teams meet in a playoff over its last two weeks.`}
            </Text>
          </Stack>
        </Card>

        <Card>
          <Text variant="heading">Data</Text>
          <KeyValue label="Prices" value={market.source === 'simulated' ? 'Simulated' : 'Alpaca, adjusted for splits and spin-offs'} />
          <KeyValue label="Latest close" value={shortDateYear(market.asOf)} />
          {prices.kind === 'ready' ? (
            <KeyValue label="Years loaded" value={`${prices.loadedYears[0]} to ${prices.loadedYears[prices.loadedYears.length - 1]}`} />
          ) : null}
          <Text variant="caption" color="textMuted">
            {prices.kind === 'loading'
              ? 'Loading real prices. Simulated ones show until they arrive.'
              : prices.kind === 'failed'
                ? `Real prices could not be loaded, so these are simulated. ${prices.error}`
                : 'Real daily prices, updated after every New York close. Returns are price returns, without dividends.'}
          </Text>
        </Card>

        <Card>
          <Text variant="heading">Reset demo league</Text>
          <Text variant="small" color="textMuted">
            Clears your draft picks, lineups and queue in the demo league.
          </Text>
          <Button variant="secondary" label="Reset league" onPress={() => setAsking('reset')} />
        </Card>
      </Stack>
      <ConfirmDialog
        visible={asking === 'signOut'}
        title="Sign out?"
        message="Your team and picks stay saved. Sign in again with your email and password."
        confirmLabel="Sign out"
        onCancel={() => setAsking(null)}
        onConfirm={async () => {
          setAsking(null);
          await auth.signOut();
          actions.signedOut();
        }}
      />
      <ConfirmDialog
        visible={asking === 'removeDemo'}
        title="Remove the demo team?"
        message="Its draft and lineups go with it. You can add a fresh one at any time."
        confirmLabel="Remove"
        destructive
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          setAsking(null);
          actions.removeDemoTeam(DEMO_TEAM_ID);
          toast('Demo team removed');
        }}
      />
      <ConfirmDialog
        visible={asking === 'reset'}
        title="Reset the demo league?"
        message="This clears your draft picks, lineups and queue in the demo league. It cannot be undone."
        confirmLabel="Reset league"
        destructive
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          setAsking(null);
          actions.resetLeague(DEMO_LEAGUE.id);
          toast('Demo league reset');
        }}
      />
    </Screen>
  );
}
