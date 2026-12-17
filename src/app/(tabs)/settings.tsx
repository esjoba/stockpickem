import { useState } from 'react';
import { router } from 'expo-router';

import { Button, Card, ConfirmDialog, KeyValue, Row, Screen, Segmented, Stack, Stepper, Text, TopBar, toast } from '@/design';
import { DEMO_LEAGUE, DEMO_SEASON, DEMO_TEAM_ID, canHaveDemoTeam } from '@/game/league';
import { demoStages } from '@/game/demoTeam';
import { actions, getState, useAppState, type Appearance } from '@/state/store';
import { auth } from '@/auth';
import type { NotificationPrefs } from '@/auth/types';

type OnOff = 'on' | 'off';

const onOff = (on: boolean): OnOff => (on ? 'on' : 'off');

/** Minutes after midnight as a 24-hour time, such as 18:30. */
const clockTime = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

/** Saves the change on the device and, with an online account, for the emails. */
async function saveNotifications(patch: Partial<NotificationPrefs>) {
  actions.setNotifications(patch);
  const result = await auth.saveNotifications(getState().notifications);
  if (!result.ok) toast(result.error);
}

function OnOffToggle({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) {
  return (
    <Segmented<OnOff>
      options={[
        { value: 'off', label: 'Off' },
        { value: 'on', label: 'On' },
      ]}
      value={onOff(on)}
      onChange={(v) => onChange(v === 'on')}
      accessibilityLabel={label}
    />
  );
}

export default function SettingsScreen() {
  const app = useAppState();
  const { profile, appearance, notifications: n, leagues, activeTeam } = app;
  const hasDemo = leagues.includes(DEMO_TEAM_ID);
  const s = DEMO_LEAGUE.settings;
  const [asking, setAsking] = useState<'signOut' | 'reset' | 'removeDemo' | null>(null);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <Screen header={<TopBar title="Settings" onBack={back} />}>
      <Stack gap="xl">

        {profile ? (
          <Card>
            <Text variant="heading">Account</Text>
            <KeyValue label="Email" value={profile.email} />
            <Row gap="sm" wrap>
              <Button variant="secondary" size="sm" icon="invite" label="Invite a friend" onPress={() => router.push('/send-invite')} />
              <Button variant="quiet" size="sm" icon="signOut" label="Sign out" onPress={() => setAsking('signOut')} />
            </Row>
          </Card>
        ) : null}

        <Card>
          <Text variant="heading">Appearance</Text>
          <Segmented<Appearance>
            block
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            value={appearance}
            onChange={actions.setAppearance}
            accessibilityLabel="Appearance"
          />
        </Card>

        {canHaveDemoTeam(app) ? (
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
        ) : null}

        <Card>
          <Text variant="heading">Notifications</Text>
          <Text variant="small" color="textMuted">
            Emails to your account address. Times are Central European, the time lineups lock.
          </Text>
          <KeyValue label="Trade proposals" value={<OnOffToggle on={n.trades} onChange={(trades) => saveNotifications({ trades })} label="Trade proposal emails" />} />
          <KeyValue
            label="Lineup reminder"
            value={<OnOffToggle on={n.lineupReminder} onChange={(lineupReminder) => saveNotifications({ lineupReminder })} label="Lineup reminder emails" />}
          />
          {n.lineupReminder ? (
            <>
              <KeyValue
                label="Day"
                value={
                  <Segmented<NotificationPrefs['reminderDay']>
                    options={[
                      { value: 'saturday', label: 'Saturday' },
                      { value: 'sunday', label: 'Sunday' },
                    ]}
                    value={n.reminderDay}
                    onChange={(reminderDay) => saveNotifications({ reminderDay })}
                    accessibilityLabel="Reminder day"
                  />
                }
              />
              <KeyValue
                label="Time"
                value={
                  <Stepper
                    value={n.reminderMinute}
                    onChange={(reminderMinute) => saveNotifications({ reminderMinute })}
                    min={0}
                    max={23 * 60 + 30}
                    step={30}
                    format={clockTime}
                    wide
                    accessibilityLabel="Reminder time"
                  />
                }
              />
              <Text variant="caption" color="textMuted">
                {`Sent ${n.reminderDay === 'sunday' ? 'on Sunday' : 'on Saturday'} at ${clockTime(n.reminderMinute)}, before lineups lock on Sunday at 23:59.`}
              </Text>
            </>
          ) : null}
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
          <Text variant="heading">Reset demo league</Text>
          <Text variant="small" color="textMuted">
            Clears your draft picks, lineups and queue in the demo league.
          </Text>
          <Button variant="secondary" size="sm" label="Reset league" onPress={() => setAsking('reset')} />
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
