import { router } from 'expo-router';
import { useState } from 'react';

import { Badge, Button, Card, Screen, Stack, Text, TextField, TopBar } from '@/design';
import { auth } from '@/auth';

/** Join a league with the invite code its admin sent. */
export default function JoinLeagueScreen() {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const clean = code.trim();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/leagues'));

  const find = async () => {
    if (!clean) return setError('Enter the invite code.');
    setBusy(true);
    setError(undefined);
    const invite = await auth.lookupInvite(clean);
    setBusy(false);
    if (!invite) return setError("That code doesn't work. Check it with whoever invited you.");
    if (!invite.leagueId) return setError("That code is an invite to Stock Pick'em, not to a league.");
    router.push(`/invite/${encodeURIComponent(invite.code)}`);
  };

  return (
    <Screen header={<TopBar title="Join a league" onBack={back} />} footer={<Button block label="Find the league" loading={busy} onPress={find} />}>
      <Stack gap="lg">
        <Text color="textMuted">Leagues are invite only. Ask the league's admin for its invite code. It's also in the invite email they sent you.</Text>
        <TextField
          kind="code"
          label="League invite code"
          value={code}
          onChangeText={(v) => {
            setCode(v);
            setError(undefined);
          }}
          placeholder="Invite code"
          error={error}
          onSubmit={find}
          returnKeyType="go"
          autoFocus
        />
        {auth.kind === 'local' ? (
          <Card tone="sunken" gap="sm">
            <Badge label="DEV" tone="neutral" />
            <Text variant="small" color="textMuted">
              Accounts and leagues are on this device until Supabase is connected. The code DEMO joins the demo league.
            </Text>
          </Card>
        ) : null}
      </Stack>
    </Screen>
  );
}
