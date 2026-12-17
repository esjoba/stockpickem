import { router } from 'expo-router';
import { useState } from 'react';

import { Badge, Button, Card, Screen, Segmented, Stack, Text, TextField, TopBar } from '@/design';
import { auth, isEmail } from '@/auth';
import { DEMO_TEAM_ID, allLeagues, isAdmin } from '@/game/league';
import { useAppState } from '@/state/store';

type To = 'game' | 'league';

/** Invite a friend by email, to the game or to a league you run. */
export default function SendInviteScreen() {
  const { profile, leagues } = useAppState();
  const league = allLeagues().find((l) => l.id !== DEMO_TEAM_ID && leagues.includes(l.id) && isAdmin(l));
  const [to, setTo] = useState<To>(league ? 'league' : 'game');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ email: string; link: string } | null>(null);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/leagues'));

  const send = async () => {
    if (!profile) return;
    if (!isEmail(email)) return setError('Enter your friend’s email.');
    setError(null);
    const withLeague = to === 'league' && league;
    const result = await auth.createInvite({
      from: profile,
      email: email.trim(),
      leagueId: withLeague ? league.id : undefined,
      leagueName: withLeague ? league.name : undefined,
    });
    if (!result.ok) return setError(result.error);
    setSent({ email: email.trim(), link: result.value.link });
    setEmail('');
  };

  return (
    <Screen header={<TopBar title="Invite a friend" onBack={back} />}>
      <Stack gap="lg">
        <Text color="textMuted">Ticker League is invite only. Your friend gets an email with a link to sign up and pick a team name.</Text>
        {league ? (
          <Segmented<To>
            block
            options={[
              { value: 'game', label: "To Ticker League" },
              { value: 'league', label: `To ${league.name}` },
            ]}
            value={to}
            onChange={setTo}
            accessibilityLabel="Invite to"
          />
        ) : null}
        <TextField kind="email" label="Their email" value={email} onChangeText={setEmail} placeholder="friend@example.com" />
        {error ? (
          <Text variant="small" color="loss">
            {error}
          </Text>
        ) : null}
        <Button label="Send invite" onPress={send} block />
        {sent ? (
          <Card tone="accent" gap="sm">
            <Text variant="label">{`Invite on its way to ${sent.email}`}</Text>
            {auth.kind === 'local' ? (
              <Stack gap="xs">
                <Badge label="DEV" tone="neutral" />
                <Text variant="small" color="textMuted">
                  {`No email goes out until Supabase is connected. The invite link is ${sent.link}`}
                </Text>
              </Stack>
            ) : null}
          </Card>
        ) : null}
      </Stack>
    </Screen>
  );
}
